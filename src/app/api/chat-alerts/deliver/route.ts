import { createAdminClient } from "@/lib/supabase/admin";
import { sendNativePush } from "@/server/push/firebase";
import { describePush } from "@/lib/push-notice";
import { deliverPush, validHook, UUID } from "@/server/push/web-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  let id: unknown;
  try { const raw = await request.text(); if (raw.length > 256) return json({ ok: false }, 400); id = JSON.parse(raw).id; } catch { return json({ ok: false }, 400); }
  if (typeof id !== "string" || !UUID.test(id)) return json({ ok: false }, 401);
  const admin = createAdminClient();
  const { data: config, error: configError } = await admin.from("chat_push_config").select("hook_token,public_key,private_key").eq("id", 1).maybeSingle();
  if (configError || !config || !validHook(id, request.headers.get("authorization") ?? "", config.hook_token)) return json({ ok: false }, 401);
  const { data: n, error } = await admin.from("notifications").select("user_id,type,payload,read_at,created_at,auction_id").eq("id", id).maybeSingle();
  if (error) return json({ ok: false }, 503);
  if (!n || n.read_at || Date.now() - Date.parse(n.created_at) > 30 * 60_000) return json({ ok: true, skipped: true });
  // Promotional reminders require explicit, current marketplace-activity consent.
  if (n.type === "MARKETPLACE_REMINDER") {
    const { data: prefs, error: prefError } = await admin.from("notification_preferences")
      .select("marketplace_activity,marketing_opt_in_at")
      .eq("user_id", n.user_id)
      .maybeSingle();
    if (prefError) return json({ ok: false }, 503);
    if (!prefs?.marketplace_activity || !prefs.marketing_opt_in_at) {
      return json({ ok: true, skipped: true });
    }
  }
  const notice = describePush({ id, ...n });
  if (!notice) return json({ ok: true, skipped: true });
  if (notice.url.startsWith("/messages/")) {
    const { data: prefs, error: prefError } = await admin.from("listing_chat_preferences").select("muted")
      .eq("user_id", n.user_id).eq("conversation_id", notice.url.slice("/messages/".length)).maybeSingle();
    if (prefError) return json({ ok: false }, 503);
    if (prefs?.muted) return json({ ok: true, skipped: true });
  }
  const { data: native, error: nativeError } = await admin.from("native_push_devices").select("session_id,token").eq("user_id", n.user_id).not("token", "is", null).limit(20);
  let nativeSent = 0;
  if (!nativeError) await Promise.all((native ?? []).map(async device => {
    try {
      const status = await sendNativePush(device.token, notice);
      if (status === "sent") nativeSent++;
      if (status === "expired") await admin.from("native_push_devices").delete().eq("session_id", device.session_id).eq("token", device.token);
    } catch { /* preserve existing web push fallback */ }
  }));
  // Avoid duplicate alerts for users with an accepted native delivery.
  if (nativeSent > 0) return json({ ok: true, sent: nativeSent, native: nativeSent });
  if (!config.public_key || !config.private_key) return json({ ok: false, reason: "not_configured" }, 503);
  const { data: devices, error: deviceError } = await admin.from("chat_push_devices").select("endpoint,p256dh,auth_secret").eq("user_id", n.user_id).limit(20);
  if (deviceError) return json({ ok: false }, 503);
  // Keep lock-screen copy useful but free of private conversation content.
  const payload = JSON.stringify(notice);
  const vapid = { public_key: config.public_key, private_key: config.private_key };
  let sent = 0, expired = 0, failed = 0;
  await Promise.all((devices ?? []).map(async device => {
    try {
      const status = await deliverPush(device, vapid, payload);
      if (status >= 200 && status < 300) sent++;
      else if (status === 404 || status === 410) {
        const { error: cleanup } = await admin.from("chat_push_devices").delete().eq("endpoint", device.endpoint).eq("user_id", n.user_id).eq("p256dh", device.p256dh).eq("auth_secret", device.auth_secret);
        if (cleanup) failed++; else expired++;
      } else failed++;
    } catch { failed++; }
  }));
  if (failed) console.warn("[chat-push] delivery failures", { sent, expired, failed });
  return json({ ok: failed === 0, sent, expired, failed }, failed ? 503 : 200);
}

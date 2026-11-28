import { createAdminClient } from "@/lib/supabase/admin";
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
  if (!config.public_key || !config.private_key) return json({ ok: false, reason: "not_configured" }, 503);
  const { data: n, error } = await admin.from("notifications").select("user_id,type,payload,read_at,created_at").eq("id", id).maybeSingle();
  if (error) return json({ ok: false }, 503);
  if (!n || n.read_at || Date.now() - Date.parse(n.created_at) > 30 * 60_000) return json({ ok: true, skipped: true });
  const chatId = n.payload && typeof n.payload === "object" ? n.payload.listingChatId : null;
  const message = n.type === "NEW_MESSAGE" && typeof chatId === "string" && UUID.test(chatId);
  const listing = ["REVIEW_APPROVED", "REVIEW_REJECTED", "REVIEW_CHANGES_REQUESTED", "REVIEW_SUBMITTED", "STAFF_REVIEW_REQUIRED"].includes(n.type);
  if (!message && !listing) return json({ ok: true, skipped: true });
  const { data: devices, error: deviceError } = await admin.from("chat_push_devices").select("endpoint,p256dh,auth_secret").eq("user_id", n.user_id).limit(20);
  if (deviceError) return json({ ok: false }, 503);
  // No user-supplied title/message/identity appears on the lock screen.
  const payload = JSON.stringify({ title: "BidBlitz", body: message ? "You have a new marketplace message." : "You have a listing review update.", url: message ? "/messages/" + chatId : "/notifications", tag: message ? "listing-chat-" + chatId : "bidblitz-" + id });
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

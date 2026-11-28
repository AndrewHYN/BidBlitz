"use server";

import { cookies } from "next/headers";
import { randomUUID, createECDH } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateVapid, decodeKey, validPushEndpoint } from "@/server/push/web-push";

const DEVICE_COOKIE = "bb_push_device";
async function authorized() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;
  return { user, admin: createAdminClient(), jar: await cookies() };
}
export async function getChatPushStateAction(): Promise<{ enabled: boolean; publicKey: string | null }> {
  const ctx = await authorized();
  if (!ctx) return { enabled: false, publicKey: null };
  const { admin, user, jar } = ctx;
  const { data: config } = await admin.from("chat_push_config").select("public_key").eq("id", 1).maybeSingle();
  const deviceKey = jar.get(DEVICE_COOKIE)?.value;
  if (!deviceKey) return { enabled: false, publicKey: config?.public_key ?? null };
  const { data: device } = await admin.from("chat_push_devices").select("device_key").eq("user_id", user.id).eq("device_key", deviceKey).maybeSingle();
  return { enabled: Boolean(device), publicKey: config?.public_key ?? null };
}
export async function initializeChatPushAction(): Promise<string | null> {
  const ctx = await authorized();
  if (!ctx) return null;
  const { admin } = ctx;
  const { data: config } = await admin.from("chat_push_config").select("public_key").eq("id", 1).maybeSingle();
  if (config?.public_key) return config.public_key;
  // Atomic initialization: concurrent opt-ins never rotate a live key.
  const keys = generateVapid();
  const { error } = await admin.from("chat_push_config").update(keys).eq("id", 1).is("public_key", null);
  if (error) return null;
  const { data } = await admin.from("chat_push_config").select("public_key").eq("id", 1).maybeSingle();
  return data?.public_key ?? null;
}
export async function registerChatPushAction(input: unknown): Promise<boolean> {
  const ctx = await authorized();
  if (!ctx || !input || typeof input !== "object") return false;
  const obj = input as { endpoint?: unknown; p256dh?: unknown; auth?: unknown };
  if (typeof obj.endpoint !== "string" || typeof obj.p256dh !== "string" || typeof obj.auth !== "string" || !validPushEndpoint(obj.endpoint)) return false;
  try {
    const peer = decodeKey(obj.p256dh, 65);
    decodeKey(obj.auth, 16);
    const check = createECDH("prime256v1"); check.generateKeys(); check.computeSecret(peer);
  } catch { return false; }
  const { admin, user, jar } = ctx;
  const key = jar.get(DEVICE_COOKIE)?.value || randomUUID();
  const { data: previous, error: readError } = await admin.from("chat_push_devices").select("device_key,user_id").eq("endpoint", obj.endpoint).maybeSingle();
  if (readError || (previous && previous.device_key !== key)) return false;
  // This cookie is an unguessable per-device token; a new sign-in must not keep an old account's binding.
  const { error: removed } = await admin.from("chat_push_devices").delete().eq("device_key", key).neq("endpoint", obj.endpoint);
  if (removed) return false;
  const data = { endpoint: obj.endpoint, device_key: key, user_id: user.id, p256dh: obj.p256dh, auth_secret: obj.auth };
  const result = previous
    ? await admin.from("chat_push_devices").update(data).eq("endpoint", obj.endpoint).eq("device_key", key)
    : await admin.from("chat_push_devices").insert(data);
  if (result.error) return false;
  jar.set(DEVICE_COOKIE, key, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return true;
}
export async function disableChatPushAction(): Promise<boolean> {
  const ctx = await authorized();
  if (!ctx) return false;
  const key = ctx.jar.get(DEVICE_COOKIE)?.value;
  if (!key) return true;
  const { error } = await ctx.admin.from("chat_push_devices").delete().eq("user_id", ctx.user.id).eq("device_key", key);
  if (error) return false;
  ctx.jar.delete(DEVICE_COOKIE);
  return true;
}

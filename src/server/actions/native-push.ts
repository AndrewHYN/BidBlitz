"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { randomBytes, createHash } from "node:crypto";
import { UUID } from "@/server/push/web-push";

async function session() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;
  const { data, error } = await client.auth.getClaims();
  const id = data?.claims?.session_id;
  if (error || typeof id !== "string" || !UUID.test(id) || data?.claims?.sub !== user.id) return null;
  return { id, userId: user.id, admin: createAdminClient() };
}
export async function nativePushStateAction(): Promise<boolean> {
  const s = await session();
  if (!s) return false;
  const { data } = await s.admin.from("native_push_devices").select("session_id").eq("session_id", s.id).eq("user_id", s.userId).not("token", "is", null).maybeSingle();
  return Boolean(data);
}
export async function beginNativePushAction(): Promise<string | null> {
  const s = await session();
  if (!s || !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return null;
  const code = randomBytes(32).toString("hex");
  const { error } = await s.admin.from("native_push_devices").upsert({
    session_id: s.id, user_id: s.userId, pair_hash: createHash("sha256").update(code).digest("hex"),
    pair_expires: new Date(Date.now() + 120_000).toISOString(), updated_at: new Date().toISOString()
  }, { onConflict: "session_id" });
  return error ? null : code;
}
export async function disableNativePushAction(): Promise<boolean> {
  const s = await session();
  if (!s) return false;
  const { error } = await s.admin.from("native_push_devices").delete().eq("session_id", s.id).eq("user_id", s.userId);
  return !error;
}

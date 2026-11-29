import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
export const runtime = "nodejs";
const json = (ok: boolean, status = 200) => Response.json({ ok }, { status, headers: { "Cache-Control": "no-store" } });
const hex = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export async function POST(request: Request) {
  let data;
  try { const body = await request.text(); if (body.length > 5000) return json(false, 400); data = JSON.parse(body); } catch { return json(false, 400); }
  if (!data || !hex(data.secret) || typeof data.token !== "string" || !/^[A-Za-z0-9:_-]{20,4096}$/.test(data.token)) return json(false, 400);
  const admin = createAdminClient();
  const values = { token: data.token, device_hash: hash(data.secret), pair_hash: null, pair_expires: null, updated_at: new Date().toISOString() };
  // One-use 256-bit pairing code; atomic update enforces expiration.
  let update = admin.from("native_push_devices").update(values);
  if (hex(data.code)) update = update.eq("pair_hash", hash(data.code)).gt("pair_expires", new Date().toISOString());
  else update = update.eq("device_hash", hash(data.secret)).not("token", "is", null);
  const { data: row, error } = await update.select("session_id").maybeSingle();
  return error || !row ? json(false, 403) : json(true);
}

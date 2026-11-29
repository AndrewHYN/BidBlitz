import "server-only";
import { sign } from "node:crypto";
import type { PushNotice } from "@/lib/push-notice";
const PROJECT = "bidblitz-9f942";
let cached: { value: string; expiry: number } | null = null;
export async function firebaseAccessToken(): Promise<string> {
  if (cached && cached.expiry > Date.now() + 60_000) return cached.value;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FCM credential not configured");
  const account = JSON.parse(raw);
  if (account.project_id !== PROJECT || typeof account.client_email !== "string" || typeof account.private_key !== "string") throw new Error("Invalid FCM credential");
  const now = Math.floor(Date.now() / 1000);
  const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const claim = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const jwt = claim + "." + sign("RSA-SHA256", Buffer.from(claim), account.private_key).toString("base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }), signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!response.ok) throw new Error("FCM authorization failed");
  const data = await response.json();
  if (typeof data.access_token !== "string") throw new Error("FCM authorization response invalid");
  cached = { value: data.access_token, expiry: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return cached.value;
}
export async function sendNativePush(token: string, notice: PushNotice): Promise<"sent" | "expired" | "failed"> {
  const accessToken = await firebaseAccessToken();
  const response = await fetch("https://fcm.googleapis.com/v1/projects/" + PROJECT + "/messages:send", {
    method: "POST", headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, data: { title: notice.title, body: notice.body, url: notice.url, tag: notice.tag, actionLabel: notice.actionLabel }, android: { priority: "HIGH", ttl: "600s" } } }),
    redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (response.ok) return "sent";
  const data = await response.json().catch(() => null);
  return data?.error?.details?.some((d: { errorCode?: string }) => d.errorCode === "UNREGISTERED") ? "expired" : "failed";
}

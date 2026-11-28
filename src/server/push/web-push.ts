import "server-only";
import { createCipheriv, createECDH, createHmac, createPrivateKey, hkdfSync, randomBytes, sign, timingSafeEqual } from "node:crypto";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const b64 = (value: Buffer) => value.toString("base64url");
export function decodeKey(value: string, size: number) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid key");
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== size || b64(decoded) !== value) throw new Error("Invalid key size");
  return decoded;
}
export function validPushEndpoint(endpoint: string) {
  if (endpoint.length > 2048) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      ((url.hostname === "fcm.googleapis.com" && url.pathname.startsWith("/fcm/send/")) ||
       (url.hostname === "updates.push.services.mozilla.com" && url.pathname.startsWith("/wpush/v2/")) ||
       (url.hostname === "web.push.apple.com" && url.pathname.length > 1));
  } catch { return false; }
}
export function generateVapid() {
  const key = createECDH("prime256v1");
  const publicKey = key.generateKeys();
  const privateKey = key.getPrivateKey();
  return { public_key: b64(publicKey), private_key: b64(Buffer.concat([Buffer.alloc(32 - privateKey.length), privateKey])) };
}
export function validHook(id: string, header: string, secret: string) {
  if (!UUID.test(id) || !/^Bearer [0-9a-f]{64}$/.test(header)) return false;
  const expected = createHmac("sha256", secret).update(id).digest();
  return timingSafeEqual(expected, Buffer.from(header.slice(7), "hex"));
}
export type PushDevice = { endpoint: string; p256dh: string; auth_secret: string };
export type Vapid = { public_key: string; private_key: string };
export function encodePush(device: PushDevice, payload: string) {
  const client = decodeKey(device.p256dh, 65);
  const auth = decodeKey(device.auth_secret, 16);
  const sender = createECDH("prime256v1");
  const senderPublic = sender.generateKeys();
  const shared = sender.computeSecret(client);
  const salt = randomBytes(16);
  // RFC 8291: authenticated ECDH, then derive content key and nonce.
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), client, senderPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, auth, info, 32));
  const key = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const plain = Buffer.concat([Buffer.from(payload), Buffer.from([2])]);
  if (plain.length + 16 > 3990) throw new Error("Push payload too large");
  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096);
  return Buffer.concat([salt, recordSize, Buffer.from([senderPublic.length]), senderPublic, encrypted]);
}
export function vapidAuthorization(endpoint: string, vapid: Vapid, now = Date.now()) {
  const pub = decodeKey(vapid.public_key, 65);
  decodeKey(vapid.private_key, 32);
  const key = createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: vapid.private_key } });
  const token = b64(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." +
    b64(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 3600, sub: "https://www.bidblitz.co.zw" })));
  const signature = sign("sha256", Buffer.from(token), { key, dsaEncoding: "ieee-p1363" });
  return "vapid t=" + token + "." + b64(signature) + ", k=" + vapid.public_key;
}
export async function deliverPush(device: PushDevice, vapid: Vapid, payload: string) {
  if (!validPushEndpoint(device.endpoint)) return 410;
  const body = encodePush(device, payload);
  const response = await fetch(device.endpoint, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: vapidAuthorization(device.endpoint, vapid), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "600", Urgency: "high" },
    body: new Uint8Array(body),
  });
  return response.status;
}

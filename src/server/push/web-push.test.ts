import { createDecipheriv, createECDH, createHmac, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { encodePush, generateVapid, validHook, validPushEndpoint, vapidAuthorization } from "./web-push";

describe("background web push", () => {
  it("rejects spoofed or redirected push hosts", () => {
    expect(validPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    for (const url of ["https://fcm.googleapis.com.evil.test/fcm/send/abc", "http://fcm.googleapis.com/fcm/send/abc", "https://evil.test/", "https://fcm.googleapis.com:8443/fcm/send/abc", "https://user@fcm.googleapis.com/fcm/send/abc"]) {
      expect(validPushEndpoint(url)).toBe(false);
    }
  });
  it("authenticates only the exact notification id", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const header = "Bearer " + createHmac("sha256", "test-secret").update(id).digest("hex");
    expect(validHook(id, header, "test-secret")).toBe(true);
    expect(validHook("00000000-0000-4000-8000-000000000002", header, "test-secret")).toBe(false);
    expect(validHook(id, header, "different-secret")).toBe(false);
  });
  it("encrypts a single RFC 8291 record that the device can decrypt", () => {
    const client = createECDH("prime256v1");
    const publicKey = client.generateKeys();
    const auth = randomBytes(16);
    const payload = JSON.stringify({ title: "BidBlitz", url: "/notifications" });
    const wire = encodePush({ endpoint: "https://fcm.googleapis.com/fcm/send/test", p256dh: publicKey.toString("base64url"), auth_secret: auth.toString("base64url") }, payload);
    const salt = wire.subarray(0, 16), recordSize = wire.readUInt32BE(16), keyLength = wire[20];
    expect(recordSize).toBe(4096);
    expect(keyLength).toBe(65);
    const senderPublic = wire.subarray(21, 21 + keyLength);
    const record = wire.subarray(21 + keyLength);
    const shared = client.computeSecret(senderPublic);
    const ikm = Buffer.from(hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), publicKey, senderPublic]), 32));
    const key = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
    const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
    const decipher = createDecipheriv("aes-128-gcm", key, nonce);
    decipher.setAuthTag(record.subarray(-16));
    const plain = Buffer.concat([decipher.update(record.subarray(0, -16)), decipher.final()]);
    expect(plain.at(-1)).toBe(2);
    expect(plain.subarray(0, -1).toString()).toBe(payload);
  });
  it("signs an audience-bound ES256 VAPID token", () => {
    const vapid = generateVapid();
    const endpoint = "https://fcm.googleapis.com/fcm/send/test";
    const header = vapidAuthorization(endpoint, vapid, 1700000000000);
    const token = header.split(", k=")[0].slice(8);
    const [h, p, s] = token.split(".");
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    expect(claims.aud).toBe("https://fcm.googleapis.com");
    expect(claims.exp).toBe(1700003600);
    const pub = Buffer.from(vapid.public_key, "base64url");
    const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(h + "." + p), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
  });
});

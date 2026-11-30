import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
const root = process.cwd();
const release = JSON.parse(await readFile(join(root, "android", "distribution", "release.json"), "utf8"));
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(release.versionName) ||
    !Number.isSafeInteger(release.versionCode) || release.versionCode < 1 ||
    !Number.isSafeInteger(release.parts) || release.parts < 1 || release.parts > 500 ||
    !Number.isSafeInteger(release.sizeBytes) || release.sizeBytes < 1 ||
    !/^[a-f0-9]{64}$/.test(release.sha256)) throw new Error("Invalid Android release metadata");
const directory = join(root, "android", "distribution", release.versionName);
const parts = await Promise.all(Array.from({ length: release.parts }, (_, i) =>
  readFile(join(directory, String(i).padStart(2, "0") + ".part"))));
const apk = Buffer.concat(parts);
if (apk.length !== release.sizeBytes || createHash("sha256").update(apk).digest("hex") !== release.sha256) {
  throw new Error("Android installer integrity verification failed");
}
const output = join(root, "public", "downloads");
const filename = "BidBlitz-" + release.versionName + ".apk";
await mkdir(output, { recursive: true });
await writeFile(join(output, filename), apk);
await writeFile(join(output, "android-release.json"), JSON.stringify({
  versionCode: release.versionCode, versionName: release.versionName, sizeBytes: release.sizeBytes,
  sha256: release.sha256, notes: release.notes, reinstallBeforeVersionCode: release.reinstallBeforeVersionCode, downloadPath: "/downloads/" + filename,
}));
console.log("Verified and staged BidBlitz Android " + release.versionName + " APK");

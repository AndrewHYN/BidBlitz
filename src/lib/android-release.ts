import release from "../../android/distribution/release.json";
import { isAppReferrer } from "./android-app-promotion";
export const RELEASE_PATH = "/downloads/android-release.json";
export const INSTALLED_VERSION_KEY = "bidblitz:installed-android-version";
export const LATEST_APK_PATH = "/downloads/BidBlitz-" + release.versionName + ".apk";
export const LATEST_APK_SIZE = (release.sizeBytes / 1_000_000).toFixed(1) + " MB";
export type AndroidRelease = { versionCode: number; versionName: string; downloadPath: string; sizeBytes: number; notes?: string; reinstallBeforeVersionCode?: number };

export function parseVersion(value: string | null): number | null {
  if (!value || !/^[1-9][0-9]{0,8}$/.test(value)) return null;
  return Number(value);
}
export function detectInstalledVersion(search: string, referrer: string, saved: string | null, launchPath: string): number | null {
  const params = new URLSearchParams(search);
  if (params.get("source") === "bidblitz-android") return parseVersion(params.get("appVersionCode")) ?? parseVersion(saved);
  // 1.0.0 launched only the homepage. A cold notification or message deep
  // link from a current APK carries no version, so wait for a marked launch.
  return parseVersion(saved) ?? (launchPath === "/" && isAppReferrer(referrer) ? 1 : null);
}
export function validRelease(input: unknown): input is AndroidRelease {
  if (!input || typeof input !== "object") return false;
  const r = input as AndroidRelease;
  return Number.isSafeInteger(r.versionCode) && r.versionCode > 0 &&
    typeof r.versionName === "string" && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(r.versionName) &&
    r.downloadPath === "/downloads/BidBlitz-" + r.versionName + ".apk" &&
    Number.isSafeInteger(r.sizeBytes) && r.sizeBytes > 0 &&
    (r.notes === undefined || typeof r.notes === "string") &&
    (r.reinstallBeforeVersionCode === undefined || (Number.isSafeInteger(r.reinstallBeforeVersionCode) && r.reinstallBeforeVersionCode > 0 && r.reinstallBeforeVersionCode <= r.versionCode));
}
export function shouldOfferUpdate(installed: number | null, latest: AndroidRelease, dismissedAt: number, now: number) {
  return installed !== null && latest.versionCode > installed && now - dismissedAt >= 24 * 60 * 60 * 1000;
}

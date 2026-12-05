import { describe, expect, it } from "vitest";
import { detectInstalledVersion, validRelease, shouldOfferUpdate } from "./android-release";
const release = { versionCode: 2, versionName: "1.1.0", sizeBytes: 3800000, downloadPath: "/downloads/BidBlitz-1.1.0.apk" };
describe("Android releases", () => {
  it("recognizes versioned and legacy launches without inferring a browser version", () => {
    expect(detectInstalledVersion("?source=bidblitz-android&appVersionCode=2", "", "1", "/")).toBe(2);
    expect(detectInstalledVersion("", "android-app://zw.co.bidblitz.app/", null, "/")).toBe(1);
    expect(detectInstalledVersion("", "", "2", "/messages")).toBe(2);
    expect(detectInstalledVersion("", "https://www.bidblitz.co.zw/", null, "/")).toBeNull();
    expect(detectInstalledVersion("?source=bidblitz-android&appVersionCode=invalid", "", null, "/")).toBeNull();
  });
  it("avoids a reinstall prompt on a cold native notification deep link", () => {
    expect(detectInstalledVersion("", "android-app://zw.co.bidblitz.app/", null, "/notifications")).toBeNull();
  });
  it("offers only strictly newer releases and snoozes the same version", () => {
    const now = 10 * 86400000;
    expect(shouldOfferUpdate(1, release, 0, now)).toBe(true);
    expect(shouldOfferUpdate(2, release, 0, now)).toBe(false);
    expect(shouldOfferUpdate(3, release, 0, now)).toBe(false);
    expect(shouldOfferUpdate(null, release, 0, now)).toBe(false);
    expect(shouldOfferUpdate(1, release, now - 1000, now)).toBe(false);
  });
  it("rejects malformed and external download paths", () => {
    expect(validRelease(release)).toBe(true);
    expect(validRelease({ ...release, downloadPath: "https://evil.example/app.apk" })).toBe(false);
    expect(validRelease({ ...release, versionCode: -1 })).toBe(false);
  });
});

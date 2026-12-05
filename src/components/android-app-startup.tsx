"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing, Download, Smartphone } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAndroidAppContext } from "@/hooks/use-android-app-context";
import { chatPushEnabled, enableChatPush } from "@/lib/chat-push-client";
import { detectInstalledVersion, INSTALLED_VERSION_KEY, RELEASE_PATH, shouldOfferUpdate, validRelease, type AndroidRelease } from "@/lib/android-release";
import { nativePushStateAction } from "@/server/actions/native-push";
import { NativePushControls } from "@/components/native-push-controls";
import { toast } from "sonner";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const snooze = (key: string) => { try { localStorage.setItem(key, String(Date.now())); } catch { /* unavailable */ } };

export function AndroidAppStartup({ userId }: { userId: string | null }) {
  const context = useAndroidAppContext();
  const pathname = usePathname() ?? "";
  const [nativeVersion, setNativeVersion] = useState(false);
  const [release, setRelease] = useState<AndroidRelease | null>(null);
  const [offerNotifications, setOfferNotifications] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ignored, setIgnored] = useState<string | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState<{ version: number; at: number } | null>(null);
  const notifyKey = "bidblitz:notification-prompt-v2:" + (userId ?? "guest");
  const safePage = !/^\/(sell|messages|admin|auth|login|signup|forgot-password|reset-password)(\/|$)/.test(pathname);
  useEffect(() => {
    if (context !== "app") return;
    let active = true;
    const launch = new URL(window.location.href);
    let checking = false;
    let lastCheck = 0;
    async function checkRelease() {
      if (checking || Date.now() - lastCheck < 15 * 60_000) return;
      checking = true;
      try {
        let previous: string | null = null;
        try { previous = sessionStorage.getItem(INSTALLED_VERSION_KEY); } catch { /* unavailable */ }
        const installed = detectInstalledVersion(launch.search, document.referrer, previous, launch.pathname);
        if (installed === null) return;
        if (active) setNativeVersion(installed >= 2);
        try { sessionStorage.setItem(INSTALLED_VERSION_KEY, String(installed)); } catch { /* unavailable */ }
        const response = await fetch(RELEASE_PATH, { cache: "no-store", credentials: "same-origin" });
        if (!response.ok) return;
        const next: unknown = await response.json();
        if (active && validRelease(next)) {
          lastCheck = Date.now();
          const now = Date.now();
          setRelease(shouldOfferUpdate(installed, next, Number(read("bidblitz:update-dismissed:" + next.versionCode)) || 0, now) ? next : null);
          setUpdateDismissed(previous => previous && now - previous.at < 24 * 60 * 60 * 1000 ? previous : null);
        }
      } catch { /* Retry a failed check when the app next comes into view. */ }
      finally { checking = false; }
    }
    void checkRelease();
    function onVisible() { if (document.visibilityState === "visible") void checkRelease(); }
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; document.removeEventListener("visibilitychange", onVisible); };
  }, [context]);

  useEffect(() => {
    if (context !== "app" || !userId) return;
    let active = true;
    async function check() {
      if (!nativeVersion && (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window))) return;
      if (Date.now() - (Number(read(notifyKey)) || 0) < WEEK) return;
      try { const enabled = nativeVersion ? await nativePushStateAction() : await chatPushEnabled(); if (active) setOfferNotifications(!enabled); } catch { /* menu still available */ }
    }
    void check();
    return () => { active = false; };
  }, [context, userId, notifyKey, nativeVersion]);

  const update = context === "app" && safePage && release && updateDismissed?.version !== release.versionCode ? release : null;
  const reinstall = !!update?.reinstallBeforeVersionCode && (() => {
    try { return (detectInstalledVersion(location.search, document.referrer, sessionStorage.getItem(INSTALLED_VERSION_KEY), location.pathname) ?? Infinity) < update.reinstallBeforeVersionCode; } catch { return false; }
  })();
  const notify = context === "app" && safePage && !update && !!userId && offerNotifications && ignored !== notifyKey;
  function dismissUpdate() {
    if (!update) return;
    snooze("bidblitz:update-dismissed:" + update.versionCode);
    setUpdateDismissed({ version: update.versionCode, at: Date.now() });
  }
  function ignoreNotifications() {
    snooze(notifyKey);
    setIgnored(notifyKey);
  }
  async function enableNotifications() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await enableChatPush();
      if (result === "enabled") { setOfferNotifications(false); toast.success("System notifications enabled."); }
      else if (result === "denied") { toast.info("Allow BidBlitz notifications in Android or browser settings."); ignoreNotifications(); }
      else if (result === "unsupported") { toast.info("System notifications are unavailable on this device."); ignoreNotifications(); }
      else toast.error("Could not enable notifications. Please try again.");
    } catch { toast.error("Could not enable notifications. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <>
      <Dialog open={!!update} onOpenChange={open => { if (!open) dismissUpdate(); }}>
        {update && <DialogContent showCloseButton={false}>
          <span className="grid size-12 place-items-center rounded-2xl bg-orange-600 text-white"><Smartphone className="size-6" aria-hidden /></span>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">New BidBlitz update available</DialogTitle>
            <DialogDescription>Version {update.versionName} is ready to install. {update.notes}</DialogDescription>
          </DialogHeader>
          <a href={update.downloadPath} download onClick={dismissUpdate} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 font-semibold text-white hover:bg-orange-700"><Download className="size-4" aria-hidden /> {reinstall ? "Download and reinstall" : "Update now"} · {(update.sizeBytes / 1_000_000).toFixed(1)} MB</a>
          <button type="button" onClick={dismissUpdate} className="min-h-10 rounded-xl text-muted-foreground hover:bg-muted">Cancel</button>
          <p className="text-xs text-muted-foreground">{reinstall ? "Download the new APK first, then uninstall the old BidBlitz app and install the downloaded file. You may need to sign in again. Your online account, messages and listings remain intact." : "Android will ask you to confirm installation. Your BidBlitz account stays the same."}</p>
        </DialogContent>}
      </Dialog>
      <Dialog open={notify} onOpenChange={open => { if (!open && !busy) ignoreNotifications(); }}>
        {notify && <DialogContent showCloseButton={false} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}>
          <span className="grid size-12 place-items-center rounded-2xl bg-orange-600 text-white"><BellRing className="size-6" aria-hidden /></span>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Enable system notifications</DialogTitle>
            <DialogDescription>Get new messages and listing review alerts on your phone, even when BidBlitz is closed. You can change this in your account menu.</DialogDescription>
          </DialogHeader>
          {nativeVersion ? <NativePushControls onEnabled={() => setOfferNotifications(false)} /> : <button type="button" disabled={busy} onClick={() => void enableNotifications()} className="min-h-11 rounded-xl bg-orange-600 px-4 font-semibold text-white hover:bg-orange-700 disabled:opacity-60">{busy ? "Enabling…" : "Enable notifications"}</button>}
          <button type="button" disabled={busy} onClick={ignoreNotifications} className="min-h-10 rounded-xl text-muted-foreground hover:bg-muted">Ignore for now</button>
        </DialogContent>}
      </Dialog>
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import { beginNativePushAction, disableNativePushAction, nativePushStateAction } from "@/server/actions/native-push";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
export function NativePushControls({ onEnabled }: { onEnabled?: () => void } = {}) {
  const [code,setCode] = useState<string | null>(null);
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    function check() { if (document.visibilityState === "visible") void nativePushStateAction().then(ok => { if (ok) { setCode(null); onEnabled?.(); } }).catch(() => {}); }
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, [onEnabled]);
  async function prepare() {
    setBusy(true);
    try { const result = await beginNativePushAction(); setCode(result); if (!result) toast.error("Could not prepare native alerts."); }
    catch { toast.error("Could not prepare native alerts."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2 rounded-xl border p-3">
    <p className="text-sm font-medium">Android native notifications</p>
    {code ? <a className="block rounded-lg bg-orange-600 p-2 text-center text-sm font-semibold text-white" href={"bidblitz://native-push?code=" + code}>Open Android permission setup</a> : <Button disabled={busy} onClick={() => void prepare()}>Enable native alerts</Button>}
    <Button variant="outline" onClick={() => void nativePushStateAction().then(ok => toast.info(ok ? "Native alerts registered." : "Native alerts not registered.")).catch(() => toast.error("Could not check status."))}>Check status</Button>
    <Button variant="ghost" onClick={() => void disableNativePushAction().then(ok => { setCode(null); toast.info(ok ? "Native alerts disabled." : "Could not disable alerts."); }).catch(() => toast.error("Could not disable alerts."))}>Disable native alerts</Button>
  </div>;
}

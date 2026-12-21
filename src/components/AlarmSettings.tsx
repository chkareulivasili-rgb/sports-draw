"use client";
import { useEffect, useState } from "react";
import { removePushSub, savePushSub } from "@/actions/alarms";
import { errText, toast } from "./forms";

const key = (b64: string) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

type State = "loading" | "unsupported" | "ios" | "blocked" | "off" | "on";

/** Turns phone/browser push alarms on or off for this device. */
export default function PushToggle({ publicKey, emailOn = true }: { publicKey: string | null; emailOn?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !publicKey) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;
        return setState(ios ? "ios" : "unsupported");
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      if (Notification.permission === "denied") return setState("blocked");
      setState((await reg.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  async function turnOn() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(publicKey!) });
      const res = await savePushSub(JSON.parse(JSON.stringify(sub)));
      if (res?.error) throw new Error(res.error);
      setState("on");
      toast("Alarms are on for this device");
    } catch (e) {
      toast(`Couldn't turn alarms on: ${errText(e)}`, "err");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) { await removePushSub(sub.endpoint); await sub.unsubscribe(); }
      setState("off");
      toast("Alarms are off for this device");
    } catch (e) {
      toast(`Couldn't turn alarms off: ${errText(e)}`, "err");
    } finally {
      setBusy(false);
    }
  }

  const note: Record<State, string> = {
    loading: "Checking this device…",
    unsupported: `This browser can't show alarms.${emailOn ? " Email alarms still work." : " Use Sports Draw on a phone or another browser to get them."}`,
    ios: "On iPhone: tap Share, then Add to Home Screen, open Sports Draw from there and come back here.",
    blocked: "Notifications are blocked for this site. Allow them in your browser's site settings, then reload.",
    off: "Get a pop-up alarm on this phone or computer, even when Sports Draw is closed.",
    on: "This device gets pop-up alarms.",
  };
  return (
    <div className="alarm-row">
      <div>
        <b>Phone and browser alarms</b>
        <div className="muted small">{note[state]}</div>
      </div>
      {state === "off" && <button type="button" onClick={turnOn} disabled={busy}>Turn on</button>}
      {state === "on" && <button type="button" className="secondary" onClick={turnOff} disabled={busy}>Turn off</button>}
    </div>
  );
}

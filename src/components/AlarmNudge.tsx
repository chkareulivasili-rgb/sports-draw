"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "./Icon";

const KEY = "sd-alarm-nudge-hidden";

/** Asks players and parents to turn on alarms, until this device has them or they say "Not now". */
export default function AlarmNudge() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(KEY) || !("serviceWorker" in navigator) || typeof Notification === "undefined") return;
    if (Notification.permission === "denied") return;
    navigator.serviceWorker.getRegistration("/")
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => setShow(!sub))
      .catch(() => {});
  }, []);
  if (!show) return null;
  return (
    <div className="alarm-nudge" role="region" aria-label="Alarms">
      <span className="alarm-nudge-icon" aria-hidden="true"><Icon name="clock" size={20} /></span>
      <div className="grow">
        <b>Never miss a game</b>
        <div className="small">Get an alarm 4 hours before games and 2 hours before practices.</div>
      </div>
      <Link href="/account#alarms" className="btn sm">Turn on alarms</Link>
      <button type="button" className="ghost sm" onClick={() => { localStorage.setItem(KEY, "1"); setShow(false); }}>Not now</button>
    </div>
  );
}

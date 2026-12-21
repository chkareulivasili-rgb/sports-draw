"use client";
import { useTransition } from "react";
import { removePushSub } from "@/actions/alarms";
import { signOut } from "@/actions/auth";

/** Signs out and stops this device's push alarms, so a shared phone doesn't keep getting someone else's alarms. */
export default function SignOutButton() {
  const [pending, start] = useTransition();
  return (
    <button className="secondary sm" type="button" disabled={pending} onClick={() => start(async () => {
      try {
        const sub = "serviceWorker" in navigator ? await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() : null;
        if (sub) { await removePushSub(sub.endpoint); await sub.unsubscribe(); }
      } catch { /* never block signing out */ }
      await signOut();
    })}>{pending ? "Signing out…" : "Sign out"}</button>
  );
}

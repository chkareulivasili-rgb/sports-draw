"use client";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";

/* ---------- toast ---------- */
type ToastMsg = { text: string; kind: "ok" | "err" };

export function toast(text: string, kind: ToastMsg["kind"] = "ok") {
  window.dispatchEvent(new CustomEvent<ToastMsg>("sd-toast", { detail: { text, kind } }));
}

export function Toaster() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      setMsg((e as CustomEvent<ToastMsg>).detail);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 4500);
    };
    window.addEventListener("sd-toast", on);
    return () => window.removeEventListener("sd-toast", on);
  }, []);
  return (
    <div className={`toast ${msg ? "show" : ""} ${msg?.kind === "err" ? "err" : ""}`} role="status" aria-live="polite">
      {msg?.text}
    </div>
  );
}

/* ---------- unsaved-changes guard ---------- */
export function useUnsavedGuard(dirty: boolean) {
  const ref = useRef(dirty);
  ref.current = dirty;
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (ref.current) e.preventDefault();
    };
    // Client-side navigations don't fire beforeunload, so intercept link clicks too.
    const onClick = (e: MouseEvent) => {
      if (!ref.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.getAttribute("href")?.startsWith("#")) return;
      if (!window.confirm("You have unsaved changes. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
}

/* ---------- buttons ---------- */
const Pending = createContext(false);

export function SubmitButton({
  children, pending: pendingLabel = "Saving…", className, formAction,
}: {
  children: React.ReactNode; pending?: string; className?: string; formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(Pending);
  const pending = status.pending || ctxPending;
  return (
    <button type="submit" className={className} disabled={pending} formAction={formAction} aria-busy={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Submit button that asks for confirmation first. */
export function ConfirmButton({
  children, message, className = "danger", formAction,
}: {
  children: React.ReactNode; message: string; className?: string; formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      formAction={formAction}
      onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}
    >
      {children}
    </button>
  );
}

/**
 * Form for a server action that does not redirect: shows a toast on success or
 * failure, keeps the user's input on failure, and warns before leaving with unsaved edits.
 */
export function ActionForm({
  action, success, children, className, guard = false, resetOnSuccess = false,
}: {
  action: (fd: FormData) => Promise<unknown>;
  success: string;
  children: React.ReactNode;
  className?: string;
  guard?: boolean;
  resetOnSuccess?: boolean;
}) {
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  useUnsavedGuard(guard && dirty);
  return (
    <form
      className={className}
      onChange={() => guard && setDirty(true)}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        start(async () => {
          try {
            await action(fd);
            setDirty(false);
            toast(success);
            if (resetOnSuccess) form.reset();
          } catch (err) {
            toast(`Couldn't save: ${(err as Error).message}. Your changes are still here.`, "err");
          }
        });
      }}
    >
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      {guard && dirty && !pending && <span className="dirty-note" aria-live="polite">Unsaved changes</span>}
    </form>
  );
}

export function PrintButton() {
  return (
    <button type="button" className="secondary no-print" onClick={() => window.print()}>
      Print
    </button>
  );
}

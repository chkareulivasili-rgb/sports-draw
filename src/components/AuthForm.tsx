"use client";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/actions/auth";

type Field = { name: string; label: string; type?: string; autoComplete?: string };

export default function AuthForm({
  action, fields, submit, children, before,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  children?: ReactNode;
  /** Rendered above the text fields (e.g. a first step). */
  before?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="stack">
      {before}
      {fields.map((f) => (
        <label key={f.name} className="fld">
          <span>{f.label}</span>
          <input name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required />
        </label>
      ))}
      {children}
      {state?.error && <p className="error">{state.error}</p>}
      <button type="submit" disabled={pending}>{pending ? "Please wait…" : submit}</button>
    </form>
  );
}

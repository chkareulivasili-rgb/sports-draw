"use client";
import { useActionState } from "react";
import type { FormState } from "@/actions/auth";

type Field = { name: string; label: string; type?: string; autoComplete?: string };

export default function AuthForm({
  action, fields, submit,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="stack">
      {fields.map((f) => (
        <label key={f.name} className="fld">
          <span>{f.label}</span>
          <input name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required />
        </label>
      ))}
      {state?.error && <p className="error">{state.error}</p>}
      <button type="submit" disabled={pending}>{pending ? "Please wait…" : submit}</button>
    </form>
  );
}

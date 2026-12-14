import Link from "next/link";
import { demoSignIn, signIn } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import { isDemoMode } from "@/lib/db";

const DEMO = [
  { email: "admin@demo.test", who: "Nino", role: "Academy admin + coach" },
  { email: "coach@demo.test", who: "Giorgi", role: "Coach" },
  { email: "parent@demo.test", who: "Tamar", role: "Parent of 2 kids" },
  { email: "player@demo.test", who: "Davit", role: "Adult player" },
  { email: "batumi@demo.test", who: "Levan", role: "Admin, other academy" },
];

export default function SignInPage() {
  return (
    <div className="auth-wrap">
      <div className="card auth">
        <h1>Sign in</h1>
        <AuthForm
          action={signIn}
          submit="Sign in"
          fields={[
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
          ]}
        />
        <p className="muted small">No account? <Link href="/sign-up">Sign up</Link></p>
      </div>
      {isDemoMode() && (
        <div className="card auth">
          <h2>Try a demo account</h2>
          <p className="muted small">Available only in demo mode.</p>
          <div className="stack">
            {DEMO.map((d) => (
              <form key={d.email} action={demoSignIn.bind(null, d.email)}>
                <button type="submit" className="secondary demo-btn">
                  <b>{d.who}</b><span className="muted small">{d.role}</span>
                </button>
              </form>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

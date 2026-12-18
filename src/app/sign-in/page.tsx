import Link from "next/link";
import { redirect } from "next/navigation";
import { demoSignIn, signIn } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/db";

const DEMO = [
  { email: "admin@demo.test", who: "Nino", role: "Academy admin + coach" },
  { email: "coach@demo.test", who: "Giorgi", role: "Coach" },
  { email: "parent@demo.test", who: "Tamar", role: "Parent of 2 kids" },
  { email: "player@demo.test", who: "Davit", role: "Adult player" },
  { email: "batumi@demo.test", who: "Levan", role: "Admin, other academy" },
];

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="signup signin">
      <div className="su-intro">
        <h1>Welcome back</h1>
        <p>Sign in to plan the practice, draw the drill and play your game.</p>
        {isDemoMode() && (
          <div className="su-demo">
            <div className="pv-head">Try a demo account</div>
            {DEMO.map((d) => (
              <form key={d.email} action={demoSignIn.bind(null, d.email)}>
                <button type="submit" className="demo-btn">
                  <span className="demo-av" aria-hidden="true">{d.who[0]}</span>
                  <b>{d.who}</b><span className="demo-role">{d.role}</span>
                </button>
              </form>
            ))}
          </div>
        )}
      </div>
      <div className="su-card">
        <AuthForm
          action={signIn}
          submit="Sign in"
          fields={[
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
          ]}
        />
        <p className="su-foot">No account? <Link href="/sign-up">Create your game</Link></p>
      </div>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import Icon from "@/components/Icon";
import SportPicker, { SportPreview } from "@/components/SportPicker";
import { getCurrentUser } from "@/lib/auth";

const POINTS = [
  "Only your sports: their courts, drills and schedules",
  "Practices, weekly to yearly plans and tournament draws",
  "Parents and players see their own schedule",
];

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="signup">
      <div className="su-intro">
        <h1>Create your game</h1>
        <p>Choose your sports and Sports Draw sets itself up around them.</p>
        <SportPreview />
        <ul>
          {POINTS.map((p) => <li key={p}><Icon name="check" size={16} /> {p}</li>)}
        </ul>
        <p className="su-note">
          Coaches create their academy right after signing up. Parents and players: use the email your coach registered.
        </p>
      </div>
      <div className="su-card">
        <AuthForm
          action={signUp}
          submit="Create account"
          before={<><SportPicker step={1} /><h2 className="su-step"><i className="su-num">2</i>Your details</h2></>}
          fields={[
            { name: "name", label: "Full name", autoComplete: "name" },
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password (8+ characters)", type: "password", autoComplete: "new-password" },
          ]}
        />
        <p className="su-foot">Have an account? <Link href="/sign-in">Sign in</Link></p>
      </div>
    </div>
  );
}

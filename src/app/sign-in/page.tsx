import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import Icon from "@/components/Icon";
import { getCurrentUser } from "@/lib/auth";

const POINTS = [
  "Your teams' practices, games and plans",
  "Going / Can't go and carpool for every event",
  "Alarms before games and practices",
];

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="signup signin">
      <div className="su-intro">
        <h1>Welcome back</h1>
        <p>Sign in to plan the practice, draw the drill and play your game.</p>
        <ul>
          {POINTS.map((p) => <li key={p}><Icon name="check" size={16} /> {p}</li>)}
        </ul>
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

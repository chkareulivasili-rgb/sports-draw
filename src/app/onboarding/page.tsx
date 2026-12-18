import Link from "next/link";
import { redirect } from "next/navigation";
import { createAcademy } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import { requireUser } from "@/lib/auth";

export default async function Onboarding() {
  const user = await requireUser();
  if (user.academyId) redirect("/dashboard");
  return (
    <div className="auth-wrap">
      <div className="card auth">
        <h1>Welcome, {user.name.split(" ")[0]}!</h1>
        <h3>I'm a coach or academy owner</h3>
        <p className="muted small">Create your academy. You become its admin and can add coaches and teams.</p>
        <AuthForm action={createAcademy} submit="Create academy" fields={[{ name: "name", label: "Academy name" }]} />
      </div>
      <div className="card auth">
        <h3>I'm a parent or player</h3>
        <p className="muted small">
          Confirm your email with the link we sent. When your coach adds that email to a player, the team's schedule shows up on your dashboard.
        </p>
        <Link href="/dashboard" className="btn secondary">Go to dashboard</Link>
      </div>
    </div>
  );
}

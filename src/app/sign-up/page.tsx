import Link from "next/link";
import { signUp } from "@/actions/auth";
import AuthForm from "@/components/AuthForm";
import SportPicker from "@/components/SportPicker";

export default function SignUpPage() {
  return (
    <div className="auth-wrap">
      <div className="card auth">
        <h1>Create account</h1>
        <p className="muted small">
          Coaches: create your academy after signing up. Parents and players: use the email your coach registered,
          and your child's or your own schedule appears automatically.
        </p>
        <AuthForm
          action={signUp}
          submit="Sign up"
          fields={[
            { name: "name", label: "Full name", autoComplete: "name" },
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password (8+ characters)", type: "password", autoComplete: "new-password" },
          ]}
        >
          <SportPicker />
        </AuthForm>
        <p className="muted small">Have an account? <Link href="/sign-in">Sign in</Link></p>
      </div>
    </div>
  );
}

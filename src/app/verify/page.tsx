import Link from "next/link";
import { readEmailToken } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { linkByEmail } from "@/lib/invites";
import { User } from "@/lib/models";

export const metadata = { title: "Confirm email – Sports Draw" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const claim = token ? await readEmailToken(token) : null;
  await dbConnect();
  const user = claim ? await User.findById(claim.userId) : null;
  // The token must still match the account's email: a changed address needs a new link.
  const ok = !!user && user.email === claim?.email;
  if (ok && !user.emailVerifiedAt) {
    await User.updateOne({ _id: user._id }, { $set: { emailVerifiedAt: new Date() } });
    await linkByEmail(user._id, user.email);
  }
  return (
    <div className="auth-wrap">
      <div className="card auth stack">
        {ok ? (
          <>
            <h1>Email confirmed</h1>
            <p className="muted">Thanks. Any team your coach added this email to now shows on your dashboard.</p>
            <Link href="/dashboard" className="btn">Go to dashboard</Link>
          </>
        ) : (
          <>
            <h1>This link doesn&apos;t work</h1>
            <p className="muted">It may have expired (links last 24 hours) or been copied only in part. Sign in and choose &quot;Send again&quot; for a new one.</p>
            <Link href="/sign-in" className="btn">Sign in</Link>
          </>
        )}
      </div>
    </div>
  );
}

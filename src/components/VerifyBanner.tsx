import { resendVerification } from "@/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { mailOff, verifyLink } from "@/lib/email";
import { ActionForm, SubmitButton } from "./forms";
import Icon from "./Icon";

/** Shown to signed-in users who have not confirmed their email yet. */
export default async function VerifyBanner() {
  const user = await getCurrentUser();
  if (!user || user.emailVerified) return null;
  const devLink = mailOff() ? await verifyLink(user.id, user.email) : null;
  return (
    <div className="verify-banner no-print" role="status">
      <Icon name="alert" size={18} />
      <p>
        <b>Confirm your email.</b> We sent a link to {user.email}. Teams your coach added you to show up after you open it.
        {devLink && <> <a href={devLink}>Open the link (no email service in development)</a></>}
      </p>
      <ActionForm action={resendVerification} success="Confirmation email sent">
        <SubmitButton pending="Sending…" className="secondary sm">Send again</SubmitButton>
      </ActionForm>
    </div>
  );
}

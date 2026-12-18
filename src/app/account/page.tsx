import { saveSports } from "@/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import SportPicker from "@/components/SportPicker";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "My sports – Sports Draw" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="narrow">
      <div className="page-head">
        <div>
          <h1>My sports</h1>
          <div className="muted">Sports Draw shows only these sports: their fields and courts, drills, teams and schedules.</div>
        </div>
      </div>
      {/* Keyed on the saved list so the boxes match the saved choice after saving. */}
      <ActionForm key={user.sports.join()} action={saveSports} success="Sports saved" className="card stack">
        <SportPicker selected={user.sports} />
        <div><SubmitButton>Save sports</SubmitButton></div>
      </ActionForm>
    </div>
  );
}

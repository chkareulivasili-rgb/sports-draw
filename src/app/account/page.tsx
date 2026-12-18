import { saveSports } from "@/actions/auth";
import { saveEmailAlarms } from "@/actions/alarms";
import PushToggle from "@/components/AlarmSettings";
import { ActionForm, SubmitButton } from "@/components/forms";
import SportPicker from "@/components/SportPicker";
import { requireUser } from "@/lib/auth";
import { User } from "@/lib/models";
import { vapidKeys } from "@/lib/push";
import { GAME_LEAD_H, PRACTICE_LEAD_H } from "@/lib/reminders";

export const metadata = { title: "Settings – Sports Draw" };

export default async function AccountPage() {
  const user = await requireUser();
  const emailAlarms = (await User.findById(user.id, { emailAlarms: 1 }).lean())?.emailAlarms !== false;
  return (
    <div className="narrow">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <div className="muted">Your sports and your alarms.</div>
        </div>
      </div>

      <section className="card stack" id="alarms">
        <div>
          <h2>Alarms</h2>
          <div className="muted small">
            Players and parents get an alarm {GAME_LEAD_H} hours before every game and {PRACTICE_LEAD_H} hours before every practice.
            Game alarms need a start time on the game day in the weekly plan.
          </div>
        </div>
        <PushToggle publicKey={vapidKeys()?.publicKey ?? null} />
        <ActionForm key={String(emailAlarms)} action={saveEmailAlarms} success="Email alarms saved" className="alarm-row">
          <label className="check">
            <input type="checkbox" name="emailAlarms" defaultChecked={emailAlarms} />
            <span><b>Email alarms</b><span className="muted small"> to {user.email}</span></span>
          </label>
          <SubmitButton className="secondary">Save</SubmitButton>
        </ActionForm>
      </section>

      <h2 className="section-title">My sports</h2>
      <div className="muted small" style={{ marginBottom: ".75rem" }}>Sports Draw shows only these sports: their fields and courts, drills, teams and schedules.</div>
      {/* Keyed on the saved list so the boxes match the saved choice after saving. */}
      <ActionForm key={user.sports.join()} action={saveSports} success="Sports saved" className="card stack">
        <SportPicker selected={user.sports} />
        <div><SubmitButton>Save sports</SubmitButton></div>
      </ActionForm>
    </div>
  );
}

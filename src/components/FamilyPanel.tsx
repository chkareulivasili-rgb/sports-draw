import { askRide, cancelRide, joinRide, leaveRide, offerRide, setRsvp } from "@/actions/family";
import { ActionForm, SubmitButton } from "./forms";
import Icon from "./Icon";

export const mapsLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

type Kid = { id: string; name: string };
type RideV = { id: string; kind: string; mine: boolean; userName: string; from: string; contact: string; seats: number; riders: { playerId: string; name: string }[] };

/** Going / Can't go buttons for one child; pressing the chosen answer again clears it. */
export function RsvpButtons({ practiceId, kid, status }: { practiceId: string; kid: Kid; status?: string }) {
  return (
    <div className="rsvp" role="group" aria-label={`Is ${kid.name} coming?`}>
      <ActionForm action={setRsvp.bind(null, practiceId, kid.id, "yes")} success={status === "yes" ? "Reply cleared" : `${kid.name} is going`}>
        <SubmitButton className={`rsvp-yes ${status === "yes" ? "on" : ""}`} pending="…"><Icon name="check" size={14} /> Going</SubmitButton>
      </ActionForm>
      <ActionForm action={setRsvp.bind(null, practiceId, kid.id, "no")} success={status === "no" ? "Reply cleared" : `Coach knows ${kid.name} can't come`}>
        <SubmitButton className={`rsvp-no ${status === "no" ? "on" : ""}`} pending="…">Can&apos;t go</SubmitButton>
      </ActionForm>
    </div>
  );
}

/** Replies, carpool and directions for one practice. Families act; coaches see the summary. */
export default function FamilyPanel({ practiceId, location, kids, rsvps, rides, coach }: {
  practiceId: string; location: string; kids: Kid[];
  rsvps: { playerId: string; status: string }[];
  rides: RideV[];
  coach?: { going: string[]; out: string[]; noReply: string[] };
}) {
  const status = (id: string) => rsvps.find((r) => r.playerId === id)?.status;
  const offers = rides.filter((r) => r.kind === "offer"), asks = rides.filter((r) => r.kind === "ask");
  const family = kids.length > 0;
  return (
    <section className="card family no-print" id="carpool">
      <div className="family-top">
        <div>
          <h2>Getting there</h2>
          <div className="muted small">{location || "Location to be announced"}</div>
        </div>
        {location && <a className="btn secondary sm" href={mapsLink(location)} target="_blank" rel="noreferrer"><Icon name="pin" size={14} /> Directions</a>}
      </div>

      {family && kids.map((k) => (
        <div key={k.id} className="family-kid">
          <b>{k.name}</b>
          <RsvpButtons practiceId={practiceId} kid={k} status={status(k.id)} />
        </div>
      ))}

      {coach && (
        <div className="rsvp-sum">
          <div><span className="dot yes" /> Going <b>{coach.going.length}</b>{coach.going.length > 0 && <span className="muted small"> {coach.going.join(", ")}</span>}</div>
          <div><span className="dot no" /> Can&apos;t go <b>{coach.out.length}</b>{coach.out.length > 0 && <span className="muted small"> {coach.out.join(", ")}</span>}</div>
          <div><span className="dot none" /> No reply <b>{coach.noReply.length}</b>{coach.noReply.length > 0 && <span className="muted small"> {coach.noReply.join(", ")}</span>}</div>
        </div>
      )}

      <h3 className="family-h">Carpool</h3>
      {offers.length === 0 && asks.length === 0 && <p className="muted small">No rides yet. Offer free seats or ask for a ride for your child.</p>}
      <ul className="rides">
        {offers.map((r) => {
          const left = r.seats - r.riders.length;
          return (
            <li key={r.id} className="ride">
              <div className="ride-main">
                <span className="ride-icon" aria-hidden="true"><Icon name="users" size={16} /></span>
                <div>
                  <b>{r.userName} drives</b>{r.from && <> from {r.from}</>}
                  <div className="muted small">
                    {left > 0 ? `${left} of ${r.seats} seats free` : "Car full"}
                    {r.riders.length > 0 && ` · with ${r.riders.map((x) => x.name).join(", ")}`}
                    {r.contact && ` · ${r.contact}`}
                  </div>
                </div>
              </div>
              <div className="row">
                {kids.map((k) => r.riders.some((x) => x.playerId === k.id) ? (
                  <ActionForm key={k.id} action={leaveRide.bind(null, r.id, k.id)} success={`${k.name} left the car`}>
                    <SubmitButton className="ghost sm">Take {k.name} out</SubmitButton>
                  </ActionForm>
                ) : left > 0 && (
                  <ActionForm key={k.id} action={joinRide.bind(null, r.id, k.id)} success={`${k.name} rides with ${r.userName}`}>
                    <SubmitButton className="secondary sm">Add {k.name}</SubmitButton>
                  </ActionForm>
                ))}
                {r.mine && (
                  <ActionForm action={cancelRide.bind(null, r.id)} success="Ride removed">
                    <SubmitButton className="ghost sm danger-text">Cancel ride</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </li>
          );
        })}
        {asks.map((r) => (
          <li key={r.id} className="ride ask">
            <div className="ride-main">
              <span className="ride-icon" aria-hidden="true"><Icon name="pin" size={16} /></span>
              <div>
                <b>{r.riders[0]?.name} needs a ride</b>{r.from && <> from {r.from}</>}
                <div className="muted small">Asked by {r.userName}{r.contact && ` · ${r.contact}`}</div>
              </div>
            </div>
            {r.mine && (
              <ActionForm action={cancelRide.bind(null, r.id)} success="Request removed">
                <SubmitButton className="ghost sm danger-text">Remove</SubmitButton>
              </ActionForm>
            )}
          </li>
        ))}
      </ul>

      {family && (
        <div className="ride-forms">
          <details>
            <summary className="btn secondary sm">Offer seats</summary>
            <ActionForm action={offerRide.bind(null, practiceId)} success="Ride offered" resetOnSuccess className="ride-form">
              <label className="fld"><span>Free seats</span>
                <select name="seats" defaultValue="2">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select>
              </label>
              <label className="fld"><span>Leaving from</span><input name="from" placeholder="e.g. Vake, 16:30" maxLength={80} /></label>
              <label className="fld"><span>Phone (optional)</span><input name="contact" type="tel" maxLength={40} /></label>
              <SubmitButton>Offer seats</SubmitButton>
            </ActionForm>
          </details>
          <details>
            <summary className="btn secondary sm">Ask for a ride</summary>
            <ActionForm action={askRide.bind(null, practiceId)} success="Ride requested" resetOnSuccess className="ride-form">
              {kids.length > 1 ? (
                <label className="fld"><span>For</span>
                  <select name="playerId">{kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>
                </label>
              ) : <input type="hidden" name="playerId" value={kids[0].id} />}
              <label className="fld"><span>Pick up at</span><input name="from" placeholder="e.g. School 33" maxLength={80} /></label>
              <label className="fld"><span>Phone (optional)</span><input name="contact" type="tel" maxLength={40} /></label>
              <SubmitButton>Ask for a ride</SubmitButton>
            </ActionForm>
          </details>
        </div>
      )}
    </section>
  );
}

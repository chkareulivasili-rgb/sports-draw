import { SPORTS } from "@/lib/sports";

/** Checkboxes for the sports a user works with. Submits as repeated "sports" fields. */
export default function SportPicker({ selected = [] }: { selected?: string[] }) {
  return (
    <fieldset className="sport-picker">
      <legend>Your sports <span className="muted small">(pick one or more)</span></legend>
      <div className="sp-grid">
        {SPORTS.map((s) => (
          <label key={s.key} className="sp-opt" style={{ ["--sp" as string]: s.accent }}>
            <input type="checkbox" name="sports" value={s.key} defaultChecked={selected.includes(s.key)} />
            <span>{s.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

import { SPORTS } from "@/lib/sports";
import { H, W } from "./diagram-types";
import { fieldFor } from "./fields";

/** Sport tiles, each showing its own court. Submits as repeated "sports" fields. */
export default function SportPicker({ selected = [] }: { selected?: string[] }) {
  return (
    <fieldset className="sport-picker">
      <legend>Your sports <span>Pick one or more</span></legend>
      <div className="sp-grid">
        {SPORTS.map((s) => (
          <label key={s.key} className="sp-opt">
            <input type="checkbox" name="sports" value={s.key} defaultChecked={selected.includes(s.key)} />
            <svg viewBox={`0 0 ${W} ${H}`} className="sp-thumb" aria-hidden="true">{fieldFor(s.field).draw()}</svg>
            <span className="sp-name">{s.name}</span>
            <svg className="sp-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

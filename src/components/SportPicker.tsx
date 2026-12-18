import { SPORTS } from "@/lib/sports";
import { H, W } from "./diagram-types";
import { fieldFor } from "./fields";

/** Sport tiles, each showing its own court. Submits as repeated "sports" fields. */
export default function SportPicker({ selected = [], step }: { selected?: string[]; step?: number }) {
  return (
    <fieldset className="sport-picker">
      <legend>
        <b>{step && <i className="su-num">{step}</i>}Your sports</b>
        <span>Pick one or more</span>
      </legend>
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

/**
 * Big courts of the sports ticked in the sign-up form, shown beside it.
 * Pure CSS: each court appears when its checkbox in the same .signup page is checked.
 */
export function SportPreview() {
  const css = SPORTS.map((s) => `.signup:has(input[value="${s.key}"]:checked) .pv[data-k="${s.key}"]{display:flex}`).join("");
  return (
    <div className="su-preview" aria-hidden="true">
      <style>{css}</style>
      <div className="pv-head">Your board</div>
      <div className="pv-grid">
        {SPORTS.map((s) => (
          <div key={s.key} className="pv" data-k={s.key}>
            <svg viewBox={`0 0 ${W} ${H}`}>{fieldFor(s.field).draw()}</svg>
            <span>{s.name}</span>
          </div>
        ))}
        <div className="pv-empty"><span>Pick a sport and its court appears here</span></div>
      </div>
    </div>
  );
}

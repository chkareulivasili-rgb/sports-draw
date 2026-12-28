import Link from "next/link";
import { valueAt, type Doc, type Field, type Option } from "@/lib/admin-fields";
import { fmtDate } from "@/lib/dates";

const time = (d: Date) => `${fmtDate(d)}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
export const stamp = (d?: Date | null) => (d ? time(d) : "Never");

/** One stored value, for tables (short) and the record page. */
export function Value({ field: f, row, names, short = false }: { field: Field; row: Doc; names: Map<string, string>; short?: boolean }) {
  if (f.kind === "secret") return <span className="muted">Hidden</span>;
  const v = valueAt(row, f.path) ?? (f.kind === "boolean" ? f.def : undefined);
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return <span className="muted">–</span>;
  if (f.kind === "boolean") return <>{v ? "Yes" : "No"}</>;
  if (f.kind === "day") return <>{fmtDate(v)}</>;
  if (f.kind === "date") return <>{time(v)}</>;
  if (f.kind === "json") return short ? <>{v.length} items</> : <pre className="admin-json">{JSON.stringify(v, null, 2)}</pre>;
  if (f.ref) {
    const ids = [v].flat().map(String);
    const shown = short ? ids.slice(0, 3) : ids;
    return (
      <>
        {shown.map((id, i) => <span key={id}>{i > 0 && ", "}<Link href={`/admin/${f.ref}/${id}`}>{names.get(id) ?? "Deleted record"}</Link></span>)}
        {ids.length > shown.length && <span className="muted"> +{ids.length - shown.length} more</span>}
      </>
    );
  }
  const text = Array.isArray(v) ? v.map((x) => f.options?.find((o) => o.value === x)?.label ?? x).join(", ") : String(v);
  return <span className={short ? "admin-cell" : "admin-text"} title={short ? text : undefined}>{text}</span>;
}

/** Form control for one field. `value` is the text from toInput. */
export function FieldInput({ field: f, value, options, isNew }: { field: Field; value: string; options?: Option[]; isNew: boolean }) {
  const name = f.path;
  if (f.kind === "boolean") return <label className="check"><input type="checkbox" name={name} defaultChecked={value === "on"} /><span>{f.label}</span></label>;
  if (f.kind === "many" && options) {
    const on = value.split("\n").filter(Boolean);
    // A link to a deleted record stays visible, so saving other fields does not silently drop it.
    const all = [...options, ...on.filter((id) => !options.some((o) => o.value === id)).map((id) => ({ value: id, label: `Deleted record (${id})` }))];
    return (
      <fieldset className="plain admin-many">
        <legend className="fld">{f.label}</legend>
        {all.length === 0 && <span className="muted small">Nothing to choose from yet</span>}
        {all.map((o) => <label key={o.value} className="check small"><input type="checkbox" name={name} value={o.value} defaultChecked={on.includes(o.value)} /><span>{o.label}</span></label>)}
      </fieldset>
    );
  }
  const required = f.required && (f.kind !== "secret" || isNew);
  const hint = f.kind === "secret" ? (isNew ? "" : "leave empty to keep the current one")
    : f.kind === "many" ? "one id per line" : f.kind === "list" ? "one per line" : f.kind === "json" ? "JSON list"
    : f.ref && !options ? "record id" : f.format?.hint ?? "";
  const known = !value || options?.some((o) => o.value === value);
  return (
    <label className={`fld${f.kind === "json" ? " admin-wide" : ""}`}>
      <span>{f.label}{required && " *"}{hint && <span className="admin-hint"> ({hint})</span>}</span>
      {f.kind === "one" && options ? (
        <select name={name} defaultValue={value} required={required}>
          <option value="">{required ? "Choose…" : "None"}</option>
          {!known && <option value={value}>{f.ref ? `Deleted record (${value})` : value}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.kind === "many" || f.kind === "list" || f.kind === "json" ? (
        <textarea name={name} defaultValue={value} rows={f.kind === "json" ? 10 : 3} spellCheck={false} className={f.kind === "json" ? "admin-json" : undefined} />
      ) : (
        <input
          name={name} defaultValue={value} required={required}
          type={f.kind === "number" ? "number" : f.kind === "date" ? "datetime-local" : f.kind === "day" ? "date" : f.kind === "secret" ? "password" : "text"}
          step={f.kind === "number" ? "any" : undefined}
          autoComplete={f.kind === "secret" ? "new-password" : "off"}
        />
      )}
    </label>
  );
}

function DateRange({ name, label, get }: { name: string; label: string; get: (k: string) => string }) {
  return (
    <>
      <label className="fld"><span>{label} from</span><input type="date" name={`${name}.from`} defaultValue={get(`${name}.from`)} /></label>
      <label className="fld"><span>{label} to</span><input type="date" name={`${name}.to`} defaultValue={get(`${name}.to`)} /></label>
    </>
  );
}

/** Filter controls for a table's columns. */
export function FilterInputs({ fields, options, get }: { fields: Field[]; options: Record<string, Option[] | undefined>; get: (k: string) => string }) {
  return (
    <>
      <label className="fld"><span>Search all text, or an id</span><input type="search" name="q" defaultValue={get("q")} /></label>
      {fields.map((f) => {
        if (f.kind === "date" || f.kind === "day") return <DateRange key={f.path} name={f.path} label={f.label} get={get} />;
        const choices = f.kind === "boolean" ? [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }] : options[f.path];
        return (
          <label key={f.path} className="fld">
            <span>{f.label}{f.ref && !choices && " (record id)"}</span>
            {choices ? (
              <select name={f.path} defaultValue={get(f.path)}>
                <option value="">Any</option>
                {choices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : <input name={f.path} type={f.kind === "number" ? "number" : "text"} step="any" defaultValue={get(f.path)} />}
          </label>
        );
      })}
      <DateRange name="added" label="Added" get={get} />
    </>
  );
}

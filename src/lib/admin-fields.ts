import type { Schema, SchemaType } from "mongoose";

/* Turns a Mongoose schema into admin form fields, and form or filter text into database values. No database access here. */

export type Doc = Record<string, any>;
export type Option = { value: string; label: string };
export type Field = {
  path: string;
  label: string;
  kind: "text" | "number" | "boolean" | "date" | "day" | "one" | "many" | "list" | "json" | "secret";
  required: boolean;
  def?: unknown;
  ref?: string; // collection this id points to
  options?: Option[]; // fixed choices; for `ref` they are loaded (lib/admin.ts)
  format?: { re: RegExp; hint: string };
};

export const isId = (s: string) => /^[0-9a-f]{24}$/i.test(s);

// Kept by the app itself: shown on the record page, never edited by hand.
const AUTOMATIC = ["_id", "__v", "createdAt", "updatedAt", "tokenVersion", "photo", "photoUploads"];
// Never read from the database for the panel. The form can only set a new value.
const SECRET = ["passwordHash", "calToken", "shareToken", "keys.p256dh", "keys.auth"];
// Stored as local midnight (see src/instrumentation.ts), so a time of day must not get in.
const DAYS = ["date", "birthDate", "startDate"];
const REFS: Record<string, string> = {
  academyId: "academies", organizerAcademyId: "academies", teamId: "teams", teamIds: "teams", playerId: "players",
  userId: "users", parentUserIds: "users", coachIds: "users", createdBy: "users", by: "users",
};
const HM = { re: /^([01]\d|2[0-3]):[0-5]\d$/, hint: "HH:MM, for example 17:00" };
const FORMATS: Record<string, Field["format"]> = {
  startTime: HM, endTime: HM,
  weekStart: { re: /^\d{4}-\d{2}-\d{2}$/, hint: "the Monday as YYYY-MM-DD" },
  month: { re: /^\d{4}-(0[1-9]|1[0-2])$/, hint: "YYYY-MM" },
  email: { re: /^[^\s@]+@[^\s@]+$/, hint: "name@example.com" },
  // The server posts alarms to this address: the same services as in actions/alarms.ts.
  endpoint: { re: /^https:\/\/([\w-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//, hint: "an address of a browser push service" },
};

const LABELS: Record<string, string> = { passwordHash: "Password", coachIds: "Coaches", googleId: "Google id" };

function label(path: string) {
  if (LABELS[path]) return LABELS[path];
  const words = path.replace(/Ids$/, "s").replace(/Id$/, "").replace(/\./g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}

function kindOf(path: string, t: SchemaType & { embeddedSchemaType?: SchemaType; caster?: SchemaType; $isMongooseDocumentArray?: boolean; enumValues?: string[] }): Field["kind"] {
  if (SECRET.includes(path)) return "secret";
  if (t.instance === "Array") {
    const item = t.$isMongooseDocumentArray ? null : (t.embeddedSchemaType ?? t.caster)?.instance;
    return item === "ObjectId" ? "many" : item === "String" ? "list" : "json";
  }
  if (t.instance === "Date") return DAYS.includes(path) ? "day" : "date";
  if (t.instance === "Number") return "number";
  if (t.instance === "Boolean") return "boolean";
  return t.instance === "ObjectId" || t.enumValues?.length ? "one" : "text";
}

export function schemaFields(schema: Schema): Field[] {
  return Object.entries(schema.paths).filter(([path]) => !AUTOMATIC.includes(path)).map(([path, t]) => {
    const type = t as SchemaType & { enumValues?: string[] };
    return {
      path, label: label(path), kind: kindOf(path, type), required: !!type.isRequired,
      // A computed default (Date.now) is filled in by Mongoose when the record is created.
      def: typeof type.options.default === "function" ? undefined : type.options.default,
      ref: REFS[path], options: type.enumValues?.length ? type.enumValues.map((v) => ({ value: v, label: v })) : undefined,
      format: type.instance === "String" ? FORMATS[path] : undefined,
    };
  });
}

export const valueAt = (doc: Doc, path: string) => path.split(".").reduce<any>((o, k) => o?.[k], doc);

/** A stored value as the text its form control holds. */
export function toInput(f: Field, v: any): string {
  if (f.kind === "boolean") return v ? "on" : "off";
  if (f.kind === "secret" || v === null || v === undefined) return "";
  if (f.kind === "json") return JSON.stringify(v, null, 2);
  if (f.kind === "many") return v.map(String).sort().join("\n");
  if (f.kind === "list") return v.join("\n");
  if (f.kind === "date" || f.kind === "day") {
    const local = new Date(+v - v.getTimezoneOffset() * 60_000).toISOString();
    return local.slice(0, f.kind === "day" ? 10 : 16);
  }
  return String(v);
}

/** The submitted text of one control, in the same form as toInput. */
export function readInput(f: Field, form: FormData): string {
  if (f.kind === "boolean") return form.get(f.path) ? "on" : "off";
  const raw = form.getAll(f.path).map(String).join("\n").replace(/\r\n/g, "\n").trim();
  return f.kind === "many" ? raw.split(/\s+/).filter(Boolean).sort().join("\n") : raw;
}

/** The database value for submitted text. Throws a readable message when the text is not valid. */
export function parseInput(f: Field, raw: string): unknown {
  const bad = (why: string) => new Error(`${f.label}: ${why}`);
  if (f.kind === "boolean") return raw === "on";
  if (f.kind === "many" || f.kind === "list") {
    const items = raw.split("\n").map((s) => s.trim()).filter(Boolean);
    if (f.kind === "many" && !items.every(isId)) throw bad("one of the ids is not valid");
    return items;
  }
  if (f.kind === "json") {
    let v: unknown;
    try { v = JSON.parse(raw || "[]"); } catch { throw bad("this is not valid JSON"); }
    if (!Array.isArray(v)) throw bad("must be a JSON list, starting with [ and ending with ]");
    return v;
  }
  if (!raw) {
    if (f.required) throw bad("is required");
    return f.def === "" ? "" : undefined;
  }
  if (f.kind === "number") {
    if (!Number.isFinite(Number(raw))) throw bad("must be a number");
    return Number(raw);
  }
  if (f.kind === "date" || f.kind === "day") {
    const d = new Date(f.kind === "day" ? `${raw}T00:00` : raw);
    if (isNaN(+d)) throw bad("is not a valid date");
    return d;
  }
  if (f.ref && !isId(raw)) throw bad("is not a valid id");
  if (f.format && !f.format.re.test(raw)) throw bad(`must be ${f.format.hint}`);
  return raw;
}

const dayStart = (s: string, plus = 0) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00`);
  d.setDate(d.getDate() + plus);
  return isNaN(+d) ? null : d;
};
const range = (from: Date | null, to: Date | null) => ({ ...(from && { $gte: from }), ...(to && { $lt: to }) });
/** Smallest id made at this moment: every record's id holds its creation time. */
export const idAt = (d: Date) => Math.max(0, Math.floor(+d / 1000)).toString(16).padStart(8, "0") + "0".repeat(16);

/** MongoDB filter for the filter bar: q, added.from/to, and one entry per field (dates use .from and .to). */
export function buildFilter(fields: Field[], get: (key: string) => string): Doc {
  const and: Doc[] = [];
  const has = (s: string) => ({ $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
  const q = get("q");
  if (q) and.push(isId(q) ? { _id: q } : { $or: fields.filter((f) => f.kind === "text" || f.kind === "list").map((f) => ({ [f.path]: has(q) })) });
  const from = dayStart(get("added.from")), to = dayStart(get("added.to"), 1);
  if (from || to) and.push({ _id: { ...(from && { $gte: idAt(from) }), ...(to && { $lt: idAt(to) }) } });
  for (const f of fields) {
    if (f.kind === "secret" || f.kind === "json") continue;
    if (f.kind === "date" || f.kind === "day") {
      const r = range(dayStart(get(`${f.path}.from`)), dayStart(get(`${f.path}.to`), 1));
      if (Object.keys(r).length) and.push({ [f.path]: r });
      continue;
    }
    const v = get(f.path);
    if (!v) continue;
    if (f.kind === "boolean") {
      // Older records may lack the field: they count as its default.
      const yes = v === "yes";
      and.push({ [f.path]: yes === !!f.def ? { $ne: !yes } : yes });
    } else if (f.kind === "number") {
      if (Number.isFinite(Number(v))) and.push({ [f.path]: Number(v) });
    } else if (f.ref) {
      if (isId(v)) and.push({ [f.path]: v });
    } else and.push({ [f.path]: f.options ? v : has(v) });
  }
  return and.length ? { $and: and } : {};
}

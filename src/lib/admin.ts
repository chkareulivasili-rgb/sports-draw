import "server-only";
import type { Model } from "mongoose";
import { idAt, isId, schemaFields, valueAt, type Doc, type Field, type Option } from "./admin-fields";
import {
  Academy, Drill, Membership, MonthlyPlan, Player, Practice, PushSub, Reminder, Ride, Rsvp, Team, Tournament, User, WeeklyPlan, YearlyProgram,
} from "./models";
import { ymd } from "./dates";
import { SPORTS } from "./sports";

export type Collection = {
  slug: string; // the MongoDB collection name
  label: string;
  one: string;
  model: Model<Doc>;
  title: (d: Doc) => string;
  columns: string[]; // table columns, each with its filter
  alsoDeletes?: string;
};

const col = (model: unknown, label: string, one: string, columns: string[], title: (d: Doc) => string, alsoDeletes?: string): Collection =>
  ({ slug: (model as Model<Doc>).collection.collectionName, label, one, model: model as Model<Doc>, title, columns, alsoDeletes });

export const COLLECTIONS: Collection[] = [
  col(User, "Users", "user", ["name", "email", "role", "sports", "emailVerifiedAt", "emailAlarms"], (d) => `${d.name} · ${d.email}`, "Their academy membership and push devices are deleted too."),
  col(Academy, "Academies", "academy", ["name", "slug", "createdBy", "pendingCoachEmails"], (d) => d.name),
  col(Membership, "Memberships", "membership", ["userId", "academyId", "role"], (d) => `Membership (${d.role})`),
  col(Team, "Teams", "team", ["name", "academyId", "sport", "season", "coachIds"], (d) => d.name),
  col(Player, "Players", "player", ["firstName", "lastName", "birthDate", "email", "academyId", "teamIds", "userId", "parentUserIds"], (d) => `${d.firstName} ${d.lastName}`),
  col(Practice, "Practices", "practice", ["teamId", "date", "startTime", "endTime", "location"], (d) => `Practice ${ymd(d.date)} ${d.startTime}`, "Replies and carpool rides for it are deleted too."),
  col(Drill, "Drills", "drill", ["title", "description", "tags", "academyId", "createdBy"], (d) => d.title),
  col(WeeklyPlan, "Weekly plans", "weekly plan", ["teamId", "weekStart", "publishedAt"], (d) => `Week of ${d.weekStart}`),
  col(MonthlyPlan, "Monthly plans", "monthly plan", ["teamId", "month", "focus", "publishedAt"], (d) => `Plan for ${d.month}`),
  col(YearlyProgram, "Yearly programs", "yearly program", ["teamId", "season"], (d) => `Season ${d.season}`),
  col(Tournament, "Tournaments", "tournament", ["name", "sport", "status", "startDate", "groupCount", "organizerAcademyId", "createdBy", "teamIds"], (d) => d.name),
  col(Rsvp, "Replies (going / can't go)", "reply", ["event", "playerId", "status", "by"], (d) => `Reply "${d.status}"`),
  col(Ride, "Carpool rides", "ride", ["event", "kind", "userId", "userName", "from", "seats"], (d) => `Ride (${d.kind})`),
  col(PushSub, "Push devices", "push device", ["userId", "endpoint"], () => "Push device"),
  col(Reminder, "Sent alarms", "sent alarm", ["key", "sentAt"], (d) => d.key),
];

export const collection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug);
export const titleOf = (c: Collection, d: Doc) => c.title(d) || String(d._id);
export const deleteMessage = (c: Collection, d: Doc) =>
  `Delete ${c.one} "${titleOf(c, d)}"? This cannot be undone. ${c.alsoDeletes ?? "Records linked to it stay."}`;

export function fieldsOf(c: Collection): Field[] {
  const sports = SPORTS.map((s) => ({ value: s.name, label: s.name }));
  return schemaFields(c.model.schema).map((f) => {
    if (f.path === "sport") return { ...f, kind: "one", options: sports };
    if (f.path === "sports") return { ...f, kind: "many", options: SPORTS.map((s) => ({ value: s.key, label: s.name })) };
    if (c.model.modelName === "User" && f.path === "role") return { ...f, label: "System role" };
    return f;
  });
}

/** Query projection that leaves secrets in the database. */
export const noSecrets = (c: Collection) => fieldsOf(c).filter((f) => f.kind === "secret").map((f) => `-${f.path}`).join(" ");

const MAX_OPTIONS = 200;
/** Choices per field. A collection with more than 200 records gives none, and the control takes an id instead. */
export async function loadOptions(fields: Field[]): Promise<Record<string, Option[] | undefined>> {
  const refs = [...new Set(fields.flatMap((f) => f.ref ?? []))];
  const lists = new Map(await Promise.all(refs.map(async (slug) => {
    const c = collection(slug)!;
    const rows = await c.model.find({}, noSecrets(c)).limit(MAX_OPTIONS + 1).lean<Doc[]>();
    const options = rows.map((d) => ({ value: String(d._id), label: titleOf(c, d) })).sort((a, b) => a.label.localeCompare(b.label));
    return [slug, rows.length > MAX_OPTIONS ? undefined : options] as const;
  })));
  return Object.fromEntries(fields.map((f) => [f.path, f.ref ? lists.get(f.ref) : f.options]));
}

/** Names of all records these rows point to, by id. */
export async function loadNames(fields: Field[], rows: Doc[]) {
  const ids = new Map<string, Set<string>>();
  for (const f of fields) if (f.ref) for (const row of rows) for (const v of [valueAt(row, f.path)].flat()) if (v) ids.set(f.ref, (ids.get(f.ref) ?? new Set()).add(String(v)));
  const found = await Promise.all([...ids].map(async ([slug, set]) => {
    const c = collection(slug)!;
    return (await c.model.find({ _id: { $in: [...set] } }, noSecrets(c)).lean<Doc[]>()).map((d) => [String(d._id), titleOf(c, d)] as const);
  }));
  return new Map(found.flat());
}

export async function allExist(slug: string, ids: string[]) {
  const unique = [...new Set(ids)];
  return unique.every(isId) && (await collection(slug)!.model.countDocuments({ _id: { $in: unique } })) === unique.length;
}

/** How many records in each collection point to this one. */
export async function linksTo(slug: string, id: string) {
  const all = await Promise.all(COLLECTIONS.flatMap((c) => fieldsOf(c).filter((f) => f.ref === slug).map(async (f) => (
    { slug: c.slug, label: c.label, path: f.path, field: f.label, n: await c.model.countDocuments({ [f.path]: id }) }
  ))));
  return all.filter((l) => l.n > 0);
}

export async function collectionStats() {
  const since = (days: number) => ({ _id: { $gte: idAt(new Date(Date.now() - days * 86_400_000)) } });
  return Promise.all(COLLECTIONS.map(async (c) => {
    const [total, week, month, last, storage] = await Promise.all([
      c.model.countDocuments(),
      c.model.countDocuments(since(7)),
      c.model.countDocuments(since(30)),
      c.model.findOne({}, { _id: 1 }).sort({ _id: -1 }).lean<Doc>(),
      // Fails for a collection that does not exist yet, or a database user without this right.
      c.model.collection.aggregate([{ $collStats: { storageStats: {} } }]).next().then((s) => s?.storageStats as Doc, () => null),
    ]);
    return {
      slug: c.slug, label: c.label, total, week, month,
      last: last ? (last._id.getTimestamp() as Date) : null,
      size: storage ? Number(storage.size) : null,
      indexes: storage ? Number(storage.totalIndexSize) : null,
    };
  }));
}

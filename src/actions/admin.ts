"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { allExist, collection, fieldsOf } from "@/lib/admin";
import { isId, parseInput, readInput, type Doc } from "@/lib/admin-fields";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { deletePhoto } from "@/lib/cloudinary";
import { practiceEvent } from "@/lib/events";
import { Membership, PushSub, Ride, Rsvp } from "@/lib/models";

/**
 * Creates a record (id null) or changes one. `before` holds the form's text when the page was opened:
 * only fields that differ are written, so a stale page cannot undo someone else's change to another field.
 */
export async function saveRecord(slug: string, id: string | null, before: Record<string, string> | null, form: FormData) {
  const me = await requireAdmin();
  const c = collection(slug);
  if (!c) return { error: "this collection does not exist" };
  const doc = id === null ? new c.model() : isId(id) ? await c.model.findById(id) : null;
  if (!doc) return { error: "this record no longer exists" };
  const fields = fieldsOf(c);
  try {
    for (const f of fields) {
      const raw = readInput(f, form);
      // An empty field keeps the stored secret on edit, and gets the schema's default on create.
      if (f.kind === "secret" || !before ? !raw : raw === before[f.path]) continue;
      // "many" also holds sport keys, which are not ids.
      let value = f.kind === "many" && !f.ref ? raw.split("\n").filter(Boolean) : parseInput(f, raw);
      if (f.options && ![value].flat().every((v) => v === undefined || f.options!.some((o) => o.value === v))) return { error: `${f.label}: pick one from the list` };
      if (f.ref && value && !(await allExist(f.ref, [value].flat() as string[]))) return { error: `${f.label}: the chosen record no longer exists` };
      if (c.slug === "users" && f.path === "role" && id === me.id) return { error: "you cannot change your own system role. Ask another admin" };
      if (f.path === "passwordHash") {
        if (raw.length < 8) return { error: "the password must be at least 8 characters" };
        value = await hashPassword(raw);
        doc.set("tokenVersion", (doc.get("tokenVersion") ?? 0) + 1); // signs the user out everywhere
      }
      doc.set(f.path, value);
    }
    await doc.save({ validateModifiedOnly: id !== null });
  } catch (e) {
    const err = e as Error & { code?: number; keyPattern?: Doc; errors?: Record<string, { kind?: string; message: string }> };
    const name = (path: string) => fields.find((f) => f.path === path)?.label ?? path;
    if (err.code === 11000) return { error: `another record already has this ${Object.keys(err.keyPattern ?? {}).map(name).join(" + ").toLowerCase()}` };
    if (err.errors) return { error: Object.entries(err.errors).map(([p, x]) => (x.kind === "required" ? `${name(p)} is required` : x.message)).join(". ") };
    if (err.constructor === Error) return { error: err.message }; // from parseInput
    throw e;
  }
  revalidatePath("/", "layout");
  return { goTo: `/admin/${slug}/${doc._id}` };
}

export async function deleteRecord(slug: string, id: string, backToList: boolean) {
  const me = await requireAdmin();
  const c = collection(slug);
  if (!c || !isId(id)) throw new Error("Not found");
  if (slug === "users" && id === me.id) throw new Error("You cannot delete your own account here");
  const gone = await c.model.findByIdAndDelete(id).lean<Doc>();
  if (gone) {
    if (slug === "users") await Promise.all([Membership.deleteMany({ userId: id }), PushSub.deleteMany({ userId: id })]);
    if (slug === "practices") await Promise.all([Rsvp.deleteMany({ event: practiceEvent(id) }), Ride.deleteMany({ event: practiceEvent(id) })]);
    if (gone.photo) after(() => deletePhoto(gone.photo).catch((e) => console.error("photo not deleted", gone.photo, e)));
  }
  revalidatePath("/", "layout");
  if (backToList) redirect(`/admin/${slug}`);
}

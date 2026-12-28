import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRecord, saveRecord } from "@/actions/admin";
import { FieldInput, stamp, Value } from "@/components/AdminFields";
import Avatar from "@/components/Avatar";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { collection, deleteMessage, fieldsOf, linksTo, loadNames, loadOptions, noSecrets, titleOf } from "@/lib/admin";
import { isId, toInput, valueAt, type Doc } from "@/lib/admin-fields";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin – Sports Draw" };

/** One record: /new creates it, ?edit=1 edits it, otherwise it is shown. */
export default async function RecordPage({ params, searchParams }: {
  params: Promise<{ collection: string; id: string }>; searchParams: Promise<{ edit?: string }>;
}) {
  const me = await requireAdmin();
  const { collection: slug, id } = await params;
  const c = collection(slug);
  const isNew = id === "new";
  if (!c || (!isNew && !isId(id))) notFound();
  const row = isNew ? null : await c.model.findById(id, noSecrets(c)).lean<Doc>();
  if (!isNew && !row) notFound();
  const fields = fieldsOf(c);
  const editing = isNew || !!(await searchParams).edit;
  const title = row ? titleOf(c, row) : `New ${c.one}`;
  const head = (
    <div>
      <div className="small"><Link href="/admin">Admin</Link> / <Link href={`/admin/${slug}`}>{c.label}</Link></div>
      <h1>{row && editing ? `Edit ${title}` : title}</h1>
    </div>
  );

  if (editing) {
    const options = await loadOptions(fields);
    const text = Object.fromEntries(fields.map((f) => [f.path, toInput(f, (row ? valueAt(row, f.path) : undefined) ?? f.def)]));
    return (
      <>
        <div className="page-head">{head}</div>
        <ActionForm key={id} action={saveRecord.bind(null, slug, row ? id : null, row ? text : null)} success={isNew ? `Added the ${c.one}` : "Changes saved"} guard className="card">
          <div className="admin-form">
            {fields.map((f) => <FieldInput key={f.path} field={f} value={text[f.path]} options={options[f.path]} isNew={isNew} />)}
          </div>
          <div className="row admin-actions">
            <SubmitButton>{isNew ? `Add ${c.one}` : "Save changes"}</SubmitButton>
            <Link href={isNew ? `/admin/${slug}` : `/admin/${slug}/${id}`} className="btn ghost">Cancel</Link>
          </div>
        </ActionForm>
      </>
    );
  }

  const [names, links] = await Promise.all([loadNames(fields, [row!]), linksTo(slug, id)]);
  return (
    <>
      <div className="page-head">
        {head}
        <Link href={`/admin/${slug}/${id}?edit=1`} className="btn">Edit</Link>
      </div>
      <dl className="card admin-view">
        {row!.photo && <div><dt>Photo</dt><dd><Avatar photo={row!.photo} name={title} logo={slug === "academies"} /></dd></div>}
        {fields.map((f) => <div key={f.path}><dt>{f.label}</dt><dd><Value field={f} row={row!} names={names} /></dd></div>)}
        <div><dt>Added</dt><dd>{stamp(row!._id.getTimestamp())}</dd></div>
        {row!.updatedAt && <div><dt>Last changed</dt><dd>{stamp(row!.updatedAt)}</dd></div>}
        <div><dt>Id</dt><dd><code>{id}</code></dd></div>
      </dl>
      {links.length > 0 && (
        <section className="card section">
          <h2>Linked records</h2>
          <ul>{links.map((l) => <li key={l.slug + l.path}><Link href={`/admin/${l.slug}?${l.path}=${id}`}>{l.label}</Link> <span className="muted">({l.field.toLowerCase()}): {l.n}</span></li>)}</ul>
        </section>
      )}
      {slug === "users" && id === me.id ? <p className="muted small section">This is your own account, so it cannot be deleted here.</p> : (
        <div className="danger-zone">
          <span className="muted small">Deleting cannot be undone. {c.alsoDeletes ?? (links.length ? "The linked records above stay." : "")}</span>
          <form action={deleteRecord.bind(null, slug, id, true)}><ConfirmButton message={deleteMessage(c, row!)}>Delete {c.one}</ConfirmButton></form>
        </div>
      )}
    </>
  );
}

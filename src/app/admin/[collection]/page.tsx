import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRecord } from "@/actions/admin";
import { FilterInputs, stamp, Value } from "@/components/AdminFields";
import { ConfirmButton } from "@/components/forms";
import Icon from "@/components/Icon";
import { COLLECTIONS, collection, deleteMessage, fieldsOf, loadNames, loadOptions, noSecrets, titleOf } from "@/lib/admin";
import { buildFilter, type Doc } from "@/lib/admin-fields";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin – Sports Draw" };
const PER_PAGE = 25;

export default async function CollectionPage({ params, searchParams }: {
  params: Promise<{ collection: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requireAdmin();
  const c = collection((await params).collection);
  if (!c) notFound();
  const query = await searchParams;
  const get = (k: string) => String([query[k]].flat()[0] ?? "").trim();
  const all = fieldsOf(c);
  const fields = c.columns.map((path) => all.find((f) => f.path === path)!);
  const filter = buildFilter(all, get);
  const total = await c.model.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(get("page"))) || 1));
  const [rows, options] = await Promise.all([
    c.model.find(filter, noSecrets(c)).sort({ _id: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean<Doc[]>(),
    loadOptions(fields),
  ]);
  const names = await loadNames(fields, rows);
  const active = Object.keys(query).filter((k) => k !== "page" && get(k));
  const pageLink = (n: number) => `/admin/${c.slug}?${new URLSearchParams([...active.map((k) => [k, get(k)]), ["page", String(n)]])}`;

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/admin" className="small">Admin</Link>
          <h1>{c.label}</h1>
          <div className="muted">{total.toLocaleString("en-GB")} {active.length ? "match these filters" : "in total"}</div>
        </div>
        <Link href={`/admin/${c.slug}/new`} className="btn"><Icon name="plus" size={16} /> Add {c.one}</Link>
      </div>
      <nav className="row section-gap" aria-label="Collections">
        {COLLECTIONS.map((x) => <Link key={x.slug} href={`/admin/${x.slug}`} className={`chip${x === c ? " on" : ""}`} aria-current={x === c ? "page" : undefined}>{x.label}</Link>)}
      </nav>

      {/* Keyed on the query so the controls match the address after "Clear". */}
      <form key={active.map((k) => k + get(k)).join()} className="card section-gap" aria-label="Filters">
        <div className="admin-filters"><FilterInputs fields={fields} options={options} get={get} /></div>
        <div className="row admin-actions">
          <button type="submit">Apply filters</button>
          {active.length > 0 && <Link href={`/admin/${c.slug}`} className="btn ghost">Clear filters</Link>}
        </div>
      </form>

      <div className="card table-wrap">
        {rows.length === 0 ? <div className="empty">{active.length ? "Nothing matches these filters." : `No ${c.label.toLowerCase()} yet.`}</div> : (
          <table className="table admin-table">
            <thead><tr>{fields.map((f) => <th key={f.path}>{f.label}</th>)}<th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((row) => {
                const id = String(row._id), href = `/admin/${c.slug}/${id}`;
                const what = <span className="sr-only"> {titleOf(c, row)}</span>;
                return (
                  <tr key={id}>
                    {fields.map((f) => <td key={f.path}><Value field={f} row={row} names={names} short /></td>)}
                    <td className="small">{stamp(row._id.getTimestamp())}</td>
                    <td>
                      <div className="row nowrap">
                        <Link href={href} className="btn ghost sm">View{what}</Link>
                        <Link href={`${href}?edit=1`} className="btn secondary sm">Edit{what}</Link>
                        {!(c.slug === "users" && id === me.id) && (
                          <form action={deleteRecord.bind(null, c.slug, id, false)}>
                            <ConfirmButton className="link-danger sm" message={deleteMessage(c, row)}>Delete{what}</ConfirmButton>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <nav className="row admin-actions" aria-label="Pages">
          {page > 1 && <Link href={pageLink(page - 1)} className="btn secondary sm">Previous</Link>}
          <span className="muted small">Page {page} of {pages}</span>
          {page < pages && <Link href={pageLink(page + 1)} className="btn secondary sm">Next</Link>}
        </nav>
      )}
    </>
  );
}

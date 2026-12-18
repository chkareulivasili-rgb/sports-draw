import Link from "next/link";
import { createDrill } from "@/actions/drill";
import { DiagramView } from "@/components/Diagram";
import type { Diagram } from "@/components/diagram-types";
import { requireStaff } from "@/lib/auth";
import { Drill } from "@/lib/models";
import { allowedFields } from "@/lib/sports";

export default async function DrillsPage({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const user = await requireStaff();
  const { q = "", tag = "" } = await searchParams;
  const filter: Record<string, unknown> = { academyId: user.academyId };
  if (tag) filter.tags = tag;
  const fields = allowedFields(user.sports);
  if (fields) filter["diagram.background"] = { $in: fields }; // only drills drawn on the user's sports
  if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [drills, allTags] = await Promise.all([
    Drill.find(filter).sort({ updatedAt: -1 }).lean(),
    Drill.distinct("tags", { academyId: user.academyId }),
  ]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Drill library</h1>
          <div className="muted">Shared by all coaches in your academy.</div>
        </div>
        <form action={createDrill}><button type="submit">+ New drill</button></form>
      </div>
      <form className="toolbar">
        <input type="search" name="q" aria-label="Search drills" defaultValue={q} placeholder="Search drills…" style={{ maxWidth: 280 }} />
        {tag && <input type="hidden" name="tag" value={tag} />}
        <button className="secondary" type="submit">Search</button>
        <span className="sep" />
        <Link href="/drills" className={`chip ${!tag ? "on" : ""}`}>All</Link>
        {(allTags as string[]).sort().map((t) => (
          <Link key={t} href={`/drills?tag=${encodeURIComponent(t)}`} className={`chip ${tag === t ? "on" : ""}`}>#{t}</Link>
        ))}
      </form>
      <div className="practices">
        {drills.map((d) => (
          <Link key={String(d._id)} href={`/drills/${d._id}`} className="practice-card">
            <DiagramView diagram={d.diagram as unknown as Diagram} />
            <div className="pc-body">
              <b>{d.title}</b>
              <div className="muted small">{d.description}</div>
              <div className="row" style={{ marginTop: ".4rem" }}>{d.tags.map((t) => <span key={t} className="chip">#{t}</span>)}</div>
            </div>
          </Link>
        ))}
      </div>
      {drills.length === 0 && <div className="card empty">No drills found.</div>}
    </>
  );
}

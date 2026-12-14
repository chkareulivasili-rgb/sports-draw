import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import DrillEditor from "@/components/DrillEditor";
import type { Diagram } from "@/components/diagram-types";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { Drill } from "@/lib/models";

export default async function DrillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  await dbConnect();
  if (!isValidObjectId(id)) notFound();
  const drill = await Drill.findById(id).lean();
  if (!drill) notFound();
  const canEdit = user.academyId === String(drill.academyId);
  // Parents and players may open drills from a practice; staff of other academies may not.
  if (!canEdit && user.academyId) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="crumbs">{canEdit ? <Link href="/drills">Drill library</Link> : "Drill"} / {drill.title}</div>
          <h1>{canEdit ? "Drawing board" : drill.title}</h1>
          {canEdit && <div className="muted small">Pick a tool, then click or drag on the field. Use Move to drag items.</div>}
        </div>
      </div>
      <DrillEditor
        id={id}
        title={drill.title}
        description={drill.description}
        tags={drill.tags}
        diagram={drill.diagram as unknown as Diagram}
        canEdit={canEdit}
      />
    </>
  );
}

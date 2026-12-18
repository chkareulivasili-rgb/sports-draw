"use server";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { Drill } from "@/lib/models";
import { fieldsOf } from "@/lib/sports";
import type { Diagram } from "@/components/diagram-types";

export async function createDrill() {
  const user = await requireStaff();
  await dbConnect();
  const d = await Drill.create({
    academyId: user.academyId,
    createdBy: user.id,
    title: "New drill",
    diagram: { background: user.sports.length ? fieldsOf(user.sports[0])[0] : "full", elements: [] },
  });
  redirect(`/drills/${d._id}`);
}

export async function saveDrill(
  drillId: string,
  data: { title: string; description: string; tags: string[]; diagram: Diagram },
) {
  if (!isValidObjectId(drillId)) throw new Error("Drill not found");
  const user = await requireStaff();
  await dbConnect();
  const res = await Drill.updateOne(
    { _id: drillId, academyId: user.academyId },
    {
      $set: {
        title: data.title.trim() || "Untitled drill",
        description: data.description,
        tags: data.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
        diagram: data.diagram,
      },
    },
  );
  if (!res.matchedCount) throw new Error("Drill not found");
  revalidatePath("/drills");
  return { ok: true };
}

export async function deleteDrill(drillId: string) {
  if (!isValidObjectId(drillId)) throw new Error("Drill not found");
  const user = await requireStaff();
  await Drill.deleteOne({ _id: drillId, academyId: user.academyId });
  redirect("/drills");
}

import { NextResponse } from "next/server";
import { deleteProject, readProject, saveProject } from "@/lib/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  return NextResponse.json({ project });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const patch = await req.json().catch(() => ({}));
  const editableFields = [
    "title",
    "topic",
    "aspect",
    "targetDuration",
    "skeletonId",
    "themeId",
    "lookId",
    "templateId",
    "templateName",
    "voice",
    "clonedVoiceId",
    "rate",
    "resolution",
    "aiLabel",
    "extraMeta",
    "script",
    "shots",
    "presenterPhotoAssetId",
    "presenterAudioAssetId",
  ] as const;

  for (const field of editableFields) {
    if (patch[field] !== undefined) {
      (project as any)[field] = patch[field];
    }
  }

  saveProject(project);
  return NextResponse.json({ project });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ok = deleteProject(id);
  if (!ok) return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

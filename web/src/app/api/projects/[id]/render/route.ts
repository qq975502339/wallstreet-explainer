import { NextResponse } from "next/server";
import { isRenderRunning, startRenderPipeline } from "@/lib/render_engine";
import { readProject, saveProject } from "@/lib/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  return NextResponse.json({
    running: isRenderRunning(id),
    render: project.render,
    output: project.output || null,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  if (body.resolution === 720 || body.resolution === 1080) project.resolution = body.resolution;
  if (typeof body.voice === "string" && body.voice) project.voice = body.voice;
  if (body.clonedVoiceId !== undefined) project.clonedVoiceId = body.clonedVoiceId || undefined;
  if (typeof body.rate === "string" && body.rate) project.rate = body.rate;
  if (typeof body.themeId === "string" && body.themeId) project.themeId = body.themeId;
  if (typeof body.lookId === "string" && body.lookId) project.lookId = body.lookId;
  if (typeof body.aiLabel === "boolean") project.aiLabel = body.aiLabel;
  if (Array.isArray(body.script)) project.script = body.script;
  if (Array.isArray(body.shots)) project.shots = body.shots;
  saveProject(project);

  try {
    const started = startRenderPipeline(id);
    return NextResponse.json({ project: started }, { status: 202 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "无法启动渲染" }, { status: 400 });
  }
}

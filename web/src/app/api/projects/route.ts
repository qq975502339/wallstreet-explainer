import { NextResponse } from "next/server";
import { generateScriptForProject, runComplianceScan } from "@/lib/script_engine";
import { createProjectRecord, listProjects, saveProject } from "@/lib/store";
import { buildStoryboardFromScript } from "@/lib/storyboard_engine";
import type { AspectId, TrackId } from "@/lib/types";

export async function GET() {
  return NextResponse.json({ projects: listProjects() });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const topic = String(body.topic || body.title || "").trim();
  if (!topic) {
    return NextResponse.json({ error: "请填写本期视频主题、商品名称或探店店名" }, { status: 400 });
  }

  const track: TrackId =
    body.track === "commerce" || body.track === "store_visit" ? body.track : "finance";
  const aspect: AspectId = body.aspect === "16:9" || body.aspect === "9:16"
    ? body.aspect
    : track === "finance"
    ? "16:9"
    : "9:16";

  const project = createProjectRecord({
    title: body.title || topic,
    topic,
    track,
    aspect,
    targetDuration:
      body.targetDuration === "short" ||
      body.targetDuration === "medium" ||
      body.targetDuration === "long" ||
      body.targetDuration === "xl"
        ? body.targetDuration
        : undefined,
    skeletonId: body.skeletonId,
    themeId: body.themeId,
    lookId: body.lookId,
    templateId: body.templateId,
    templateName: body.templateName,
    voice: body.voice,
    clonedVoiceId: body.clonedVoiceId,
    rate: body.rate,
    extraMeta: body.extraMeta || {},
  });

  // Immediately generate starter/AI script + compliance check + matched storyboard!
  let providerNote = "";
  try {
    const gen = await generateScriptForProject(project, body.instruction);
    project.script = gen.lines;
    providerNote = gen.providerNote;
  } catch (err: any) {
    // Fallback gracefully if user had an invalid LLM key so project still opens cleanly
    const backup = await generateScriptForProject({ ...project }, undefined).catch(() => null);
    project.script = backup?.lines || [
      { id: "b01", text: `今天我们聊一聊：${topic}。`, gap: 0.3 },
      { id: "b02", text: "把核心数据和实测细节摆上桌面，一眼看清关键差异。", gap: 0.3 },
      { id: "b03", text: "看懂这层底层逻辑，你就不会再被表面噪音带偏了。", gap: 0.35 },
    ];
    providerNote = `LLM 调用暂未成功（${err?.message || "请检查设置"}），已自动切回 0 元本地初稿。`;
  }

  const scan = await runComplianceScan(project);
  project.compliance = {
    checkedAt: new Date().toISOString(),
    passed: scan.passed,
    findings: scan.findings,
  };
  project.shots = buildStoryboardFromScript(project);
  saveProject(project);

  return NextResponse.json({ project, providerNote }, { status: 201 });
}

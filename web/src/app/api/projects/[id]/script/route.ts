import { NextResponse } from "next/server";
import { generateScriptForProject, runComplianceScan } from "@/lib/script_engine";
import { readProject, saveProject } from "@/lib/store";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const mode = body.mode || "generate"; // "generate" | "scan_only"

  let providerNote = "";
  let usedLlm = false;

  if (mode === "generate") {
    try {
      const gen = await generateScriptForProject(project, body.instruction);
      project.script = gen.lines;
      usedLlm = gen.usedLlm;
      providerNote = "已重新生成口播稿，请审阅修改后点击「保存剧本」";
    } catch (err: any) {
      return NextResponse.json({ error: err?.message || "脚本生成失败" }, { status: 400 });
    }
  } else if (Array.isArray(body.script)) {
    project.script = body.script;
  }

  const scan = await runComplianceScan(project);
  project.compliance = {
    checkedAt: new Date().toISOString(),
    passed: scan.passed,
    findings: scan.findings,
  };
  saveProject(project);

  return NextResponse.json({ project, usedLlm, providerNote });
}

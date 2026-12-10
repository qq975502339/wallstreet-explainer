import { NextResponse } from "next/server";
import { runComplianceScan } from "@/lib/script_engine";
import { readProject, saveProject } from "@/lib/store";
import { buildStoryboardFromScript } from "@/lib/storyboard_engine";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  if (Array.isArray(body.script)) {
    project.script = body.script;
  }

  project.shots = buildStoryboardFromScript(project);
  const scan = await runComplianceScan(project);
  project.compliance = {
    checkedAt: new Date().toISOString(),
    passed: scan.passed,
    findings: scan.findings,
  };
  saveProject(project);

  return NextResponse.json({ project });
}

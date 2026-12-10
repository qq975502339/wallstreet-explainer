import crypto from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { getPythonBin, SCRIPTS_DIR } from "@/lib/paths";
import { getProjectDir, readProject, saveProject } from "@/lib/store";
import type { UploadedAsset } from "@/lib/types";

const execFileAsync = promisify(execFile);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const prompt = String(body.prompt || "").trim();
  const shotId = String(body.shotId || "").trim();
  if (!prompt) {
    return NextResponse.json({ error: "请填写生图提示词" }, { status: 400 });
  }

  const assetId = `img_${crypto.randomBytes(4).toString("hex")}`;
  const relPath = `uploads/${assetId}.png`;
  const absOut = path.join(getProjectDir(id), relPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const size =
    typeof body.size === "string" && body.size
      ? body.size
      : project.aspect === "9:16"
      ? "928*1664"
      : "1664*928";

  try {
    await execFileAsync(
      getPythonBin(),
      [
        path.join(SCRIPTS_DIR, "gen_image.py"),
        prompt,
        absOut,
        "--model",
        "qwen-image-3.0-pro",
        "--size",
        size,
      ],
      {
        env: { ...process.env, PYTHONUTF8: "1" },
        timeout: 180_000,
        windowsHide: true,
      }
    );
  } catch (err: any) {
    const detail = (err?.stderr || err?.stdout || err?.message || "AI 生图失败").toString().slice(0, 200);
    return NextResponse.json({ error: detail }, { status: 400 });
  }

  if (!fs.existsSync(absOut)) {
    return NextResponse.json({ error: "生图完成但未找到输出文件" }, { status: 500 });
  }

  const stat = fs.statSync(absOut);
  const asset: UploadedAsset = {
    id: assetId,
    name: `AI生图_${prompt.slice(0, 14)}.png`,
    relPath,
    mime: "image/png",
    kind: "image",
    size: stat.size,
    uploadedAt: new Date().toISOString(),
  };

  project.assets.push(asset);
  if (shotId) {
    project.shots = project.shots.map((s) => (s.id === shotId ? { ...s, assetId } : s));
  }
  saveProject(project);

  return NextResponse.json({ asset, project });
}

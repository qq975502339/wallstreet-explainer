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
  const url = String(body.url || "").trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "请输入完整的视频链接（支持 B站 / YouTube 等）" }, { status: 400 });
  }

  const startSec =
    body.startSec !== undefined && body.startSec !== "" && Number.isFinite(Number(body.startSec))
      ? Number(body.startSec)
      : undefined;
  const endSec =
    body.endSec !== undefined && body.endSec !== "" && Number.isFinite(Number(body.endSec))
      ? Number(body.endSec)
      : undefined;

  const baseId = `dl_${crypto.randomBytes(4).toString("hex")}`;
  const videoRel = `uploads/${baseId}.mp4`;
  const posterRel = `uploads/${baseId}_frame.jpg`;
  const projDir = getProjectDir(id);
  const videoAbs = path.join(projDir, videoRel);
  const posterAbs = path.join(projDir, posterRel);
  fs.mkdirSync(path.dirname(videoAbs), { recursive: true });

  const args = [
    path.join(SCRIPTS_DIR, "fetch_url_asset.py"),
    "--url",
    url,
    "--out",
    videoAbs,
    "--poster",
    posterAbs,
  ];
  if (startSec !== undefined && startSec >= 0) args.push("--start", String(startSec));
  if (endSec !== undefined && endSec > 0) args.push("--end", String(endSec));

  let stdout = "";
  try {
    const res = await execFileAsync(getPythonBin(), args, {
      env: { ...process.env, PYTHONUTF8: "1" },
      timeout: 240_000,
      windowsHide: true,
    });
    stdout = res.stdout || "";
  } catch (err: any) {
    const raw = (err?.stdout || err?.stderr || err?.message || "抓取失败").toString();
    try {
      const parsed = JSON.parse(raw.trim().split(/\r?\n/).pop() || "{}");
      return NextResponse.json({ error: parsed.error || raw.slice(0, 260) }, { status: 400 });
    } catch {
      return NextResponse.json({ error: raw.slice(0, 260) }, { status: 400 });
    }
  }

  if (!fs.existsSync(videoAbs)) {
    return NextResponse.json({ error: "视频抓取未生成有效文件" }, { status: 500 });
  }

  const now = new Date().toISOString();
  const hostTag = url.includes("bilibili.com")
    ? "B站素材"
    : url.includes("youtube.com") || url.includes("youtu.be")
    ? "YouTube素材"
    : "网络素材";

  const videoAsset: UploadedAsset = {
    id: baseId,
    name: `${hostTag}_${baseId.slice(-4)}.mp4`,
    relPath: videoRel,
    mime: "video/mp4",
    kind: "video",
    role: "media",
    size: fs.statSync(videoAbs).size,
    uploadedAt: now,
  };
  project.assets.push(videoAsset);

  let posterAsset: UploadedAsset | undefined;
  if (fs.existsSync(posterAbs)) {
    posterAsset = {
      id: `${baseId}_img`,
      name: `${hostTag}_截帧_${baseId.slice(-4)}.jpg`,
      relPath: posterRel,
      mime: "image/jpeg",
      kind: "image",
      role: "media",
      size: fs.statSync(posterAbs).size,
      uploadedAt: now,
    };
    project.assets.push(posterAsset);

    // Bind poster frame to first shot without a custom image
    let bound = false;
    project.shots = project.shots.map((s) => {
      if (!bound && !s.assetId) {
        bound = true;
        return { ...s, assetId: posterAsset!.id };
      }
      return s;
    });
  }

  saveProject(project);
  return NextResponse.json({
    ok: true,
    videoAsset,
    posterAsset,
    project,
    meta: stdout.trim().slice(0, 200),
  });
}

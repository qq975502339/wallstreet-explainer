import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getPythonBin, SCRIPTS_DIR } from "@/lib/paths";
import { getProjectDir, readProject, saveProject } from "@/lib/store";
import { getClonedVoice, getClonedVoiceAbsPath } from "@/lib/voices";
import type { UploadedAsset } from "@/lib/types";

const runningShots = new Set<string>();

function updateShotState(
  projectId: string,
  shotId: string,
  patch: {
    aiVideoStatus?: "idle" | "running" | "done" | "error";
    aiVideoWorkflow?: string;
    aiVideoAssetId?: string;
    aiVideoError?: string;
  },
  addAsset?: UploadedAsset
) {
  const proj = readProject(projectId);
  if (!proj) return;
  if (addAsset) proj.assets.push(addAsset);
  proj.shots = proj.shots.map((s) => (s.id === shotId ? { ...s, ...patch } : s));
  saveProject(proj);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const shotId = String(body.shotId || "").trim();
  const prompt = String(body.prompt || "").trim();
  const mode = body.mode === "presenter" ? "presenter" : "t2v";
  const duration = Math.max(1, Math.min(30, Number(body.duration) || 5));
  const workflow =
    typeof body.workflow === "string" && body.workflow.trim()
      ? body.workflow.trim()
      : mode === "presenter"
      ? "minimax_h3_image_audio_to_video_v2_15s"
      : "minimax_h3_b99_001";

  const defaultRes =
    mode === "presenter"
      ? project.aspect === "9:16"
        ? "768p竖"
        : "768p横"
      : project.aspect === "9:16"
      ? "736p竖"
      : "736p横";
  const resolution = typeof body.resolution === "string" && body.resolution ? body.resolution : defaultRes;

  if (!shotId || !prompt) {
    return NextResponse.json({ error: "请提供镜头 ID 与视频生成提示词" }, { status: 400 });
  }

  const lockKey = `${id}:${shotId}`;
  if (runningShots.has(lockKey)) {
    return NextResponse.json({ error: "该镜头正在生成 AI 视频，请稍候" }, { status: 409 });
  }

  const assetId = `h3_${crypto.randomBytes(4).toString("hex")}`;
  const relPath = `uploads/${assetId}.mp4`;
  const absOut = path.join(getProjectDir(id), relPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const args = [
    path.join(SCRIPTS_DIR, "autodl_video.py"),
    "--prompt",
    prompt,
    "--duration",
    String(mode === "presenter" ? Math.max(5, Math.min(15, duration)) : duration),
    "--resolution",
    resolution,
    "--workflow",
    workflow,
    "--out",
    absOut,
  ];

  if (mode === "presenter") {
    args.push("--presenter");
    const shot = project.shots.find((s) => s.id === shotId);
    const refAssetId = body.refImageAssetId || project.presenterPhotoAssetId || shot?.assetId;
    const refAsset = project.assets.find((a) => a.id === refAssetId && a.kind === "image");
    if (!refAsset) {
      return NextResponse.json(
        { error: "数字人口播模式需要先上传一张人物照片（或给本镜绑定人像图）" },
        { status: 400 }
      );
    }
    const refImgPath = path.join(getProjectDir(id), refAsset.relPath);
    const lineId = shot?.lineId || "b01";
    const clonedVoice = project.clonedVoiceId ? getClonedVoice(project.clonedVoiceId) : undefined;
    const uploadedAudio = project.presenterAudioAssetId
      ? project.assets.find((a) => a.id === project.presenterAudioAssetId && a.kind === "audio")
      : undefined;
    const refAudioPath = clonedVoice
      ? getClonedVoiceAbsPath(clonedVoice)
      : uploadedAudio
      ? path.join(getProjectDir(id), uploadedAudio.relPath)
      : path.join(getProjectDir(id), "film", "voice", `${lineId}.wav`);
    if (!fs.existsSync(refAudioPath)) {
      return NextResponse.json(
        { error: "数字人口播模式需要参考音频：请先在「AI 播音员音色 → 角色克隆」上传音频，或先执行一次一键成片生成配音" },
        { status: 400 }
      );
    }
    args.push("--ref-image", refImgPath, "--ref-audio", refAudioPath);
  }

  runningShots.add(lockKey);
  updateShotState(id, shotId, {
    aiVideoStatus: "running",
    aiVideoWorkflow: workflow,
    aiVideoError: undefined,
  });

  const child = spawn(getPythonBin(), args, {
    cwd: getProjectDir(id),
    env: { ...process.env, PYTHONUTF8: "1" },
    windowsHide: true,
  });

  let stderrBuf = "";
  child.stderr.on("data", (d) => (stderrBuf = (stderrBuf + d.toString()).slice(-800)));
  child.stdout.on("data", (d) => (stderrBuf = (stderrBuf + d.toString()).slice(-800)));
  child.on("close", (code) => {
    runningShots.delete(lockKey);
    if (code === 0 && fs.existsSync(absOut)) {
      const stat = fs.statSync(absOut);
      const asset: UploadedAsset = {
        id: assetId,
        name: `AI视频_${mode === "presenter" ? "主持" : "空镜"}.mp4`,
        relPath,
        mime: "video/mp4",
        kind: "video",
        size: stat.size,
        uploadedAt: new Date().toISOString(),
      };
      updateShotState(
        id,
        shotId,
        {
          aiVideoStatus: "done",
          aiVideoWorkflow: mode,
          aiVideoAssetId: assetId,
          aiVideoError: undefined,
        },
        asset
      );
    } else {
      updateShotState(id, shotId, {
        aiVideoStatus: "error",
        aiVideoWorkflow: mode,
        aiVideoError: "视频生成未完成，请稍后重试",
      });
    }
  });

  return NextResponse.json({ project: readProject(id), mode, resolution }, { status: 202 });
}

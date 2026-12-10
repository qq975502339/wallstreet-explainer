import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getProjectDir, readProject, saveProject } from "@/lib/store";
import type { UploadedAsset } from "@/lib/types";

const ALLOWED_EXT = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".mp4",
  ".mov",
  ".webm",
  ".mp3",
  ".wav",
  ".m4a",
  ".aac",
  ".ogg",
  ".flac",
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: "项目不存在" }, { status: 404 });

  const form = await req.formData();
  const roleRaw = String(form.get("role") || "media");
  const role: "media" | "presenter_photo" | "presenter_audio" =
    roleRaw === "presenter_photo" || roleRaw === "presenter_audio" ? roleRaw : "media";
  const files = form.getAll("files");
  if (!files.length) {
    return NextResponse.json({ error: "请选择至少一个图片、音频或视频素材" }, { status: 400 });
  }

  const uploadDir = path.join(getProjectDir(id), "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });

  const added: UploadedAsset[] = [];
  for (const item of files) {
    if (!(item instanceof File)) continue;
    const ext = path.extname(item.name || "").toLowerCase();
    if (!ALLOWED_EXT.has(ext)) continue;

    const assetId = `as_${crypto.randomBytes(4).toString("hex")}`;
    const safeFileName = `${assetId}${ext}`;
    const absPath = path.join(uploadDir, safeFileName);
    const buf = Buffer.from(await item.arrayBuffer());
    fs.writeFileSync(absPath, buf);

    const kind: "image" | "video" | "audio" = [".mp4", ".mov", ".webm"].includes(ext)
      ? "video"
      : [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"].includes(ext)
      ? "audio"
      : "image";
    const asset: UploadedAsset = {
      id: assetId,
      name: item.name,
      relPath: `uploads/${safeFileName}`,
      mime:
        item.type ||
        (kind === "video" ? "video/mp4" : kind === "audio" ? "audio/mpeg" : "image/jpeg"),
      kind,
      role,
      size: buf.length,
      uploadedAt: new Date().toISOString(),
    };
    project.assets.push(asset);
    added.push(asset);

    if (role === "presenter_photo" && kind === "image") {
      project.presenterPhotoAssetId = assetId;
    } else if (role === "presenter_audio" && kind === "audio") {
      project.presenterAudioAssetId = assetId;
    }
  }

  // Auto-bind uploaded general scene images to shots that don't yet have a custom image
  if (role === "media") {
    const imgAssets = project.assets.filter(
      (a) => a.kind === "image" && a.role !== "presenter_photo"
    );
    if (imgAssets.length) {
      project.shots = project.shots.map((s, idx) => ({
        ...s,
        assetId: s.assetId || imgAssets[idx % imgAssets.length].id,
      }));
    }
  }

  saveProject(project);
  return NextResponse.json({ added, project });
}

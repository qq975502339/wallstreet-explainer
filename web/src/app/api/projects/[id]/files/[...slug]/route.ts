import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { safeJoin } from "@/lib/paths";
import { getProjectDir } from "@/lib/store";

const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".srt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; slug: string[] }> }
) {
  const { id, slug } = await context.params;
  const projDir = getProjectDir(id);
  const filePath = safeJoin(projDir, ...slug);
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const url = new URL(req.url);
  const isDownload = url.searchParams.get("download") === "1";
  const range = req.headers.get("range");

  if (range && ext === ".mp4") {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = Number.parseInt(parts[0], 10);
    const end = parts[1] ? Number.parseInt(parts[1], 10) : stat.size - 1;
    const chunkSize = end - start + 1;
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(chunkSize);
    fs.readSync(fd, buf, 0, chunkSize, start);
    fs.closeSync(fd);

    return new NextResponse(buf, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": contentType,
      },
    });
  }

  const buf = fs.readFileSync(filePath);
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Length": String(stat.size),
    "Accept-Ranges": "bytes",
  };
  if (isDownload) {
    headers["Content-Disposition"] = `attachment; filename="${encodeURIComponent(path.basename(filePath))}"`;
  }
  return new NextResponse(buf, { status: 200, headers });
}

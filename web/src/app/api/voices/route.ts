import path from "node:path";
import { NextResponse } from "next/server";
import { createClonedVoice, deleteClonedVoice, listClonedVoices } from "@/lib/voices";

const ALLOWED_AUDIO = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"]);

export async function GET() {
  return NextResponse.json({ voices: listClonedVoices() });
}

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  const name = String(form.get("name") || "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "请先选择一段清晰的人物参考音频（建议 5–30 秒）" }, { status: 400 });
  }
  const ext = path.extname(file.name || "").toLowerCase();
  if (!ALLOWED_AUDIO.has(ext)) {
    return NextResponse.json({ error: "仅支持 MP3 / WAV / M4A / AAC / OGG / FLAC 音频文件" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const voice = await createClonedVoice({
    name: name || file.name.replace(/\.[^.]+$/, "").slice(0, 18) || "角色克隆音色",
    fileName: file.name,
    buffer: buf,
  });

  return NextResponse.json({ voice, voices: listClonedVoices() }, { status: 201 });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "缺少音色 ID" }, { status: 400 });
  const ok = deleteClonedVoice(id);
  if (!ok) return NextResponse.json({ error: "未找到该音色" }, { status: 404 });
  return NextResponse.json({ ok: true, voices: listClonedVoices() });
}

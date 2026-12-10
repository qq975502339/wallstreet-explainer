import fs from "node:fs";
import { NextResponse } from "next/server";
import { getClonedVoice, getClonedVoiceAbsPath } from "@/lib/voices";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const voice = getClonedVoice(id);
  if (!voice) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const abs = getClonedVoiceAbsPath(voice);
  if (!fs.existsSync(abs)) return NextResponse.json({ error: "Audio missing" }, { status: 404 });

  const buf = fs.readFileSync(abs);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "audio/wav",
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=3600",
    },
  });
}

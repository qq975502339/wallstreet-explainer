import crypto from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { getFfmpegBin, readLocalJson, STUDIO_DATA_DIR } from "./paths";
import type { ClonedVoice } from "./types";

const execFileAsync = promisify(execFile);

export const VOICES_DIR = path.join(STUDIO_DATA_DIR, "voices");
const VOICES_INDEX = path.join(VOICES_DIR, "voices.json");

function ensureVoicesDir(): void {
  fs.mkdirSync(VOICES_DIR, { recursive: true });
}

export function listClonedVoices(): ClonedVoice[] {
  ensureVoicesDir();
  if (!fs.existsSync(VOICES_INDEX)) return [];
  try {
    return JSON.parse(fs.readFileSync(VOICES_INDEX, "utf8")) as ClonedVoice[];
  } catch {
    return [];
  }
}

function saveClonedVoices(voices: ClonedVoice[]): void {
  ensureVoicesDir();
  const tmp = `${VOICES_INDEX}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(voices, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, VOICES_INDEX);
}

export function getClonedVoice(id: string): ClonedVoice | undefined {
  return listClonedVoices().find((v) => v.id === id);
}

export function getClonedVoiceAbsPath(voice: ClonedVoice): string {
  return path.join(STUDIO_DATA_DIR, voice.relPath);
}

export function deleteClonedVoice(id: string): boolean {
  const list = listClonedVoices();
  const target = list.find((v) => v.id === id);
  if (!target) return false;
  const abs = getClonedVoiceAbsPath(target);
  try {
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch {
    // ignore
  }
  saveClonedVoices(list.filter((v) => v.id !== id));
  return true;
}

/**
 * Save a character reference audio clip and attempt upstream voice cloning enrollment
 * when an enrollment endpoint is configured in local.json.
 */
export async function createClonedVoice(input: {
  name: string;
  fileName: string;
  buffer: Buffer;
}): Promise<ClonedVoice> {
  ensureVoicesDir();
  const id = `cv_${crypto.randomBytes(4).toString("hex")}`;
  const ext = path.extname(input.fileName || ".mp3").toLowerCase() || ".mp3";
  const rawPath = path.join(VOICES_DIR, `${id}_raw${ext}`);
  const wavRel = `voices/${id}.wav`;
  const wavAbs = path.join(STUDIO_DATA_DIR, wavRel);

  fs.writeFileSync(rawPath, input.buffer);

  // Normalize to clean 24kHz mono WAV for cloning & digital presenter driving
  try {
    await execFileAsync(
      getFfmpegBin(),
      ["-y", "-loglevel", "error", "-i", rawPath, "-ar", "24000", "-ac", "1", wavAbs],
      { timeout: 30_000, windowsHide: true }
    );
    try {
      fs.unlinkSync(rawPath);
    } catch {
      // ignore
    }
  } catch {
    // Keep original file if ffmpeg conversion fails
    fs.renameSync(rawPath, wavAbs);
  }

  let status: "enrolled" | "reference_ready" = "reference_ready";
  let remoteVoiceId: string | undefined;
  let note = "已保存角色参考音轨（数字人口播可直接驱动；当前配音通道暂未开放声音复刻权限，配音成片将回落默认音色）";

  // Attempt optional external voice-clone enrollment if user configured a cloning endpoint in local.json
  const local = readLocalJson();
  const cloneUrl = process.env.VOICE_CLONE_URL || local.voice_clone_url || "";
  const cloneKey = process.env.VOICE_CLONE_KEY || local.voice_clone_key || "";
  if (cloneUrl && cloneKey) {
    try {
      const b64 = fs.readFileSync(wavAbs).toString("base64");
      const resp = await fetch(cloneUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cloneKey}`,
        },
        body: JSON.stringify({
          name: input.name,
          audio_base64: b64,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const vid = data?.voice_id || data?.output?.voice_id || data?.uri || data?.id;
        if (vid) {
          remoteVoiceId = String(vid);
          status = "enrolled";
          note = "角色音色克隆已完成，可直接用于全片口播配音与数字人驱动";
        }
      }
    } catch {
      // keep reference_ready gracefully
    }
  }

  const record: ClonedVoice = {
    id,
    name: input.name.trim() || "自定义角色音色",
    fileName: input.fileName,
    relPath: wavRel,
    status,
    remoteVoiceId,
    note,
    createdAt: new Date().toISOString(),
  };

  const list = listClonedVoices();
  list.unshift(record);
  saveClonedVoices(list);
  return record;
}

import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { getFfmpegBin, getPythonBin, REPO_ROOT, STUDIO_DATA_DIR } from "@/lib/paths";
import { readSettings } from "@/lib/store";

const execFileAsync = promisify(execFile);

async function probeCmd(cmd: string, args: string[]): Promise<{ ok: boolean; detail: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 6000, windowsHide: true });
    const first = (stdout || stderr || "").trim().split(/\r?\n/)[0] || "OK";
    return { ok: true, detail: first.slice(0, 80) };
  } catch (e: any) {
    return { ok: false, detail: (e?.message || "未检测到").slice(0, 80) };
  }
}

export async function GET() {
  const [py, ff, edgeTts] = await Promise.all([
    probeCmd(getPythonBin(), ["--version"]),
    probeCmd(getFfmpegBin(), ["-version"]),
    probeCmd(getPythonBin(), ["-c", "import edge_tts; print('edge-tts ready')"]),
  ]);
  const hasPlaywright = fs.existsSync(path.join(REPO_ROOT, "node_modules", "playwright"));
  const settings = readSettings();

  return NextResponse.json({
    status: py.ok && ff.ok && edgeTts.ok && hasPlaywright ? "ok" : "degraded",
    node: process.version,
    checks: {
      python: py,
      ffmpeg: ff,
      edgeTts,
      renderEngine: { ok: hasPlaywright, detail: hasPlaywright ? "已就绪" : "请先安装渲染依赖" },
      aiCore: {
        ok: Boolean(settings.llmApiKey?.trim()),
        detail: settings.llmApiKey?.trim() ? "脚本、生图与配音引擎已就绪" : "待配置",
      },
      aiVideo: {
        ok: Boolean(settings.videoApiKey?.trim()),
        detail: settings.videoApiKey?.trim() ? "视频生成引擎已就绪" : "待配置",
      },
    },
    dataDir: STUDIO_DATA_DIR,
  });
}

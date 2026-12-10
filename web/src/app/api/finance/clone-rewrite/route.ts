import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getPythonBin, REPO_ROOT, SCRIPTS_DIR } from "@/lib/paths";
import { rewriteScriptFromTranscript, runComplianceScan } from "@/lib/script_engine";
import { createProjectRecord, saveProject } from "@/lib/store";
import { buildStoryboardFromScript } from "@/lib/storyboard_engine";
import type { AspectId, DurationTierId, ScriptLine } from "@/lib/types";

interface CloneRewriteJob {
  id: string;
  url: string;
  status: "running" | "done" | "error";
  step: number; // 1=download, 2=extract, 3=rewrite, 4=create project
  stage: string;
  progress: number;
  logs: string[];
  originalTitle?: string;
  originalTranscript?: string;
  transcriptSource?: "subtitles" | "asr";
  durationSec?: number;
  rewrittenTitle?: string;
  rewrittenLines?: ScriptLine[];
  projectId?: string;
  error?: string;
  startedAt: string;
  finishedAt?: string;
}

const g = globalThis as unknown as {
  __ws_clone_jobs?: Map<string, CloneRewriteJob>;
  __ws_latest_clone_id?: string;
};
if (!g.__ws_clone_jobs) g.__ws_clone_jobs = new Map();

function pushLog(job: CloneRewriteJob, line: string) {
  const clean = line.trim();
  if (!clean) return;
  job.logs.push(clean);
  if (job.logs.length > 100) job.logs = job.logs.slice(-100);
}

function runExtractScript(
  url: string,
  workDir: string,
  onLog: (line: string) => void
): Promise<{
  title: string;
  durationSec: number;
  source: "subtitles" | "asr";
  transcript: string;
}> {
  return new Promise((resolve, reject) => {
    const py = getPythonBin();
    const script = path.join(SCRIPTS_DIR, "extract_video_script.py");
    const child = spawn(py, [script, "--url", url, "--work-dir", workDir], {
      cwd: REPO_ROOT,
      env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
    });

    let stdout = "";
    let stderrBuf = "";

    child.stdout.on("data", (buf) => {
      stdout += buf.toString("utf8");
    });

    child.stderr.on("data", (buf) => {
      stderrBuf += buf.toString("utf8");
      const lines = stderrBuf.split(/\r?\n/);
      stderrBuf = lines.pop() || "";
      for (const l of lines) {
        if (l.trim()) onLog(l.replace(/^\[extract\]\s*/, ""));
      }
    });

    child.on("error", (err) => reject(err));

    child.on("close", (code) => {
      if (stderrBuf.trim()) onLog(stderrBuf.replace(/^\[extract\]\s*/, ""));
      const jsonLine = stdout
        .trim()
        .split(/\r?\n/)
        .reverse()
        .find((l) => l.trim().startsWith("{"));
      if (jsonLine) {
        try {
          const parsed = JSON.parse(jsonLine);
          if (parsed.ok) {
            resolve({
              title: String(parsed.title || ""),
              durationSec: Number(parsed.durationSec || 0),
              source: parsed.source === "subtitles" ? "subtitles" : "asr",
              transcript: String(parsed.transcript || ""),
            });
            return;
          }
          reject(new Error(parsed.error || `文案提取失败（退出码 ${code}）`));
          return;
        } catch {
          // fall through
        }
      }
      reject(new Error(`对标视频下载或文案提取失败（退出码 ${code}）`));
    });
  });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get("jobId") || g.__ws_latest_clone_id || "";
  const job = jobId ? g.__ws_clone_jobs?.get(jobId) || null : null;
  return NextResponse.json({ job });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const url = String(body.url || "").trim();
  const rewriteAngle = String(body.rewriteAngle || "").trim();
  const aspect: AspectId = body.aspect === "9:16" ? "9:16" : "16:9";
  const rawDur = body.targetDuration;
  let targetDuration: DurationTierId =
    rawDur === "short" || rawDur === "medium" || rawDur === "long" || rawDur === "xl"
      ? rawDur
      : "medium";
  if (aspect === "9:16" && (targetDuration === "long" || targetDuration === "xl")) {
    targetDuration = "medium";
  }
  const skeletonId = String(body.skeletonId || (aspect === "9:16" ? "K02" : "K01")).trim();
  const themeId = String(body.themeId || "S01").trim();
  const voice = String(body.voice || "longanzhi").trim();
  const clonedVoiceId = body.clonedVoiceId ? String(body.clonedVoiceId) : undefined;

  if (!url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "请粘贴有效的 B站 或 YouTube 视频链接（以 http:// 或 https:// 开头）" }, { status: 400 });
  }

  const jobId = `clone_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const job: CloneRewriteJob = {
    id: jobId,
    url,
    status: "running",
    step: 1,
    stage: "正在下载对标视频并提取原口播文案…",
    progress: 15,
    logs: ["已接收对标视频链接，正在准备下载与文案提取…"],
    startedAt: new Date().toISOString(),
  };

  g.__ws_clone_jobs!.set(jobId, job);
  g.__ws_latest_clone_id = jobId;

  // Run full pipeline asynchronously
  void (async () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "ws_clone_"));
    try {
      const extracted = await runExtractScript(url, workDir, (line) => {
        pushLog(job, line);
        if (line.includes("语音转写") || line.includes("抽取音频") || line.includes("命中字幕")) {
          job.step = 2;
          job.stage = "正在提取原视频口播文案…";
          job.progress = 42;
        }
      });

      job.originalTitle = extracted.title;
      job.originalTranscript = extracted.transcript;
      job.transcriptSource = extracted.source;
      job.durationSec = extracted.durationSec;

      job.step = 3;
      job.stage = "文案已提取，正在 AI 深度原创改写口播剧本…";
      job.progress = 68;
      pushLog(
        job,
        `✓ 原文案提取成功（${extracted.source === "subtitles" ? "字幕提取" : "语音转写"}，共 ${extracted.transcript.length} 字），开始原创改写…`
      );

      const rewritten = await rewriteScriptFromTranscript({
        originalTitle: extracted.title,
        transcript: extracted.transcript,
        rewriteAngle,
        aspect,
        targetDuration,
      });

      job.rewrittenTitle = rewritten.title;
      job.rewrittenLines = rewritten.lines;

      job.step = 4;
      job.stage = "正在创建新视频工程并自动编排财经分镜…";
      job.progress = 88;
      pushLog(job, `✓ 原创改写完成，共 ${rewritten.lines.length} 镜口播，正在自动匹配财经视效镜头…`);

      const project = createProjectRecord({
        title: rewritten.title,
        topic: rewritten.topic,
        track: "finance",
        aspect,
        targetDuration,
        skeletonId,
        themeId,
        voice,
        clonedVoiceId,
      });
      project.script = rewritten.lines;

      const scan = await runComplianceScan(project);
      project.compliance = {
        checkedAt: new Date().toISOString(),
        passed: scan.passed,
        findings: scan.findings,
      };
      project.shots = buildStoryboardFromScript(project);
      saveProject(project);

      job.projectId = project.id;
      job.status = "done";
      job.stage = "重写剧本与分镜已就绪，可直接进入工程合成成片";
      job.progress = 100;
      job.finishedAt = new Date().toISOString();
      pushLog(job, `✓ 新工程「${project.title}」已创建完成！`);
    } catch (e: any) {
      job.status = "error";
      job.error = e?.message || "对标拉片改写失败";
      job.stage = "处理失败";
      job.finishedAt = new Date().toISOString();
      pushLog(job, `✗ ${job.error}`);
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        // ignore temp cleanup failure
      }
    }
  })();

  return NextResponse.json({ jobId, job }, { status: 202 });
}

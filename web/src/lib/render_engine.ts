import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getFfmpegBin, getFfprobeBin, getPythonBin, SCRIPTS_DIR } from "./paths";
import { getProjectDir, readProject, saveProject } from "./store";
import { buildFilmJs, buildScriptJson, buildStoryboardFromScript } from "./storyboard_engine";
import type { VideoProject } from "./types";

const activeJobs = new Set<string>();

function appendLog(project: VideoProject, msg: string): void {
  const ts = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  const line = `[${ts}] ${msg}`;
  project.render.logs = [...project.render.logs.slice(-80), line];
  saveProject(project);
}

function setStage(project: VideoProject, step: number, stage: string, progress: number): void {
  project.render.step = step;
  project.render.stage = stage;
  project.render.progress = progress;
  appendLog(project, `阶段 ${step}/${project.render.totalSteps}：${stage}`);
}

function runProcess(
  cmd: string,
  args: string[],
  cwd: string,
  onLine: (line: string) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, PYTHONUTF8: "1" },
      windowsHide: true,
    });
    let stderrTail = "";
    const handleChunk = (buf: Buffer, isErr: boolean) => {
      const text = buf.toString("utf8");
      if (isErr) stderrTail = (stderrTail + text).slice(-1200);
      for (const raw of text.split(/\r?\n/)) {
        const t = raw.trim();
        if (t) onLine(t);
      }
    };
    child.stdout.on("data", (d) => handleChunk(d, false));
    child.stderr.on("data", (d) => handleChunk(d, true));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(cmd)} 退出码 ${code}${stderrTail ? `\n${stderrTail.slice(-400)}` : ""}`));
    });
  });
}

async function probeDuration(filePath: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const child = spawn(
      getFfprobeBin(),
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", filePath],
      { windowsHide: true }
    );
    let out = "";
    child.stdout.on("data", (d) => (out += d.toString()));
    child.on("error", () => resolve(undefined));
    child.on("close", () => {
      const n = Number.parseFloat(out.trim());
      resolve(Number.isFinite(n) ? Math.round(n * 10) / 10 : undefined);
    });
  });
}

export function isRenderRunning(projectId: string): boolean {
  return activeJobs.has(projectId);
}

/** Launch real local 0-cost video production pipeline in the background. */
export function startRenderPipeline(projectId: string): VideoProject {
  const project = readProject(projectId);
  if (!project) throw new Error("找不到该项目");
  if (activeJobs.has(projectId)) return project;
  if (!project.script.length) throw new Error("请先生成或填写至少一句口播剧本");

  if (!project.shots.length) {
    project.shots = buildStoryboardFromScript(project);
  }

  project.render = {
    status: "running",
    stage: "正在初始化片子工程…",
    step: 0,
    totalSteps: 6,
    progress: 3,
    startedAt: new Date().toISOString(),
    error: undefined,
    logs: [],
  };
  saveProject(project);
  activeJobs.add(projectId);

  void executePipeline(projectId).finally(() => {
    activeJobs.delete(projectId);
  });

  return project;
}

async function executePipeline(projectId: string): Promise<void> {
  const project = readProject(projectId);
  if (!project) return;

  const projDir = getProjectDir(projectId);
  const filmDir = path.join(projDir, "film");
  const py = getPythonBin();
  const ff = getFfmpegBin();

  try {
    // Stage 1: Scaffold fresh film workspace via scripts/new_film.mjs
    setStage(project, 1, "建片并按需挂载独立视觉引擎", 10);
    if (fs.existsSync(filmDir)) {
      fs.rmSync(filmDir, { recursive: true, force: true });
    }
    const newFilmArgs = [path.join(SCRIPTS_DIR, "new_film.mjs"), filmDir];
    if (project.aspect === "9:16") newFilmArgs.push("--vertical");
    if (project.track === "commerce") newFilmArgs.push("--module", "commerce");
    if (project.track === "store_visit") newFilmArgs.push("--module", "store_visit");

    await runProcess("node", newFilmArgs, projDir, (line) => appendLog(project, line));

    // Copy uploaded local images into film/assets/local/
    const assetFilmPaths: Record<string, string> = {};
    const localDstDir = path.join(filmDir, "assets", "local");
    fs.mkdirSync(localDstDir, { recursive: true });
    for (const asset of project.assets) {
      const src = path.join(projDir, asset.relPath);
      if (fs.existsSync(src)) {
        const baseName = path.basename(src);
        fs.copyFileSync(src, path.join(localDstDir, baseName));
        assetFilmPaths[asset.id] = `assets/local/${baseName}`;
      }
    }

    // Write script.json + film.js
    const scriptPath = path.join(filmDir, "script.json");
    fs.writeFileSync(scriptPath, JSON.stringify(buildScriptJson(project), null, 2) + "\n", "utf8");
    fs.writeFileSync(path.join(filmDir, "film.js"), buildFilmJs(project, assetFilmPaths), "utf8");

    // Stage 2: AI voiceover & timeline alignment
    setStage(project, 2, "AI 配音与时间线对齐", 28);
    await runProcess(py, [path.join(SCRIPTS_DIR, "tokenplan_voice.py"), scriptPath, "--redo"], projDir, (line) =>
      appendLog(project, line)
    );

    // Stage 3: Broadcast-grade audio mixing (-14 LUFS)
    setStage(project, 3, "广播级人声响度混音 (-14 LUFS)", 44);
    await runProcess(py, [path.join(SCRIPTS_DIR, "mix.py"), filmDir], projDir, (line) =>
      appendLog(project, line)
    );

    // Stage 4: Frame-by-frame motion graphics render
    const res = project.resolution === 1080 ? 1080 : 720;
    setStage(project, 4, `动效逐帧渲染 (${res}p)`, 60);
    const renderArgs = [
      path.join(SCRIPTS_DIR, "render.mjs"),
      "--dir",
      filmDir,
      "--video",
      "--h",
      String(res),
      "--cache",
    ];
    if (project.aiLabel) renderArgs.push("--ai-label");
    await runProcess("node", renderArgs, projDir, (line) => {
      appendLog(project, line);
      const m = line.match(/(\d+)\s*\/\s*(\d+)/);
      if (m) {
        const pct = Math.min(82, 60 + Math.round((Number(m[1]) / Math.max(1, Number(m[2]))) * 22));
        if (pct > project.render.progress) {
          project.render.progress = pct;
          saveProject(project);
        }
      }
    });

    // Stage 5: Mux video + mastered voiceover
    setStage(project, 5, "音画无损合成成片", 86);
    const visualMp4 = path.join(filmDir, "out", `visual_${res}.mp4`);
    const mixWav = path.join(filmDir, "mix_master.wav");
    const finalRel = `film/out/final_${res}p.mp4`;
    const finalMp4 = path.join(projDir, finalRel);

    await runProcess(
      ff,
      [
        "-y",
        "-loglevel",
        "error",
        "-i",
        visualMp4,
        "-i",
        mixWav,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-shortest",
        finalMp4,
      ],
      projDir,
      (line) => appendLog(project, line)
    );

    // Stage 6: SRT subtitles + multi-platform publish copy + GB 45438-2025 AIGC metadata
    setStage(project, 6, "打包 SRT 字幕、多平台文案与合规元数据", 94);
    const topicZh = project.track === "commerce" ? "卖货" : project.track === "store_visit" ? "探店" : "财经";
    const publishArgs = [
      path.join(SCRIPTS_DIR, "publish_pack.py"),
      filmDir,
      "--video",
      finalMp4,
      "--title",
      project.title,
      "--topic",
      topicZh,
    ];
    if (project.aiLabel) publishArgs.push("--ai-generated");
    await runProcess(py, publishArgs, projDir, (line) => appendLog(project, line)).catch((err) =>
      appendLog(project, `发布包提示：${err.message}`)
    );

    const dur = await probeDuration(finalMp4);
    const pubDir = path.join(filmDir, "out", "publish_pack");
    const hasSrt = fs.existsSync(path.join(pubDir, "subtitles.srt"));
    const hasCopy = fs.existsSync(path.join(pubDir, "publish_pack.md"));
    const aigcFiles = fs.existsSync(pubDir)
      ? fs.readdirSync(pubDir).filter((f) => f.endsWith(".mp4"))
      : [];

    project.output = {
      videoUrl: `/api/projects/${project.id}/files/${finalRel}?t=${Date.now()}`,
      videoRelPath: finalRel,
      srtUrl: hasSrt ? `/api/projects/${project.id}/files/film/out/publish_pack/subtitles.srt` : undefined,
      copyUrl: hasCopy ? `/api/projects/${project.id}/files/film/out/publish_pack/publish_pack.md` : undefined,
      aigcVideoUrl: aigcFiles[0]
        ? `/api/projects/${project.id}/files/film/out/publish_pack/${aigcFiles[0]}`
        : undefined,
      resolution: res,
      durationSec: dur,
      renderedAt: new Date().toISOString(),
    };
    project.render.status = "done";
    project.render.stage = "成片制作完成";
    project.render.step = 6;
    project.render.progress = 100;
    project.render.finishedAt = new Date().toISOString();
    appendLog(project, `成片已就绪：${finalRel}${dur ? `（时长 ${dur} 秒）` : ""}`);
  } catch (err: any) {
    project.render.status = "error";
    project.render.stage = "制作中断";
    project.render.error = err?.message || String(err);
    project.render.finishedAt = new Date().toISOString();
    appendLog(project, `出错：${project.render.error}`);
  }
}

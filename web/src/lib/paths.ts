import fs from "node:fs";
import path from "node:path";

/** Resolve repository root (parent of web/) reliably in both dev and production builds. */
export function getRepoRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "kit", "kit.js"))) {
    return cwd;
  }
  const parent = path.resolve(cwd, "..");
  if (fs.existsSync(path.join(parent, "kit", "kit.js"))) {
    return parent;
  }
  return parent;
}

export const REPO_ROOT = getRepoRoot();
export const STUDIO_DATA_DIR = path.join(REPO_ROOT, "studio_data");
export const PROJECTS_DIR = path.join(STUDIO_DATA_DIR, "projects");
export const SETTINGS_FILE = path.join(STUDIO_DATA_DIR, "settings.json");
export const KIT_DIR = path.join(REPO_ROOT, "kit");
export const GALLERY_DIR = path.join(KIT_DIR, "gallery");
export const SCRIPTS_DIR = path.join(REPO_ROOT, "scripts");
export const MODULES_DIR = path.join(REPO_ROOT, "modules");

export function readLocalJson(): Record<string, string> {
  try {
    const p = path.join(SCRIPTS_DIR, "local.json");
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    }
  } catch {
    // ignore missing or malformed optional local.json
  }
  return {};
}

export function getFfmpegBin(): string {
  const local = readLocalJson();
  return process.env.FFMPEG || local.ffmpeg || "ffmpeg";
}

export function getFfprobeBin(): string {
  const ff = getFfmpegBin();
  if (ff === "ffmpeg") return "ffprobe";
  const dir = path.dirname(ff);
  const candidate = path.join(dir, process.platform === "win32" ? "ffprobe.exe" : "ffprobe");
  return fs.existsSync(candidate) ? candidate : "ffprobe";
}

export function getPythonBin(): string {
  return process.env.PYTHON || "python";
}

export function getYtdlpBin(): string {
  const exe = process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
  const bundled = path.join(REPO_ROOT, "bin", "yt-dlp", exe);
  if (fs.existsSync(bundled)) return bundled;
  const local = readLocalJson();
  if (local.yt_dlp) {
    const p = path.resolve(REPO_ROOT, local.yt_dlp);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      const inner = path.join(p, exe);
      if (fs.existsSync(inner)) return inner;
    }
    return p;
  }
  return "yt-dlp";
}

export function safeJoin(baseDir: string, ...segments: string[]): string | null {
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, ...segments);
  if (target === resolvedBase || target.startsWith(resolvedBase + path.sep)) {
    return target;
  }
  return null;
}

export function ensureStudioDirs(): void {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

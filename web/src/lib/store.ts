import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureStudioDirs, PROJECTS_DIR, readLocalJson, SETTINGS_FILE } from "./paths";
import type { AspectId, DurationTierId, StudioSettings, TrackId, VideoProject } from "./types";

export const DEFAULT_SETTINGS: StudioSettings = {
  llmBaseUrl: "https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1",
  llmApiKey: "",
  llmModel: "deepseek-v4.1-flash-1017",
  ttsVoice: "longanlingxin",
  ttsRate: "+0%",
  imageApiBaseUrl: "https://token-plan.maas.qianwenaiapi.com/api/v1",
  imageApiKey: "",
  imageModel: "qwen-image-3.0-pro",
  videoApiBaseUrl: "https://autodl.art/api/v1/comfyui",
  videoApiKey: "",
  videoModel: "minimax_h3_b99_001",
};

function atomicWriteJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, filePath);
}

export function readSettings(): StudioSettings {
  ensureStudioDirs();
  let fileCfg: Partial<StudioSettings> = {};
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      fileCfg = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"));
    }
  } catch {
    // fallback to defaults
  }
  const local = readLocalJson();
  const qwenKey = process.env.QIANWEN_API_KEY || local.qianwen_api_key || fileCfg.llmApiKey || "";
  const autodlKey = process.env.AUTODL_COMFYUI_TOKEN || local.autodl_token || fileCfg.videoApiKey || "";
  return {
    ...DEFAULT_SETTINGS,
    ...fileCfg,
    llmBaseUrl: DEFAULT_SETTINGS.llmBaseUrl,
    llmModel: DEFAULT_SETTINGS.llmModel,
    llmApiKey: qwenKey,
    imageApiBaseUrl: DEFAULT_SETTINGS.imageApiBaseUrl,
    imageApiKey: qwenKey,
    imageModel: DEFAULT_SETTINGS.imageModel,
    videoApiBaseUrl: DEFAULT_SETTINGS.videoApiBaseUrl,
    videoApiKey: autodlKey,
    videoModel: DEFAULT_SETTINGS.videoModel,
  };
}

export function writeSettings(patch: Partial<StudioSettings>): StudioSettings {
  const current = readSettings();
  const next: StudioSettings = { ...current, ...patch };
  atomicWriteJson(SETTINGS_FILE, next);
  return next;
}

export function getProjectDir(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(PROJECTS_DIR, clean);
}

export function getProjectFile(id: string): string {
  return path.join(getProjectDir(id), "project.json");
}

export function listProjects(): VideoProject[] {
  ensureStudioDirs();
  const dirs = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  const projects: VideoProject[] = [];
  for (const d of dirs) {
    const pf = path.join(PROJECTS_DIR, d.name, "project.json");
    if (!fs.existsSync(pf)) continue;
    try {
      projects.push(JSON.parse(fs.readFileSync(pf, "utf8")) as VideoProject);
    } catch {
      // skip corrupted project json
    }
  }
  return projects.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

export function readProject(id: string): VideoProject | null {
  const pf = getProjectFile(id);
  if (!fs.existsSync(pf)) return null;
  try {
    return JSON.parse(fs.readFileSync(pf, "utf8")) as VideoProject;
  } catch {
    return null;
  }
}

export function saveProject(project: VideoProject): VideoProject {
  project.updatedAt = new Date().toISOString();
  atomicWriteJson(getProjectFile(project.id), project);
  return project;
}

export function deleteProject(id: string): boolean {
  const dir = getProjectDir(id);
  if (!fs.existsSync(dir)) return false;

  // Safely detach Windows directory junctions (e.g. film/fonts -> repo fonts/) before recursive delete
  const filmDir = path.join(dir, "film");
  if (fs.existsSync(filmDir)) {
    try {
      for (const entry of fs.readdirSync(filmDir)) {
        const full = path.join(filmDir, entry);
        try {
          const st = fs.lstatSync(full);
          if (st.isSymbolicLink()) {
            try {
              fs.rmdirSync(full);
            } catch {
              fs.unlinkSync(full);
            }
          }
        } catch {
          // ignore individual stat errors
        }
      }
    } catch {
      // ignore
    }
  }

  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

export function createProjectRecord(input: {
  title?: string;
  topic: string;
  track: TrackId;
  aspect?: AspectId;
  targetDuration?: DurationTierId;
  skeletonId?: string;
  themeId?: string;
  lookId?: string;
  templateId?: string;
  templateName?: string;
  voice?: string;
  clonedVoiceId?: string;
  rate?: string;
  extraMeta?: VideoProject["extraMeta"];
}): VideoProject {
  ensureStudioDirs();
  const settings = readSettings();
  const now = new Date().toISOString();
  const shortId = crypto.randomBytes(4).toString("hex");
  const prefix = input.track === "commerce" ? "cm" : input.track === "store_visit" ? "sv" : "fn";
  const id = `${prefix}_${Date.now().toString(36)}_${shortId}`;
  const defaultAspect: AspectId = input.aspect || (input.track === "finance" ? "16:9" : "9:16");
  const defaultSkeleton = input.skeletonId || (defaultAspect === "9:16" ? "K02" : "K01");
  const defaultTheme = input.themeId || "S01";
  const defaultLook =
    input.lookId ||
    (input.track === "commerce"
      ? "studio_product"
      : input.track === "store_visit"
      ? "food_appetizing"
      : undefined);

  const project: VideoProject = {
    id,
    title: (input.title || input.topic || "未命名成片").trim().slice(0, 48),
    topic: input.topic.trim(),
    track: input.track,
    aspect: defaultAspect,
    targetDuration: input.targetDuration || (input.track === "finance" ? "medium" : "short"),
    skeletonId: defaultSkeleton,
    themeId: defaultTheme,
    lookId: defaultLook,
    templateId: input.templateId,
    templateName: input.templateName,
    voice: input.voice || settings.ttsVoice || "longanlingxin",
    clonedVoiceId: input.clonedVoiceId,
    rate: input.rate || settings.ttsRate || "+0%",
    resolution: 720,
    aiLabel: false,
    extraMeta: input.extraMeta || {},
    script: [],
    shots: [],
    assets: [],
    compliance: { passed: true, findings: [] },
    render: {
      status: "idle",
      stage: "等待制作",
      step: 0,
      totalSteps: 6,
      progress: 0,
      logs: [],
    },
    createdAt: now,
    updatedAt: now,
  };

  fs.mkdirSync(path.join(getProjectDir(id), "uploads"), { recursive: true });
  return saveProject(project);
}

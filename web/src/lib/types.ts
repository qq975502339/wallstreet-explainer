export type TrackId = "finance" | "commerce" | "store_visit";
export type AspectId = "16:9" | "9:16";
export type ResolutionId = 720 | 1080;
export type DurationTierId = "short" | "medium" | "long" | "xl";

export interface StudioSettings {
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  ttsVoice: string;
  ttsRate: string;
  imageApiBaseUrl: string;
  imageApiKey: string;
  imageModel: string;
  videoApiBaseUrl: string;
  videoApiKey: string;
  videoModel: string;
}

export interface ScriptLine {
  id: string;
  text: string;
  gap: number;
  note?: string;
}

export interface StoryboardShot {
  id: string;
  lineId: string;
  scene: string;
  says: string;
  headline: string;
  subline: string;
  metric?: string;
  origMetric?: string;
  badge?: string;
  items?: string[];
  assetId?: string;
  aiVideoAssetId?: string;
  aiVideoStatus?: "idle" | "running" | "done" | "error";
  aiVideoWorkflow?: string;
  aiVideoError?: string;
  props?: Record<string, unknown>;
}

export interface ClonedVoice {
  id: string;
  name: string;
  fileName: string;
  relPath: string;
  status: "enrolled" | "reference_ready";
  remoteVoiceId?: string;
  note?: string;
  createdAt: string;
}

export interface UploadedAsset {
  id: string;
  name: string;
  relPath: string;
  mime: string;
  kind: "image" | "video" | "audio";
  role?: "media" | "presenter_photo" | "presenter_audio";
  size: number;
  uploadedAt: string;
}

export interface ComplianceFinding {
  lineId?: string;
  severity: "error" | "warn" | "info";
  category: string;
  match: string;
  suggestion: string;
  lineText?: string;
}

export interface RenderOutput {
  videoUrl: string;
  videoRelPath: string;
  srtUrl?: string;
  copyUrl?: string;
  aigcVideoUrl?: string;
  resolution: ResolutionId;
  durationSec?: number;
  renderedAt: string;
}

export interface RenderJobState {
  status: "idle" | "running" | "done" | "error";
  stage: string;
  step: number;
  totalSteps: number;
  progress: number;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
  logs: string[];
}

export interface VideoProject {
  id: string;
  title: string;
  topic: string;
  track: TrackId;
  aspect: AspectId;
  targetDuration?: DurationTierId;
  skeletonId: string;
  themeId: string;
  lookId?: string;
  templateId?: string;
  templateName?: string;
  voice: string;
  clonedVoiceId?: string;
  rate: string;
  resolution: ResolutionId;
  aiLabel: boolean;
  extraMeta?: {
    brandOrShop?: string;
    priceOrig?: string;
    priceNow?: string;
    location?: string;
    perCapita?: string;
    sellingPoints?: string;
  };
  script: ScriptLine[];
  shots: StoryboardShot[];
  assets: UploadedAsset[];
  presenterPhotoAssetId?: string;
  presenterAudioAssetId?: string;
  compliance: {
    checkedAt?: string;
    passed: boolean;
    findings: ComplianceFinding[];
  };
  render: RenderJobState;
  output?: RenderOutput;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogComponent {
  id: string;
  name: string;
  group: string;
  use: string;
  avoid?: string;
  params?: string;
  img: string;
  imgV?: string;
  aspect: "h" | "v" | "both";
  track: "core" | "commerce" | "store_visit";
}

export interface TemplateShotStep {
  slot: string;
  slotLabel: string;
  cameraName: string;
  cameraDesc: string;
}

export interface CatalogTemplate {
  id: string;
  name: string;
  tagline: string;
  group: string;
  groupZh: string;
  category: string;
  goodFor: string[];
  videoMode: string;
  videoModeZh: string;
  style: string;
  look: string;
  hint: string;
  shots: TemplateShotStep[];
  track: "commerce" | "store_visit";
}

export interface CatalogTheme {
  id: string;
  name: string;
  mode: "dark" | "light";
  tagline: string;
  fit: string;
  img: string;
}

export interface CatalogSkeleton {
  id: string;
  name: string;
  aspect: "horizontal" | "vertical";
  theme: string;
  tagline: string;
  preview: string;
  topics: string[];
  durationRange: string;
  locked: string[];
  swappable: string[];
  cutEverySec: [number, number];
  signature: string[];
}

export interface CatalogLook {
  id: string;
  name: string;
  desc: string;
  group: "studio" | "real";
  swatch: string;
  cssFilter: string;
}

export interface CatalogData {
  skeletons: CatalogSkeleton[];
  themes: CatalogTheme[];
  looks: CatalogLook[];
  components: CatalogComponent[];
  templates: CatalogTemplate[];
  voices: { id: string; label: string; desc: string }[];
}

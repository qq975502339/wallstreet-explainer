import fs from "node:fs";
import path from "node:path";
import { KIT_DIR, MODULES_DIR } from "./paths";
import type {
  CatalogComponent,
  CatalogData,
  CatalogLook,
  CatalogSkeleton,
  CatalogTemplate,
  CatalogTheme,
  TemplateShotStep,
} from "./types";

const GROUP_ZH: Record<string, string> = {
  product_show: "商品展示",
  lifestyle: "生活种草",
  presenter: "真人讲解",
  story: "剧情叙事",
  promo: "促销转化",
  creative: "创意视觉",
};

const VIDEO_MODE_ZH: Record<string, string> = {
  scene_demo: "场景实演",
  live_presenter: "真人口播",
  product_closeup: "商品特写",
  graphic_montage: "图文快剪",
};

const SLOT_ZH: Record<string, string> = {
  hook: "01 开场钩子",
  pain_point: "02 痛点共鸣",
  product_reveal: "02 主角亮相",
  social_proof: "02 口碑背书",
  demo: "03 核心演示",
  cta: "04 收尾转化",
};

const VALID_GOOD_FOR = new Set(["home", "food", "fashion", "beauty", "digital"]);

const LOOK_VISUALS: Record<string, { swatch: string; cssFilter: string }> = {
  studio_product: { swatch: "#242834", cssFilter: "contrast(1.06) saturate(1.04)" },
  warm_life: { swatch: "#c88d4b", cssFilter: "sepia(0.14) saturate(1.12) brightness(1.03)" },
  daylight_clean: { swatch: "#cfdbe8", cssFilter: "brightness(1.06) contrast(1.02) saturate(1.03)" },
  food_appetizing: { swatch: "#d96b2b", cssFilter: "sepia(0.16) saturate(1.24) contrast(1.05)" },
  premium_gray: { swatch: "#707784", cssFilter: "saturate(0.76) contrast(1.06)" },
  tech_cool: { swatch: "#365f9e", cssFilter: "hue-rotate(-8deg) saturate(1.14) contrast(1.08)" },
  forest_soft: { swatch: "#5a8a68", cssFilter: "hue-rotate(8deg) saturate(0.96) brightness(1.03)" },
  night_neon: { swatch: "#6b3d8f", cssFilter: "contrast(1.12) saturate(1.22)" },
  phone_raw: { swatch: "#8a857a", cssFilter: "none" },
  selfie_front: { swatch: "#a89886", cssFilter: "brightness(1.02) saturate(1.04)" },
  propped_static: { swatch: "#7e7a72", cssFilter: "contrast(1.02)" },
  dashcam_ride: { swatch: "#5b6d78", cssFilter: "contrast(1.14) saturate(0.84)" },
  old_dv: { swatch: "#b59555", cssFilter: "sepia(0.28) contrast(1.08) saturate(0.92)" },
  cctv_store: { swatch: "#3c686e", cssFilter: "hue-rotate(16deg) saturate(0.72) contrast(1.12)" },
};

const VOICES = [
  { id: "longanlingxin", label: "灵心 · 默认主线音色（推荐）", desc: "自然流畅，全赛道通用" },
  { id: "longanzhi", label: "安知 · 沉稳解说音色", desc: "沉着克制，适合深度拆解与测评" },
];

const CORE_COMPONENTS: CatalogComponent[] = [
  {
    id: "number",
    name: "大数字冲击",
    group: "核心财经",
    use: "全镜抛出一个决定性核心数字（估值、营收、亏损、价格反差）",
    avoid: "不要硬塞三四个数字",
    img: "/api/media/gallery/gif_h/number.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "discs",
    name: "多方对比圆盘",
    group: "核心财经",
    use: "2–4 家公司、品牌或主体按口播节拍依次亮出对比",
    img: "/api/media/gallery/gif_h/discs.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "bars",
    name: "柱状对比",
    group: "核心财经",
    use: "两三个数直观比高低，突出“差了一大截”的视觉压迫感",
    img: "/api/media/gallery/gif_h/bars.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "stats",
    name: "多指标排开",
    group: "核心财经",
    use: "2–4 个同源数字并列认一认（营收、利润、增速、现金流）",
    img: "/api/media/gallery/gif_h/stats.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "title",
    name: "片名与结论卡",
    group: "结构与包装",
    use: "开篇亮出核心问题，或收尾回扣一句话判断",
    img: "/api/media/gallery/gif_h/title.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "quote",
    name: "人物原话金句",
    group: "真画面与证据",
    use: "引用当事人的关键判断或重磅发言",
    img: "/api/media/gallery/gif_h/quote.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "chain",
    name: "因果链条",
    group: "关系和结构",
    use: "3–4 步把复杂因果逻辑一步步推演清楚",
    img: "/api/media/gallery/gif_h/chain.gif",
    aspect: "h",
    track: "core",
  },
  {
    id: "vp-words",
    name: "竖屏金句大字",
    group: "竖屏精装",
    use: "竖屏开场 2 秒抛核心悬念与反常识关键词",
    img: "/api/media/gallery/gif_v/vp-words.gif",
    aspect: "v",
    track: "core",
  },
  {
    id: "v-clip",
    name: "竖屏实拍画框",
    group: "竖屏精装",
    use: "全屏展示本地实拍图/现场画面并叠出 2 条核心事实标签",
    img: "/api/media/gallery/gif_v/v-clip.gif",
    aspect: "v",
    track: "core",
  },
  {
    id: "v-list",
    name: "竖屏要点收尾卡",
    group: "竖屏精装",
    use: "竖屏总结 2–3 条核心结论并落底一句判断",
    img: "/api/media/gallery/gif_v/vp-list.gif",
    aspect: "v",
    track: "core",
  },
];

function zhStr(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    const obj = v as Record<string, unknown>;
    if (typeof obj.zh === "string") return obj.zh;
    if (typeof obj.en === "string") return obj.en;
  }
  return fallback;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

let cachedCatalog: CatalogData | null = null;

export function getCatalog(forceReload = false): CatalogData {
  if (cachedCatalog && !forceReload) return cachedCatalog;

  // 1. Skeletons
  const skFile = readJsonSafe<{ skeletons?: Record<string, any> }>(
    path.join(KIT_DIR, "skeletons.json"),
    {}
  );
  const skeletons: CatalogSkeleton[] = Object.values(skFile.skeletons || {}).map((s) => ({
    id: s.id,
    name: s.name,
    aspect: s.aspect === "vertical" ? "vertical" : "horizontal",
    theme: s.look?.theme || "S01",
    tagline: s.tagline || "",
    preview: `/api/media/gallery/${s.previewImg || s.preview || "number.jpg"}`,
    topics: Array.isArray(s.topics) ? s.topics : [],
    durationRange: s.durationRange || "",
    locked: Array.isArray(s.locked) ? s.locked : [],
    swappable: Array.isArray(s.swappable) ? s.swappable : [],
    cutEverySec: Array.isArray(s.rhythm?.cutEverySec) ? s.rhythm.cutEverySec : [3.5, 6.5],
    signature: Array.isArray(s.components?.signature) ? s.components.signature : [],
  }));

  // 2. Themes
  const thFile = readJsonSafe<{ themes?: Record<string, any> }>(
    path.join(KIT_DIR, "themes.json"),
    {}
  );
  const themes: CatalogTheme[] = Object.values(thFile.themes || {}).map((t) => ({
    id: t.id,
    name: t.name,
    mode: t.mode === "light" ? "light" : "dark",
    tagline: t.tagline || "",
    fit: t.fit || "",
    img: `/api/media/gallery/themes/${t.id}.jpg`,
  }));

  // 3. Components: read full verified 309 core+ext GIFs from atlas.html DATA + 12 commerce/store_visit GIFs
  const components: CatalogComponent[] = [];
  const seen = new Set<string>();

  for (const modName of ["commerce", "store_visit"] as const) {
    const rawMeta = readJsonSafe<any>(
      path.join(MODULES_DIR, modName, "components_meta.json"),
      []
    );
    const list = Array.isArray(rawMeta) ? rawMeta : Object.values(rawMeta || {});
    for (const c of list) {
      seen.add(c.id);
      components.push({
        id: c.id,
        name: c.name,
        group: c.group || (modName === "commerce" ? "商业带货" : "实体探访"),
        use: c.use || "",
        avoid: c.avoid || "",
        params: c.params || "",
        img: `/api/media/gallery/mod_${modName}/${c.id}.gif`,
        imgV: `/api/media/gallery/mod_${modName}/${c.id}_v.gif`,
        aspect: "both",
        track: modName,
      });
    }
  }

  // Load all verified core horiz + core vert + ext GIFs from kit/gallery/atlas.html
  let loadedFromAtlas = false;
  try {
    const atlasRaw = fs.readFileSync(path.join(KIT_DIR, "gallery", "atlas.html"), "utf8");
    const m = atlasRaw.match(/const DATA = (\{[\s\S]*?\});/);
    if (m) {
      const atlasData = JSON.parse(m[1]);
      for (const h of atlasData.horiz || []) {
        if (seen.has(h.id)) continue;
        seen.add(h.id);
        components.push({
          id: h.id,
          name: h.name,
          group: h.group || "横屏视效",
          use: h.use || "",
          avoid: h.avoid || "",
          params: h.params || "",
          img: `/api/media/gallery/${h.img}`,
          aspect: "h",
          track: "core",
        });
      }
      for (const v of atlasData.vpro || []) {
        const existing = components.find((c) => c.id === v.id);
        if (existing) {
          existing.imgV = `/api/media/gallery/${v.img}`;
          existing.aspect = "both";
          continue;
        }
        seen.add(v.id);
        components.push({
          id: v.id,
          name: v.name,
          group: v.group || "竖屏视效",
          use: v.use || "",
          avoid: v.avoid || "",
          params: v.params || "",
          img: `/api/media/gallery/${v.img}`,
          imgV: `/api/media/gallery/${v.img}`,
          aspect: "v",
          track: "core",
        });
      }
      loadedFromAtlas = true;
    }
  } catch {
    // fallback below
  }

  if (!loadedFromAtlas) {
    for (const c of CORE_COMPONENTS) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        components.push(c);
      }
    }
    const extMeta = readJsonSafe<any[]>(path.join(KIT_DIR, "ext_meta.json"), []);
    for (const m of extMeta) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      components.push({
        id: m.id,
        name: m.name,
        group: m.group || "扩展视效",
        use: m.use || "",
        avoid: m.avoid || "",
        params: m.params || "",
        img: `/api/media/gallery/ext/${m.id}.gif`,
        imgV: m.horizOnly ? undefined : `/api/media/gallery/ext_v/${m.id}.gif`,
        aspect: m.horizOnly ? "h" : "both",
        track: "core",
      });
    }
  } else {
    // Ensure v-list alias maps to vp-list.gif for storyboard preview
    if (!seen.has("v-list")) {
      components.push({
        id: "v-list",
        name: "竖屏要点收尾卡",
        group: "竖屏精装",
        use: "竖屏总结 2–3 条核心结论并落底一句判断",
        img: "/api/media/gallery/gif_v/vp-list.gif",
        imgV: "/api/media/gallery/gif_v/vp-list.gif",
        aspect: "v",
        track: "core",
      });
    }
  }

  // 4. Camera presets lookup for 4-beat storyboard preview
  const camRaw = readJsonSafe<{ presets?: any[] }>(
    path.join(MODULES_DIR, "commerce", "camera_presets.json"),
    {}
  );
  const camMap = new Map<string, { name: string; desc: string }>();
  for (const c of camRaw.presets || []) {
    const cid = String(c.id || "");
    if (cid) {
      camMap.set(cid, { name: zhStr(c.name, cid), desc: zhStr(c.prompt) });
    }
  }

  // 5. Templates (375 commerce + 16 store_visit = 391)
  const templates: CatalogTemplate[] = [];
  for (const modName of ["commerce", "store_visit"] as const) {
    const raw = readJsonSafe<{ templates?: any[] }>(
      path.join(MODULES_DIR, modName, "templates.json"),
      {}
    );
    for (const t of raw.templates || []) {
      const id = String(t.id || "");
      const group = String(t.group || "product_show");
      const rawGoodFor: string[] = Array.isArray(t.goodFor)
        ? t.goodFor.map((x: unknown) => String(x)).filter((x: string) => VALID_GOOD_FOR.has(x))
        : [];
      const goodFor = rawGoodFor.length ? rawGoodFor : ["all"];
      const videoMode = String(t.videoMode || "scene_demo");
      const camPlan = (t.cameraPlan && typeof t.cameraPlan === "object" ? t.cameraPlan : {}) as Record<string, string>;
      const shots: TemplateShotStep[] = Object.entries(camPlan).map(([slot, camId], idx) => {
        const cam = camMap.get(String(camId));
        return {
          slot,
          slotLabel: SLOT_ZH[slot] || `0${idx + 1} 第${idx + 1}镜`,
          cameraName: cam?.name || String(camId),
          cameraDesc: cam?.desc || "",
        };
      });

      templates.push({
        id,
        name: zhStr(t.name, id),
        tagline: zhStr(t.tagline),
        group,
        groupZh: GROUP_ZH[group] || group,
        category: String(t.category || "all"),
        goodFor,
        videoMode,
        videoModeZh: VIDEO_MODE_ZH[videoMode] || "场景实演",
        style: String(t.styleType || t.style || ""),
        look: String(t.look || ""),
        hint: zhStr(t.scriptHint ?? t.hint),
        shots,
        track: modName,
      });
    }
  }

  // 5. Look Presets (14 commercial & store-visit visual grades)
  const lookRaw = readJsonSafe<{ presets?: any[] }>(
    path.join(MODULES_DIR, "commerce", "look_presets.json"),
    {}
  );
  const looks: CatalogLook[] = (lookRaw.presets || []).map((p) => {
    const id = String(p.id || "");
    const vis = LOOK_VISUALS[id] || { swatch: "#2a2e38", cssFilter: "none" };
    return {
      id,
      name: zhStr(p.name, id),
      desc: zhStr(p.image),
      group: p.group === "real" ? "real" : "studio",
      swatch: vis.swatch,
      cssFilter: vis.cssFilter,
    };
  });

  cachedCatalog = {
    skeletons,
    themes,
    looks,
    components,
    templates,
    voices: VOICES,
  };
  return cachedCatalog;
}

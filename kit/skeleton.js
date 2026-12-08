// kit/skeleton.js —— 骨架导演宪法运行时（由 scripts/teardown_skeleton.py 自动同步自 kit/skeletons.json）
// 用法：在 film.js 开头写一句 KIT.skeleton('K02') 即可自动套用对应皮肤、记录当前骨架并在 --check 时校验禁区组件。
(()=>{
/* SKELETONS_DATA_START */
const SKELETONS = {
  "K01": {
    "id": "K01",
    "name": "华尔街财经深度风",
    "status": "production",
    "aspect": "horizontal",
    "camera": "both",
    "look": { "theme": "S01", "themeOverrides": {}, "fontPack": "wallstreet", "coverLayout": "A" },
    "rhythm": { "cutEverySec": [3.5, 6.5], "brollMaxSec": 4.0, "breathCutSec": 0.16, "subMaxChars": 16, "targetLufs": -14 },
    "components": {
      "signature": ["number", "line", "article", "chain", "network", "host", "moneyflow", "redact"],
      "forbidden": ["vband", "vchest", "vheadside", "vbandstat", "danmaku"],
      "allowedFx": ["focus-pull", "spotlight", "bw", "glass", "frame", "sweep"]
    }
  },
  "K02": {
    "id": "K02",
    "name": "财经竖屏口播风（小Lin式）",
    "status": "production",
    "aspect": "vertical",
    "camera": "on",
    "look": { "theme": "S01", "themeOverrides": { "cap": "stroke" }, "fontPack": "xiaolin-talk", "coverLayout": "A" },
    "rhythm": { "cutEverySec": [4.0, 6.0], "brollMaxSec": 4.0, "breathCutSec": 0.15, "subMaxChars": 13, "targetLufs": -14 },
    "components": {
      "signature": ["vband", "vchest", "vheadside", "vbandstat", "vp-words", "vp-paper", "vp-number", "vp-chain"],
      "forbidden": ["wideside", "widecard", "widebanner", "wideframe", "widedata", "codediff", "heatmap"],
      "allowedFx": ["spotlight", "glass", "frame", "sweep"]
    }
  },
  "K03": {
    "id": "K03",
    "name": "横屏深度栏目长片风（子祺式）",
    "status": "production",
    "aspect": "horizontal",
    "camera": "on",
    "look": { "theme": "S08", "themeOverrides": { "cap": "stroke" }, "fontPack": "ziqi-wide", "coverLayout": "A" },
    "rhythm": { "cutEverySec": [9.0, 12.0], "brollMaxSec": 4.0, "breathCutSec": 0.20, "subMaxChars": 16, "targetLufs": -14 },
    "components": {
      "signature": ["wideside", "widecard", "widebanner", "wideframe", "widedata"],
      "forbidden": ["vband", "vchest", "vheadside", "vbandstat", "danmaku", "commentpop"],
      "allowedFx": ["focus-pull", "bw", "frame"]
    }
  },
  "K04": {
    "id": "K04",
    "name": "大头贴商业故事短剧风",
    "status": "production",
    "aspect": "horizontal",
    "camera": "off",
    "look": { "theme": "S03", "themeOverrides": {}, "fontPack": "business-fast", "coverLayout": "C" },
    "rhythm": { "cutEverySec": [2.5, 4.5], "brollMaxSec": 4.0, "breathCutSec": 0.14, "subMaxChars": 16, "targetLufs": -14 },
    "components": {
      "signature": ["person", "timeline", "quote", "comic"],
      "forbidden": ["codediff", "terminal", "heatmap", "widedata"],
      "allowedFx": ["bw", "frame"]
    }
  }
};
/* SKELETONS_DATA_END */

let _active = null;

function applySkeleton(id, overrides = null, el = null) {
  if (!id || id === 'none') {
    _active = null;
    const st = el || (typeof document !== 'undefined' ? document.querySelector('#stage') : null);
    if (st) st.removeAttribute('data-skeleton');
    return null;
  }
  const key = String(id).toUpperCase();
  const sk = SKELETONS[key];
  if (!sk) throw new Error(`未知导演骨架「${id}」，当前已入库：${Object.keys(SKELETONS).join(' / ')}`);
  _active = sk;
  const st = el || (typeof document !== 'undefined' ? document.querySelector('#stage') : null);
  if (st) st.setAttribute('data-skeleton', sk.id);
  const look = sk.look || {};
  const merged = Object.assign({}, look.themeOverrides || {}, overrides || {});
  const hasOvr = Object.keys(merged).length > 0;
  if (typeof window !== 'undefined' && window.KIT_THEME && look.theme) {
    window.KIT_THEME.apply(look.theme, hasOvr ? merged : null, st);
  }
  return sk;
}

const API = {
  SKELETONS,
  apply: applySkeleton,
  current: () => _active,
  list: () => Object.values(SKELETONS),
};
if (typeof window !== 'undefined') {
  window.KIT_SKELETON = API;
  if (window.KIT) {
    window.KIT.skeleton = applySkeleton;
    window.KIT.SKELETONS = SKELETONS;
    window.KIT.currentSkeleton = API.current;
  }
}
})();

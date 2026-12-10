import { getCatalog } from "./catalog";
import { getClonedVoice } from "./voices";
import type { ScriptLine, StoryboardShot, VideoProject } from "./types";

function extractNumberToken(text: string): string | undefined {
  const m = text.match(/([¥$￥]?\d+(?:\.\d+)?(?:万亿|亿|万|%|折|元|块|分|倍|mAh|W|g)?)/i);
  return m ? m[1] : undefined;
}

function splitBullets(text: string, fallback: string[]): string[] {
  const parts = text
    .split(/[、，,；;。]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 18);
  return parts.length >= 2 ? parts.slice(0, 3) : fallback;
}

/** Match each script line to a battle-tested Playwright scene component for the project's track & aspect. */
export function buildStoryboardFromScript(project: VideoProject): StoryboardShot[] {
  const lines = project.script;
  const total = lines.length;
  const isVert = project.aspect === "9:16";
  const m = project.extraMeta || {};
  const imageAssets = project.assets.filter((a) => a.kind === "image");

  return lines.map((line: ScriptLine, idx: number) => {
    const text = line.text;
    const isFirst = idx === 0;
    const isLast = idx === total - 1;
    const num = extractNumberToken(text);
    const autoAsset = imageAssets.length ? imageAssets[idx % imageAssets.length].id : undefined;

    if (project.track === "commerce") {
      if (isLast) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "cm_cta",
          says: line.note || "防挡收尾引导",
          headline: m.brandOrShop || project.title,
          subline: text.slice(0, 26),
          metric: m.priceNow || num || "¥149",
          badge: "点击左下角查看详情",
          assetId: autoAsset,
        };
      }
      if (/原价|到手|直降|活动价|只要|价格|¥|\d+元|\d+块/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "cm_pricedrop",
          says: line.note || "报价直降高潮",
          headline: m.brandOrShop || project.title,
          subline: "日常参考价对比活动到手价",
          origMetric: m.priceOrig || "¥299",
          metric: m.priceNow || num || "¥149",
          badge: "透明活动报价",
          assetId: autoAsset,
        };
      }
      if (/对比|旧款|之前|之后|拉开|差距/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "cm_beforeafter",
          says: line.note || "前后实测对比",
          headline: "实测对比一目了然",
          subline: text.slice(0, 28),
          items: ["常规方案：体验一般、细节偏糙", "实测表现：做工扎实、省心顺手"],
          assetId: autoAsset,
        };
      }
      if (/限时|倒计时|库存|档期|赠品/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "cm_countdown",
          says: line.note || "活动档期节奏",
          headline: m.brandOrShop || project.title,
          subline: text.slice(0, 28),
          badge: "活动档期透明说明",
          assetId: autoAsset,
        };
      }
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: isFirst && !autoAsset ? "cm_bullets" : "cm_bullets",
        says: line.note || "硬核卖点亮出",
        headline: isFirst ? m.brandOrShop || project.title : "实测核心卖点",
        subline: text.slice(0, 26),
        items: splitBullets(m.sellingPoints || text, ["核心参数实测在线", "日常高频刚需设计", "透明规格售后省心"]),
        assetId: autoAsset,
      };
    }

    if (project.track === "store_visit") {
      if (isFirst) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "sv_storecard",
          says: line.note || "进门 3 秒交待坐标与人均",
          headline: m.brandOrShop || project.title,
          subline: m.location || "热门商圈地铁口步行可达",
          metric: m.perCapita || num || "¥68",
          badge: "自费实探记录",
          assetId: autoAsset,
        };
      }
      if (isLast) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "sv_cta",
          says: line.note || "防挡团购定位收尾",
          headline: m.brandOrShop || project.title,
          subline: text.slice(0, 28),
          badge: "左下角查看门店定位与套餐",
          assetId: autoAsset,
        };
      }
      if (/后厨|明档|食材|现切|排队|等位|卫生/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "sv_kitchen",
          says: line.note || "后厨明档验真",
          headline: "直拍后厨明档 · 细节验真",
          subline: text.slice(0, 28),
          items: ["明档现制看得见", "食材新鲜度实拍核验", "高峰等位实况记录"],
          assetId: autoAsset,
        };
      }
      if (/团购|双人餐|省|核算|原价|实付|性价比/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "sv_dealaudit",
          says: line.note || "团购价格验真",
          headline: "团购套餐按菜单逐项算账",
          subline: text.slice(0, 26),
          origMetric: m.priceOrig || "¥186",
          metric: m.priceNow || num || "¥99",
          assetId: autoAsset,
        };
      }
      if (/同款|在家|复刻|外卖/.test(text)) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "sv_store2home",
          says: line.note || "探店转同款对比",
          headline: "线下名店 vs 居家复刻对比",
          subline: text.slice(0, 26),
          assetId: autoAsset,
        };
      }
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "sv_menucheck",
        says: line.note || "招牌菜实测打分",
        headline: "招牌实测逐项打分",
        subline: text.slice(0, 26),
        items: ["招牌主菜 · 9.2 分 · 必点", "人气配菜 · 8.6 分 · 推荐", "常规饮品 · 6.8 分 · 按需"],
        assetId: autoAsset,
      };
    }

    // Finance / Explainer track
    if (isVert) {
      if (isFirst) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "vp-words",
          says: line.note || "开场核心悬念大字",
          headline: project.title.slice(0, 14),
          subline: text.slice(0, 22),
          assetId: autoAsset,
        };
      }
      if (isLast) {
        return {
          id: `shot_${idx + 1}`,
          lineId: line.id,
          scene: "v-list",
          says: line.note || "竖屏要点结论收尾",
          headline: "一句话看懂核心",
          subline: text.slice(0, 26),
          items: splitBullets(text, ["看清真实资金流向", "避开短期情绪噪音"]),
          assetId: autoAsset,
        };
      }
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "v-clip",
        says: line.note || "竖屏实拍与事实卡",
        headline: text.slice(0, 14),
        subline: text.slice(0, 28),
        items: splitBullets(text, ["关键事实一", "关键事实二"]).slice(0, 2),
        assetId: autoAsset,
      };
    }

    // Finance Horizontal 16:9
    if (isFirst) {
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "number",
        says: line.note || "开篇核心反差大数字",
        headline: project.title,
        subline: text.slice(0, 28),
        metric: num || "TOP 1%",
        assetId: autoAsset,
      };
    }
    if (isLast) {
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "title",
        says: line.note || "回扣主题与核心判断",
        headline: project.title,
        subline: text.slice(0, 30),
        assetId: autoAsset,
      };
    }
    if (/对比|几家|头部|玩家|谁|巨头|高下/.test(text)) {
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "discs",
        says: line.note || "多方格局对比",
        headline: "核心玩家格局",
        subline: text.slice(0, 28),
        items: ["上游筹码方", "中游平台方", "下游买单方"],
        assetId: autoAsset,
      };
    }
    if (/链条|三步|推演|传导|因果|底牌/.test(text)) {
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "chain",
        says: line.note || "底层逻辑链条",
        headline: "底层传导链条",
        subline: text.slice(0, 28),
        items: ["信号触发", "资金重估", "格局定型"],
        assetId: autoAsset,
      };
    }
    if (num) {
      return {
        id: `shot_${idx + 1}`,
        lineId: line.id,
        scene: "bars",
        says: line.note || "关键数字柱状对比",
        headline: text.slice(0, 18),
        subline: text.slice(0, 28),
        metric: num,
        items: ["基准水平", "当前突破"],
        assetId: autoAsset,
      };
    }
    return {
      id: `shot_${idx + 1}`,
      lineId: line.id,
      scene: "quote",
      says: line.note || "核心观点强调",
      headline: text.slice(0, 22),
      subline: project.title,
      assetId: autoAsset,
    };
  });
}

function j(v: unknown): string {
  return JSON.stringify(v);
}

/** Generate rock-solid `script.json` for `scripts/tokenplan_voice.py`. */
export function buildScriptJson(project: VideoProject) {
  const cloned = project.clonedVoiceId ? getClonedVoice(project.clonedVoiceId) : undefined;
  const voice =
    cloned?.remoteVoiceId ||
    (project.voice && !project.voice.startsWith("zh-CN-") ? project.voice : "longanlingxin");
  return {
    voice,
    tts_model: "qwen-audio-3.0-tts-plus",
    rate: project.rate || "+0%",
    pre: 0.25,
    lines: project.script.map((l) => ({
      id: l.id,
      text: l.text,
      gap: typeof l.gap === "number" ? l.gap : 0.3,
    })),
  };
}

/** Compile guaranteed-valid `film.js` compatible with `starter/`, `starter-v/`, and commerce/store_visit kits. */
export function buildFilmJs(
  project: VideoProject,
  assetFilmPaths: Record<string, string>
): string {
  const isVert = project.aspect === "9:16";
  const shots = project.shots.length ? project.shots : buildStoryboardFromScript(project);
  const lines = project.script;

  const pickImg = (shot: StoryboardShot, fallbackPh: string): string => {
    if (shot.assetId && assetFilmPaths[shot.assetId]) {
      return assetFilmPaths[shot.assetId];
    }
    return `assets/kit/ph/${fallbackPh}`;
  };

  const shotObjs = shots.map((s, idx) => {
    const nextLine = lines[idx + 1];
    const until = nextLine ? `@${nextLine.id}` : undefined;
    const base: Record<string, unknown> = {
      scene: s.scene,
      says: s.says || s.headline || `第 ${idx + 1} 镜`,
    };
    if (until) base.until = until;

    switch (s.scene) {
      case "cm_pricedrop":
        Object.assign(base, {
          img: pickImg(s, "stage.jpg"),
          title: s.headline || project.title,
          orig: s.origMetric || project.extraMeta?.priceOrig || "¥299",
          price: s.metric || project.extraMeta?.priceNow || "¥149",
          badge: s.badge || "限时活动报价",
          sub: s.subline || "日常参考价对比活动到手价",
          note: "具体以当前下单页实时活动价为准",
        });
        break;
      case "cm_bullets":
        Object.assign(base, {
          img: pickImg(s, "chip.jpg"),
          title: s.headline || "核心参数实测",
          tag: "硬核卖点",
          items: (s.items && s.items.length ? s.items : ["核心指标在线", "做工用料扎实", "日常高频实用"])
            .slice(0, 4)
            .map((t, i) => ({ label: `实测要点 ${i + 1}`, val: t })),
        });
        break;
      case "cm_beforeafter":
        Object.assign(base, {
          beforeImg: pickImg(s, "site.jpg"),
          afterImg: pickImg(s, "city.jpg"),
          title: s.headline || "前后实测对比",
          beforeLabel: s.items?.[0] || "使用前 · 常规体验",
          afterLabel: s.items?.[1] || "使用后 · 实测升级",
          delta: s.metric || "体验明显提升",
          note: s.subline || "同场景实拍对比，个体体验存在差异",
        });
        break;
      case "cm_countdown":
        Object.assign(base, {
          img: pickImg(s, "servers.jpg"),
          label: s.badge || "本档活动截止",
          timer: s.metric || "今晚 24:00",
          progress: 0.76,
          sub: s.subline || s.headline || "活动规格以商品页实时展示为准",
          note: "真实活动节点提示",
        });
        break;
      case "cm_cta":
        Object.assign(base, {
          img: pickImg(s, "stage.jpg"),
          text: s.headline || "同款链接放左下角了",
          sub: s.subline || "规格参数与实时活动价点开即看",
          badge: s.badge || "左下角同款入口",
        });
        break;
      case "cm_shopqr":
        Object.assign(base, {
          img: pickImg(s, "city.jpg"),
          title: s.headline || "扫码查看同款详情",
          price: s.metric || project.extraMeta?.priceNow || "¥149",
          tip: s.subline || "微信长按 / 扫码直达商品页",
          brand: project.extraMeta?.brandOrShop || "好物实测间",
        });
        break;
      case "sv_storecard":
        Object.assign(base, {
          img: pickImg(s, "city.jpg"),
          shop: s.headline || project.extraMeta?.brandOrShop || project.title,
          area: s.subline || project.extraMeta?.location || "商圈地铁口步行可达",
          perCapita: s.metric || project.extraMeta?.perCapita || "¥68",
          hours: "11:00–22:00",
          queue: "饭点建议错峰或提前取号",
          disclosure: s.badge || "自费实探",
        });
        break;
      case "sv_menucheck":
        Object.assign(base, {
          img: pickImg(s, "stage.jpg"),
          title: s.headline || "招牌实测打分单",
          items: (s.items && s.items.length ? s.items : ["招牌主菜", "特色配菜", "手打饮品"])
            .slice(0, 3)
            .map((raw, i) => ({
              name: raw.split("·")[0].trim() || raw,
              price: i === 0 ? "¥68" : i === 1 ? "¥28" : "¥18",
              score: i === 0 ? "9.2" : i === 1 ? "8.6" : "6.8",
              verdict: i === 2 ? "按需点单" : "推荐实测",
              warn: i === 2,
            })),
        });
        break;
      case "sv_dealaudit":
        Object.assign(base, {
          img: pickImg(s, "servers.jpg"),
          title: s.headline || "团购套餐按菜单逐项算账",
          menuPrice: s.origMetric || project.extraMeta?.priceOrig || "¥186",
          dealPrice: s.metric || project.extraMeta?.priceNow || "¥99",
          saveText: "团购实测立省",
          rules: [s.subline || "按门店菜单逐项核对", "周末通用以团购页为准", "未核销随时退"],
        });
        break;
      case "sv_kitchen":
        Object.assign(base, {
          img: pickImg(s, "site.jpg"),
          detailImg: pickImg(s, "chip.jpg"),
          title: s.headline || "直拍后厨明档 · 细节验真",
          badge: "现场实拍",
          checks: s.items && s.items.length ? s.items.slice(0, 3) : ["明档现制可见", "食材保质清晰", "操作台面整洁"],
        });
        break;
      case "sv_store2home":
        Object.assign(base, {
          storeImg: pickImg(s, "crowd.jpg"),
          homeImg: pickImg(s, "stage.jpg"),
          title: s.headline || "线下名店 vs 居家同款",
          storeLabel: "门店现点 · 高峰需排队",
          homeLabel: "居家同款 · 省时复刻",
          storePrice: project.extraMeta?.priceOrig || "¥68 / 份",
          homePrice: project.extraMeta?.priceNow || "¥19.9 / 份",
        });
        break;
      case "sv_cta":
        Object.assign(base, {
          img: pickImg(s, "city.jpg"),
          shop: s.headline || project.extraMeta?.brandOrShop || project.title,
          deal: s.badge || "团购套餐已挂好 · 随时退",
          tip: s.subline || "左下角门店定位点开即可查看详情",
        });
        break;
      case "vp-words": {
        const cleanTitle = (s.headline || project.title || "核心悬念").slice(0, 12);
        const half = Math.max(2, Math.floor(cleanTitle.length / 2));
        Object.assign(base, {
          words: [
            { text: cleanTitle.slice(0, half) },
            { text: cleanTitle.slice(half) || "真相", fx: "flip" },
          ],
        });
        break;
      }
      case "v-clip":
        Object.assign(base, {
          img: pickImg(s, "city.jpg"),
          title: `<em>${s.headline || "核心现场"}</em>`,
          tags: (s.items && s.items.length ? s.items : ["关键事实一", "关键事实二"])
            .slice(0, 2)
            .map((t) => ({ text: t })),
        });
        break;
      case "v-list":
        Object.assign(base, {
          title: s.headline || "核心结论",
          items: (s.items && s.items.length ? s.items : ["第一层逻辑", "第二层结论"]).slice(0, 3),
          answer: s.subline || project.title,
        });
        break;
      case "number":
        Object.assign(base, {
          value: s.metric || "7250亿",
          brow: s.headline || project.title,
          en: "KEY FIGURE",
        });
        break;
      case "discs":
        Object.assign(base, {
          items: (s.items && s.items.length ? s.items : ["上游主导", "平台博弈", "市场格局"])
            .slice(0, 3)
            .map((name, i) => ({
              id: `d${i}`,
              name,
              color: i === 0 ? "blue" : i === 1 ? "gold" : "green",
            })),
        });
        break;
      case "bars":
        Object.assign(base, {
          title: s.headline || "核心数据对比",
          items: [
            { label: s.items?.[0] || "常规基准", val: 38, text: "基准线" },
            { label: s.items?.[1] || "最新突破", val: 92, text: s.metric || "显著拉升", hot: true },
          ],
        });
        break;
      case "chain":
        Object.assign(base, {
          title: s.headline || "因果传导链",
          steps: (s.items && s.items.length ? s.items : ["变量触发", "市场重估", "最终结果"]).slice(0, 4),
        });
        break;
      case "quote":
        Object.assign(base, {
          quote: s.headline || s.subline || project.title,
          who: s.subline || "核心判断",
        });
        break;
      case "title":
      default:
        base.scene = isVert ? "v-list" : "title";
        if (isVert) {
          Object.assign(base, {
            title: s.headline || project.title,
            items: (s.items && s.items.length ? s.items : ["核心要点一", "核心要点二"]).slice(0, 3),
            answer: s.subline || project.title,
          });
        } else {
          Object.assign(base, {
            title: s.headline || project.title,
            en: "CONCLUSION",
            items: [pickImg(s, "servers.jpg"), "assets/kit/ph/site.jpg", "assets/kit/ph/city.jpg"],
          });
        }
        break;
    }

    return base;
  });

  const themeLine =
    project.track === "finance" && project.themeId && project.themeId !== "S01"
      ? `KIT.theme(${j(project.themeId)});\n`
      : "";
  const matchedLook =
    project.track !== "finance" && project.lookId
      ? getCatalog().looks.find((l) => l.id === project.lookId)
      : undefined;
  const lookLine =
    matchedLook && matchedLook.cssFilter && matchedLook.cssFilter !== "none"
      ? `if(F.stage)F.stage.style.filter=${j(matchedLook.cssFilter)};\n`
      : "";

  if (isVert) {
    return `window.ready=(async()=>{
const F=await FB.init({
  counts:['assets/clips/counts.json'],
  fonts:KIT.FONTS,
  subMax:13,
});
const K=await KIT.use(F);
await KIT_VERT.use(K,{skin:'dark',brand:''});
KIT_VPRO.theme({accent:'#d4a64a',bg:'assets/kit/ph/city.jpg'});
${themeLine}${lookLine}await K.film(${JSON.stringify(shotObjs, null, 2)});
return K.go();
})();
`;
  }

  return `window.ready=(async()=>{
const F=await FB.init({
  counts:['assets/clips/counts.json'],
  cuts:[],
  fonts:KIT.FONTS,
});
const K=await KIT.use(F);
${themeLine}${lookLine}await K.film(${JSON.stringify(shotObjs, null, 2)});
return K.go();
})();
`;
}

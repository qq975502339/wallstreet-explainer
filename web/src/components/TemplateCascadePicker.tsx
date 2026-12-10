"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Film,
  Layers,
  Search,
  X,
} from "lucide-react";
import type { CatalogTemplate } from "@/lib/types";

interface Props {
  track: "commerce" | "store_visit";
  templates: CatalogTemplate[];
  selectedId: string;
  onSelect: (tpl: CatalogTemplate | null) => void;
}

const COMMERCE_L1: { id: string; label: string; desc: string }[] = [
  { id: "home", label: "家居家电", desc: "收纳 · 厨电 · 日用百货" },
  { id: "food", label: "食品美食", desc: "零食 · 生鲜 · 饮品冲调" },
  { id: "fashion", label: "服饰穿搭", desc: "女装 · 男装 · 鞋包配饰" },
  { id: "beauty", label: "美妆护肤", desc: "护肤 · 彩妆 · 个护香氛" },
  { id: "digital", label: "数码 3C", desc: "手机配件 · 影音 · 智能硬件" },
  { id: "all", label: "全品类通用", desc: "不限行业 · 通用爆款结构" },
];

const STORE_L1: { id: string; label: string; desc: string }[] = [
  { id: "food", label: "餐饮美食", desc: "火锅 · 烧烤 · 小吃 · 饮品店" },
  { id: "all", label: "酒店与全业态", desc: "酒店民宿 · 商圈 · 综合门店" },
  { id: "beauty", label: "美妆零售体验", desc: "美业 · 买手店 · 体验门店" },
];

const COMMERCE_L2_ORDER: { id: string; label: string; desc: string }[] = [
  { id: "product_show", label: "商品展示", desc: "高质感秀外观与卖点" },
  { id: "lifestyle", label: "生活种草", desc: "真实日常使用场景带入" },
  { id: "presenter", label: "真人讲解", desc: "达人/店主对镜口播安利" },
  { id: "story", label: "剧情叙事", desc: "反转痛点与情景小短剧" },
  { id: "promo", label: "促销转化", desc: "直降比价与限时逼单" },
  { id: "creative", label: "创意视觉", desc: "强冲击画面吸睛停留" },
];

const STORE_L2_ORDER: { id: string; label: string; desc: string }[] = [
  { id: "lifestyle", label: "实地探店", desc: "进店实测 · 后厨 · 逛吃" },
  { id: "promo", label: "团购验真", desc: "套餐算账 · 会员日 · 拼团" },
  { id: "product_show", label: "菜品特写", desc: "第一口试吃 · 食欲暖光" },
  { id: "presenter", label: "真人实测", desc: "店员榜单 · 蒙眼盲测" },
  { id: "story", label: "趣味剧情", desc: "名店复刻 · 挑战实拍" },
  { id: "creative", label: "空间穿梭", desc: "一镜到底看全店环境" },
];

export function TemplateCascadePicker({ track, templates, selectedId, onSelect }: Props) {
  const l1Defs = track === "store_visit" ? STORE_L1 : COMMERCE_L1;
  const l2Defs = track === "store_visit" ? STORE_L2_ORDER : COMMERCE_L2_ORDER;

  const [collapsed, setCollapsed] = useState(false);
  const [kw, setKw] = useState("");

  // Level 1 options that actually contain templates
  const l1List = useMemo(() => {
    return l1Defs
      .map((item) => ({
        ...item,
        count: templates.filter((t) => t.goodFor.includes(item.id)).length,
      }))
      .filter((item) => item.count > 0);
  }, [l1Defs, templates]);

  const [activeL1, setActiveL1] = useState<string>("");
  const [activeL2, setActiveL2] = useState<string>("");

  // Keep L1 valid when switching tracks or when a template is pre-selected via URL
  useEffect(() => {
    setKw("");
    const sel = selectedId ? templates.find((t) => t.id === selectedId) : null;
    if (sel) {
      if (!activeL1 || !sel.goodFor.includes(activeL1)) {
        const matchedL1 = l1List.find((x) => sel.goodFor.includes(x.id))?.id || l1List[0]?.id || "";
        setActiveL1(matchedL1);
      }
      setActiveL2(sel.group);
      return;
    }
    if (l1List.length > 0 && !l1List.some((x) => x.id === activeL1)) {
      setActiveL1(l1List[0].id);
    }
  }, [track, selectedId, templates, l1List]);

  // Level 2 options under active L1
  const l2List = useMemo(() => {
    const underL1 = templates.filter((t) => t.goodFor.includes(activeL1));
    return l2Defs
      .map((item) => ({
        ...item,
        count: underL1.filter((t) => t.group === item.id).length,
      }))
      .filter((item) => item.count > 0);
  }, [templates, activeL1, l2Defs]);

  // Keep L2 valid when L1 changes
  useEffect(() => {
    if (l2List.length > 0 && !l2List.some((x) => x.id === activeL2)) {
      setActiveL2(l2List[0].id);
    }
  }, [l2List, activeL2]);

  // Level 3 templates (either search results across current track or filtered by L1 + L2)
  const searchActive = kw.trim().length > 0;
  const l3List = useMemo(() => {
    const q = kw.trim().toLowerCase();
    if (q) {
      return templates.filter((t) =>
        `${t.name} ${t.tagline} ${t.hint} ${t.groupZh} ${t.videoModeZh}`.toLowerCase().includes(q)
      );
    }
    return templates.filter((t) => t.goodFor.includes(activeL1) && t.group === activeL2);
  }, [templates, activeL1, activeL2, kw]);

  const selectedTpl = useMemo(
    () => (selectedId ? templates.find((t) => t.id === selectedId) || null : null),
    [templates, selectedId]
  );

  const l1LabelOf = (id: string) => l1Defs.find((x) => x.id === id)?.label || "全品类通用";
  const l2LabelOf = (id: string) => l2Defs.find((x) => x.id === id)?.label || id;

  if (templates.length === 0) return null;

  return (
    <section
      className="rounded-lg border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--line)" }}
    >
      {/* Top Bar */}
      <div
        className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0"
            style={{ background: "var(--brass-soft)", color: "var(--brass)" }}
          >
            <Layers size={15} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold">
                {track === "commerce" ? "商业带货成片模板 · 三级分类选片" : "实体探访成片模板 · 三级分类选片"}
              </h2>
              <span
                className="text-[11px] px-2 py-0.5 rounded font-medium"
                style={{ background: "var(--surface-2)", color: "var(--muted)" }}
              >
                共 {templates.length} 套
              </span>
              {selectedTpl && (
                <span
                  className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1"
                  style={{ background: "var(--brass-soft)", color: "var(--brass)" }}
                >
                  已选：{selectedTpl.name}
                  <button
                    type="button"
                    onClick={() => onSelect(null)}
                    aria-label="取消选中模板"
                    className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </span>
              )}
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
              ① 选行业品类 → ② 选内容玩法 → ③ 选具体模板，选中后自动带入对应分镜拍法与写稿套路（也可留空由 AI 智能匹配）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!collapsed && (
            <div className="relative w-52 sm:w-60">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                value={kw}
                onChange={(e) => setKw(e.target.value)}
                placeholder="快速搜模板名或卖点…"
                className="w-full pl-8 pr-7 py-1.5 rounded-md border text-xs"
                style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
              />
              {kw && (
                <button
                  type="button"
                  onClick={() => setKw("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer shrink-0"
            style={{ borderColor: "var(--line-strong)", color: "var(--muted)", background: "var(--bg)" }}
          >
            {collapsed ? (
              <>
                展开三级菜单 <ChevronDown size={13} />
              </>
            ) : (
              <>
                收起 <ChevronUp size={13} />
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3-Level Cascading Columns */}
      {!collapsed && (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Column 1: Level 1 Industry */}
          <div
            className="lg:col-span-3 border-b lg:border-b-0 lg:border-r flex flex-col"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          >
            <div
              className="px-4 py-2 border-b text-[11px] font-semibold flex items-center justify-between"
              style={{ borderColor: "var(--line)", color: "var(--muted)" }}
            >
              <span>一级 · 选行业品类</span>
              <span>{l1List.length} 类</span>
            </div>
            <div className="p-2 space-y-1 lg:h-[304px] overflow-y-auto">
              {l1List.map((item) => {
                const active = !searchActive && activeL1 === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setKw("");
                      setActiveL1(item.id);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-md border transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    style={{
                      background: active ? "var(--brass-soft)" : "transparent",
                      borderColor: active ? "var(--brass)" : "transparent",
                      color: active ? "var(--brass)" : "var(--ink)",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div
                        className="text-[11px] truncate mt-0.5"
                        style={{ color: active ? "var(--brass)" : "var(--muted)", opacity: active ? 0.85 : 1 }}
                      >
                        {item.desc}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="text-[11px] px-1.5 py-0.5 rounded font-mono"
                        style={{
                          background: active ? "var(--brass)" : "var(--surface-2)",
                          color: active ? "var(--brass-ink)" : "var(--muted)",
                        }}
                      >
                        {item.count}
                      </span>
                      <ChevronRight size={13} style={{ opacity: active ? 1 : 0.4 }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column 2: Level 2 Creative Group */}
          <div
            className="lg:col-span-3 border-b lg:border-b-0 lg:border-r flex flex-col"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          >
            <div
              className="px-4 py-2 border-b text-[11px] font-semibold flex items-center justify-between"
              style={{ borderColor: "var(--line)", color: "var(--muted)" }}
            >
              <span>二级 · 选内容玩法</span>
              <span>{l2List.length} 种</span>
            </div>
            <div className="p-2 space-y-1 lg:h-[304px] overflow-y-auto">
              {l2List.map((item) => {
                const active = !searchActive && activeL2 === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setKw("");
                      setActiveL2(item.id);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-md border transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    style={{
                      background: active ? "var(--brass-soft)" : "transparent",
                      borderColor: active ? "var(--brass)" : "transparent",
                      color: active ? "var(--brass)" : "var(--ink)",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div
                        className="text-[11px] truncate mt-0.5"
                        style={{ color: active ? "var(--brass)" : "var(--muted)", opacity: active ? 0.85 : 1 }}
                      >
                        {item.desc}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="text-[11px] px-1.5 py-0.5 rounded font-mono"
                        style={{
                          background: active ? "var(--brass)" : "var(--surface-2)",
                          color: active ? "var(--brass-ink)" : "var(--muted)",
                        }}
                      >
                        {item.count}
                      </span>
                      <ChevronRight size={13} style={{ opacity: active ? 1 : 0.4 }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column 3: Level 3 Specific Templates */}
          <div className="lg:col-span-6 flex flex-col" style={{ background: "var(--surface)" }}>
            <div
              className="px-4 py-2 border-b text-[11px] font-semibold flex items-center justify-between gap-2"
              style={{ borderColor: "var(--line)", color: "var(--muted)" }}
            >
              <span className="truncate">
                {searchActive
                  ? `搜索结果：「${kw.trim()}」`
                  : `三级 · 具体模板（${l1LabelOf(activeL1)} › ${l2LabelOf(activeL2)}）`}
              </span>
              <span className="shrink-0">{l3List.length} 套可选</span>
            </div>

            <div className="p-3 lg:h-[304px] overflow-y-auto">
              {l3List.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-8 gap-2">
                  <div className="text-xs font-semibold">当前关键词下没有匹配的模板</div>
                  <button
                    type="button"
                    onClick={() => setKw("")}
                    className="text-xs underline cursor-pointer"
                    style={{ color: "var(--brass)" }}
                  >
                    清空搜索，返回三级分类
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {l3List.map((tpl) => {
                    const active = selectedId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onSelect(active ? null : tpl)}
                        className="text-left p-3 rounded-md border transition-colors cursor-pointer flex flex-col justify-between gap-1.5"
                        style={{
                          background: active ? "var(--brass-soft)" : "var(--bg)",
                          borderColor: active ? "var(--brass)" : "var(--line)",
                          boxShadow: active ? "0 0 0 1px var(--brass)" : "none",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold leading-snug">{tpl.name}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded"
                              style={{
                                background: active ? "var(--brass)" : "var(--surface-2)",
                                color: active ? "var(--brass-ink)" : "var(--muted)",
                              }}
                            >
                              {tpl.videoModeZh}
                            </span>
                            {active && <Check size={13} style={{ color: "var(--brass)" }} />}
                          </div>
                        </div>
                        <div
                          className="text-[11px] leading-relaxed line-clamp-2"
                          style={{ color: "var(--muted)" }}
                        >
                          {tpl.tagline}
                        </div>
                        {searchActive && (
                          <div className="text-[10px]" style={{ color: "var(--brass)" }}>
                            {l1LabelOf(tpl.goodFor[0] || "all")} › {l2LabelOf(tpl.group)}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Selected Template Preview Footer */}
      {selectedTpl && (
        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ borderColor: "var(--line)", background: "var(--bg)" }}
        >
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold flex items-center gap-1.5" style={{ color: "var(--brass)" }}>
                <Film size={13} />
                当前已选：
                {l1LabelOf(
                  selectedTpl.goodFor.includes(activeL1) ? activeL1 : selectedTpl.goodFor[0] || "all"
                )}{" "}
                › {l2LabelOf(selectedTpl.group)} › {selectedTpl.name}
              </span>
              <span
                className="text-[11px] px-2 py-0.5 rounded"
                style={{ background: "var(--surface-2)", color: "var(--ink)" }}
              >
                {selectedTpl.videoModeZh}
              </span>
            </div>
            {selectedTpl.shots.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: "var(--muted)" }}>
                <span>4 镜节奏：</span>
                {selectedTpl.shots.slice(0, 4).map((s, idx) => (
                  <span key={`${s.slot}-${idx}`} className="inline-flex items-center gap-1">
                    <span
                      className="px-1.5 py-0.5 rounded border"
                      style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" }}
                    >
                      {s.slotLabel.replace(/^0\d\s*/, "")} · {s.cameraName}
                    </span>
                    {idx < Math.min(selectedTpl.shots.length, 4) - 1 && <span className="opacity-50">→</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="px-2.5 py-1 rounded border text-[11px] shrink-0 cursor-pointer"
            style={{ borderColor: "var(--line-strong)", color: "var(--muted)", background: "var(--surface)" }}
          >
            取消选用
          </button>
        </div>
      )}
    </section>
  );
}

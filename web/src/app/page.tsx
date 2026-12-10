"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Link2,
  Loader2,
  MapPin,
  PenLine,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import { TemplateCascadePicker } from "@/components/TemplateCascadePicker";
import type { AspectId, CatalogData, DurationTierId, ScriptLine, TrackId } from "@/lib/types";

const DURATION_OPTIONS: { id: DurationTierId; label: string; desc: string; verticalOk: boolean }[] = [
  { id: "short", label: "约 1 分钟", desc: "10–14 句 · 短平快", verticalOk: true },
  { id: "medium", label: "2–3 分钟", desc: "20–28 句 · 标准深度", verticalOk: true },
  { id: "long", label: "5–6 分钟", desc: "42–56 句 · 深度长片", verticalOk: false },
  { id: "xl", label: "8–10 分钟", desc: "68–90 句 · 专栏大长片", verticalOk: false },
];

interface CloneJob {
  id: string;
  url: string;
  status: "running" | "done" | "error";
  step: number;
  stage: string;
  progress: number;
  logs: string[];
  originalTitle?: string;
  originalTranscript?: string;
  transcriptSource?: "subtitles" | "asr";
  rewrittenTitle?: string;
  rewrittenLines?: ScriptLine[];
  projectId?: string;
  error?: string;
}

const CLONE_STEPS = [
  { id: 1, label: "① 下载对标视频" },
  { id: 2, label: "② 提取原口播" },
  { id: 3, label: "③ AI 原创洗稿" },
  { id: 4, label: "④ 生成新分镜" },
];

const TRACKS: {
  id: TrackId;
  title: string;
  subtitle: string;
  defaultAspect: AspectId;
  defaultTheme: string;
  icon: typeof TrendingUp;
}[] = [
  {
    id: "finance",
    title: "口播",
    subtitle: "大数字 · 因果链 · 309 套专业视效镜",
    defaultAspect: "16:9",
    defaultTheme: "S01",
    icon: TrendingUp,
  },
  {
    id: "commerce",
    title: "商业带货工坊",
    subtitle: "报价直降 · 硬核卖点 · 375 套模板 + 广告法扫雷",
    defaultAspect: "9:16",
    defaultTheme: "S01",
    icon: ShoppingBag,
  },
  {
    id: "store_visit",
    title: "实体探访工坊",
    subtitle: "坐标人均卡 · 招牌打分 · 16 套探店模板 + 真实性核验",
    defaultAspect: "9:16",
    defaultTheme: "S06",
    icon: MapPin,
  },
];

function WorkbenchInner() {
  const router = useRouter();
  const params = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadedForCloneRef = useRef<string>("");

  const [catalog, setCatalog] = useState<CatalogData | null>(null);

  const [track, setTrack] = useState<TrackId>("finance");
  const [financeMode, setFinanceMode] = useState<"topic" | "clone">("topic");
  const [targetDuration, setTargetDuration] = useState<DurationTierId>("medium");
  const [aspect, setAspect] = useState<AspectId>("16:9");
  const [skeletonId, setSkeletonId] = useState("K01");
  const [themeId, setThemeId] = useState("S01");
  const [lookId, setLookId] = useState("studio_product");
  const [templateId, setTemplateId] = useState("");
  const [templateName, setTemplateName] = useState("");

  // Original creation inputs
  const [topic, setTopic] = useState("");
  const [brandOrShop, setBrandOrShop] = useState("");
  const [priceOrig, setPriceOrig] = useState("");
  const [priceNow, setPriceNow] = useState("");
  const [location, setLocation] = useState("");
  const [perCapita, setPerCapita] = useState("");
  const [sellingPoints, setSellingPoints] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  // Clone-rewrite inputs (for 口播 -> 贴链接扒文案洗稿)
  const [cloneUrl, setCloneUrl] = useState("");
  const [cloneJob, setCloneJob] = useState<CloneJob | null>(null);
  const [showCloneDiff, setShowCloneDiff] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [zoomImg, setZoomImg] = useState<{ src: string; title: string; sub?: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomImg(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d: CatalogData) => setCatalog(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = params.get("track");
    const tpl = params.get("template");
    const tplN = params.get("templateName");
    const sk = params.get("skeleton");
    if (t === "commerce" || t === "store_visit" || t === "finance") {
      setTrack(t);
      setAspect(t === "finance" ? "16:9" : "9:16");
      setThemeId("S01");
      if (t === "commerce") setLookId("studio_product");
      if (t === "store_visit") setLookId("food_appetizing");
    }
    if (sk && ["K01", "K02", "K03", "K04"].includes(sk)) {
      setTrack("finance");
      setSkeletonId(sk);
      setAspect(sk === "K02" ? "9:16" : "16:9");
      setThemeId(sk === "K03" ? "S08" : sk === "K04" ? "S03" : "S01");
    }
    if (tpl) setTemplateId(tpl);
    if (tplN) setTemplateName(tplN);
  }, [params]);

  // Poll active clone-rewrite job
  useEffect(() => {
    if (!cloneJob || cloneJob.status !== "running") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/finance/clone-rewrite?jobId=${encodeURIComponent(cloneJob.id)}`);
        const d = await res.json();
        if (d.job) setCloneJob(d.job);
      } catch {
        // retry next tick
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [cloneJob?.id, cloneJob?.status]);

  // 成片时长与版式联动：竖屏 9:16 最长 3 分钟，横屏最长 10 分钟。
  // 无论版式从哪里改变（选版式、画幅切换、赛道默认、URL 参数），都自动收回超限时长。
  useEffect(() => {
    if (aspect === "9:16") {
      setTargetDuration((d) => (DURATION_OPTIONS.find((o) => o.id === d)?.verticalOk ? d : "medium"));
    }
  }, [aspect]);

  // If user selected local real media files during clone-rewrite, attach them automatically once project is created
  useEffect(() => {
    if (
      cloneJob?.status === "done" &&
      cloneJob.projectId &&
      files.length > 0 &&
      uploadedForCloneRef.current !== cloneJob.projectId
    ) {
      uploadedForCloneRef.current = cloneJob.projectId;
      const fd = new FormData();
      fd.append("role", "media");
      files.forEach((f) => fd.append("files", f));
      fetch(`/api/projects/${cloneJob.projectId}/upload`, { method: "POST", body: fd }).catch(() => {});
    }
  }, [cloneJob?.status, cloneJob?.projectId, files]);

  const handleSelectSkeleton = (skId: string) => {
    setSkeletonId(skId);
    const sk = catalog?.skeletons.find((s) => s.id === skId);
    if (sk) {
      const isVertical = sk.aspect === "vertical";
      setAspect(isVertical ? "9:16" : "16:9");
      if (sk.theme) setThemeId(sk.theme);
      if (isVertical) {
        setTargetDuration((d) => (d === "long" || d === "xl" ? "medium" : d));
      }
    }
  };

  const handleSelectTrack = (id: TrackId) => {
    setTrack(id);
    setError("");
    const cfg = TRACKS.find((t) => t.id === id)!;
    setAspect(cfg.defaultAspect);
    setThemeId(cfg.defaultTheme);
    setTemplateId("");
    setTemplateName("");
    if (id === "commerce") setLookId("studio_product");
    if (id === "store_visit") setLookId("food_appetizing");
  };

  const handleLaunch = async () => {
    setError("");

    // Path A: 口播 -> 贴链接扒文案洗稿
    if (track === "finance" && financeMode === "clone") {
      if (!cloneUrl.trim() || !/^https?:\/\//i.test(cloneUrl.trim())) {
        setError("请先粘贴有效的 B站 或 YouTube 对标视频链接（以 http:// 或 https:// 开头）");
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch("/api/finance/clone-rewrite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: cloneUrl.trim(),
            aspect,
            targetDuration,
            skeletonId,
            themeId,
            voice: "longanzhi",
          }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "提交失败");
        setCloneJob(d.job);
        setShowCloneDiff(false);
      } catch (e: any) {
        setError(e?.message || "启动失败，请重试");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Path B: 输入主题 / 商品 / 门店建片
    if (!topic.trim()) {
      setError("请先填写本期选题、商品名称或门店名称");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: brandOrShop.trim() || topic.trim(),
          topic: topic.trim(),
          track,
          aspect,
          targetDuration: track === "finance" ? targetDuration : "short",
          skeletonId: track === "finance" ? skeletonId : undefined,
          themeId: track === "finance" ? themeId : "S01",
          lookId: track === "finance" ? undefined : lookId,
          voice: track === "finance" ? "longanzhi" : "longanlingxin",
          templateId: templateId || undefined,
          templateName: templateName || undefined,
          extraMeta: {
            brandOrShop: brandOrShop.trim() || undefined,
            priceOrig: priceOrig.trim() || undefined,
            priceNow: priceNow.trim() || undefined,
            location: location.trim() || undefined,
            perCapita: perCapita.trim() || undefined,
            sellingPoints: sellingPoints.trim() || undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "建片失败");
      const projId = data.project.id as string;
      if (files.length > 0) {
        const fd = new FormData();
        fd.append("role", "media");
        files.forEach((f) => fd.append("files", f));
        await fetch(`/api/projects/${projId}/upload`, { method: "POST", body: fd });
      }
      router.push(`/projects/${projId}`);
    } catch (e: any) {
      setError(e?.message || "创建失败，请重试");
      setSubmitting(false);
    }
  };

  const trackTemplates = (catalog?.templates || []).filter((t) => t.track === track);
  const selectedTheme = (catalog?.themes || []).find((th) => th.id === themeId);
  const selectedSkeleton = (catalog?.skeletons || []).find((sk) => sk.id === skeletonId);
  const isCloneBusy = track === "finance" && financeMode === "clone" && cloneJob?.status === "running";

  const renderLocalMediaUploader = () => (
    <div>
      <label className="block text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>
        {track === "commerce"
          ? "上传商品实拍图 / 细节图 / 开箱视频（选填）"
          : track === "store_visit"
          ? "上传门店门头 / 菜品 / 后厨实拍图或视频（选填）"
          : "上传新闻原文 / 财报截图 / 现场实拍素材（选填）"}
      </label>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          if (list.length) setFiles((prev) => [...prev, ...list].slice(0, 12));
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full p-3.5 rounded-md border border-dashed flex items-center justify-center gap-2 text-xs cursor-pointer transition-colors"
        style={{ borderColor: "var(--line-strong)", background: "var(--bg)", color: "var(--muted)" }}
      >
        <Upload size={15} />
        <span>
          {files.length
            ? `已选 ${files.length} 个本地实拍素材（点击继续添加）`
            : track === "commerce"
            ? "点击上传商品实拍图或开箱视频（支持 JPG / PNG / WebP / MP4）"
            : track === "store_visit"
            ? "点击上传门店环境、菜品或后厨实拍（支持 JPG / PNG / WebP / MP4）"
            : "点击上传新闻截图、财报图表或现场实拍（支持 JPG / PNG / WebP / MP4）"}
        </span>
      </button>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2.5">
          {files.map((f, i) => (
            <span
              key={`${f.name}-${i}`}
              className="text-xs px-2.5 py-1 rounded border flex items-center gap-1.5"
              style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}
            >
              <span className="truncate max-w-[180px]">{f.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b" style={{ borderColor: "var(--line)" }}>
        <h1 className="text-2xl font-bold tracking-tight">制片工作台</h1>
      </div>

      {/* Step 1: Track Switcher */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {TRACKS.map((t) => {
          const active = track === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTrack(t.id)}
              className="text-left p-5 rounded-lg border transition-colors cursor-pointer"
              style={{
                background: active ? "var(--brass-soft)" : "var(--surface)",
                borderColor: active ? "var(--brass)" : "var(--line)",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="inline-flex items-center justify-center w-9 h-9 rounded-md shrink-0"
                    style={{
                      background: active ? "var(--brass)" : "var(--surface-2)",
                      color: active ? "var(--brass-ink)" : "var(--ink)",
                    }}
                  >
                    <Icon size={18} />
                  </span>
                  <div className="text-base font-bold truncate">{t.title}</div>
                </div>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded shrink-0"
                  style={{ background: "var(--surface-2)", color: "var(--muted)" }}
                >
                  {t.id === "finance" ? "按版式定比例" : `默认 ${t.defaultAspect}`}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Step 1.5: 3-Level Categorized Template Picker for Commerce & Store Visit */}
      {(track === "commerce" || track === "store_visit") && trackTemplates.length > 0 && (
        <TemplateCascadePicker
          track={track}
          templates={trackTemplates}
          selectedId={templateId}
          onSelect={(tpl) => {
            if (!tpl) {
              setTemplateId("");
              setTemplateName("");
              return;
            }
            setTemplateId(tpl.id);
            setTemplateName(tpl.name);
            if (tpl.look) setLookId(tpl.look);
          }}
        />
      )}

      {/* Step 2: Creation Form + Large Visual Galleries */}
      {track === "finance" ? (
      <div className="space-y-6">
        {/* Card 1: Talking-Head Content Input (Full Width) */}
        <section
          className="p-6 rounded-lg border space-y-4"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">口播内容来源</h2>
            <div
              className="inline-flex p-1 rounded-md border"
              style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
            >
              <button
                type="button"
                onClick={() => {
                  setFinanceMode("topic");
                  setError("");
                }}
                className="px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  background: financeMode === "topic" ? "var(--brass)" : "transparent",
                  color: financeMode === "topic" ? "var(--brass-ink)" : "var(--muted)",
                }}
              >
                <PenLine size={13} />
                输入主题原创
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinanceMode("clone");
                  setError("");
                }}
                className="px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  background: financeMode === "clone" ? "var(--brass)" : "transparent",
                  color: financeMode === "clone" ? "var(--brass-ink)" : "var(--muted)",
                }}
              >
                <Link2 size={13} />
                贴链接扒文案洗稿
              </button>
            </div>
          </div>

          {financeMode === "topic" ? (
            <div>
              <label className="block text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>
                本期视频选题或核心问题 *
              </label>
              <textarea
                rows={2}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="例如：为什么打仗了，黄金反而暴跌？把实际利率和美元流动性讲透"
                className="w-full rounded-md border px-3.5 py-2.5 text-sm resize-none"
                style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>
                  B站 / YouTube 对标视频链接 *
                </label>
                <input
                  value={cloneUrl}
                  onChange={(e) => setCloneUrl(e.target.value)}
                  disabled={isCloneBusy}
                  placeholder="粘贴对标视频链接（例如 https://www.bilibili.com/video/BV...）"
                  className="w-full rounded-md border px-3.5 py-2.5 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                />
                <div className="text-[11px] mt-1.5" style={{ color: "var(--muted)" }}>
                  自动下载视频 → 提取原口播文案 → AI 洗稿重写为全新剧本并按下方所选版式/皮肤直接建片。
                </div>
              </div>

              {cloneJob && cloneJob.status === "running" && (
                <div
                  className="p-3.5 rounded-md border space-y-2.5"
                  style={{ background: "var(--bg)", borderColor: "var(--line)" }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin" style={{ color: "var(--brass)" }} />
                      {cloneJob.stage}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: "var(--brass)" }}>
                      {cloneJob.progress}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${cloneJob.progress}%`, background: "var(--brass)" }}
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                    {CLONE_STEPS.map((st) => {
                      const done = cloneJob.step > st.id;
                      const active = cloneJob.step === st.id;
                      return (
                        <div
                          key={st.id}
                          className="px-2 py-1 rounded border text-center"
                          style={{
                            background: active ? "var(--brass-soft)" : done ? "var(--ok-soft)" : "var(--surface)",
                            borderColor: active ? "var(--brass)" : done ? "var(--ok)" : "var(--line)",
                            color: active ? "var(--brass)" : done ? "var(--ok)" : "var(--muted)",
                          }}
                        >
                          {st.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {cloneJob && cloneJob.status === "error" && (
                <div
                  className="p-3 rounded-md border text-xs"
                  style={{ background: "var(--danger-soft)", borderColor: "var(--danger)", color: "var(--danger)" }}
                >
                  洗稿建片失败：{cloneJob.error}
                </div>
              )}

              {cloneJob && cloneJob.status === "done" && cloneJob.projectId && (
                <div
                  className="p-3.5 rounded-md border space-y-2.5"
                  style={{ background: "var(--bg)", borderColor: "var(--ok)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--ok)" }}>
                      <CheckCircle2 size={14} />
                      洗稿建片完成：{cloneJob.rewrittenTitle}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCloneDiff((v) => !v)}
                        className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 cursor-pointer"
                        style={{ borderColor: "var(--line-strong)", background: "var(--surface)" }}
                      >
                        <FileText size={12} />
                        {showCloneDiff ? "收起对比" : "原文/新稿对比"}
                      </button>
                      <button
                        type="button"
                        onClick={() => router.push(`/projects/${cloneJob.projectId}`)}
                        className="px-3 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                      >
                        进入新工程
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>

                  {showCloneDiff && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t text-xs" style={{ borderColor: "var(--line)" }}>
                      <div
                        className="p-2.5 rounded border max-h-40 overflow-y-auto whitespace-pre-wrap"
                        style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
                      >
                        {cloneJob.originalTranscript}
                      </div>
                      <div
                        className="p-2.5 rounded border max-h-40 overflow-y-auto space-y-1"
                        style={{ background: "var(--surface)", borderColor: "var(--line)" }}
                      >
                        {(cloneJob.rewrittenLines || []).map((l) => (
                          <div key={l.id}>
                            <span className="font-mono text-[10px] mr-1.5" style={{ color: "var(--brass)" }}>
                              {l.id}
                            </span>
                            {l.text}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {renderLocalMediaUploader()}
        </section>

        {/* Card 2: Large 2x2 Layout Gallery (Full Width — huge crystal-clear previews) */}
        {(catalog?.skeletons || []).length > 0 && (
          <section
            className="p-6 rounded-lg border space-y-4"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">选择成片版式</h2>
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                点击样图右上角放大镜可查看全屏原图
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(catalog?.skeletons || []).map((sk) => {
                const active = skeletonId === sk.id;
                const ratioLabel =
                  sk.aspect === "vertical"
                    ? "竖屏 9:16 · 适合抖音 / 小红书 / 视频号"
                    : "横屏 16:9 · 适合 B站 / YouTube";
                return (
                  <div
                    key={sk.id}
                    onClick={() => handleSelectSkeleton(sk.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectSkeleton(sk.id);
                      }
                    }}
                    className="group rounded-lg border overflow-hidden text-left cursor-pointer transition-colors flex flex-col"
                    style={{
                      background: active ? "var(--brass-soft)" : "var(--bg)",
                      borderColor: active ? "var(--brass)" : "var(--line)",
                      boxShadow: active ? "0 0 0 1.5px var(--brass)" : "none",
                    }}
                  >
                    <div
                      className="aspect-video w-full relative flex items-center justify-center overflow-hidden border-b"
                      style={{ background: "var(--media-bg)", borderColor: "var(--line)" }}
                    >
                      <img
                        src={sk.preview}
                        alt={sk.name}
                        className="w-full h-full object-contain block"
                      />
                      <button
                        type="button"
                        title="放大查看原图"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomImg({ src: sk.preview, title: `${sk.id} · ${sk.name}`, sub: ratioLabel });
                        }}
                        className="absolute top-2.5 right-2.5 p-2 rounded-md opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
                        style={{ background: "rgba(11, 13, 16, 0.72)", color: "#eceef2" }}
                      >
                        <ZoomIn size={15} />
                      </button>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{sk.name}</div>
                        <div className="text-xs mt-0.5 truncate" style={{ color: "var(--muted)" }}>
                          {ratioLabel}
                        </div>
                      </div>
                      <span
                        className="text-xs font-mono font-bold px-2.5 py-1 rounded shrink-0"
                        style={{
                          background: active ? "var(--brass)" : "var(--surface-2)",
                          color: active ? "var(--brass-ink)" : "var(--muted)",
                        }}
                      >
                        {sk.id}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 成片时长（放在成片版式下方，与版式联动） */}
        <section
          className="p-6 rounded-lg border space-y-4"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          {/* Target Video Duration for Talking-Head Track (linked to layout aspect) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-medium" style={{ color: "var(--muted)" }}>
                成片时长
              </label>
              <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                {aspect === "9:16" ? "当前为竖屏版式，最长 3 分钟" : "当前为横屏版式，最长 10 分钟"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DURATION_OPTIONS.map((opt) => {
                const disabled = aspect === "9:16" && !opt.verticalOk;
                const active = targetDuration === opt.id && !disabled;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setTargetDuration(opt.id)}
                    title={disabled ? "竖屏版式最长 3 分钟，切换横屏版式后可选" : undefined}
                    className="px-3.5 py-2.5 rounded-md border text-left cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      background: active ? "var(--brass-soft)" : "var(--bg)",
                      borderColor: active ? "var(--brass)" : "var(--line)",
                      boxShadow: active ? "0 0 0 1px var(--brass)" : "none",
                    }}
                  >
                    <div className="text-xs font-bold" style={{ color: active ? "var(--brass)" : "var(--ink)" }}>
                      {opt.label}
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
                      {disabled ? "仅横屏版式可选" : opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Card 3: Large Visual Skin Stage (Left Huge Live Preview + Right 8-Skin Switcher + Unified Launch Bar) */}
        <section
          className="p-6 rounded-lg border space-y-5"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">整片视觉皮肤</h2>
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              点击右侧任意皮肤，左侧实时放大预览成片质感
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left 7 cols: Huge Hero Skin Preview */}
            <div className="lg:col-span-7 flex flex-col">
              {selectedTheme && (
                <div
                  className="rounded-lg border overflow-hidden flex-1 flex flex-col"
                  style={{ background: "var(--bg)", borderColor: "var(--brass)" }}
                >
                  <div
                    className="aspect-video w-full relative overflow-hidden border-b flex-1 flex items-center justify-center"
                    style={{ background: "var(--media-bg)", borderColor: "var(--line)" }}
                  >
                    <img
                      src={selectedTheme.img}
                      alt={selectedTheme.name}
                      className="w-full h-full object-contain block"
                    />
                    <button
                      type="button"
                      title="全屏放大查看皮肤细节"
                      onClick={() =>
                        setZoomImg({
                          src: selectedTheme.img,
                          title: `${selectedTheme.id} · ${selectedTheme.name}`,
                          sub: selectedTheme.tagline || undefined,
                        })
                      }
                      className="absolute top-3 right-3 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 opacity-85 hover:opacity-100 cursor-pointer"
                      style={{ background: "rgba(11, 13, 16, 0.78)", color: "#eceef2" }}
                    >
                      <ZoomIn size={14} />
                      查看大图
                    </button>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-sm font-bold">{selectedTheme.name}</span>
                      {selectedTheme.tagline && (
                        <span className="text-xs ml-2.5" style={{ color: "var(--muted)" }}>
                          {selectedTheme.tagline}
                        </span>
                      )}
                    </div>
                    <span
                      className="text-xs font-mono font-bold px-2.5 py-1 rounded shrink-0"
                      style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                    >
                      {selectedTheme.id}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Right 5 cols: 8 Skins 2x4 Selector */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 content-start">
              {(catalog?.themes || []).map((th) => {
                const active = themeId === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeId(th.id)}
                    className="rounded-md overflow-hidden border text-left cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? "var(--brass)" : "var(--line)",
                      boxShadow: active ? "0 0 0 1.5px var(--brass)" : "none",
                    }}
                  >
                    <div className="aspect-video overflow-hidden" style={{ background: "var(--media-bg)" }}>
                      <img src={th.img} alt={th.name} className="w-full h-full object-cover block" />
                    </div>
                    <div
                      className="px-2.5 py-1.5 text-xs flex items-center justify-between gap-1"
                      style={{ background: active ? "var(--brass-soft)" : "var(--bg)" }}
                    >
                      <span className="truncate font-semibold">{th.name}</span>
                      <span
                        className="font-mono text-[11px] font-bold shrink-0"
                        style={{ color: active ? "var(--brass)" : "var(--muted)" }}
                      >
                        {th.id}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Unified Launch Bar */}
          <div
            className="pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ borderColor: "var(--line)" }}
          >
            <div className="text-xs" style={{ color: "var(--muted)" }}>
              {error ? (
                <span className="font-medium" style={{ color: "var(--danger)" }}>
                  {error}
                </span>
              ) : (
                <>
                  当前配置：
                  <strong style={{ color: "var(--ink)" }}>
                    {selectedSkeleton?.name || skeletonId}
                  </strong>{" "}
                  · {aspect === "9:16" ? "竖屏 9:16" : "横屏 16:9"} ·{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {selectedTheme ? `${selectedTheme.id} ${selectedTheme.name}` : themeId}
                  </strong>{" "}
                  · {DURATION_OPTIONS.find((d) => d.id === targetDuration)?.label || "2–3 分钟"}
                </>
              )}
            </div>

            <button
              type="button"
              disabled={submitting || isCloneBusy}
              onClick={handleLaunch}
              className="sm:w-72 py-3 px-5 rounded-md text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
              style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
            >
              {submitting || isCloneBusy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {financeMode === "clone" ? "正在扒文案洗稿并生成工程…" : "正在创建工程并生成剧本…"}
                </>
              ) : financeMode === "clone" ? (
                <>
                  <Sparkles size={15} />
                  开始制作：扒文案洗稿并建片
                  <ArrowRight size={15} />
                </>
              ) : (
                <>
                  开始制作：生成剧本与分镜台
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </section>
      </div>
      ) : (
      /* Merged Single Card for Commerce & Store Visit */
      <section
        className="p-6 rounded-lg border space-y-5"
        style={{ background: "var(--surface)", borderColor: "var(--line)" }}
      >
        {/* Top Row: Heading + Inline Aspect Switcher */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold">
              {track === "commerce" ? "输入商品信息与成片画幅" : "输入门店信息与成片画幅"}
            </h2>
            {templateId && (
              <span
                className="text-xs px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1.5"
                style={{ background: "var(--brass-soft)", color: "var(--brass)" }}
              >
                已选模板：{templateName || templateId}
                <button
                  type="button"
                  onClick={() => {
                    setTemplateId("");
                    setTemplateName("");
                  }}
                  className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: "var(--muted)" }}>成片画幅</span>
            <div
              className="inline-flex p-1 rounded-md border"
              style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
            >
              {(
                [
                  { id: "9:16", label: "竖屏 9:16", sub: "抖音/小红书" },
                  { id: "16:9", label: "横屏 16:9", sub: "B站/YouTube" },
                ] as const
              ).map((a) => {
                const active = aspect === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAspect(a.id)}
                    className="px-3 py-1.5 rounded text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      background: active ? "var(--brass)" : "transparent",
                      color: active ? "var(--brass-ink)" : "var(--muted)",
                    }}
                  >
                    {a.label}
                    <span className="ml-1 text-[10px] opacity-80 hidden sm:inline">({a.sub})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>
              {track === "commerce" ? "商品主题 / 一句话卖点 *" : "探店主题 / 想讲清的亮点 *"}
            </label>
            <textarea
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                track === "commerce"
                  ? "例如：无线便携榨汁杯夏季实测，40 秒现榨不卡刀"
                  : "例如：老巷炭火牛腩煲自费探店，人均 68 值不值得排 20 分钟"
              }
              className="w-full rounded-md border px-3.5 py-2.5 text-sm resize-none"
              style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
            />
          </div>

          {track === "commerce" && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  商品名称 / 规格
                </label>
                <input
                  value={brandOrShop}
                  onChange={(e) => setBrandOrShop(e.target.value)}
                  placeholder="例如：旗舰 6 叶无线便携榨汁杯"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  日常参考价
                </label>
                <input
                  value={priceOrig}
                  onChange={(e) => setPriceOrig(e.target.value)}
                  placeholder="例如：¥299"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  活动到手价
                </label>
                <input
                  value={priceNow}
                  onChange={(e) => setPriceNow(e.target.value)}
                  placeholder="例如：¥149"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  核心硬参数（用顿号隔开）
                </label>
                <input
                  value={sellingPoints}
                  onChange={(e) => setSellingPoints(e.target.value)}
                  placeholder="例如：40秒细腻出汁、满电15杯续航、IPX6整机水洗"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
            </div>
          )}

          {track === "store_visit" && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  门店名称
                </label>
                <input
                  value={brandOrShop}
                  onChange={(e) => setBrandOrShop(e.target.value)}
                  placeholder="例如：老巷炭火牛腩煲"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  实测人均
                </label>
                <input
                  value={perCapita}
                  onChange={(e) => setPerCapita(e.target.value)}
                  placeholder="例如：¥68"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  团购实付（选填）
                </label>
                <input
                  value={priceNow}
                  onChange={(e) => setPriceNow(e.target.value)}
                  placeholder="例如：¥99"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  商圈 / 地铁定位
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="例如：国贸地铁 B 口步行 400m"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--muted)" }}>
                  门店原价（选填）
                </label>
                <input
                  value={priceOrig}
                  onChange={(e) => setPriceOrig(e.target.value)}
                  placeholder="例如：¥186"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
                />
              </div>
            </div>
          )}

          {renderLocalMediaUploader()}
        </div>

        {/* Footer Bar: Current Template Summary + Launch CTA */}
        <div
          className="pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="space-y-1">
            {error ? (
              <div className="text-xs font-medium" style={{ color: "var(--danger)" }}>
                {error}
              </div>
            ) : (
              <div className="text-xs" style={{ color: "var(--muted)" }}>
                当前模板：
                <strong style={{ color: templateId ? "var(--brass)" : "var(--ink)" }}>
                  {templateId ? templateName || templateId : "未指定（将按卖点智能匹配）"}
                </strong>
                <span className="mx-2 opacity-40">|</span>
                画幅：
                <strong style={{ color: "var(--ink)" }}>
                  {aspect === "9:16" ? "竖屏 9:16" : "横屏 16:9"}
                </strong>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleLaunch}
            className="sm:w-64 py-2.5 px-5 rounded-md text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
            style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                正在创建工程并生成剧本…
              </>
            ) : (
              <>
                开始制作：生成剧本与分镜台
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>
      </section>
      )}

      {/* Full-Screen High-Res Image Lightbox */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          style={{ background: "rgba(0, 0, 0, 0.82)" }}
          onClick={() => setZoomImg(null)}
        >
          <div
            className="max-w-5xl w-full rounded-lg border overflow-hidden shadow-2xl"
            style={{ background: "var(--surface)", borderColor: "var(--line-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-3"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{zoomImg.title}</div>
                {zoomImg.sub && (
                  <div className="text-xs truncate mt-0.5" style={{ color: "var(--muted)" }}>
                    {zoomImg.sub}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setZoomImg(null)}
                aria-label="关闭大图预览"
                className="p-1.5 rounded border cursor-pointer shrink-0"
                style={{ borderColor: "var(--line-strong)", color: "var(--muted)" }}
              >
                <X size={16} />
              </button>
            </div>
            <div
              className="max-h-[78vh] flex items-center justify-center p-3"
              style={{ background: "var(--media-bg)" }}
            >
              <img
                src={zoomImg.src}
                alt={zoomImg.title}
                className="max-h-[74vh] max-w-full object-contain block rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm" style={{ color: "var(--muted)" }}>正在载入制片工作台…</div>}>
      <WorkbenchInner />
    </Suspense>
  );
}

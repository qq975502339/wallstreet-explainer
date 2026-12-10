"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Clapperboard, Link2, Loader2, Search } from "lucide-react";
import type { CatalogData } from "@/lib/types";

const GRP_ZH: Record<string, string> = {
  product_show: "商品展示",
  lifestyle: "生活种草",
  presenter: "真人讲解",
  story: "剧情叙事",
  promo: "促销转化",
  creative: "创意视觉",
};

function LibraryInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [tab, setTab] = useState<"skeletons" | "templates" | "components">("templates");
  const [trackFilter, setTrackFilter] = useState<"all" | "commerce" | "store_visit">("all");
  const [compTrack, setCompTrack] = useState<"all" | "core" | "commerce" | "store_visit">("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(48);
  const [tdOpen, setTdOpen] = useState(false);
  const [tdUrl, setTdUrl] = useState("");
  const [tdId, setTdId] = useState("K05");
  const [tdName, setTdName] = useState("");
  const [tdJob, setTdJob] = useState<{ status: string; logs: string[]; error?: string } | null>(null);
  const [tdErr, setTdErr] = useState("");

  useEffect(() => {
    if (tdJob?.status !== "running") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/skeletons/teardown");
        const d = await res.json();
        if (d.job) {
          setTdJob(d.job);
          if (d.job.status === "done") {
            fetch("/api/catalog?fresh=1").then((r) => r.json()).then(setCatalog);
          }
        }
      } catch {
        // retry next tick
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [tdJob?.status]);

  const handleStartTeardown = async () => {
    setTdErr("");
    if (!tdUrl.trim() || !tdName.trim()) {
      setTdErr("请填写对标视频链接与新版式名称");
      return;
    }
    try {
      const res = await fetch("/api/skeletons/teardown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: tdUrl.trim(), id: tdId.trim(), name: tdName.trim() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "提交失败");
      setTdJob(d.job);
    } catch (e: any) {
      setTdErr(e?.message || "提交失败");
    }
  };

  useEffect(() => {
    const tb = searchParams.get("tab");
    const t = searchParams.get("track");
    if (tb === "skeletons" || tb === "components" || tb === "templates") {
      setTab(tb);
    }
    if (t === "commerce" || t === "store_visit") {
      setTab("templates");
      setTrackFilter(t);
      setLimit(48);
    } else if (t === "all") {
      setTrackFilter("all");
    }
  }, [searchParams]);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d: CatalogData) => setCatalog(d));
  }, []);

  const filteredTemplates = useMemo(() => {
    const list = catalog?.templates || [];
    const kw = q.trim().toLowerCase();
    return list.filter(
      (t) =>
        (trackFilter === "all" || t.track === trackFilter) &&
        (!kw || `${t.name} ${t.id} ${t.tagline} ${t.hint} ${t.category}`.toLowerCase().includes(kw))
    );
  }, [catalog, trackFilter, q]);

  const filteredComponents = useMemo(() => {
    const list = catalog?.components || [];
    const kw = q.trim().toLowerCase();
    return list.filter(
      (c) =>
        (compTrack === "all" || c.track === compTrack) &&
        (!kw || `${c.name} ${c.id} ${c.group} ${c.use}`.toLowerCase().includes(kw))
    );
  }, [catalog, compTrack, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b" style={{ borderColor: "var(--line)" }}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">视效与模板库</h1>
          <p className="text-sm mt-1.5" style={{ color: "var(--muted)" }}>
            直接挑中任意商业模板一键进入制片工作台建片，或浏览内置实渲动效组件 GIF 样张。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("skeletons")}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border cursor-pointer"
            style={{
              background: tab === "skeletons" ? "var(--brass-soft)" : "var(--surface)",
              borderColor: tab === "skeletons" ? "var(--brass)" : "var(--line-strong)",
              color: tab === "skeletons" ? "var(--brass)" : "var(--ink)",
            }}
          >
            4 套成片版式骨架
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("templates");
              setLimit(48);
            }}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border cursor-pointer"
            style={{
              background: tab === "templates" ? "var(--brass-soft)" : "var(--surface)",
              borderColor: tab === "templates" ? "var(--brass)" : "var(--line-strong)",
              color: tab === "templates" ? "var(--brass)" : "var(--ink)",
            }}
          >
            391 套商业成片模板
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("components");
              setLimit(48);
            }}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border cursor-pointer"
            style={{
              background: tab === "components" ? "var(--brass-soft)" : "var(--surface)",
              borderColor: tab === "components" ? "var(--brass)" : "var(--line-strong)",
              color: tab === "components" ? "var(--brass)" : "var(--ink)",
            }}
          >
            实渲动效镜头库 ({catalog?.components.length || 0})
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      {tab !== "skeletons" && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tab === "templates"
            ? (
                [
                  { id: "all", label: `全部 (${catalog?.templates.length || 0})` },
                  { id: "commerce", label: "商业带货 (375)" },
                  { id: "store_visit", label: "实体探访 (16)" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setTrackFilter(f.id);
                    setLimit(48);
                  }}
                  className="px-3 py-1.5 rounded text-xs border cursor-pointer"
                  style={{
                    background: trackFilter === f.id ? "var(--surface-2)" : "transparent",
                    borderColor: trackFilter === f.id ? "var(--brass)" : "var(--line)",
                    color: trackFilter === f.id ? "var(--ink)" : "var(--muted)",
                  }}
                >
                  {f.label}
                </button>
              ))
            : (
                [
                  { id: "all", label: "全部镜头" },
                  { id: "commerce", label: "带货专属 (6)" },
                  { id: "store_visit", label: "探访专属 (6)" },
                  { id: "core", label: "财经/通用视效" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setCompTrack(f.id);
                    setLimit(48);
                  }}
                  className="px-3 py-1.5 rounded text-xs border cursor-pointer"
                  style={{
                    background: compTrack === f.id ? "var(--surface-2)" : "transparent",
                    borderColor: compTrack === f.id ? "var(--brass)" : "var(--line)",
                    color: compTrack === f.id ? "var(--ink)" : "var(--muted)",
                  }}
                >
                  {f.label}
                </button>
              ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(48);
            }}
            placeholder={tab === "templates" ? "搜索模板名、卖点、分镜思路…" : "搜索镜头名、ID、用途…"}
            className="w-full pl-9 pr-3 py-1.5 rounded-md border text-xs"
            style={{ background: "var(--surface)", borderColor: "var(--line-strong)" }}
          />
        </div>
      </div>
      )}

      {/* Content */}
      {tab === "skeletons" ? (
        <div className="space-y-5">
          {/* Teardown New Skeleton via Bilibili / YouTube Link */}
          <div
            className="p-4 rounded-lg border space-y-3"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <Link2 size={15} style={{ color: "var(--brass)" }} />
                  贴对标视频链接 · 逆推新大 V 版式骨架
                </div>
                <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                  支持粘贴 B站 / YouTube 链接，自动用项目内置 yt-dlp 拉片、测算画幅/切镜节奏/色系并写入候选版式库。
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTdOpen((v) => !v)}
                className="px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--brass)", color: "var(--brass)", background: "var(--brass-soft)" }}
              >
                {tdOpen ? "收起" : "逆推新版式"}
              </button>
            </div>

            {tdOpen && (
              <div className="space-y-3 pt-2 border-t" style={{ borderColor: "var(--line)" }}>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    value={tdId}
                    onChange={(e) => setTdId(e.target.value.toUpperCase())}
                    placeholder="编号如 K05"
                    className="sm:col-span-2 rounded border px-3 py-2 text-xs font-mono"
                    style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                  />
                  <input
                    value={tdName}
                    onChange={(e) => setTdName(e.target.value)}
                    placeholder="新版式名称（如：科技评测极简风）"
                    className="sm:col-span-4 rounded border px-3 py-2 text-xs"
                    style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                  />
                  <input
                    value={tdUrl}
                    onChange={(e) => setTdUrl(e.target.value)}
                    placeholder="粘贴 B站 / YouTube 对标视频链接（https://...）"
                    className="sm:col-span-6 rounded border px-3 py-2 text-xs"
                    style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                  />
                </div>
                {tdErr && (
                  <div className="text-xs" style={{ color: "var(--danger)" }}>{tdErr}</div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                    {tdJob?.status === "running"
                      ? "正在拉取并分析参考视频…"
                      : tdJob?.status === "done"
                      ? "✓ 已逆推写入版式库并刷新列表"
                      : tdJob?.status === "error"
                      ? `逆推失败：${tdJob.error}`
                      : "下载仅用于参数测算，不会混入成片"}
                  </span>
                  <button
                    type="button"
                    disabled={tdJob?.status === "running"}
                    onClick={handleStartTeardown}
                    className="px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                  >
                    {tdJob?.status === "running" && <Loader2 size={13} className="animate-spin" />}
                    {tdJob?.status === "running" ? "逆推分析中…" : "开始逆推入库"}
                  </button>
                </div>
                {tdJob && tdJob.logs.length > 0 && (
                  <pre
                    className="p-3 rounded border text-[11px] font-mono max-h-36 overflow-y-auto whitespace-pre-wrap"
                    style={{ background: "var(--media-bg)", borderColor: "var(--line)", color: "#cbd3e1" }}
                  >
                    {tdJob.logs.join("\n")}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {(catalog?.skeletons || []).map((sk) => (
              <div
                key={sk.id}
                className="rounded-lg border overflow-hidden flex flex-col justify-between"
                style={{ background: "var(--surface)", borderColor: "var(--line)" }}
              >
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 border-b" style={{ borderColor: "var(--line)" }}>
                    <div
                      className="sm:col-span-5 h-40 flex items-center justify-center overflow-hidden"
                      style={{ background: "var(--media-bg)" }}
                    >
                      <img src={sk.preview} alt={sk.name} className="w-full h-full object-contain block" />
                    </div>
                    <div className="sm:col-span-7 p-4 flex flex-col justify-center gap-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold">{sk.name}</h3>
                        <span className="text-xs font-mono font-bold" style={{ color: "var(--brass)" }}>{sk.id}</span>
                      </div>
                      <div className="text-xs" style={{ color: "var(--muted)" }}>
                        {sk.aspect === "vertical" ? "竖屏 9:16" : "横屏 16:9"} · 默认皮肤 {sk.theme} · 换镜 {sk.cutEverySec[0]}–{sk.cutEverySec[1]}s
                      </div>
                      <div className="text-xs leading-relaxed mt-1">{sk.tagline}</div>
                    </div>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-semibold mb-1.5" style={{ color: "var(--muted)" }}>锁死不换</div>
                      <div className="leading-relaxed" style={{ color: "var(--danger)" }}>
                        {sk.locked.slice(0, 2).join("；")}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold mb-1.5" style={{ color: "var(--muted)" }}>自由替换</div>
                      <div className="leading-relaxed">
                        {sk.swappable.slice(0, 3).join("、")}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="px-4 py-3 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: "var(--line)" }}
                >
                  <span className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                    招牌镜头：{sk.signature.slice(0, 4).join(" · ")}
                  </span>
                  <button
                    type="button"
                    onClick={() => router.push(`/?track=finance&skeleton=${encodeURIComponent(sk.id)}`)}
                    className="px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                  >
                    <Clapperboard size={13} />
                    用此版式制片
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "templates" ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 border-t" style={{ borderColor: "var(--line)" }}>
            {filteredTemplates.slice(0, limit).map((t) => (
              <div
                key={`${t.track}-${t.id}`}
                className="p-4 border-b border-r flex flex-col justify-between gap-2"
                style={{ borderColor: "var(--line)" }}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-bold text-sm">{t.name}</span>
                      <code className="text-[11px] ml-2" style={{ color: "var(--muted)" }}>{t.id}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/?track=${t.track}&template=${encodeURIComponent(t.id)}&templateName=${encodeURIComponent(t.name)}`
                        )
                      }
                      className="px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                      style={{ background: "var(--brass-soft)", color: "var(--brass)" }}
                    >
                      <Clapperboard size={12} />
                      用此模板制片
                    </button>
                  </div>
                  <div className="text-xs mt-1.5">{t.tagline}</div>
                  <div className="text-xs mt-1 leading-relaxed" style={{ color: "var(--muted)" }}>
                    {t.hint}
                  </div>
                </div>
                <div className="text-[11px] pt-1" style={{ color: "var(--muted)" }}>
                  {t.track === "commerce" ? "商业带货" : "实体探访"} · {GRP_ZH[t.group] || t.group} · 色调 {t.look || "默认"}
                </div>
              </div>
            ))}
          </div>
          {filteredTemplates.length > limit && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 60)}
                className="px-5 py-2 rounded-md border text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--line-strong)", background: "var(--surface)" }}
              >
                加载更多模板（还有 {filteredTemplates.length - limit} 套）
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredComponents.slice(0, limit).map((c) => (
              <div key={c.id} className="space-y-2">
                <div
                  className="aspect-video rounded border overflow-hidden"
                  style={{ background: "var(--media-bg)", borderColor: "var(--line)" }}
                >
                  <img src={c.img} alt={c.name} loading="lazy" className="w-full h-full object-contain block" />
                </div>
                <div>
                  <div className="text-sm font-semibold">
                    {c.name} <code className="text-[11px] font-normal ml-1" style={{ color: "var(--muted)" }}>{c.id}</code>
                  </div>
                  <div className="text-xs mt-0.5 line-clamp-2" style={{ color: "var(--muted)" }}>
                    {c.use}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {filteredComponents.length > limit && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 48)}
                className="px-5 py-2 rounded-md border text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--line-strong)", background: "var(--surface)" }}
              >
                加载更多镜头（还有 {filteredComponents.length - limit} 个）
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm" style={{ color: "var(--muted)" }}>正在载入视效与模板库…</div>}>
      <LibraryInner />
    </Suspense>
  );
}

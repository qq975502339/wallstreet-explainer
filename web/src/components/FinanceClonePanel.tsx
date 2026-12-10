"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Link2,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { AspectId, ScriptLine } from "@/lib/types";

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
  durationSec?: number;
  rewrittenTitle?: string;
  rewrittenLines?: ScriptLine[];
  projectId?: string;
  error?: string;
}

interface Props {
  aspect: AspectId;
  skeletonId: string;
  themeId: string;
  voice: string;
  clonedVoiceId?: string;
}

const STEPS = [
  { id: 1, label: "① 下载对标视频" },
  { id: 2, label: "② 提取原口播文案" },
  { id: 3, label: "③ AI 原创重写" },
  { id: 4, label: "④ 生成新分镜工程" },
];

export function FinanceClonePanel({
  aspect,
  skeletonId,
  themeId,
  voice,
  clonedVoiceId,
}: Props) {
  const router = useRouter();

  // Primary flow: URL -> Download -> Extract Script -> Rewrite -> Create New Video Project
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [job, setJob] = useState<CloneJob | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    if (!job || job.status !== "running") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/finance/clone-rewrite?jobId=${encodeURIComponent(job.id)}`);
        const d = await res.json();
        if (d.job) setJob(d.job);
      } catch {
        // retry next tick
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [job?.id, job?.status]);

  const handleStartClone = async () => {
    setErr("");
    if (!url.trim() || !/^https?:\/\//i.test(url.trim())) {
      setErr("请先粘贴有效的 B站 或 YouTube 对标视频链接（以 http:// 或 https:// 开头）");
      return;
    }
    try {
      const res = await fetch("/api/finance/clone-rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          aspect,
          skeletonId,
          themeId,
          voice,
          clonedVoiceId,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "提交失败");
      setJob(d.job);
    } catch (e: any) {
      setErr(e?.message || "启动失败，请重试");
    }
  };

  return (
    <section
      className="rounded-lg border overflow-hidden"
      style={{ background: "var(--surface)", borderColor: "var(--line)" }}
    >
      {/* Header */}
      <div
        className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0"
            style={{ background: "var(--brass-soft)", color: "var(--brass)" }}
          >
            <Link2 size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold">对标视频扒文案 · 重写生成新视频</h2>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
              粘贴 B站 / YouTube 对标视频链接 → 自动下载提取原口播文案 → 原创改写并按当前所选版式/皮肤直接生成新视频工程
            </p>
          </div>
        </div>
      </div>

      {/* Main Clone-Rewrite Input Area */}
      <div className="p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={job?.status === "running"}
            placeholder="粘贴 B站 / YouTube 对标视频链接（例如 https://www.bilibili.com/video/BV...）"
            className="flex-1 rounded-md border px-3.5 py-2.5 text-xs"
            style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
          />
          <button
            type="button"
            disabled={job?.status === "running"}
            onClick={handleStartClone}
            className="sm:w-44 py-2.5 px-4 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
            style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
          >
            {job?.status === "running" ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                处理中…
              </>
            ) : (
              <>
                <Sparkles size={14} />
                扒文案洗稿建片
              </>
            )}
          </button>
        </div>

        {err && (
          <div
            className="p-3 rounded-md border text-xs"
            style={{ background: "var(--danger-soft)", borderColor: "var(--danger)", color: "var(--danger)" }}
          >
            {err}
          </div>
        )}

        {/* Running Progress & Live Logs */}
        {job && job.status === "running" && (
          <div
            className="p-4 rounded-md border space-y-3"
            style={{ background: "var(--bg)", borderColor: "var(--line)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" style={{ color: "var(--brass)" }} />
                {job.stage}
              </span>
              <span className="font-mono text-[11px]" style={{ color: "var(--brass)" }}>
                {job.progress}%
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${job.progress}%`, background: "var(--brass)" }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {STEPS.map((st) => {
                const done = job.step > st.id;
                const active = job.step === st.id;
                return (
                  <div
                    key={st.id}
                    className="px-2.5 py-1.5 rounded border text-center"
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

            {job.logs.length > 0 && (
              <pre
                className="p-2.5 rounded border text-[11px] font-mono max-h-28 overflow-y-auto whitespace-pre-wrap"
                style={{ background: "var(--media-bg)", borderColor: "var(--line)", color: "#cbd3e1" }}
              >
                {job.logs.slice(-8).join("\n")}
              </pre>
            )}
          </div>
        )}

        {/* Error Result */}
        {job && job.status === "error" && (
          <div
            className="p-3.5 rounded-md border text-xs space-y-1.5"
            style={{ background: "var(--danger-soft)", borderColor: "var(--danger)", color: "var(--danger)" }}
          >
            <div className="font-semibold">处理失败：{job.error}</div>
            {job.logs.length > 0 && (
              <div className="text-[11px] opacity-85">{job.logs[job.logs.length - 1]}</div>
            )}
          </div>
        )}

        {/* Done Result: Show Extracted vs Rewritten + 1-Click Jump to New Video Project */}
        {job && job.status === "done" && job.projectId && (
          <div
            className="p-4 rounded-md border space-y-3"
            style={{ background: "var(--bg)", borderColor: "var(--ok)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--ok)" }}>
                  <CheckCircle2 size={15} />
                  文案提取并原创重写完成！已生成新视频工程：{job.rewrittenTitle}
                </div>
                <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                  原视频{job.originalTitle ? `「${job.originalTitle}」` : ""}共提取 {job.originalTranscript?.length || 0} 字（
                  {job.transcriptSource === "subtitles" ? "字幕直提" : "语音转写"}）→ 已改写为{" "}
                  {job.rewrittenLines?.length || 0} 镜财经口播并自动配好分镜。
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowOriginal((v) => !v)}
                  className="px-3 py-1.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: "var(--line-strong)", background: "var(--surface)", color: "var(--ink)" }}
                >
                  <FileText size={13} />
                  {showOriginal ? "收起对比" : "查看原文/新稿对比"}
                </button>
                <button
                  type="button"
                  onClick={() => router.push(`/projects/${job.projectId}`)}
                  className="px-4 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                >
                  进入新工程合成成片
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {showOriginal && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: "var(--line)" }}>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold" style={{ color: "var(--muted)" }}>
                    提取到的原视频文案
                  </div>
                  <div
                    className="p-3 rounded border text-xs leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap"
                    style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
                  >
                    {job.originalTranscript}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold" style={{ color: "var(--brass)" }}>
                    AI 重写后的新口播剧本（{job.rewrittenLines?.length || 0} 镜）
                  </div>
                  <div
                    className="p-3 rounded border text-xs leading-relaxed max-h-48 overflow-y-auto space-y-1.5"
                    style={{ background: "var(--surface)", borderColor: "var(--line)" }}
                  >
                    {(job.rewrittenLines || []).map((l) => (
                      <div key={l.id} className="flex gap-2">
                        <span className="font-mono text-[11px] shrink-0" style={{ color: "var(--brass)" }}>
                          {l.id}
                        </span>
                        <span>{l.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

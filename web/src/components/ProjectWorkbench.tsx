"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Film,
  ImagePlus,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Video,
} from "lucide-react";
import { VoicePickerPanel } from "@/components/VoicePickerPanel";
import type { CatalogData, ResolutionId, ScriptLine, StoryboardShot, VideoProject } from "@/lib/types";

type StageTab = "script" | "storyboard" | "render" | "preview";

const SCENE_CHOICES: Record<string, { id: string; label: string }[]> = {
  commerce: [
    { id: "cm_bullets", label: "硬核卖点胶囊卡 (cm_bullets)" },
    { id: "cm_pricedrop", label: "价格直降卡 (cm_pricedrop)" },
    { id: "cm_beforeafter", label: "前后实测对比卡 (cm_beforeafter)" },
    { id: "cm_countdown", label: "活动阶梯进度条 (cm_countdown)" },
    { id: "cm_cta", label: "防挡小黄车 CTA (cm_cta)" },
    { id: "cm_shopqr", label: "扫码下单收尾卡 (cm_shopqr)" },
  ],
  store_visit: [
    { id: "sv_storecard", label: "门店坐标与人均卡 (sv_storecard)" },
    { id: "sv_menucheck", label: "招牌实测打分单 (sv_menucheck)" },
    { id: "sv_dealaudit", label: "团购价格验真卡 (sv_dealaudit)" },
    { id: "sv_kitchen", label: "后厨明档验真镜 (sv_kitchen)" },
    { id: "sv_store2home", label: "探店转同款对比卡 (sv_store2home)" },
    { id: "sv_cta", label: "防挡团购定位 CTA (sv_cta)" },
  ],
  finance_h: [
    { id: "number", label: "大数字冲击 (number)" },
    { id: "discs", label: "多方对比圆盘 (discs)" },
    { id: "bars", label: "柱状对比 (bars)" },
    { id: "chain", label: "因果传导链 (chain)" },
    { id: "quote", label: "人物原话金句 (quote)" },
    { id: "title", label: "片名与结论卡 (title)" },
  ],
  finance_v: [
    { id: "vp-words", label: "竖屏金句大字 (vp-words)" },
    { id: "v-clip", label: "竖屏实拍画框 (v-clip)" },
    { id: "v-list", label: "竖屏要点收尾卡 (v-list)" },
  ],
};

export function ProjectWorkbench({ projectId }: { projectId: string }) {
  const portraitRef = useRef<HTMLInputElement>(null);

  const [project, setProject] = useState<VideoProject | null>(null);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [tab, setTab] = useState<StageTab>("script");

  const [saving, setSaving] = useState(false);
  const [step1Saved, setStep1Saved] = useState(false);
  const [step2Saved, setStep2Saved] = useState(false);
  const [step3Saved, setStep3Saved] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [aiInstruction, setAiInstruction] = useState("");
  const [copyPackText, setCopyPackText] = useState("");
  const [openTool, setOpenTool] = useState<{ shotId: string; kind: "image" | "video" } | null>(null);
  const [toolPrompt, setToolPrompt] = useState("");
  const [h3Mode, setH3Mode] = useState<"t2v" | "presenter">("t2v");
  const [h3Duration, setH3Duration] = useState(5);
  const [genBusyShot, setGenBusyShot] = useState("");

  useEffect(() => {
    fetch("/api/catalog").then((r) => r.json()).then(setCatalog);
    fetch(`/api/projects/${projectId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.project) {
          setProject(d.project);
          if (d.project.render?.status === "running") {
            setStep1Saved(true);
            setStep2Saved(true);
            setStep3Saved(true);
            setTab("render");
          } else if (d.project.output?.videoUrl) {
            setStep1Saved(true);
            setStep2Saved(true);
            setStep3Saved(true);
            setTab("preview");
          }
        }
      });
  }, [projectId]);

  // Poll render progress smoothly while running
  useEffect(() => {
    if (!project || project.render.status !== "running") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/render`);
        const d = await res.json();
        setProject((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            render: d.render || prev.render,
            output: d.output || prev.output,
          };
          return next;
        });
        if (d.render?.status === "done") {
          setTab("preview");
          setNotice({ type: "ok", text: "成片已制作完成！可以直接在审片室播放并下载无水印 MP4 与字幕包。" });
        }
      } catch {
        // retry next tick
      }
    }, 1400);
    return () => clearInterval(timer);
  }, [project?.render.status, projectId]);

  // Poll project while any AutoDL H3 shot video is running
  const hasRunningH3 = Boolean(project?.shots.some((s) => s.aiVideoStatus === "running"));
  useEffect(() => {
    if (!hasRunningH3) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`);
        const d = await res.json();
        if (d.project) setProject(d.project);
      } catch {
        // retry next tick
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [hasRunningH3, projectId]);

  // Load copy pack markdown text when output ready
  useEffect(() => {
    if (!project?.output?.copyUrl) return;
    fetch(project.output.copyUrl)
      .then((r) => (r.ok ? r.text() : ""))
      .then((txt) => setCopyPackText(txt))
      .catch(() => {});
  }, [project?.output?.copyUrl]);

  const sceneOptions = useMemo(() => {
    if (!project) return SCENE_CHOICES.finance_h;
    if (project.track === "commerce") return SCENE_CHOICES.commerce;
    if (project.track === "store_visit") return SCENE_CHOICES.store_visit;
    return project.aspect === "9:16" ? SCENE_CHOICES.finance_v : SCENE_CHOICES.finance_h;
  }, [project]);

  const compGifMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of catalog?.components || []) {
      map[c.id] = project?.aspect === "9:16" && c.imgV ? c.imgV : c.img;
    }
    return map;
  }, [catalog, project?.aspect]);

  const persistPatch = async (patch: Partial<VideoProject>, silent = false): Promise<boolean> => {
    if (!project) return false;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProject(data.project);
        if (!silent) setNotice({ type: "ok", text: "修改已保存，可以进入下一步" });
        return true;
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const updateLine = (idx: number, patch: Partial<ScriptLine>) => {
    if (!project) return;
    const next = project.script.map((l, i) => (i === idx ? { ...l, ...patch } : l));
    setProject({ ...project, script: next });
    if (tab === "script") {
      setStep1Saved(false);
      setStep2Saved(false);
    } else if (tab === "storyboard") {
      setStep2Saved(false);
    }
  };

  const addLine = () => {
    if (!project) return;
    const nextIdx = project.script.length + 1;
    const id = `b${String(nextIdx).padStart(2, "0")}`;
    const nextScript = [...project.script, { id, text: "在这里补充这一镜的口播文案。", gap: 0.3 }];
    setProject({ ...project, script: nextScript });
    setStep1Saved(false);
    setStep2Saved(false);
  };

  const removeLine = (idx: number) => {
    if (!project || project.script.length <= 1) return;
    const nextScript = project.script
      .filter((_, i) => i !== idx)
      .map((l, i) => ({ ...l, id: `b${String(i + 1).padStart(2, "0")}` }));
    setProject({ ...project, script: nextScript });
    setStep1Saved(false);
    setStep2Saved(false);
  };

  const handleRegenerateScript = async () => {
    if (!project) return;
    setBusyAction("regen");
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "generate", instruction: aiInstruction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      setProject(data.project);
      setStep1Saved(false);
      setStep2Saved(false);
      setNotice({ type: "ok", text: data.providerNote || "剧本已更新，请审阅后点击「保存剧本」" });
    } catch (e: any) {
      setNotice({ type: "err", text: e?.message || "生成失败" });
    } finally {
      setBusyAction("");
    }
  };


  const handleComplianceScan = async () => {
    if (!project) return;
    setBusyAction("scan");
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "scan_only", script: project.script }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "扫雷失败");
      setProject(data.project);
      setNotice({
        type: data.project.compliance.passed ? "ok" : "err",
        text: data.project.compliance.passed
          ? "合规扫雷通过：未发现高危违禁词 ✓"
          : `发现 ${data.project.compliance.findings.length} 处合规提醒，建议按下方红字修改后再出片`,
      });
    } finally {
      setBusyAction("");
    }
  };


  const handleSaveScript = async () => {
    if (!project) return;
    setBusyAction("match");
    try {
      const res = await fetch(`/api/projects/${project.id}/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: project.script }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProject(data.project);
        setStep1Saved(true);
        setNotice({ type: "ok", text: `剧本已保存并自动配好 ${data.project.script.length} 个分镜，现在可以进入下一步` });
      }
    } finally {
      setBusyAction("");
    }
  };


  const updateShot = (idx: number, patch: Partial<StoryboardShot>) => {
    if (!project) return;
    const next = project.shots.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setProject({ ...project, shots: next });
  };

  const handleUploadFiles = async (
    fileList: FileList | null,
    role: "media" | "presenter_photo" | "presenter_audio" = "media"
  ) => {
    if (!project || !fileList?.length) return;
    setBusyAction(role === "media" ? "upload" : role);
    try {
      const fd = new FormData();
      fd.append("role", role);
      Array.from(fileList).forEach((f) => fd.append("files", f));
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.project) {
        setProject(data.project);
        setNotice({
          type: "ok",
          text:
            role === "presenter_photo"
              ? "出镜人物照片已上传，可直接用于数字人口播生成"
              : role === "presenter_audio"
              ? "人物参考音频已上传，可直接用于数字人口播生成"
              : `已上传 ${data.added.length} 个本地素材并自动绑定到空缺镜头`,
        });
      }
    } finally {
      setBusyAction("");
    }
  };

  const openAiTool = (shot: StoryboardShot, kind: "image" | "video", lineText: string) => {
    if (openTool?.shotId === shot.id && openTool.kind === kind) {
      setOpenTool(null);
      return;
    }
    const lookDesc = catalog?.looks.find((l) => l.id === project?.lookId)?.desc || "";
    const defaultPrompt =
      kind === "image"
        ? `${shot.headline}，${lineText.slice(0, 36)}，写实摄影质感，干净构图，无文字${lookDesc ? `，${lookDesc.slice(0, 40)}` : ""}`
        : `${shot.headline}，${lineText.slice(0, 40)}，电影级自然运动镜头，无文字水印`;
    setToolPrompt(defaultPrompt);
    setH3Mode("t2v");
    setH3Duration(5);
    setOpenTool({ shotId: shot.id, kind });
  };

  const handleGenAiImage = async (shotId: string) => {
    if (!project || !toolPrompt.trim()) return;
    setGenBusyShot(shotId);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/ai-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shotId, prompt: toolPrompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 生图失败");
      setProject(data.project);
      setOpenTool(null);
      setNotice({ type: "ok", text: "AI 生图完成，已自动绑定到本镜底图！" });
    } catch (e: any) {
      setNotice({ type: "err", text: e?.message || "AI 生图失败" });
    } finally {
      setGenBusyShot("");
    }
  };

  const handleGenH3Video = async (shotId: string) => {
    if (!project || !toolPrompt.trim()) return;
    setGenBusyShot(shotId);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/ai-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shotId,
          prompt: toolPrompt.trim(),
          mode: h3Mode,
          duration: h3Duration,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 视频提交失败");
      setProject(data.project);
      setOpenTool(null);
      setNotice({
        type: "ok",
        text: `已提交 AI 视频生成任务（${data.resolution}），后台生成中，完成后将自动出现在本镜内！`,
      });
    } catch (e: any) {
      setNotice({ type: "err", text: e?.message || "AI 视频提交失败" });
    } finally {
      setGenBusyShot("");
    }
  };

  const handleStartRender = async () => {
    if (!project) return;
    setBusyAction("render");
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolution: project.resolution,
          voice: project.voice,
          clonedVoiceId: project.clonedVoiceId,
          rate: project.rate,
          themeId: project.themeId,
          lookId: project.lookId,
          aiLabel: project.aiLabel,
          script: project.script,
          shots: project.shots,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "启动渲染失败");
      setProject(data.project);
      setTab("render");
    } catch (e: any) {
      setNotice({ type: "err", text: e?.message || "启动失败" });
    } finally {
      setBusyAction("");
    }
  };


  if (!project) {
    return (
      <div className="py-20 text-center text-sm" style={{ color: "var(--muted)" }}>
        正在载入制片控制台…
      </div>
    );
  }

  const isRunning = project.render.status === "running";

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <header
        className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs mb-1.5" style={{ color: "var(--muted)" }}>
            <Link href="/" className="inline-flex items-center gap-1 hover:underline">
              <ArrowLeft size={13} /> 返回制片中心
            </Link>
            <span>·</span>
            <span>
              {project.track === "commerce"
                ? "商业带货工坊"
                : project.track === "store_visit"
                ? "实体探访工坊"
                : "口播"}
            </span>
            <span>·</span>
            <span className="font-mono">{project.aspect}</span>
            <span>·</span>
            <span className="font-mono">
              {project.track === "finance"
                ? `版式 ${project.skeletonId || "K01"} · 皮肤 ${project.themeId}`
                : `色调 ${catalog?.looks.find((l) => l.id === project.lookId)?.name || project.lookId || "影棚质感"}`}
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight truncate">{project.title}</h1>
        </div>
      </header>

      {/* 4-Stage Pipeline Tabs (Locked until previous step is saved) */}
      <nav className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            { id: "script", label: "口播剧本与合规", meta: step1Saved ? "已保存" : `${project.script.length} 句`, unlocked: true, saved: step1Saved, lockTip: "" },
            { id: "storyboard", label: "分镜编排", meta: step2Saved ? "已保存" : `${project.shots.length} 镜`, unlocked: step1Saved, saved: step2Saved, lockTip: "请先完成第 1 步并点击「保存剧本」后再进入第 2 步" },
            { id: "render", label: "配音画质与渲片", meta: isRunning ? `${project.render.progress}%` : step3Saved ? "已保存" : `${project.resolution}p`, unlocked: step1Saved && step2Saved, saved: step3Saved, lockTip: "请先完成第 2 步并点击「保存分镜修改」后再进入第 3 步" },
            { id: "preview", label: "成片审片与导出", meta: project.output ? "可播放" : "未生成", unlocked: Boolean(project.output), saved: Boolean(project.output), lockTip: "请先在第 3 步保存配置并合成成片后再进入审片" },
          ] as { id: StageTab; label: string; meta: string; unlocked: boolean; saved: boolean; lockTip: string }[]
        ).map((st, idx) => {
          const active = tab === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                if (!st.unlocked) {
                  setNotice({ type: "err", text: st.lockTip });
                  return;
                }
                setTab(st.id);
              }}
              className={`px-4 py-3 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                st.unlocked ? "cursor-pointer" : "opacity-50 cursor-not-allowed"
              }`}
              style={{
                background: active ? "var(--brass-soft)" : "var(--surface)",
                borderColor: active ? "var(--brass)" : "var(--line)",
              }}
            >
              <div>
                <div className="text-[11px] flex items-center gap-1" style={{ color: active ? "var(--brass)" : "var(--muted)" }}>
                  <span>第 {idx + 1} 步</span>
                  {st.saved && <CheckCircle2 size={11} style={{ color: "var(--ok)" }} />}
                </div>
                <div className="text-sm font-bold mt-0.5">{st.label}</div>
              </div>
              <span
                className="text-xs font-mono"
                style={{ color: st.saved && !active ? "var(--ok)" : active ? "var(--brass)" : "var(--muted)" }}
              >
                {st.meta}
              </span>
            </button>
          );
        })}
      </nav>

      {notice && (
        <div
          className="px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-3"
          style={{
            background: notice.type === "ok" ? "var(--ok-soft)" : "var(--danger-soft)",
            borderColor: notice.type === "ok" ? "var(--ok)" : "var(--danger)",
            color: notice.type === "ok" ? "var(--ok)" : "var(--danger)",
          }}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* STAGE 1: SCRIPT & COMPLIANCE */}
      {tab === "script" && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">逐句口播剧本（零成本确认闸门）</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyAction === "scan"}
                  onClick={handleComplianceScan}
                  className="px-3 py-1.5 rounded border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: "var(--line-strong)", background: "var(--surface)" }}
                >
                  <ShieldCheck size={14} />
                  {busyAction === "scan" ? "扫描中…" : "合规扫雷"}
                </button>
                <button
                  type="button"
                  onClick={addLine}
                  className="px-3 py-1.5 rounded border text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: "var(--line-strong)", background: "var(--surface)" }}
                >
                  <Plus size={14} /> 加一句
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {project.script.map((line, idx) => (
                <div
                  key={line.id}
                  className="p-4 rounded-lg border space-y-2"
                  style={{ background: "var(--surface)", borderColor: "var(--line)" }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded font-mono font-bold"
                        style={{ background: "var(--surface-2)", color: "var(--brass)" }}
                      >
                        {line.id}
                      </span>
                      <input
                        value={line.note || ""}
                        onChange={(e) => updateLine(idx, { note: e.target.value })}
                        placeholder="本镜作用备注"
                        className="bg-transparent border-b text-xs px-1 py-0.5 w-36"
                        style={{ borderColor: "var(--line)", color: "var(--muted)" }}
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1 text-[11px]" style={{ color: "var(--muted)" }}>
                        气口停顿
                        <input
                          type="number"
                          step="0.05"
                          min="0.1"
                          max="1.2"
                          value={line.gap}
                          onChange={(e) => updateLine(idx, { gap: Number(e.target.value) || 0.3 })}
                          className="w-14 px-1.5 py-0.5 rounded border text-center font-mono"
                          style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                        />
                        秒
                      </label>
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        className="p-1 opacity-55 hover:opacity-100 cursor-pointer"
                        title="删除此句"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={line.text}
                    onChange={(e) => updateLine(idx, { text: e.target.value })}
                    className="w-full rounded-md border px-3 py-2 text-sm resize-none leading-relaxed"
                    style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {!step1Saved && (
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  请先点击「保存剧本」后再进入下一步
                </span>
              )}
              <button
                type="button"
                disabled={busyAction === "match"}
                onClick={handleSaveScript}
                className="px-4 py-2 rounded-md border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: step1Saved ? "var(--ok)" : "var(--brass)",
                  background: step1Saved ? "var(--ok-soft)" : "var(--brass-soft)",
                  color: step1Saved ? "var(--ok)" : "var(--brass)",
                }}
              >
                {busyAction === "match" ? <Loader2 size={13} className="animate-spin" /> : step1Saved ? <CheckCircle2 size={13} /> : <RefreshCw size={13} />}
                {busyAction === "match" ? "保存中…" : step1Saved ? "剧本已保存" : "保存剧本"}
              </button>
              <button
                type="button"
                disabled={!step1Saved || busyAction === "match"}
                onClick={() => setTab("storyboard")}
                title={!step1Saved ? "请先点击「保存剧本」后再进入下一步" : undefined}
                className="px-5 py-2 rounded-md text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
              >
                下一步：分镜编排 →
              </button>
            </div>
          </div>

          {/* Right column: AI rewrite + Compliance Panel */}
          <div className="xl:col-span-4 space-y-4">
            <div
              className="p-5 rounded-lg border space-y-3"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <div className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles size={15} style={{ color: "var(--brass)" }} />
                AI 重新生成 / 润色剧本
              </div>
              <textarea
                rows={3}
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                placeholder="可写改稿要求：例如「开头更有悬念」「口语更接地气」「重点突出续航与性价比」…"
                className="w-full rounded-md border px-3 py-2 text-xs resize-none"
                style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
              />
              <button
                type="button"
                disabled={busyAction === "regen"}
                onClick={handleRegenerateScript}
                className="w-full py-2 rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: "var(--brass)", color: "var(--brass)", background: "var(--brass-soft)" }}
              >
                {busyAction === "regen" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                重新生成口播稿
              </button>
            </div>

            <div
              className="p-5 rounded-lg border space-y-3"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold flex items-center gap-1.5">
                  <ShieldCheck size={15} />
                  {project.track === "commerce"
                    ? "《广告法》与商品合规体检"
                    : project.track === "store_visit"
                    ? "探店真实性与商单合规体检"
                    : "口播节奏与内容合规体检"}
                </span>
                <span
                  className="text-xs font-semibold"
                  style={{ color: project.compliance.passed ? "var(--ok)" : "var(--danger)" }}
                >
                  {project.compliance.passed ? "已通过" : `${project.compliance.findings.length} 处提醒`}
                </span>
              </div>
              {project.compliance.findings.length === 0 ? (
                <div className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                  未发现违禁极限词或高危风险。点击「合规扫雷」可随时对修改后的新文案复检。
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {project.compliance.findings.map((f, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-md border text-xs space-y-1"
                      style={{
                        background: f.severity === "error" ? "var(--danger-soft)" : "var(--bg)",
                        borderColor: f.severity === "error" ? "var(--danger)" : "var(--line-strong)",
                      }}
                    >
                      <div className="font-semibold flex items-center gap-1.5" style={{ color: f.severity === "error" ? "var(--danger)" : "var(--brass)" }}>
                        <AlertTriangle size={13} />
                        {f.category}：{f.match}
                      </div>
                      <div style={{ color: "var(--ink)" }}>{f.suggestion}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* STAGE 2: STORYBOARD */}
      {tab === "storyboard" && (
        <section className="space-y-5">
          {/* Storyboard Shot Cards */}
          <div className="space-y-4">
            {project.shots.map((shot, idx) => {
              const line = project.script[idx];
              const gif = compGifMap[shot.scene];
              return (
                <div
                  key={shot.id}
                  className="p-4 rounded-lg border grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                  style={{ background: "var(--surface)", borderColor: "var(--line)" }}
                >
                  {/* Animated GIF Preview */}
                  <div className="lg:col-span-4">
                    <div
                      className="rounded overflow-hidden border"
                      style={{
                        background: "var(--media-bg)",
                        borderColor: "var(--line)",
                        aspectRatio: project.aspect === "9:16" ? "16 / 11" : "16 / 9",
                      }}
                    >
                      {gif ? (
                        <img src={gif} alt={shot.scene} className="w-full h-full object-contain block" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs" style={{ color: "var(--muted)" }}>
                          {shot.scene}
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] font-mono mt-1.5 flex items-center justify-between" style={{ color: "var(--muted)" }}>
                      <span>镜头 {idx + 1} · {shot.lineId}</span>
                    </div>
                  </div>

                  {/* Spacious Corresponding Voiceover Box */}
                  <div className="lg:col-span-8 flex flex-col justify-center space-y-3">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted)" }}>
                        对应口播
                      </label>
                      <textarea
                        rows={4}
                        value={line?.text || ""}
                        onChange={(e) => {
                          if (line) updateLine(idx, { text: e.target.value });
                        }}
                        className="w-full min-h-[108px] rounded-md border px-4 py-3 text-sm leading-relaxed resize-y"
                        style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                      />
                    </div>

                    {/* AI 生图 & AI 生成视频（仅商业带货与实体探访显示） */}
                    {project.track !== "finance" && (
                    <>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openAiTool(shot, "image", line?.text || "")}
                        className="px-2.5 py-1 rounded border text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer"
                        style={{
                          borderColor: openTool?.shotId === shot.id && openTool.kind === "image" ? "var(--brass)" : "var(--line-strong)",
                          background: openTool?.shotId === shot.id && openTool.kind === "image" ? "var(--brass-soft)" : "var(--bg)",
                          color: openTool?.shotId === shot.id && openTool.kind === "image" ? "var(--brass)" : "var(--ink)",
                        }}
                      >
                        <ImagePlus size={13} />
                        AI 生图
                      </button>
                      <button
                        type="button"
                        onClick={() => openAiTool(shot, "video", line?.text || "")}
                        className="px-2.5 py-1 rounded border text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer"
                        style={{
                          borderColor: openTool?.shotId === shot.id && openTool.kind === "video" ? "var(--brass)" : "var(--line-strong)",
                          background: openTool?.shotId === shot.id && openTool.kind === "video" ? "var(--brass-soft)" : "var(--bg)",
                          color: openTool?.shotId === shot.id && openTool.kind === "video" ? "var(--brass)" : "var(--ink)",
                        }}
                      >
                        <Video size={13} />
                        AI 生成视频
                      </button>

                      {shot.aiVideoStatus === "running" && (
                        <span className="text-[11px] flex items-center gap-1" style={{ color: "var(--brass)" }}>
                          <Loader2 size={12} className="animate-spin" />
                          AI 视频生成中…
                        </span>
                      )}
                      {shot.aiVideoStatus === "error" && (
                        <span className="text-[11px]" style={{ color: "var(--danger)" }}>
                          视频生成失败：{shot.aiVideoError}
                        </span>
                      )}
                      {shot.aiVideoAssetId && (() => {
                        const va = project.assets.find((a) => a.id === shot.aiVideoAssetId);
                        if (!va) return null;
                        return (
                          <a
                            href={`/api/projects/${project.id}/files/${va.relPath}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] underline"
                            style={{ color: "var(--ok)" }}
                          >
                            ✓ 已生成 AI 视频（点击查看/下载）
                          </a>
                        );
                      })()}
                    </div>

                    {openTool?.shotId === shot.id && (
                      <div
                        className="p-3 rounded-md border space-y-2.5"
                        style={{ background: "var(--bg)", borderColor: "var(--brass)" }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold" style={{ color: "var(--brass)" }}>
                            {openTool.kind === "image" ? "AI 分镜生图" : "AI 镜头视频生成"}
                          </span>
                          {openTool.kind === "video" && (
                            <div className="flex items-center gap-2">
                              <select
                                value={h3Mode}
                                onChange={(e) => setH3Mode(e.target.value as "t2v" | "presenter")}
                                className="rounded border px-2 py-0.5 text-[11px]"
                                style={{ background: "var(--surface)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                              >
                                <option value="t2v">文生视频空镜</option>
                                <option value="presenter">数字人口播</option>
                              </select>
                              <select
                                value={h3Duration}
                                onChange={(e) => setH3Duration(Number(e.target.value))}
                                className="rounded border px-2 py-0.5 text-[11px]"
                                style={{ background: "var(--surface)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                              >
                                <option value={5}>5 秒</option>
                                <option value={8}>8 秒</option>
                                <option value={10}>10 秒</option>
                                <option value={15}>15 秒</option>
                              </select>
                            </div>
                          )}
                        </div>
                        <textarea
                          rows={2}
                          value={toolPrompt}
                          onChange={(e) => setToolPrompt(e.target.value)}
                          className="w-full rounded border px-2.5 py-1.5 text-xs resize-none"
                          style={{ background: "var(--surface)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setOpenTool(null)}
                            className="px-3 py-1 rounded border text-xs cursor-pointer"
                            style={{ borderColor: "var(--line-strong)", color: "var(--muted)" }}
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            disabled={genBusyShot === shot.id}
                            onClick={() =>
                              openTool.kind === "image"
                                ? handleGenAiImage(shot.id)
                                : handleGenH3Video(shot.id)
                            }
                            className="px-3.5 py-1 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                          >
                            {genBusyShot === shot.id && <Loader2 size={12} className="animate-spin" />}
                            {openTool.kind === "image" ? "生成并绑定底图" : "开始生成 AI 视频"}
                          </button>
                        </div>
                      </div>
                    )}
                    </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {!step2Saved && (
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                请先点击「保存分镜修改」后再进入下一步
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const ok = await persistPatch({ script: project.script, shots: project.shots });
                if (ok) setStep2Saved(true);
              }}
              className="px-4 py-2 rounded-md border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: step2Saved ? "var(--ok)" : "var(--brass)",
                background: step2Saved ? "var(--ok-soft)" : "var(--brass-soft)",
                color: step2Saved ? "var(--ok)" : "var(--brass)",
              }}
            >
              {step2Saved && <CheckCircle2 size={13} />}
              {saving ? "保存中…" : step2Saved ? "分镜已保存" : "保存分镜修改"}
            </button>
            <button
              type="button"
              disabled={!step2Saved || saving}
              onClick={() => setTab("render")}
              title={!step2Saved ? "请先点击「保存分镜修改」后再进入下一步" : undefined}
              className="px-5 py-2 rounded-md text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
            >
              下一步：选择配音与画质出片 →
            </button>
          </div>
        </section>
      )}

      {/* STAGE 3: RENDER SETTINGS & LIVE PROGRESS */}
      {tab === "render" && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <div
            className="xl:col-span-5 p-6 rounded-lg border flex flex-col justify-between gap-5 h-full"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="space-y-5">
            <h2 className="text-base font-bold">出片规格与配音</h2>

            <div>
              <label className="block text-xs mb-2" style={{ color: "var(--muted)" }}>清晰度档位</label>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { res: 720 as ResolutionId, title: "720p 快速成片", desc: "速度最快，推荐先看节奏" },
                    { res: 1080 as ResolutionId, title: "1080p 正式母版", desc: "高清发布规格，细节最锐" },
                  ]
                ).map((item) => {
                  const active = project.resolution === item.res;
                  return (
                    <button
                      key={item.res}
                      type="button"
                      onClick={() => {
                        setProject({ ...project, resolution: item.res });
                        setStep3Saved(false);
                      }}
                      className="p-3 rounded-md border text-left cursor-pointer"
                      style={{
                        background: active ? "var(--brass-soft)" : "var(--bg)",
                        borderColor: active ? "var(--brass)" : "var(--line)",
                      }}
                    >
                      <div className="text-sm font-bold">{item.title}</div>
                      <div className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <VoicePickerPanel
              presetVoices={catalog?.voices || []}
              voice={project.voice}
              clonedVoiceId={project.clonedVoiceId}
              onChange={({ voice: nextV, clonedVoiceId: nextC }) => {
                setProject({ ...project, voice: nextV, clonedVoiceId: nextC });
                setStep3Saved(false);
              }}
            />

            {/* Presenter Portrait Photo (moved cleanly into Stage 3 alongside Voice) */}
            {(() => {
              const pPhoto = project.presenterPhotoAssetId
                ? project.assets.find((a) => a.id === project.presenterPhotoAssetId)
                : undefined;
              return (
                <div
                  className="p-3.5 rounded-md border flex items-center gap-3.5"
                  style={{ background: "var(--bg)", borderColor: "var(--line)" }}
                >
                  <input
                    ref={portraitRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadFiles(e.target.files, "presenter_photo")}
                  />
                  {pPhoto ? (
                    <img
                      src={`/api/projects/${project.id}/files/${pPhoto.relPath}`}
                      alt={pPhoto.name}
                      className="w-14 h-14 rounded-md object-cover border shrink-0"
                      style={{ borderColor: "var(--line-strong)" }}
                    />
                  ) : (
                    <div
                      className="w-14 h-14 rounded-md border border-dashed flex items-center justify-center shrink-0"
                      style={{ borderColor: "var(--line-strong)", background: "var(--surface)", color: "var(--muted)" }}
                    >
                      <UserRound size={20} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold">出镜人物照片（选填）</div>
                    <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                      {pPhoto ? pPhoto.name : "上传正面清晰人像，用于主播 / 数字人口播出镜"}
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === "presenter_photo"}
                      onClick={() => portraitRef.current?.click()}
                      className="px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--brass)", color: "var(--brass)", background: "var(--brass-soft)" }}
                    >
                      {busyAction === "presenter_photo" ? "上传中…" : pPhoto ? "更换人物照片" : "上传人物照片"}
                    </button>
                  </div>
                </div>
              );
            })()}

            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.aiLabel}
                  onChange={(e) => {
                    setProject({ ...project, aiLabel: e.target.checked });
                    setStep3Saved(false);
                  }}
                />
                <span>写入 GB 45438-2025 AIGC 隐式标识并烧录「含 AI 生成/演绎画面」角标</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  const ok = await persistPatch({
                    voice: project.voice,
                    clonedVoiceId: project.clonedVoiceId,
                    rate: project.rate,
                    resolution: project.resolution,
                    aiLabel: project.aiLabel,
                  });
                  if (ok) setStep3Saved(true);
                }}
                className="w-full py-2.5 rounded-md border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: step3Saved ? "var(--ok)" : "var(--brass)",
                  background: step3Saved ? "var(--ok-soft)" : "var(--brass-soft)",
                  color: step3Saved ? "var(--ok)" : "var(--brass)",
                }}
              >
                {step3Saved && <CheckCircle2 size={14} />}
                {saving ? "保存中…" : step3Saved ? "出片配置已保存" : "保存出片配置"}
              </button>

              <button
                type="button"
                disabled={isRunning || !step3Saved}
                onClick={handleStartRender}
                title={!step3Saved ? "请先点击「保存出片配置」后再开始成片" : undefined}
                className="w-full py-3 rounded-md text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
              >
                {isRunning ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    正在制作中（{project.render.progress}%）…
                  </>
                ) : (
                  <>
                    <Play size={16} />
                    开始一键制作成片（全自动 6 步）
                  </>
                )}
              </button>
              {!step3Saved && !isRunning && (
                <div className="text-[11px] text-center" style={{ color: "var(--muted)" }}>
                  请先点击「保存出片配置」后再开始制作成片
                </div>
              )}
            </div>
          </div>

          {/* Live Progress & Console */}
          <div
            className="xl:col-span-7 p-6 rounded-lg border flex flex-col gap-4 h-full"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">制片引擎实时进度</h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                  {project.render.stage}（阶段 {project.render.step} / {project.render.totalSteps}）
                </p>
              </div>
              <span
                className="text-lg font-mono font-bold"
                style={{
                  color:
                    project.render.status === "done"
                      ? "var(--ok)"
                      : project.render.status === "error"
                      ? "var(--danger)"
                      : "var(--brass)",
                }}
              >
                {project.render.progress}%
              </span>
            </div>

            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${project.render.progress}%`,
                  background:
                    project.render.status === "error"
                      ? "var(--danger)"
                      : project.render.status === "done"
                      ? "var(--ok)"
                      : "var(--brass)",
                }}
              />
            </div>

            {project.render.error && (
              <div
                className="p-3.5 rounded-md border text-xs whitespace-pre-wrap font-mono"
                style={{ background: "var(--danger-soft)", borderColor: "var(--danger)", color: "var(--danger)" }}
              >
                {project.render.error}
              </div>
            )}

            <div
              className="rounded-md border p-4 font-mono text-[11.5px] leading-relaxed flex-1 min-h-80 overflow-y-auto whitespace-pre-wrap"
              style={{ background: "var(--media-bg)", borderColor: "var(--line)", color: "#cbd3e1" }}
            >
              {project.render.logs.length
                ? project.render.logs.join("\n")
                : "点击左侧「开始一键制作成片」后，这里会实时滚动显示：建片 → AI 配音对齐 → 广播级混音 → 逐帧动效渲染 → 音画合成 → 发布包打包的全过程日志。"}
            </div>
          </div>
        </section>
      )}

      {/* STAGE 4: CINEMA PREVIEW & DOWNLOADS */}
      {tab === "preview" && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div
            className="xl:col-span-7 p-5 rounded-lg border space-y-4"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Film size={16} style={{ color: "var(--brass)" }} />
                成片审片室
              </h2>
              {project.output && (
                <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                  {project.output.resolution}p · {project.aspect}
                  {project.output.durationSec ? ` · ${project.output.durationSec}s` : ""}
                </span>
              )}
            </div>

            {project.output ? (
              <div
                className="rounded-md overflow-hidden border flex items-center justify-center p-3"
                style={{ background: "var(--media-bg)", borderColor: "var(--line)" }}
              >
                <video
                  key={project.output.videoUrl}
                  src={project.output.videoUrl}
                  controls
                  playsInline
                  className="rounded block"
                  style={{
                    maxHeight: project.aspect === "9:16" ? "620px" : "460px",
                    maxWidth: "100%",
                  }}
                />
              </div>
            ) : (
              <div
                className="py-20 rounded-md border text-center space-y-3"
                style={{ background: "var(--bg)", borderColor: "var(--line)" }}
              >
                <div className="text-sm font-semibold">还没有生成成片</div>
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  确认好剧本与分镜后，点右上角「一键制作成片（0元）」即可在这里直接播放成品 MP4。
                </div>
                <button
                  type="button"
                  onClick={() => setTab("render")}
                  className="px-4 py-2 rounded-md text-xs font-bold cursor-pointer"
                  style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                >
                  前往出片面板
                </button>
              </div>
            )}
          </div>

          <div className="xl:col-span-5 space-y-4">
            <div
              className="p-5 rounded-lg border space-y-3"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <h3 className="text-sm font-bold">成品下载与多平台交付包</h3>
              {project.output ? (
                <div className="space-y-2.5">
                  <a
                    href={`${project.output.videoUrl}&download=1`}
                    className="w-full py-2.5 px-4 rounded-md text-xs font-bold flex items-center justify-center gap-2"
                    style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
                  >
                    <Download size={15} />
                    下载无水印成片 MP4（{project.output.resolution}p）
                  </a>
                  {project.output.aigcVideoUrl && (
                    <a
                      href={`${project.output.aigcVideoUrl}?download=1`}
                      className="w-full py-2 px-4 rounded-md border text-xs font-semibold flex items-center justify-center gap-2"
                      style={{ borderColor: "var(--line-strong)", background: "var(--bg)" }}
                    >
                      <CheckCircle2 size={14} style={{ color: "var(--ok)" }} />
                      下载国标 GB 45438-2025 合规版 MP4
                    </a>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    {project.output.srtUrl && (
                      <a
                        href={`${project.output.srtUrl}?download=1`}
                        className="py-2 px-3 rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5"
                        style={{ borderColor: "var(--line-strong)", background: "var(--bg)" }}
                      >
                        <FileText size={14} /> 下载 SRT 字幕
                      </a>
                    )}
                    {project.output.copyUrl && (
                      <a
                        href={`${project.output.copyUrl}?download=1`}
                        className="py-2 px-3 rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5"
                        style={{ borderColor: "var(--line-strong)", background: "var(--bg)" }}
                      >
                        <FileText size={14} /> 下载发布文案
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  成片完成后，这里会自动解锁 MP4、SRT 字幕与多平台标题话题包下载。
                </div>
              )}
            </div>

            {copyPackText && (
              <div
                className="p-5 rounded-lg border space-y-2.5"
                style={{ background: "var(--surface)", borderColor: "var(--line)" }}
              >
                <div className="text-sm font-bold">多平台发布标题与话题包</div>
                <pre
                  className="text-xs leading-relaxed whitespace-pre-wrap p-3.5 rounded border max-h-96 overflow-y-auto"
                  style={{ background: "var(--bg)", borderColor: "var(--line)", color: "var(--ink)" }}
                >
                  {copyPackText}
                </pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

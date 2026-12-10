"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Clapperboard, Film, Loader2, Menu, Moon, Sun, Trash2, X } from "lucide-react";
import type { VideoProject } from "@/lib/types";

interface TimeBucket {
  label: string;
  items: VideoProject[];
}

function getBucketLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "更早";

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfItem = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfItem) / 86400000);

  if (diffDays <= 0) return "今天";
  if (diffDays === 1) return "昨天";
  if (diffDays <= 7) return "近 7 天";
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

function formatItemTime(iso: string, bucketLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  if (bucketLabel === "今天" || bucketLabel === "昨天") {
    return `${hh}:${mm}`;
  }
  const mon = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${mon}-${day} ${hh}:${mm}`;
}

function trackShortLabel(track: VideoProject["track"]): string {
  if (track === "commerce") return "带货";
  if (track === "store_visit") return "探访";
  return "口播";
}

export function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [light, setLight] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<VideoProject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(Array.isArray(d.projects) ? d.projects : []))
      .catch(() => {})
      .finally(() => setLoadingProjects(false));
  }, []);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("ws_ui_mode") : null;
    if (saved === "light") {
      document.documentElement.setAttribute("data-ui", "light");
      setLight(true);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingDelete(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Refresh finished-product archive whenever route changes (e.g. after creating a new project)
  useEffect(() => {
    loadProjects();
  }, [pathname, loadProjects]);

  const toggleUiMode = () => {
    const next = !light;
    setLight(next);
    if (next) {
      document.documentElement.setAttribute("data-ui", "light");
      localStorage.setItem("ws_ui_mode", "light");
    } else {
      document.documentElement.removeAttribute("data-ui");
      localStorage.setItem("ws_ui_mode", "dark");
    }
  };

  const requestDeleteProject = (e: React.MouseEvent, p: VideoProject) => {
    e.preventDefault();
    e.stopPropagation();
    setPendingDelete(p);
  };

  const confirmDeleteProject = async () => {
    if (!pendingDelete || deleting) return;
    const target = pendingDelete;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${target.id}`, { method: "DELETE" });
      if (res.ok) {
        setProjects((prev) => prev.filter((item) => item.id !== target.id));
        if (pathname === `/projects/${target.id}`) {
          router.push("/");
        }
      }
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const timeBuckets = useMemo<TimeBucket[]>(() => {
    const now = new Date();
    const map = new Map<string, VideoProject[]>();
    for (const p of projects) {
      const ts = p.updatedAt || p.createdAt || "";
      const label = getBucketLabel(ts, now);
      const list = map.get(label) || [];
      list.push(p);
      map.set(label, list);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [projects]);

  const isWorkbenchActive = pathname === "/";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row" style={{ background: "var(--bg)", color: "var(--ink)" }}>
      {/* Mobile Header */}
      <header
        className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b"
        style={{ background: "var(--surface)", borderColor: "var(--line)" }}
      >
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="p-1.5 rounded border"
          style={{ borderColor: "var(--line-strong)" }}
          aria-label="展开导航"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
        <span className="text-sm font-bold tracking-wider">WALLSTREET STUDIO</span>
        <button
          type="button"
          onClick={toggleUiMode}
          className="px-2.5 py-1 text-xs rounded border"
          style={{ borderColor: "var(--line-strong)", color: "var(--muted)" }}
        >
          {light ? "暗室" : "白昼"}
        </button>
      </header>

      {/* Left Studio Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[264px] flex flex-col border-r transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: "var(--surface)", borderColor: "var(--line)" }}
      >
        {/* Brand Header */}
        <div
          className="px-5 py-5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: "var(--line)" }}
        >
          <div>
            <div className="text-[13.5px] font-bold tracking-[0.07em] leading-tight">
              WALLSTREET
              <br />
              STUDIO
            </div>
            <div className="text-[11.5px] mt-1" style={{ color: "var(--muted)" }}>
              本地全赛道视频制片台
            </div>
          </div>
          <button
            type="button"
            onClick={toggleUiMode}
            title="切换暗室 / 白昼看片台"
            className="px-2.5 py-1.5 rounded text-xs border flex items-center gap-1 cursor-pointer shrink-0"
            style={{
              borderColor: "var(--line-strong)",
              color: "var(--muted)",
              background: "transparent",
            }}
          >
            {light ? <Moon size={13} /> : <Sun size={13} />}
            <span>{light ? "暗室" : "白昼"}</span>
          </button>
        </div>

        {/* Part 1: 制片中心 */}
        <div className="px-3 pt-4 pb-3 border-b shrink-0 space-y-1.5" style={{ borderColor: "var(--line)" }}>
          <div
            className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider"
            style={{ color: "var(--muted)" }}
          >
            制片中心
          </div>
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md transition-colors"
            style={{
              background: isWorkbenchActive ? "var(--brass-soft)" : "transparent",
              color: isWorkbenchActive ? "var(--brass)" : "var(--ink)",
            }}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Clapperboard size={16} className="shrink-0" style={{ opacity: isWorkbenchActive ? 1 : 0.72 }} />
              <span className="text-[13.5px] font-medium truncate">制片工作台</span>
            </span>
            <span
              className="text-[11px] shrink-0"
              style={{ color: isWorkbenchActive ? "var(--brass)" : "var(--muted)" }}
            >
              新建出片
            </span>
          </Link>
        </div>

        {/* Part 2: 成品仓库 (Timeline Grouped Archive) */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-semibold tracking-wider flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
              <Film size={12} />
              成品仓库
            </span>
            {projects.length > 0 && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                style={{ background: "var(--surface-2)", color: "var(--muted)" }}
              >
                {projects.length}
              </span>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
            {loadingProjects ? (
              <div className="px-2.5 py-3 text-xs" style={{ color: "var(--muted)" }}>
                读取成品记录…
              </div>
            ) : timeBuckets.length === 0 ? (
              <div className="px-2.5 py-4 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                还没有成品记录，在制片中心创建第一条视频后会自动按时间归档在这里。
              </div>
            ) : (
              timeBuckets.map((bucket) => (
                <div key={bucket.label} className="space-y-1">
                  <div
                    className="px-2.5 py-1 text-[10.5px] font-semibold"
                    style={{ color: "var(--muted)" }}
                  >
                    {bucket.label}
                  </div>
                  {bucket.items.map((p) => {
                    const active = pathname === `/projects/${p.id}`;
                    const ts = p.updatedAt || p.createdAt || "";
                    const timeStr = formatItemTime(ts, bucket.label);
                    const isDone = p.render?.status === "done";
                    const isRunning = p.render?.status === "running";

                    return (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        onClick={() => setMobileOpen(false)}
                        className="group flex items-start justify-between gap-2 px-2.5 py-2 rounded-md border transition-colors"
                        style={{
                          background: active ? "var(--brass-soft)" : "transparent",
                          borderColor: active ? "var(--brass)" : "transparent",
                          color: active ? "var(--brass)" : "var(--ink)",
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-medium truncate leading-snug">{p.title}</div>
                          <div
                            className="text-[10.5px] mt-1 flex items-center gap-1.5 truncate"
                            style={{ color: active ? "var(--brass)" : "var(--muted)", opacity: active ? 0.88 : 1 }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{
                                background: isDone
                                  ? "var(--ok)"
                                  : isRunning
                                  ? "var(--brass)"
                                  : "var(--muted)",
                              }}
                            />
                            <span className="font-mono">{timeStr}</span>
                            <span>·</span>
                            <span>{trackShortLabel(p.track)}</span>
                            <span>·</span>
                            <span>
                              {isDone
                                ? `已成片${p.output?.durationSec ? ` ${Math.round(p.output.durationSec)}s` : ""}`
                                : isRunning
                                ? `${p.render.progress}%`
                                : "编辑中"}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => requestDeleteProject(e, p)}
                          title="删除该成品及全部本地素材"
                          aria-label={`删除 ${p.title}`}
                          className="p-1 rounded opacity-45 group-hover:opacity-100 hover:text-[var(--danger)] transition-opacity cursor-pointer shrink-0 mt-0.5"
                          style={{ color: "var(--muted)" }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </Link>
                    );
                  })}
                </div>
              ))
            )}
          </nav>
        </div>
      </aside>

      {/* Main Canvas */}
      <main className="flex-1 lg:ml-[264px] min-w-0">
        <div className="max-w-[1380px] mx-auto px-5 py-7 lg:px-10 lg:py-9">{children}</div>
      </main>

      {/* Custom Studio Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0, 0, 0, 0.58)" }}
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            className="w-full max-w-md rounded-lg border shadow-2xl overflow-hidden"
            style={{ background: "var(--surface)", borderColor: "var(--line-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <span
                  className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
                >
                  <AlertTriangle size={18} />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 id="delete-project-title" className="text-sm font-bold">
                    确认删除该成品工程？
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                    即将永久删除「<strong style={{ color: "var(--ink)" }}>{pendingDelete.title}</strong>
                    」，同时清空该工程对应的全部本地上传素材、配音与成片 MP4，删除后无法恢复。
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                  aria-label="关闭确认框"
                  className="p-1 rounded opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                  style={{ color: "var(--muted)" }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div
              className="px-5 py-3.5 border-t flex items-center justify-end gap-2.5"
              style={{ borderColor: "var(--line)", background: "var(--bg)" }}
            >
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ borderColor: "var(--line-strong)", background: "var(--surface)", color: "var(--ink)" }}
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteProject}
                className="px-4 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ background: "var(--danger)", color: "#ffffff" }}
              >
                {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                {deleting ? "删除中…" : "确认删除"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

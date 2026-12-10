"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Film, Play, Plus, Trash2 } from "lucide-react";
import type { VideoProject } from "@/lib/types";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(d.projects || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`确定删除工程「${title}」及其本地成片文件吗？`)) return;
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b" style={{ borderColor: "var(--line)" }}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">我的片库</h1>
          <p className="text-sm mt-1.5" style={{ color: "var(--muted)" }}>
            所有剧本、上传素材、配音与成片 MP4 全部保存在本地 <code>studio_data/projects/</code>。
          </p>
        </div>
        <Link
          href="/"
          className="px-4 py-2 rounded-md text-xs font-bold flex items-center gap-1.5"
          style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
        >
          <Plus size={15} />
          新建视频工程
        </Link>
      </div>

      {loading ? (
        <div className="text-sm py-12 text-center" style={{ color: "var(--muted)" }}>正在读取本地片库…</div>
      ) : projects.length === 0 ? (
        <div
          className="p-12 rounded-lg border text-center space-y-3"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <Film size={28} className="mx-auto opacity-50" />
          <div className="text-sm font-semibold">片库里还没有视频工程</div>
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            去制片工作台选一个赛道，30 秒就能跑出你的第一条无水印成片。
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold mt-2"
            style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
          >
            前往制片工作台
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              className="p-5 rounded-lg border flex flex-col justify-between gap-4"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded font-medium" style={{ background: "var(--surface-2)", color: "var(--muted)" }}>
                    {p.track === "commerce" ? "商业带货" : p.track === "store_visit" ? "实体探访" : "口播"} · {p.aspect} · {p.themeId}
                  </span>
                  <span
                    className="font-semibold"
                    style={{
                      color:
                        p.render.status === "done"
                          ? "var(--ok)"
                          : p.render.status === "error"
                          ? "var(--danger)"
                          : p.render.status === "running"
                          ? "var(--brass)"
                          : "var(--muted)",
                    }}
                  >
                    {p.render.status === "done"
                      ? `已成片${p.output?.durationSec ? ` (${p.output.durationSec}s)` : ""}`
                      : p.render.status === "running"
                      ? `渲片中 ${p.render.progress}%`
                      : p.render.status === "error"
                      ? "制作失败"
                      : "编辑中"}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-3 line-clamp-1">{p.title}</h3>
                <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--muted)" }}>
                  {p.topic}
                </p>
                <div className="text-[11px] mt-3 font-mono" style={{ color: "var(--muted)" }}>
                  {p.script.length} 镜 · {p.assets.length} 素材 · 更新于{" "}
                  {new Date(p.updatedAt).toLocaleString("zh-CN", { hour12: false })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: "var(--line)" }}>
                <Link
                  href={`/projects/${p.id}`}
                  className="flex-1 py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5"
                  style={{
                    background: p.output ? "var(--brass)" : "var(--surface-2)",
                    color: p.output ? "var(--brass-ink)" : "var(--ink)",
                  }}
                >
                  <Play size={13} />
                  {p.output ? "审片 / 编辑工程" : "继续制作"}
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id, p.title)}
                  title="删除工程"
                  className="p-2 rounded-md border cursor-pointer"
                  style={{ borderColor: "var(--line-strong)", color: "var(--muted)" }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

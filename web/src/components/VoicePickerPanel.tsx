"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Trash2, Upload } from "lucide-react";
import type { ClonedVoice } from "@/lib/types";

interface VoicePickerPanelProps {
  presetVoices: { id: string; label: string; desc: string }[];
  voice: string;
  clonedVoiceId?: string;
  onChange: (next: { voice: string; clonedVoiceId?: string }) => void;
}

export function VoicePickerPanel({
  presetVoices,
  voice,
  clonedVoiceId,
  onChange,
}: VoicePickerPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"preset" | "clone">(clonedVoiceId ? "clone" : "preset");
  const [clonedList, setClonedList] = useState<ClonedVoice[]>([]);
  const [roleName, setRoleName] = useState("");
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [pickedPreview, setPickedPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/voices")
      .then((r) => r.json())
      .then((d) => setClonedList(d.voices || []))
      .catch(() => {});
  }, []);

  const handleCloneUpload = async () => {
    if (!pickedFile) {
      setMsg("请先选择一段 5–30 秒清晰的人物参考音频");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", pickedFile);
      fd.append("name", roleName.trim() || pickedFile.name.replace(/\.[^.]+$/, ""));
      const res = await fetch("/api/voices", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "音色保存失败");
      setClonedList(data.voices || []);
      const created = data.voice as ClonedVoice;
      onChange({
        voice: created.remoteVoiceId || voice || "longanlingxin",
        clonedVoiceId: created.id,
      });
      setRoleName("");
      if (pickedPreview) URL.revokeObjectURL(pickedPreview);
      setPickedFile(null);
      setPickedPreview("");
      setMsg(created.note || "角色音色已保存并设为当前音色");
    } catch (e: any) {
      setMsg(e?.message || "操作失败");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCloned = async (id: string) => {
    const res = await fetch(`/api/voices?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) {
      setClonedList(data.voices || []);
      if (clonedVoiceId === id) {
        onChange({ voice: "longanlingxin", clonedVoiceId: undefined });
      }
    }
  };

  const activeCloned = clonedList.find((c) => c.id === clonedVoiceId);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium" style={{ color: "var(--muted)" }}>
          AI 播音员音色
        </label>
        <div
          className="inline-flex rounded-md border p-0.5 text-[11px]"
          style={{ borderColor: "var(--line-strong)", background: "var(--bg)" }}
        >
          <button
            type="button"
            onClick={() => setMode("preset")}
            className="px-2.5 py-1 rounded cursor-pointer font-medium"
            style={{
              background: mode === "preset" ? "var(--brass-soft)" : "transparent",
              color: mode === "preset" ? "var(--brass)" : "var(--muted)",
            }}
          >
            预设音色
          </button>
          <button
            type="button"
            onClick={() => setMode("clone")}
            className="px-2.5 py-1 rounded cursor-pointer font-medium flex items-center gap-1"
            style={{
              background: mode === "clone" ? "var(--brass-soft)" : "transparent",
              color: mode === "clone" ? "var(--brass)" : "var(--muted)",
            }}
          >
            <Mic size={11} />
            角色克隆{clonedList.length > 0 ? ` (${clonedList.length})` : ""}
          </button>
        </div>
      </div>

      {mode === "preset" ? (
        <div className="space-y-2">
          <select
            value={clonedVoiceId ? `cloned:${clonedVoiceId}` : voice?.startsWith("zh-CN-") ? "longanlingxin" : voice || "longanlingxin"}
            onChange={(e) => {
              const val = e.target.value;
              if (val.startsWith("cloned:")) {
                const cid = val.slice(7);
                const found = clonedList.find((c) => c.id === cid);
                onChange({
                  voice: found?.remoteVoiceId || "longanlingxin",
                  clonedVoiceId: cid,
                });
              } else {
                onChange({ voice: val, clonedVoiceId: undefined });
              }
            }}
            className="w-full rounded-md border px-3 py-2 text-xs"
            style={{ background: "var(--bg)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
          >
            <optgroup label="内置播音员">
              {presetVoices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </optgroup>
            {clonedList.length > 0 && (
              <optgroup label="已克隆角色音色">
                {clonedList.map((c) => (
                  <option key={c.id} value={`cloned:${c.id}`}>
                    角色音色 · {c.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {activeCloned && (
            <div
              className="p-2.5 rounded border space-y-1.5"
              style={{ background: "var(--bg)", borderColor: "var(--brass)" }}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold" style={{ color: "var(--brass)" }}>
                  当前使用角色音色：{activeCloned.name}
                </span>
                <button
                  type="button"
                  onClick={() => setMode("clone")}
                  className="underline cursor-pointer"
                  style={{ color: "var(--muted)" }}
                >
                  管理克隆音色
                </button>
              </div>
              <audio src={`/api/voices/${activeCloned.id}/audio`} controls className="w-full h-8" />
            </div>
          )}
        </div>
      ) : (
        <div
          className="p-3.5 rounded-md border space-y-3"
          style={{ background: "var(--bg)", borderColor: "var(--line-strong)" }}
        >
          <div className="text-[11.5px]" style={{ color: "var(--muted)" }}>
            上传 5–30 秒清晰人声（无背景音乐），即可创建专属角色音色并用于口播配音与数字人驱动。
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (pickedPreview) URL.revokeObjectURL(pickedPreview);
              setPickedFile(f);
              setPickedPreview(URL.createObjectURL(f));
              if (!roleName) setRoleName(f.name.replace(/\.[^.]+$/, "").slice(0, 14));
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="给角色音色起个名字（如 主理人）"
              className="rounded border px-2.5 py-1.5 text-xs"
              style={{ background: "var(--surface)", borderColor: "var(--line-strong)", color: "var(--ink)" }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded border border-dashed px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ borderColor: "var(--line-strong)", color: "var(--muted)", background: "var(--surface)" }}
            >
              <Upload size={13} />
              <span className="truncate">{pickedFile ? pickedFile.name : "选择参考音频 (MP3/WAV)"}</span>
            </button>
          </div>

          {pickedPreview && <audio src={pickedPreview} controls className="w-full h-8" />}

          <button
            type="button"
            disabled={busy || !pickedFile}
            onClick={handleCloneUpload}
            className="w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            style={{ background: "var(--brass)", color: "var(--brass-ink)" }}
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Mic size={13} />}
            {busy ? "正在提取并保存角色音色…" : "克隆并设为当前音色"}
          </button>

          {msg && (
            <div className="text-[11px] leading-relaxed" style={{ color: "var(--brass)" }}>
              {msg}
            </div>
          )}

          {clonedList.length > 0 && (
            <div className="pt-2 border-t space-y-2" style={{ borderColor: "var(--line)" }}>
              <div className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                已保存的角色音色（点击选用）
              </div>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {clonedList.map((c) => {
                  const active = clonedVoiceId === c.id;
                  return (
                    <div
                      key={c.id}
                      className="p-2 rounded border space-y-1.5"
                      style={{
                        background: active ? "var(--brass-soft)" : "var(--surface)",
                        borderColor: active ? "var(--brass)" : "var(--line)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              voice: c.remoteVoiceId || "longanlingxin",
                              clonedVoiceId: c.id,
                            })
                          }
                          className="text-xs font-semibold text-left truncate flex-1 cursor-pointer"
                          style={{ color: active ? "var(--brass)" : "var(--ink)" }}
                        >
                          {active ? "✓ " : ""}
                          {c.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCloned(c.id)}
                          title="删除此角色音色"
                          className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <audio src={`/api/voices/${c.id}/audio`} controls className="w-full h-7" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/extract_video_script.py —— 下载对标视频并提取完整口播文案。

优先使用项目 bin/yt-dlp 下载视频与字幕；若 bin/yt-dlp 未放置 yt-dlp，
则针对 B站 / YouTube 自动走 TikHub 云端解析通道下载视频。
文案提取顺序：
  1) 优先解析官方/自动字幕（.srt / .vtt）
  2) 无可用字幕时，用 ffmpeg 抽取 16kHz 单声道音频并通过本地语音转写引擎提取口播文案
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from local_bins import bin as _bin
from teardown_skeleton import build_ytdlp_cmd
from tikhub_download import detect_platform, download_via_tikhub, has_bundled_ytdlp


def _log(msg: str) -> None:
    print(f"[extract] {msg}", file=sys.stderr, flush=True)


def _clean_sub_text(raw: str) -> str:
    """Strip SRT/VTT timestamps, tags, and duplicate adjacent lines into clean prose."""
    lines = []
    prev = ""
    for line in raw.splitlines():
        s = line.strip()
        if not s:
            continue
        if s.upper().startswith(("WEBVTT", "KIND:", "LANGUAGE:", "NOTE")):
            continue
        if re.fullmatch(r"\d+", s):
            continue
        if "-->" in s:
            continue
        # Strip inline XML/HTML/VTT cues like <c> or <00:01:02.000>
        s = re.sub(r"<[^>]+>", "", s)
        s = re.sub(r"\{\\[^}]+\}", "", s)
        s = re.sub(r"\s+", " ", s).strip()
        if not s or s == prev:
            continue
        prev = s
        lines.append(s)
    return "\n".join(lines).strip()


def _find_best_subtitle(work_dir: Path) -> str:
    subs = sorted(
        [p for p in work_dir.glob("*") if p.suffix.lower() in {".srt", ".vtt"}],
        key=lambda p: (
            0 if any(k in p.name.lower() for k in ("zh-hans", "zh-cn", "zh_cn", ".zh.", "ai-zh")) else 1,
            -p.stat().st_size,
        ),
    )
    for sp in subs:
        try:
            txt = _clean_sub_text(sp.read_text(encoding="utf-8", errors="ignore"))
            if len(txt) >= 40:
                _log(f"命中字幕文件：{sp.name}（{len(txt)} 字）")
                return txt
        except OSError:
            continue
    return ""


def _probe_duration(media_path: Path) -> float:
    ffprobe = _bin("ffprobe")
    try:
        r = subprocess.run(
            [
                ffprobe,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(media_path),
            ],
            capture_output=True,
            text=True,
            timeout=15,
        )
        return round(float((r.stdout or "0").strip() or 0), 2)
    except Exception:
        return 0.0


def _transcribe_audio(media_path: Path, work_dir: Path) -> str:
    ff = _bin("ffmpeg")
    wav_path = work_dir / "audio_16k.wav"
    _log("正在抽取音频轨道用于口播转写…")
    # Cap at 25 minutes (1500s) so extremely long videos remain responsive
    r = subprocess.run(
        [
            ff,
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(media_path),
            "-t",
            "1500",
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-c:a",
            "pcm_s16le",
            str(wav_path),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if r.returncode != 0 or not wav_path.is_file():
        raise RuntimeError(f"音频抽取失败：{(r.stderr or '').strip()[-240:]}")

    _log("正在进行本地语音转写，请稍候…")
    from faster_whisper import WhisperModel

    try:
        model = WhisperModel("base", device="cpu", compute_type="int8", local_files_only=True)
    except Exception:
        model = WhisperModel("base", device="cpu", compute_type="int8")

    segments, info = model.transcribe(
        str(wav_path),
        beam_size=3,
        vad_filter=True,
        initial_prompt="以下是简体中文财经、商业或知识解说视频的完整口播内容，请保留规范中文标点。",
    )
    parts = []
    for seg in segments:
        t = (seg.text or "").strip()
        if t:
            parts.append(t)
    transcript = "\n".join(parts).strip()
    _log(f"语音转写完成（识别语言：{getattr(info, 'language', 'unknown')}，共 {len(transcript)} 字）")
    return transcript


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

    ap = argparse.ArgumentParser(description="下载对标视频并提取原视频口播文案")
    ap.add_argument("--url", required=True, help="B站 / YouTube 对标视频链接")
    ap.add_argument("--work-dir", required=True, help="临时工作目录")
    args = ap.parse_args(argv)

    url = args.url.strip()
    work_dir = Path(args.work_dir).resolve()
    work_dir.mkdir(parents=True, exist_ok=True)
    video_path = work_dir / "source.mp4"
    title = ""

    if has_bundled_ytdlp():
        _log("正在读取视频标题并下载音视频与字幕…")
        base_cmd = build_ytdlp_cmd(url, str(video_path))
        # Try fetching video title & subtitles cleanly using the exact same cookies/headers setup
        # Insert subtitle flags and print-json/info-json right before URL
        cmd = base_cmd[:-1] + [
            "--write-info-json",
            "--write-subs",
            "--write-auto-subs",
            "--sub-langs",
            "zh-Hans,zh-CN,zh,ai-zh,en.*",
            "--sub-format",
            "srt/vtt/best",
            base_cmd[-1],
        ]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        # Read title from info.json if present
        for info_p in work_dir.glob("*.info.json"):
            try:
                meta = json.loads(info_p.read_text(encoding="utf-8", errors="ignore"))
                title = str(meta.get("title") or "").strip()
                break
            except Exception:
                pass
        if r.returncode != 0 or not video_path.is_file():
            # Some videos have subtitles downloaded even if format merge hiccupped; check first
            sub_txt = _find_best_subtitle(work_dir)
            if sub_txt:
                print(
                    json.dumps(
                        {
                            "ok": True,
                            "title": title,
                            "durationSec": 0,
                            "source": "subtitles",
                            "transcript": sub_txt,
                        },
                        ensure_ascii=False,
                    )
                )
                return 0
            err = (r.stderr or r.stdout or "视频下载失败").strip()[-360:]
            print(json.dumps({"ok": False, "error": f"视频下载失败：{err}"}, ensure_ascii=False))
            return 1
    else:
        if not detect_platform(url):
            print(
                json.dumps(
                    {"ok": False, "error": "本地解析器未就绪，且云端解析通道仅支持 B站 与 YouTube 链接"},
                    ensure_ascii=False,
                )
            )
            return 1
        _log("正在通过云端解析通道下载对标视频…")
        try:
            res = download_via_tikhub(url, video_path)
            title = str(res.get("title") or "").strip()
        except Exception as e:
            print(json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False))
            return 1

    duration_sec = _probe_duration(video_path) if video_path.is_file() else 0.0
    transcript = _find_best_subtitle(work_dir)
    source = "subtitles"

    if not transcript:
        try:
            transcript = _transcribe_audio(video_path, work_dir)
            source = "asr"
        except Exception as e:
            print(json.dumps({"ok": False, "error": f"口播文案提取失败：{e}"}, ensure_ascii=False))
            return 1

    if not transcript or len(transcript.strip()) < 15:
        print(
            json.dumps(
                {"ok": False, "error": "未能从该视频中识别出有效口播内容，请确认原视频包含清晰人声解说。"},
                ensure_ascii=False,
            )
        )
        return 1

    print(
        json.dumps(
            {
                "ok": True,
                "title": title,
                "durationSec": duration_sec,
                "source": source,
                "transcript": transcript,
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

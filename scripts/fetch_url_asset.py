#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/fetch_url_asset.py —— 通过项目内置 yt-dlp 拉取网络视频片段并自动截取首帧封面图。

用法：
  python scripts/fetch_url_asset.py --url "<B站/YouTube链接>" --out "<out.mp4>" [--poster "<out.jpg>"] [--start 0] [--end 25]
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from local_bins import bin as _bin
from teardown_skeleton import build_ytdlp_cmd
from tikhub_download import detect_platform, download_via_tikhub, has_bundled_ytdlp


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="优先使用项目内置 yt-dlp，缺失时对 B站/YouTube 自动走云端 API 拉取素材")
    ap.add_argument("--url", required=True, help="B站 / YouTube / 支持的视频链接")
    ap.add_argument("--out", required=True, help="输出 MP4 路径")
    ap.add_argument("--poster", default="", help="可选：自动抽取关键帧封面 JPG 路径")
    ap.add_argument("--start", type=float, default=None, help="可选：截取起始秒")
    ap.add_argument("--end", type=float, default=None, help="可选：截取结束秒")
    args = ap.parse_args(argv)

    out_p = Path(args.out).resolve()
    out_p.parent.mkdir(parents=True, exist_ok=True)
    raw_p = out_p.with_name(out_p.stem + "_raw.mp4") if (args.start is not None or args.end is not None) else out_p

    if has_bundled_ytdlp():
        cmd = build_ytdlp_cmd(args.url, str(raw_p))
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0 or not raw_p.is_file():
            err = (r.stderr or r.stdout or "下载失败").strip()[-360:]
            print(json.dumps({"ok": False, "error": f"视频抓取失败：{err}"}, ensure_ascii=False))
            return 1
    else:
        if not detect_platform(args.url):
            print(json.dumps({"ok": False, "error": "bin/yt-dlp 未安装，且云端解析通道仅支持 B站 与 YouTube 链接"}, ensure_ascii=False))
            return 1
        try:
            download_via_tikhub(args.url, raw_p)
        except Exception as e:
            print(json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False))
            return 1

    ff = _bin("ffmpeg")
    if raw_p != out_p:
        trim_cmd = [ff, "-y", "-loglevel", "error"]
        if args.start is not None and args.start > 0:
            trim_cmd += ["-ss", str(args.start)]
        trim_cmd += ["-i", str(raw_p)]
        if args.end is not None:
            dur = max(1.0, args.end - (args.start or 0.0))
            trim_cmd += ["-t", str(dur)]
        trim_cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-c:a", "aac", "-movflags", "+faststart", str(out_p)]
        tr = subprocess.run(trim_cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        try:
            raw_p.unlink()
        except OSError:
            pass
        if tr.returncode != 0 or not out_p.is_file():
            print(json.dumps({"ok": False, "error": f"片段裁剪失败：{tr.stderr[-240:]}"}, ensure_ascii=False))
            return 1

    poster_out = None
    if args.poster:
        pp = Path(args.poster).resolve()
        pp.parent.mkdir(parents=True, exist_ok=True)
        pr = subprocess.run(
            [ff, "-y", "-loglevel", "error", "-ss", "1.5", "-i", str(out_p), "-frames:v", "1", "-q:v", "2", str(pp)],
            capture_output=True,
            text=True,
        )
        if pr.returncode != 0 or not pp.is_file():
            subprocess.run(
                [ff, "-y", "-loglevel", "error", "-i", str(out_p), "-frames:v", "1", "-q:v", "2", str(pp)],
                capture_output=True,
                text=True,
            )
        if pp.is_file():
            poster_out = str(pp)

    print(
        json.dumps(
            {
                "ok": True,
                "video": str(out_p),
                "poster": poster_out,
                "size": out_p.stat().st_size,
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

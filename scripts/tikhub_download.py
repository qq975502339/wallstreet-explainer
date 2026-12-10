#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/tikhub_download.py —— B站 / YouTube 备用云端下载通道（TikHub API）。

严格触发策略：
  1. 仅当项目 bin/yt-dlp/ 下不存在 yt-dlp 可执行文件时，才启用本 API 通道；
  2. 仅支持 B站（bilibili.com / b23.tv）与 YouTube（youtube.com / youtu.be），不接其他站点；
  3. 密钥自动读取 scripts/local.json 的 tikhub_api_key（或环境变量 TIKHUB_API_KEY），绝不硬编码进源码。
"""
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from local_bins import bin as _bin

BASE = os.environ.get("TIKHUB_BASE_URL", "https://api.tikhub.io").rstrip("/")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def has_bundled_ytdlp(repo_root: Optional[Path] = None) -> bool:
    """严格检查项目 bin/ 目录下是否存在 yt-dlp 可执行文件。"""
    base = repo_root or ROOT
    exe = "yt-dlp.exe" if os.name == "nt" else "yt-dlp"
    return (base / "bin" / "yt-dlp" / exe).is_file() or (base / "bin" / exe).is_file()


def detect_platform(url: str) -> Optional[str]:
    """仅识别 B站 与 YouTube，其余站点返回 None。"""
    u = (url or "").strip().lower()
    if "bilibili.com" in u or "b23.tv" in u:
        return "bilibili"
    if "youtube.com" in u or "youtu.be" in u:
        return "youtube"
    return None


def _get_api_key() -> str:
    env_k = os.environ.get("TIKHUB_API_KEY", "").strip()
    if env_k:
        return env_k
    lp = Path(__file__).with_name("local.json")
    try:
        data = json.loads(lp.read_text(encoding="utf-8-sig"))
        k = str(data.get("tikhub_api_key") or "").strip()
        if k and not k.startswith("#"):
            return k
    except Exception:
        pass
    raise RuntimeError('缺少 TikHub 密钥：请写入 scripts/local.json 的 "tikhub_api_key"')


def _api_get(endpoint: str, params: dict) -> dict:
    key = _get_api_key()
    qs = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None and v != ""})
    url = f"{BASE}{endpoint}?{qs}" if qs else f"{BASE}{endpoint}"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {key}",
            "User-Agent": UA,
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as e:
        msg = e.read()[:300].decode("utf-8", "replace").replace(key, "[key]")
        raise RuntimeError(f"云端解析接口返回 HTTP {e.code}：{msg}") from e
    except Exception as e:
        raise RuntimeError(f"云端解析接口网络异常：{e}") from e

    code = data.get("code")
    if code not in (None, 200, 0):
        raise RuntimeError(f"云端解析返回错误（code={code}）：{data.get('message') or data.get('detail') or ''}")
    return data


def _download_file(url: str, dst: Path, referer: Optional[str] = None) -> Path:
    headers = {"User-Agent": UA}
    if referer:
        headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    dst.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(req, timeout=180) as resp, open(dst, "wb") as fp:
        while True:
            chunk = resp.read(256 * 1024)
            if not chunk:
                break
            fp.write(chunk)
    if not dst.is_file() or dst.stat().st_size < 1024:
        raise RuntimeError(f"下载流为空或过小：{dst.name}")
    return dst


def extract_bvid(url: str) -> str:
    """从标准链接或 b23.tv 短链中提取 BV 号。"""
    m = re.search(r"(BV[0-9A-Za-z]{10})", url)
    if m:
        return m.group(1)
    if "b23.tv" in url.lower():
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=15) as resp:
            final_url = resp.geturl()
        m2 = re.search(r"(BV[0-9A-Za-z]{10})", final_url)
        if m2:
            return m2.group(1)
    raise RuntimeError(f"未能从 B站 链接中解析出 BV 号：{url}")


def extract_youtube_id(url: str) -> str:
    """从 watch?v= / youtu.be/ / shorts/ / embed/ 中提取 11 位 YouTube 视频 ID。"""
    u = url.strip()
    patterns = [
        r"(?:v=|/shorts/|/embed/|youtu\.be/)([0-9A-Za-z_-]{11})",
        r"^([0-9A-Za-z_-]{11})$",
    ]
    for pat in patterns:
        m = re.search(pat, u)
        if m:
            return m.group(1)
    raise RuntimeError(f"未能从 YouTube 链接中解析出视频 ID：{url}")


def _mux_video_audio(v_path: Path, a_path: Path, out_mp4: Path) -> Path:
    ff = _bin("ffmpeg")
    r = subprocess.run(
        [
            ff, "-y", "-loglevel", "error",
            "-i", str(v_path), "-i", str(a_path),
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
            "-movflags", "+faststart", "-shortest", str(out_mp4),
        ],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if r.returncode != 0 or not out_mp4.is_file():
        raise RuntimeError(f"音画合并失败：{r.stderr[-240:]}")
    return out_mp4


def download_bilibili(url: str, out_mp4: Path) -> Path:
    bvid = extract_bvid(url)
    info = _api_get("/api/v1/bilibili/web/fetch_one_video", {"bv_id": bvid})
    inner = (info.get("data") or {}).get("data") or info.get("data") or {}
    cid = inner.get("cid") or ((inner.get("pages") or [{}])[0].get("cid"))
    if not cid:
        raise RuntimeError(f"未能获取 B站 视频 {bvid} 的 cid")

    play = _api_get("/api/v1/bilibili/web/fetch_video_playurl", {"bv_id": bvid, "cid": str(cid)})
    pdata = (play.get("data") or {}).get("data") or play.get("data") or {}

    out_mp4 = Path(out_mp4).resolve()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    ref = f"https://www.bilibili.com/video/{bvid}"

    # 1. 优先直下 durl 合并流
    durls = pdata.get("durl") or []
    if durls and durls[0].get("url"):
        return _download_file(durls[0]["url"], out_mp4, referer=ref)

    # 2. 其次处理 DASH 音画分离流（优先 <=1080p MP4/H.264）
    dash = pdata.get("dash") or {}
    videos = dash.get("video") or []
    audios = dash.get("audio") or []
    if not videos:
        raise RuntimeError("B站 播放地址解析结果为空（可能为大会员专享或区域受限）")

    def _v_score(v: dict) -> tuple:
        h = int(v.get("height") or 0)
        is_avc = 1 if "avc" in str(v.get("codecs") or "").lower() else 0
        fit = 1 if 360 <= h <= 1080 else 0
        return (fit, is_avc, h, int(v.get("bandwidth") or 0))

    best_v = sorted(videos, key=_v_score, reverse=True)[0]
    v_url = best_v.get("baseUrl") or best_v.get("base_url") or (best_v.get("backupUrl") or [None])[0]
    if not v_url:
        raise RuntimeError("B站 DASH 视频流缺少下载地址")

    tmp_v = out_mp4.with_name(out_mp4.stem + "_v.m4s")
    tmp_a = out_mp4.with_name(out_mp4.stem + "_a.m4s")
    try:
        _download_file(v_url, tmp_v, referer=ref)
        if audios:
            best_a = sorted(audios, key=lambda a: int(a.get("bandwidth") or 0), reverse=True)[0]
            a_url = best_a.get("baseUrl") or best_a.get("base_url") or (best_a.get("backupUrl") or [None])[0]
            if a_url:
                _download_file(a_url, tmp_a, referer=ref)
                return _mux_video_audio(tmp_v, tmp_a, out_mp4)
        # 无独立音频时直接转封装为 mp4
        ff = _bin("ffmpeg")
        subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(tmp_v), "-c", "copy", str(out_mp4)], check=True)
        return out_mp4
    finally:
        for t in (tmp_v, tmp_a):
            try:
                if t.exists():
                    t.unlink()
            except OSError:
                pass


def _collect_yt_streams(payload: dict) -> tuple[list[dict], list[dict]]:
    """兼容 get_video_streams_v2 / get_video_streams 的多种返回结构，拆分合并流与分离流。"""
    root = payload.get("data") or payload
    combined: list[dict] = []
    adaptive: list[dict] = []

    def _walk(node):
        if isinstance(node, dict):
            if node.get("url") and (node.get("mimeType") or node.get("mime_type") or node.get("qualityLabel") or node.get("extension")):
                mime = str(node.get("mimeType") or node.get("mime_type") or "").lower()
                has_a = bool(node.get("audioQuality") or node.get("hasAudio") or ("video" in mime and ("mp4a" in mime or "audio" in mime)))
                has_v = bool(node.get("qualityLabel") or node.get("height") or "video" in mime)
                if has_v and has_a:
                    combined.append(node)
                else:
                    adaptive.append(node)
            for k, val in node.items():
                if k in ("formats", "adaptiveFormats", "streams", "videos", "audios", "items", "streamingData", "data"):
                    _walk(val)
        elif isinstance(node, list):
            for it in node:
                _walk(it)

    _walk(root)
    return combined, adaptive


def download_youtube(url: str, out_mp4: Path) -> Path:
    vid = extract_youtube_id(url)
    payload = None
    last_err = None
    for ep in ("/api/v1/youtube/web_v2/get_video_streams_v2", "/api/v1/youtube/web_v2/get_video_streams"):
        try:
            payload = _api_get(ep, {"video_id": vid})
            combined, adaptive = _collect_yt_streams(payload)
            if combined or adaptive:
                break
        except Exception as e:
            last_err = e
    if payload is None:
        raise RuntimeError(f"YouTube 视频流解析失败：{last_err}")

    combined, adaptive = _collect_yt_streams(payload)
    out_mp4 = Path(out_mp4).resolve()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    # 1. 优先选择带音频的 MP4 合并流（如 720p/360p）
    mp4_comb = [
        s for s in combined
        if s.get("url") and ("mp4" in str(s.get("mimeType") or s.get("extension") or "").lower())
    ]
    if mp4_comb:
        best = sorted(mp4_comb, key=lambda s: int(s.get("height") or 0), reverse=True)[0]
        return _download_file(best["url"], out_mp4)

    # 2. 否则选最佳 MP4 视频流 + 最佳音频流用 FFmpeg 无损合流
    v_streams = [
        s for s in adaptive
        if s.get("url") and "video" in str(s.get("mimeType") or s.get("mime_type") or "").lower()
    ]
    a_streams = [
        s for s in adaptive
        if s.get("url") and "audio" in str(s.get("mimeType") or s.get("mime_type") or "").lower()
    ]
    if not v_streams:
        raise RuntimeError("YouTube 未返回可下载的视频直链")

    def _yt_v_score(s: dict) -> tuple:
        h = int(s.get("height") or 0)
        mime = str(s.get("mimeType") or s.get("mime_type") or "").lower()
        is_mp4 = 1 if "mp4" in mime else 0
        fit = 1 if 360 <= h <= 1080 else 0
        return (fit, is_mp4, h)

    best_v = sorted(v_streams, key=_yt_v_score, reverse=True)[0]
    tmp_v = out_mp4.with_name(out_mp4.stem + "_ytv.mp4")
    tmp_a = out_mp4.with_name(out_mp4.stem + "_yta.m4a")
    try:
        _download_file(best_v["url"], tmp_v)
        if a_streams:
            best_a = sorted(a_streams, key=lambda a: int(a.get("bitrate") or 0), reverse=True)[0]
            _download_file(best_a["url"], tmp_a)
            return _mux_video_audio(tmp_v, tmp_a, out_mp4)
        tmp_v.replace(out_mp4)
        return out_mp4
    finally:
        for t in (tmp_v, tmp_a):
            try:
                if t.exists():
                    t.unlink()
            except OSError:
                pass


def download_via_tikhub(url: str, out_mp4: Path) -> Path:
    """统一入口：仅下载 B站 与 YouTube 视频到 out_mp4。"""
    plat = detect_platform(url)
    if plat == "bilibili":
        return download_bilibili(url, Path(out_mp4))
    if plat == "youtube":
        return download_youtube(url, Path(out_mp4))
    raise RuntimeError("当前云端下载通道仅支持 B站（bilibili.com / b23.tv）与 YouTube（youtube.com / youtu.be）链接")

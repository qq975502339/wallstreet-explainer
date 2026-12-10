#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""大 V 视频逆推骨架参数库工具（scripts/teardown_skeleton.py）。

完全遵循 5 步拆解入库流程：
  1. 接收 1–3 条同博主对标视频（B站 / YouTube / 抖音链接调用 yt-dlp，或直接给本地 .mp4）；
  2. 自动抽 1fps 帧拼联系表（contact_sheet.jpg），量化测量：
     - 画幅（竖屏/横屏）、顶栏/底栏安全黑边比例；
     - 帧间直方图切镜密度（cutEverySec）；
     - MediaPipe 人脸出镜占比（全屏口播 / 小圆头像 / 纯素材）与平均 faceX/faceY；
     - 画面主色板（bg/bg2/hot/hot2/dark|light）并匹配最近皮肤 S01–S08 + themeOverrides；
     - 音频停顿气口分布（breathCutSec）与响度；
  3. 可选 --vision 调千问多模态模型看联系表补全版式/字号/字幕特征；
  4. 默认以 status="candidate"（候选区）写入 kit/skeletons.json，并同步 kit/skeleton.js 与 atlas.html；
  5. 真实原片渲染过 QC 点头后，执行 promote <ID> 正式晋升进生产骨架库。

用法：
  python scripts/teardown_skeleton.py analyze video1.mp4 video2.mp4 --id K05 --name "某某财经风" --topics 财经,商业 --merge
  python scripts/teardown_skeleton.py analyze "https://www.bilibili.com/video/BV..." --id K06 --name "某某长片风" --vision --merge
  python scripts/teardown_skeleton.py list
  python scripts/teardown_skeleton.py promote K05
  python scripts/teardown_skeleton.py remove K05
"""
import argparse
import base64
import json
import math
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw

for _s in (sys.stdout, sys.stderr):
    getattr(_s, "reconfigure", lambda **k: None)(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
try:
    from local_bins import bin as _bin
except ImportError:
    def _bin(n: str) -> str:
        return n

SKELETONS_JSON = ROOT / "kit" / "skeletons.json"
SKELETON_JS = ROOT / "kit" / "skeleton.js"
THEMES_JSON = ROOT / "kit" / "themes.json"
LOCAL_JSON = ROOT / "scripts" / "local.json"


def _hex_to_rgb(h: str) -> Tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _rgb_to_hex(rgb) -> str:
    r, g, b = [max(0, min(255, int(round(v)))) for v in rgb]
    return f"#{r:02x}{g:02x}{b:02x}"


def _is_url(s: str) -> bool:
    return bool(re.match(r"^https?://", s.strip(), re.I))


def find_site_cookies(url: str, ytdlp_bin: str) -> Optional[Path]:
    """按域名在 yt-dlp 同目录自动匹配对应 cookies 文件（避免 yt-dlp.conf 里写死的 YouTube cookies 干扰 B 站）。"""
    yt_dir = Path(ytdlp_bin).resolve().parent if Path(ytdlp_bin).exists() else None
    if not yt_dir or not yt_dir.is_dir():
        return None
    u = url.lower()
    if "bilibili.com" in u or "b23.tv" in u:
        for pat in ("www.bilibili.com_cookies.txt", "bilibili.com_cookies.txt", "*bilibili*cookies*.txt"):
            hits = sorted(yt_dir.glob(pat))
            if hits and hits[0].stat().st_size > 100:
                return hits[0]
    elif "douyin.com" in u or "iesdouyin.com" in u:
        for pat in ("www.douyin.com_cookies.txt", "douyin.com_cookies.txt", "*douyin*cookies*.txt"):
            hits = sorted(yt_dir.glob(pat))
            if hits and hits[0].stat().st_size > 100:
                return hits[0]
    return None


def build_ytdlp_cmd(url: str, out_tpl: str, ytdlp_bin: Optional[str] = None) -> List[str]:
    ytdlp = ytdlp_bin or _bin("yt-dlp")
    cmd = [
        ytdlp,
        "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/bv*[height<=1080]+ba/b[height<=1080]/b",
        "--merge-output-format", "mp4",
        "--no-playlist",
    ]
    u = url.lower()
    if "bilibili.com" in u or "b23.tv" in u:
        cmd += [
            "--add-header", "Referer:https://www.bilibili.com",
            "--user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ]
    ck = find_site_cookies(url, ytdlp)
    if ck:
        cmd += ["--cookies", str(ck)]
    cmd += ["-o", out_tpl, url]
    return cmd


def download_video(url: str, dst_dir: Path) -> Path:
    """下载对标视频（仅用于参数逆推分析，不进成品库）。
    严格策略：bin/yt-dlp/ 存在时优先用本机 yt-dlp；仅当 bin/ 下无 yt-dlp 时，对 B站/YouTube 自动走云端 API。
    """
    import time
    from tikhub_download import detect_platform, download_via_tikhub, has_bundled_ytdlp

    if not has_bundled_ytdlp():
        if detect_platform(url):
            out_mp4 = dst_dir / f"ref_{int(time.time())}.mp4"
            return download_via_tikhub(url, out_mp4)
        raise RuntimeError("未检测到 bin/yt-dlp/，且云端下载通道仅支持 B站 与 YouTube 链接")

    out_tpl = str(dst_dir / "ref_%(id)s.%(ext)s")
    cmd = build_ytdlp_cmd(url, out_tpl)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(
            f"yt-dlp 下载失败（若为抖音滑块/风控或 B站登录限制，请手动保存本地 .mp4 后直接传文件路径）：\n{r.stderr.strip()[:400]}"
        )
    mp4s = sorted(dst_dir.glob("ref_*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not mp4s:
        mp4s = sorted(dst_dir.glob("ref_*.*"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not mp4s:
        raise RuntimeError(f"下载完成但未找到视频文件：{dst_dir}")
    return mp4s[0]


def probe_video(path: Path) -> Dict[str, float]:
    out = subprocess.check_output(
        [_bin("ffprobe"), "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", str(path)],
        text=True,
    )
    j = json.loads(out)
    s = j["streams"][0]
    dur = float(j.get("format", {}).get("duration") or 0.0)
    rfr = s.get("r_frame_rate", "30/1")
    num, den = (rfr.split("/") + ["1"])[:2]
    fps = float(num) / max(1.0, float(den))
    return {"width": int(s["width"]), "height": int(s["height"]), "fps": round(fps, 2), "duration": dur}


def extract_frames_1fps(video: Path, frame_dir: Path, max_sec: int = 180) -> List[Path]:
    frame_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        _bin("ffmpeg"), "-nostdin", "-v", "error", "-y",
        "-i", str(video), "-t", str(max_sec),
        "-vf", "fps=1,scale=480:-2", "-q:v", "3",
        str(frame_dir / "f_%04d.jpg"),
    ]
    subprocess.run(cmd, check=True)
    return sorted(frame_dir.glob("f_*.jpg"))


def build_contact_sheet(frames: List[Path], out_jpg: Path, max_tiles: int = 36, cols: int = 6) -> Path:
    """拼出带时间戳的 1fps 联系表，供人工审视与多模态视觉模型识别版式。"""
    if not frames:
        raise ValueError("没有可用于拼联系表的视频帧")
    step = max(1, len(frames) // max_tiles)
    picked = frames[::step][:max_tiles]
    sample_im = Image.open(picked[0]).convert("RGB")
    tw = 240
    th = max(80, int(round(sample_im.height * (tw / sample_im.width))))
    rows = math.ceil(len(picked) / cols)
    pad = 6
    canvas = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + pad) + pad + 32), (12, 14, 18))
    draw = ImageDraw.Draw(canvas)
    draw.text((12, 8), f"1fps Contact Sheet ({len(picked)}/{len(frames)} frames)", fill=(235, 196, 106))
    for idx, fp in enumerate(picked):
        r, c = divmod(idx, cols)
        x = pad + c * (tw + pad)
        y = 32 + pad + r * (th + pad)
        im = Image.open(fp).convert("RGB").resize((tw, th), Image.LANCZOS)
        canvas.paste(im, (x, y))
        sec = int(fp.stem.split("_")[1]) - 1
        mm, ss = divmod(max(0, sec), 60)
        draw.rectangle([x, y, x + 50, y + 16], fill=(0, 0, 0))
        draw.text((x + 4, y + 2), f"{mm:02d}:{ss:02d}", fill=(255, 240, 170))
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_jpg, quality=88)
    return out_jpg


def analyze_frames_metrics(frames: List[Path]) -> Dict[str, object]:
    """从 1fps 帧序列量化：切镜密度、顶/底常驻栏、主色板、明暗模式与 MediaPipe 人脸占比。"""
    if not frames:
        raise ValueError("帧列表为空")

    hists = []
    top_lumas, bot_lumas = [], []
    top_stds, bot_stds = [], []
    bg_samples, hot_samples = [], []
    all_lumas = []

    sample_stride = max(1, len(frames) // 24)
    for idx, fp in enumerate(frames):
        arr = np.asarray(Image.open(fp).convert("RGB"), dtype=np.float32)
        h, w = arr.shape[:2]
        # 1. 直方图切点检测（每通道 16 bin）
        h0 = np.histogram(arr[..., 0], bins=16, range=(0, 256))[0]
        h1 = np.histogram(arr[..., 1], bins=16, range=(0, 256))[0]
        h2 = np.histogram(arr[..., 2], bins=16, range=(0, 256))[0]
        hv = np.concatenate([h0, h1, h2]).astype(np.float32)
        hv /= max(1.0, hv.sum())
        hists.append(hv)

        # 2. 顶部 9% / 底部 15% 栏检测
        luma = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]
        top_band = luma[: max(1, int(h * 0.09)), :]
        bot_band = luma[int(h * 0.85):, :]
        top_lumas.append(float(top_band.mean()))
        top_stds.append(float(top_band.std()))
        bot_lumas.append(float(bot_band.mean()))
        bot_stds.append(float(bot_band.std()))
        all_lumas.append(float(luma.mean()))

        # 3. 色彩采样（抽样 24 帧加速）
        if idx % sample_stride == 0:
            small = arr[::4, ::4].reshape(-1, 3)
            mx = small.max(axis=1)
            mn = small.min(axis=1)
            sat = np.where(mx > 1.0, (mx - mn) / np.maximum(mx, 1.0), 0.0)
            # 背景候选取外圈低饱和像素
            bg_mask = sat < 0.35
            if bg_mask.sum() > 20:
                bg_samples.append(small[bg_mask])
            # 强调色候选取中高饱和且较亮像素
            hot_mask = (sat > 0.42) & (mx > 110)
            if hot_mask.sum() > 10:
                hot_samples.append(small[hot_mask])

    # 切镜间隔估算
    diffs = [float(np.abs(hists[i] - hists[i - 1]).sum()) for i in range(1, len(hists))]
    cut_indices = [0] + [i for i, d in enumerate(diffs, 1) if d > 0.42] + [len(hists)]
    seg_lens = [cut_indices[i] - cut_indices[i - 1] for i in range(1, len(cut_indices)) if cut_indices[i] - cut_indices[i - 1] >= 1]
    if seg_lens:
        cut_lo = max(1.5, round(float(np.percentile(seg_lens, 30)), 1))
        cut_hi = max(cut_lo + 1.0, round(float(np.percentile(seg_lens, 70)), 1))
    else:
        cut_lo, cut_hi = 3.5, 6.0

    # 顶/底常驻栏判断
    has_bottom_black = float(np.median(bot_lumas)) < 18.0 and float(np.median(bot_stds)) < 18.0
    has_top_bar = float(np.median(top_stds)) < 26.0 and abs(float(np.median(top_lumas)) - float(np.median(all_lumas))) > 16.0

    # 主色提取
    mean_luma = float(np.median(all_lumas))
    mode = "light" if mean_luma > 150.0 else "dark"
    if bg_samples:
        bg_all = np.concatenate(bg_samples, axis=0)
        bg_med = np.median(bg_all, axis=0)
        bg_dark = np.percentile(bg_all, 18 if mode == "dark" else 35, axis=0)
    else:
        bg_med = np.array([28, 32, 40] if mode == "dark" else [244, 240, 232])
        bg_dark = np.array([10, 12, 16] if mode == "dark" else [228, 222, 210])

    if hot_samples:
        hot_all = np.concatenate(hot_samples, axis=0)
        # 简单色相量化找最高频鲜艳色
        q = (hot_all // 24).astype(int)
        vals, counts = np.unique(q, axis=0, return_counts=True)
        order = np.argsort(-counts)
        top1 = vals[order[0]] * 24 + 12
        top2 = vals[order[1]] * 24 + 12 if len(order) > 1 else np.clip(top1 + 32, 0, 255)
        hot_hex = _rgb_to_hex(top1)
        hot2_hex = _rgb_to_hex(top2)
    else:
        hot_hex = "#dfb45f" if mode == "dark" else "#2563eb"
        hot2_hex = "#f6dc8e" if mode == "dark" else "#0284c7"

    # MediaPipe 人脸出镜统计
    face_frames = frames[:: max(1, len(frames) // 16)][:16]
    full_cnt = 0
    bubble_cnt = 0
    fxs, fys, fws = [], [], []
    try:
        import face_guard as fg
        for fp in face_frames:
            res = fg.analyze_frame(fp)
            fb = res.get("face")
            w_img = max(1, res.get("width", 480))
            h_img = max(1, res.get("height", 270))
            if fb and fb.get("w", 0) > 0:
                fw_r = fb["w"] / w_img
                fx_r = (fb["x"] + fb["w"] / 2) / w_img
                fy_r = (fb["y"] + fb["h"] / 2) / h_img
                fxs.append(fx_r)
                fys.append(fy_r)
                fws.append(fw_r)
                if fw_r >= 0.13 and 0.28 <= fx_r <= 0.72:
                    full_cnt += 1
                else:
                    bubble_cnt += 1
    except Exception:
        pass

    n_fc = max(1, len(face_frames))
    full_ratio = round(full_cnt / n_fc, 2)
    bubble_ratio = round(bubble_cnt / n_fc, 2)
    face_presence = round((full_cnt + bubble_cnt) / n_fc, 2)

    return {
        "cut_lo": cut_lo,
        "cut_hi": cut_hi,
        "has_bottom_black": has_bottom_black,
        "has_top_bar": has_top_bar,
        "mode": mode,
        "bg": _rgb_to_hex(bg_med),
        "bg2": _rgb_to_hex(bg_dark),
        "hot": hot_hex,
        "hot2": hot2_hex,
        "face_presence": face_presence,
        "host_full_ratio": full_ratio,
        "bubble_ratio": bubble_ratio,
        "face_x": round(float(np.median(fxs)), 3) if fxs else 0.5,
        "face_y": round(float(np.median(fys)), 3) if fys else 0.36,
        "face_w": round(float(np.median(fws)), 3) if fws else 0.0,
    }


def analyze_audio_breath(video: Path, max_sec: int = 180) -> Dict[str, float]:
    """量取人声停顿气口中位数（breathCutSec）与响度 LUFS。"""
    import host_audio as ha
    with tempfile.TemporaryDirectory() as td:
        wav_p = Path(td) / "a.wav"
        try:
            subprocess.run(
                [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y",
                 "-i", str(video), "-t", str(max_sec), "-vn", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(wav_p)],
                check=True,
            )
            sig, sr = ha.read_wav_f32(wav_p)
            w = max(1, int(sr * 0.02))  # 20ms 窗口
            nf = len(sig) // w
            if nf < 10:
                return {"breath_cut_sec": 0.16, "lufs": -14.0}
            rms = np.sqrt(np.mean(sig[: nf * w].reshape(nf, w) ** 2, axis=1))
            thr = max(0.004, float(np.percentile(rms, 20)) * 1.6)
            silent = rms < thr
            gaps = []
            run = 0
            for flag in silent:
                if flag:
                    run += 1
                else:
                    if 3 <= run <= 60:  # 0.06s .. 1.2s 的句间停顿
                        gaps.append(run * 0.02)
                    run = 0
            breath = round(float(np.clip(np.percentile(gaps, 30), 0.08, 0.28)), 2) if gaps else 0.16
            lv = ha.measure_lufs(wav_p)
            return {"breath_cut_sec": breath, "lufs": round(lv, 1) if not math.isnan(lv) else -14.0}
        except Exception:
            return {"breath_cut_sec": 0.16, "lufs": -14.0}


def match_closest_theme(mode: str, bg_hex: str, hot_hex: str) -> str:
    """在 kit/themes.json (S01–S08) 中挑出明暗一致且色彩距离最近的底层皮肤。"""
    themes = json.loads(THEMES_JSON.read_text(encoding="utf-8"))["themes"]
    bg_rgb = np.array(_hex_to_rgb(bg_hex), dtype=np.float32)
    hot_rgb = np.array(_hex_to_rgb(hot_hex), dtype=np.float32)
    best_id, best_dist = "S01", 1e9
    for tid, t in themes.items():
        if t["mode"] != mode:
            continue
        t_bg = np.array(_hex_to_rgb(t["bg"]), dtype=np.float32)
        t_hot = np.array(_hex_to_rgb(t["hot"]), dtype=np.float32)
        dist = float(np.linalg.norm(bg_rgb - t_bg) * 1.1 + np.linalg.norm(hot_rgb - t_hot) * 0.9)
        if dist < best_dist:
            best_dist = dist
            best_id = tid
    return best_id


def call_qwen_vision(contact_sheet: Path, draft: dict) -> Optional[dict]:
    """可选：把 1fps 联系表发给千问多模态模型，识别字幕风格、版式结构与锁死红线。"""
    if not LOCAL_JSON.exists():
        return None
    try:
        key = json.loads(LOCAL_JSON.read_text(encoding="utf-8-sig")).get("qianwen_api_key", "")
    except Exception:
        return None
    if not key or str(key).startswith("#"):
        return None

    b64 = base64.b64encode(contact_sheet.read_bytes()).decode("ascii")
    prompt = (
        "你是一位资深短视频导演。请根据这张 1fps 视频联系表，只返回严格的 JSON 对象（不要 markdown 代码块），字段如下：\n"
        '{"tagline":"一句话概括画面视觉特征(25字内)",'
        '"cap":"字幕样式(bar|stroke|box|pop|plain)",'
        '"locked":["3-4条锁死不换的视觉与节奏红线"],'
        '"swappable":["3-4条允许客户替换的个人指纹"],'
        '"opening":"开场前5秒视觉与构图规律",'
        '"ending":"结尾收束规律"}'
    )
    body = json.dumps({
        "model": "qwen-vl-plus",
        "messages": [{
            "role": "user",
            "content": [
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                {"type": "text", "text": prompt},
            ],
        }],
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
        data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            j = json.loads(resp.read().decode("utf-8"))
        txt = j["choices"][0]["message"]["content"]
        if isinstance(txt, list):
            txt = "".join(x.get("text", "") for x in txt if isinstance(x, dict))
        m = re.search(r"\{[\s\S]*\}", txt)
        return json.loads(m.group(0)) if m else None
    except Exception as e:
        print(f"  [warn] 多模态视觉精炼跳过（{str(e)[:80]}），已使用本地算法结果")
        return None


def teardown_videos(
    inputs: List[str],
    sk_id: str,
    name: str,
    topics: List[str],
    benchmark: str = "",
    out_dir: Optional[Path] = None,
    max_sec: int = 180,
    use_vision: bool = False,
) -> Tuple[dict, Path, Path]:
    """核心逆推主函数：合并分析 1–3 条对标视频，产出 candidate 骨架草案、联系表与报告。"""
    out_p = out_dir or (ROOT / "out" / "teardown" / sk_id)
    out_p.mkdir(parents=True, exist_ok=True)

    per_vid = []
    first_sheet: Optional[Path] = None
    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        for idx, item in enumerate(inputs):
            if _is_url(item):
                print(f"[{idx + 1}/{len(inputs)}] 正在下载对标视频: {item}")
                vpath = download_video(item, td_p / f"dl_{idx}")
            else:
                vpath = Path(item).resolve()
                if not vpath.is_file():
                    raise FileNotFoundError(f"找不到视频文件：{vpath}")
            info = probe_video(vpath)
            frames = extract_frames_1fps(vpath, td_p / f"frames_{idx}", max_sec=max_sec)
            sheet_p = out_p / (f"contact_sheet_{idx + 1}.jpg" if len(inputs) > 1 else "contact_sheet.jpg")
            build_contact_sheet(frames, sheet_p)
            if first_sheet is None:
                first_sheet = sheet_p
            fm = analyze_frames_metrics(frames)
            am = analyze_audio_breath(vpath, max_sec=max_sec)
            per_vid.append({**info, **fm, **am, "source": vpath.name})

    # 跨 2–3 条对标视频取中位数聚合
    is_vert = sum(1 for v in per_vid if v["height"] > v["width"]) >= (len(per_vid) / 2.0)
    aspect = "vertical" if is_vert else "horizontal"
    face_pres = round(float(np.median([v["face_presence"] for v in per_vid])), 2)
    camera = "on" if face_pres >= 0.25 else "off"
    cut_lo = round(float(np.median([v["cut_lo"] for v in per_vid])), 1)
    cut_hi = round(float(np.median([v["cut_hi"] for v in per_vid])), 1)
    breath = round(float(np.median([v["breath_cut_sec"] for v in per_vid])), 2)
    full_r = round(float(np.median([v["host_full_ratio"] for v in per_vid])), 2)
    bub_r = round(float(np.median([v["bubble_ratio"] for v in per_vid])), 2)
    has_bot_black = any(v["has_bottom_black"] for v in per_vid)
    has_top_bar = any(v["has_top_bar"] for v in per_vid)
    mode = "light" if sum(1 for v in per_vid if v["mode"] == "light") > len(per_vid) / 2 else "dark"

    ref0 = per_vid[0]
    theme_id = match_closest_theme(mode, ref0["bg"], ref0["hot"])
    font_pack = "xiaolin-talk" if is_vert else ("ziqi-wide" if cut_hi >= 8.0 else "wallstreet")

    # 按实测画幅/出镜/节奏自动推荐组件白名单与禁区
    if is_vert:
        sig = ["vband", "vchest", "vheadside", "vbandstat"] if camera == "on" else ["vp-words", "vp-number", "vp-paper", "vp-chain"]
        allowed_groups = ["精装 · 故事与口播", "精装 · 图形镜头", "扩展 · 封面与栏目套组", "扩展 · 财经数据与市场", "扩展 · 商业逻辑与时间"]
        forbidden = ["wideside", "widecard", "widebanner", "wideframe", "widedata", "codediff", "heatmap"]
    else:
        sig = ["wideside", "widecard", "wideframe", "widedata"] if (camera == "on" and has_top_bar) else ["number", "line", "article", "chain", "host"]
        allowed_groups = ["数和钱", "关系和结构", "证据与人物", "扩展 · 财经数据与市场", "扩展 · 证据与网页设备", "扩展 · 商业逻辑与时间"]
        forbidden = ["vband", "vchest", "vheadside", "vbandstat"]

    locked = [
        f"{'9:16 竖屏' if is_vert else '16:9 横屏'}画幅，{'真人/数字人出镜' if camera == 'on' else '纯画面不出镜'}（实测出镜占比 {int(face_pres * 100)}%）",
        f"中位切镜节奏 {cut_lo}–{cut_hi} 秒，句间气口压紧至约 {breath} 秒",
        f"{'浅色' if mode == 'light' else '深色'}主底色 {ref0['bg']} 配高对比强调色 {ref0['hot']}（锚定皮肤 {theme_id}）",
    ]
    if has_bot_black:
        locked.append("底部保留平台安全黑边区，严禁重要文字与按钮越界")
    if has_top_bar:
        locked.append("顶部保留常驻章节/栏目导航栏，长片防迷路")

    swappable = ["频道署名与片尾落款", "主强调色微调", "具体案例素材与图表数据", "背景配乐情绪"]

    sk = {
        "id": sk_id.upper(),
        "name": name,
        "status": "candidate",
        "benchmark": benchmark or f"自动逆推自 {len(per_vid)} 条对标样本（待真片 1fps QC 验收后 promote 入正式库）",
        "tagline": f"{'竖屏' if is_vert else '横屏'}{'出镜' if camera == 'on' else '不出镜'} · {cut_lo}–{cut_hi}s 节奏 · {'浅调' if mode == 'light' else '深调'} {ref0['hot']} 强调",
        "aspect": aspect,
        "camera": camera,
        "topics": topics or ["财经", "商业"],
        "durationRange": f"{max(1, int(round(np.median([v['duration'] for v in per_vid]) / 60)))} 分钟左右",
        "previewImg": f"themes/{theme_id}.jpg",
        "look": {
            "theme": theme_id,
            "themeOverrides": {"bg": ref0["bg"], "bg2": ref0["bg2"], "hot": ref0["hot"], "hot2": ref0["hot2"]},
            "fontPack": font_pack,
            "coverLayout": "A",
        },
        "locked": locked,
        "swappable": swappable,
        "rhythm": {
            "cutEverySec": [cut_lo, cut_hi],
            "brollMaxSec": min(4.0, round(cut_hi, 1)),
            "hostFullRatio": [max(0.0, round(full_r - 0.08, 2)), min(1.0, round(full_r + 0.08, 2))],
            "bubbleRatio": [max(0.0, round(bub_r - 0.08, 2)), min(1.0, round(bub_r + 0.08, 2))],
            "breathCutSec": breath,
            "subMaxChars": 13 if is_vert else 16,
            "targetLufs": -14,
        },
        "components": {
            "signature": sig,
            "allowedGroups": allowed_groups,
            "forbidden": forbidden,
            "allowedFx": ["spotlight", "glass", "frame"] if mode == "dark" else ["frame"],
        },
        "structure": {
            "opening": "0.5 秒内开口直给反差问题，前 3–5 秒立住视觉主落点",
            "hooks": ["0–5s 开场钩子", "40% 中段反转", "80% 落地结论"],
            "ending": "回扣开篇问题并亮出频道署名收尾",
        },
        "measured": {
            "sampleCount": len(per_vid),
            "facePresence": face_pres,
            "avgFaceBox": {"x": ref0["face_x"], "y": ref0["face_y"], "w": ref0["face_w"]},
            "hasTopBar": has_top_bar,
            "hasBottomBlack": has_bot_black,
            "measuredLufs": round(float(np.median([v["lufs"] for v in per_vid])), 1),
        },
    }

    if use_vision and first_sheet:
        vis = call_qwen_vision(first_sheet, sk)
        if vis:
            if vis.get("tagline"):
                sk["tagline"] = vis["tagline"]
            if vis.get("cap") in ("bar", "stroke", "box", "pop", "plain"):
                sk["look"]["themeOverrides"]["cap"] = vis["cap"]
            if isinstance(vis.get("locked"), list) and vis["locked"]:
                sk["locked"] = vis["locked"]
            if isinstance(vis.get("swappable"), list) and vis["swappable"]:
                sk["swappable"] = vis["swappable"]
            if vis.get("opening"):
                sk["structure"]["opening"] = vis["opening"]
            if vis.get("ending"):
                sk["structure"]["ending"] = vis["ending"]

    draft_json = out_p / "skeleton_draft.json"
    draft_json.write_text(json.dumps(sk, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    report_md = out_p / "teardown_report.md"
    report_md.write_text(
        f"# 逆推拆解报告：{sk['id']} · {sk['name']}（候选）\n\n"
        f"- 样本数：{len(per_vid)} 条 | 画幅：`{aspect}` | 出镜：`{camera}`（人脸出现率 {int(face_pres * 100)}%）\n"
        f"- 切镜密度：`{cut_lo}–{cut_hi}s` | 气口压缩：`{breath}s` | 顶栏：`{has_top_bar}` | 底部黑边：`{has_bot_black}`\n"
        f"- 吸色结果：`mode={mode}` / `bg={ref0['bg']}` / `hot={ref0['hot']}` → 匹配底肤 `{theme_id}`\n"
        f"- 联系表：`{first_sheet.name if first_sheet else ''}`\n\n"
        f"## 验收与晋升正式库步骤\n"
        f"1. 查看联系表复核版式与色值；\n"
        f"2. 用真实素材 + `KIT.skeleton('{sk['id']}')` 渲 3 张关键帧与整片 1fps 联系表 QC；\n"
        f"3. 确认 0 越界满意后运行：`python scripts/teardown_skeleton.py promote {sk['id']}`\n",
        encoding="utf-8",
    )
    return sk, draft_json, report_md


def sync_skeleton_js(skeletons_file: Path = SKELETONS_JSON, js_file: Path = SKELETON_JS) -> None:
    """把 kit/skeletons.json 的运行时字段同步写入 kit/skeleton.js，保证离线 HTML 与 --check 实时一致。"""
    data = json.loads(skeletons_file.read_text(encoding="utf-8"))["skeletons"]
    slim = {}
    for k, v in data.items():
        slim[k] = {
            "id": v["id"],
            "name": v["name"],
            "status": v.get("status", "production"),
            "aspect": v.get("aspect", "horizontal"),
            "camera": v.get("camera", "both"),
            "look": v.get("look", {}),
            "rhythm": v.get("rhythm", {}),
            "components": {
                "signature": v.get("components", {}).get("signature", []),
                "forbidden": v.get("components", {}).get("forbidden", []),
                "allowedFx": v.get("components", {}).get("allowedFx", []),
            },
        }
    txt = js_file.read_text(encoding="utf-8")
    block = "/* SKELETONS_DATA_START */\nconst SKELETONS = " + json.dumps(slim, ensure_ascii=False, indent=2) + ";\n/* SKELETONS_DATA_END */"
    new_txt, n = re.subn(r"/\* SKELETONS_DATA_START \*/[\s\S]*?/\* SKELETONS_DATA_END \*/", lambda _: block, txt)
    if n != 1:
        raise RuntimeError(f"无法在 {js_file} 中找到 SKELETONS_DATA 标记")
    js_file.write_text(new_txt, encoding="utf-8")


def merge_skeleton(sk: dict, skeletons_file: Path = SKELETONS_JSON, sync_js: bool = True, rebuild_atlas: bool = False) -> None:
    db = json.loads(skeletons_file.read_text(encoding="utf-8"))
    db["skeletons"][sk["id"]] = sk
    skeletons_file.write_text(json.dumps(db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if sync_js and skeletons_file.resolve() == SKELETONS_JSON.resolve():
        sync_skeleton_js(skeletons_file, SKELETON_JS)
    if rebuild_atlas:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_atlas.py")], check=True)


def promote_skeleton(sk_id: str, skeletons_file: Path = SKELETONS_JSON, sync_js: bool = True, rebuild_atlas: bool = False) -> dict:
    db = json.loads(skeletons_file.read_text(encoding="utf-8"))
    key = sk_id.upper()
    if key not in db["skeletons"]:
        raise SystemExit(f"骨架库里没有 {key}")
    db["skeletons"][key]["status"] = "production"
    skeletons_file.write_text(json.dumps(db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if sync_js and skeletons_file.resolve() == SKELETONS_JSON.resolve():
        sync_skeleton_js(skeletons_file, SKELETON_JS)
    if rebuild_atlas:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_atlas.py")], check=True)
    return db["skeletons"][key]


def remove_skeleton(sk_id: str, skeletons_file: Path = SKELETONS_JSON, sync_js: bool = True, rebuild_atlas: bool = False) -> None:
    db = json.loads(skeletons_file.read_text(encoding="utf-8"))
    key = sk_id.upper()
    if key not in db["skeletons"]:
        raise SystemExit(f"骨架库里没有 {key}")
    del db["skeletons"][key]
    skeletons_file.write_text(json.dumps(db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if sync_js and skeletons_file.resolve() == SKELETONS_JSON.resolve():
        sync_skeleton_js(skeletons_file, SKELETON_JS)
    if rebuild_atlas:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_atlas.py")], check=True)


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="大 V 视频自动逆推骨架参数库（含 candidate → promote 入库门禁）")
    sub = ap.add_subparsers(dest="cmd", required=True)

    c_an = sub.add_parser("analyze", help="从 1–3 条对标视频（URL 或本地 .mp4）逆推骨架草案")
    c_an.add_argument("inputs", nargs="+", help="1–3 个视频文件路径或 B站/YouTube/抖音链接")
    c_an.add_argument("--id", required=True, help="新骨架编号，如 K05")
    c_an.add_argument("--name", required=True, help="新骨架名称，如 专家演讲黑金风")
    c_an.add_argument("--topics", default="财经,商业", help="逗号分隔适用赛道标签")
    c_an.add_argument("--benchmark", default="", help="对标说明（脱敏）")
    c_an.add_argument("--out-dir", help="拆解产物输出目录（默认 out/teardown/<ID>）")
    c_an.add_argument("--max-sec", type=int, default=180, help="每条视频最多分析前多少秒（默认 180s）")
    c_an.add_argument("--vision", action="store_true", help="调用千问多模态模型看联系表精炼版式描述")
    c_an.add_argument("--merge", action="store_true", help="以 candidate 状态合并进 kit/skeletons.json 并刷新 atlas.html")

    sub.add_parser("list", help="列出当前正式与候选骨架")

    c_pr = sub.add_parser("promote", help="将已真片验收通过的 candidate 骨架晋升为 production 正式骨架")
    c_pr.add_argument("id")

    c_rm = sub.add_parser("remove", help="删除一条骨架并刷新 atlas.html")
    c_rm.add_argument("id")

    args = ap.parse_args(argv)

    if args.cmd == "list":
        db = json.loads(SKELETONS_JSON.read_text(encoding="utf-8"))["skeletons"]
        for k, v in db.items():
            st = "✓ 正式" if v.get("status") == "production" else "○ 候选"
            print(f"  {st}  {k:5s} {v['name']:18s} [{v['aspect']}/{v['camera']}] 皮肤:{v['look']['theme']} 切镜:{v['rhythm']['cutEverySec']}")
        return 0

    if args.cmd == "analyze":
        topics = [t.strip() for t in args.topics.split(",") if t.strip()]
        sk, draft_p, rep_p = teardown_videos(
            inputs=args.inputs,
            sk_id=args.id,
            name=args.name,
            topics=topics,
            benchmark=args.benchmark,
            out_dir=Path(args.out_dir) if args.out_dir else None,
            max_sec=args.max_sec,
            use_vision=args.vision,
        )
        print(f"逆推完成（status=candidate）：{sk['id']} · {sk['name']}")
        print(f"  草案 JSON → {draft_p}")
        print(f"  拆解报告  → {rep_p}")
        if args.merge:
            merge_skeleton(sk, rebuild_atlas=True)
            print(f"已写入 kit/skeletons.json（候选区）并同步 kit/skeleton.js 与 atlas.html；真片过关后可运行 promote {sk['id']}")
        return 0

    if args.cmd == "promote":
        sk = promote_skeleton(args.id, rebuild_atlas=True)
        print(f"✓ 已正式晋升 {sk['id']}（{sk['name']}）进入生产骨架库并刷新 atlas.html")
        return 0

    if args.cmd == "remove":
        remove_skeleton(args.id, rebuild_atlas=True)
        print(f"已删除骨架 {args.id.upper()} 并刷新 atlas.html")
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

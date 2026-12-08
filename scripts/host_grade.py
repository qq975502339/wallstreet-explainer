#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""真人口播人脸锚定自动调光 + 白平衡 + 克制轻磨皮（scripts/host_grade.py）。

用法：
  python scripts/host_grade.py host.mp4 --preview before_after.jpg   # 先出左右对比图确认
  python scripts/host_grade.py host.mp4 --out graded.mp4             # 输出调色后的成片
  python scripts/host_grade.py host.mp4 --beauty 1 --out graded.mp4  # 叠加边缘保真轻磨皮（1 轻 / 2 中）

原理（独立实现，思路借鉴 xiaolin-talk-kit/grade.py, MIT）：
  1. 先用 face_guard 认出人脸框（优先 MediaPipe，兜底 OpenCV Haar），只量人脸区域的亮度中位数；
  2. 以人脸中位亮度 0.58 为目标计算 gamma（深色影棚背景不会被拉灰过曝）；
  3. 取画面中性的高亮区域（低饱和度、高亮度）估色偏，做 80% 克制白平衡校正；
  4. 轻磨皮使用 ffmpeg bilateral 边缘保真双边滤波，只柔化皮肤噪点，不糊眼睛头发、不瘦脸变形。
"""
import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
try:
    from local_bins import bin as _bin
except ImportError:
    def _bin(n: str) -> str:
        return n


def probe_video(path: Path) -> Tuple[int, int, float]:
    out = subprocess.check_output(
        [_bin("ffprobe"), "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height:format=duration", "-of", "json", str(path)],
        text=True,
    )
    j = json.loads(out)
    s = j["streams"][0]
    dur = float(j.get("format", {}).get("duration") or 0.0)
    return int(s["width"]), int(s["height"]), dur


def sample_frames(path: Path, count: int = 3) -> List[np.ndarray]:
    _, _, dur = probe_video(path)
    fracs = [0.2, 0.5, 0.8] if count == 3 else [i / (count + 1) for i in range(1, count + 1)]
    frames: List[np.ndarray] = []
    with tempfile.TemporaryDirectory() as td:
        for idx, fr in enumerate(fracs):
            ts = max(0.0, dur * fr)
            out_img = Path(td) / f"f{idx}.png"
            subprocess.run(
                [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y",
                 "-ss", f"{ts:.3f}", "-i", str(path), "-frames:v", "1", str(out_img)],
                check=True,
            )
            if out_img.exists():
                frames.append(np.asarray(Image.open(out_img).convert("RGB"), dtype=np.float32) / 255.0)
    return frames


def detect_face_box(img_rgb_01: np.ndarray) -> Tuple[int, int, int, int]:
    """返回人脸框 (x, y, w, h) 像素坐标；未检测到时退回画面上中偏心区域。"""
    h, w = img_rgb_01.shape[:2]
    try:
        import face_guard as fg
        u8 = np.clip(img_rgb_01 * 255.0, 0, 255).astype(np.uint8)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "probe.jpg"
            Image.fromarray(u8).save(p, quality=90)
            res = fg.analyze_frame(p)
            fb = res.get("face")
            if fb and fb.get("w", 0) > 0:
                return int(fb["x"]), int(fb["y"]), int(fb["w"]), int(fb["h"])
    except Exception:
        pass
    # 兜底：中上部 30%×32%
    fw, fh = int(w * 0.30), int(h * 0.32)
    return int((w - fw) * 0.5), int(h * 0.22), fw, fh


def analyze_grade(
    frames: List[np.ndarray],
    target_face_luma: float = 0.58,
    face_box: Optional[Tuple[int, int, int, int]] = None,
) -> Dict[str, float]:
    """从采样帧估算人脸锚定 gamma、三通道白平衡增益和轻微对比度参数。"""
    if not frames:
        raise ValueError("没有可分析的视频帧")
    box = face_box or detect_face_box(frames[0])
    x, y, fw, fh = box
    lumas = []
    wb_rgb = []
    for arr in frames:
        h, w = arr.shape[:2]
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(w, x + fw), min(h, y + fh)
        roi = arr[y0:y1, x0:x1]
        if roi.size == 0:
            roi = arr
        luma = 0.2126 * roi[..., 0] + 0.7152 * roi[..., 1] + 0.0722 * roi[..., 2]
        lumas.append(float(np.median(luma)))

        # 中性高亮像素估白平衡（饱和度低且亮度在 0.45..0.95）
        mx = arr.max(axis=2)
        mn = arr.min(axis=2)
        sat = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0.0)
        mask = (mx >= 0.45) & (mx <= 0.95) & (sat <= 0.18)
        if int(mask.sum()) >= 60:
            wb_rgb.append(arr[mask].mean(axis=0))

    face_luma = float(np.median(lumas))
    face_luma = max(0.08, min(0.92, face_luma))
    # target = face_luma ** (1 / gamma)  =>  gamma = ln(face_luma) / ln(target)
    raw_gamma = math.log(face_luma) / math.log(target_face_luma)
    gamma = float(np.clip(raw_gamma, 0.72, 1.48))

    rg, gg, bg = 1.0, 1.0, 1.0
    if wb_rgb:
        mean_c = np.mean(wb_rgb, axis=0)
        gray = float(mean_c.mean())
        # 80% 保守校正，避免把暖光影棚拉成惨白
        rg = float(np.clip(1.0 + 0.8 * (gray / max(mean_c[0], 1e-4) - 1.0), 0.86, 1.16))
        gg = float(np.clip(1.0 + 0.8 * (gray / max(mean_c[1], 1e-4) - 1.0), 0.90, 1.12))
        bg = float(np.clip(1.0 + 0.8 * (gray / max(mean_c[2], 1e-4) - 1.0), 0.86, 1.16))

    # 轻微对比度与微饱和，保持电影级自然肤色
    contrast = 1.04 if face_luma < 0.62 else 1.02
    saturation = 1.05
    return {
        "face_luma": round(face_luma, 4),
        "target_luma": target_face_luma,
        "gamma": round(gamma, 4),
        "r_gain": round(rg, 4),
        "g_gain": round(gg, 4),
        "b_gain": round(bg, 4),
        "contrast": contrast,
        "saturation": saturation,
        "face_box": [int(x), int(y), int(fw), int(fh)],
    }


def build_vf(params: Dict[str, float], beauty: int = 0) -> str:
    """组装 ffmpeg 视频滤镜链：白平衡 → 人脸锚定亮度/微对比 → 可选边缘保真轻磨皮。"""
    chain = [
        f"colorchannelmixer=rr={params['r_gain']:.3f}:gg={params['g_gain']:.3f}:bb={params['b_gain']:.3f}",
        f"eq=gamma={params['gamma']:.3f}:contrast={params['contrast']:.3f}:saturation={params['saturation']:.3f}",
    ]
    if beauty >= 2:
        chain.append("bilateral=sigmaS=4.5:sigmaR=0.075")
    elif beauty == 1:
        chain.append("bilateral=sigmaS=3.0:sigmaR=0.05")
    return ",".join(chain)


def make_preview(src: Path, out_jpg: Path, params: Dict[str, float], beauty: int = 0) -> Path:
    """生成左原片 / 右调光后的左右对比样张，先看满意再应用。"""
    _, _, dur = probe_video(src)
    ts = max(0.0, dur * 0.5)
    vf = build_vf(params, beauty=beauty)
    with tempfile.TemporaryDirectory() as td:
        raw_p = Path(td) / "raw.png"
        grd_p = Path(td) / "grd.png"
        subprocess.run(
            [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y", "-ss", f"{ts:.3f}", "-i", str(src),
             "-frames:v", "1", str(raw_p)],
            check=True,
        )
        subprocess.run(
            [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y", "-ss", f"{ts:.3f}", "-i", str(src),
             "-vf", vf, "-frames:v", "1", str(grd_p)],
            check=True,
        )
        im_l = Image.open(raw_p).convert("RGB")
        im_r = Image.open(grd_p).convert("RGB")
        w, h = im_l.size
        scale = min(1.0, 960.0 / w)
        nw, nh = int(w * scale), int(h * scale)
        im_l = im_l.resize((nw, nh), Image.LANCZOS)
        im_r = im_r.resize((nw, nh), Image.LANCZOS)

        canvas = Image.new("RGB", (nw * 2 + 8, nh + 48), (12, 14, 18))
        canvas.paste(im_l, (0, 48))
        canvas.paste(im_r, (nw + 8, 48))
        draw = ImageDraw.Draw(canvas)
        # 在左侧标出人脸锚定框
        fx, fy, fw, fh = params["face_box"]
        draw.rectangle(
            [int(fx * scale), int(fy * scale) + 48, int((fx + fw) * scale), int((fy + fh) * scale) + 48],
            outline=(229, 184, 92), width=2,
        )
        draw.text((16, 14), f"BEFORE  face_luma={params['face_luma']:.2f}", fill=(220, 224, 232))
        draw.text(
            (nw + 24, 14),
            f"AFTER  gamma={params['gamma']:.2f}  wb=({params['r_gain']:.2f},{params['g_gain']:.2f},{params['b_gain']:.2f})  beauty={beauty}",
            fill=(229, 184, 92),
        )
        out_jpg.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(out_jpg, quality=92)
    return out_jpg


def apply_grade(src: Path, dst: Path, params: Dict[str, float], beauty: int = 0) -> Path:
    vf = build_vf(params, beauty=beauty)
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y", "-i", str(src),
         "-vf", vf, "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p",
         "-c:a", "copy", "-movflags", "+faststart", str(dst)],
        check=True,
    )
    return dst


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="真人口播人脸锚定调光 + 轻磨皮")
    ap.add_argument("src", help="输入口播视频路径")
    ap.add_argument("--out", help="输出视频路径")
    ap.add_argument("--preview", help="只输出左右对比样张 JPG，不重新编码全片")
    ap.add_argument("--beauty", type=int, choices=(0, 1, 2), default=0, help="轻磨皮强度：0 关 / 1 轻 / 2 中")
    ap.add_argument("--target-luma", type=float, default=0.58, help="人脸目标中位亮度（默认 0.58）")
    ap.add_argument("--json", action="store_true", help="打印分析参数 JSON")
    args = ap.parse_args(argv)

    src = Path(args.src).resolve()
    if not src.exists():
        sys.exit(f"找不到输入视频：{src}")
    frames = sample_frames(src, count=3)
    params = analyze_grade(frames, target_face_luma=args.target_luma)
    if args.json:
        print(json.dumps(params, ensure_ascii=False, indent=2))
    if args.preview:
        p = make_preview(src, Path(args.preview), params, beauty=args.beauty)
        print(f"已生成调光对比样张 → {p}")
    if args.out:
        p = apply_grade(src, Path(args.out), params, beauty=args.beauty)
        print(f"已输出调光视频 → {p} (gamma={params['gamma']}, beauty={args.beauty})")
    if not args.preview and not args.out and not args.json:
        print(f"分析完成：face_luma={params['face_luma']} → 建议 gamma={params['gamma']}，加 --preview 或 --out 执行")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

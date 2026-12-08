#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""真人口播原片一键精修（scripts/host_polish.py）：自动人声降噪修音 + 人脸锚定调光 + 轻磨皮 + 无版权铺底混音。

用法：
  # 1) 先出调光左右对比样张确认，不动原片
  python scripts/host_polish.py host.mp4 --grade --beauty 1 --preview out/grade_preview.jpg

  # 2) 一键全套精修输出新文件（推荐）
  python scripts/host_polish.py host.mp4 --denoise auto --grade --beauty 1 --music warm --out host_polished.mp4

  # 3) 原地精修（自动保留 host.mp4.orig 备份，且校验时长漂移 ≤ 0.08s 防止字幕错位）
  python scripts/host_polish.py host.mp4 --denoise auto --grade --inplace
"""
import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import List, Optional

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import host_audio as ha
import host_grade as hg
try:
    from local_bins import bin as _bin
except ImportError:
    def _bin(n: str) -> str:
        return n


def polish_video(
    src: Path,
    out_path: Path,
    denoise: str = "auto",
    grade: bool = False,
    beauty: int = 0,
    music: Optional[str] = None,
    music_db: float = -27.0,
    target_lufs: float = ha.TARGET_LUFS,
    seed: int = 0,
) -> dict:
    """执行真人口播原片精修，并强制校验成片时长与原片偏差 ≤ 0.08 秒。"""
    dur0 = ha.measure_duration(src)
    if dur0 <= 0:
        raise ValueError(f"无法读取原片时长：{src}")

    report = {
        "src": str(src),
        "out": str(out_path),
        "dur_before": round(dur0, 3),
        "denoise_level": "off",
        "noise_floor_db": None,
        "grade_params": None,
        "beauty": beauty,
        "music": music,
    }

    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        # 1. 音频处理（降噪修音 + 可选无版权铺底/自定义配乐闪避混音）
        audio_track: Optional[Path] = None
        if denoise != "off" or music:
            voice_wav = td_p / "voice.wav"
            lvl = "off" if denoise == "off" else denoise
            chosen, nf = ha.clean_voice(src, voice_wav, level=lvl, target_lufs=target_lufs, total_s=dur0)
            report["denoise_level"] = chosen
            report["noise_floor_db"] = nf
            audio_track = voice_wav

            if music:
                if music in ha.MOODS:
                    bgm_wav = td_p / "synth_bgm.wav"
                    st = ha.synth_bgm(dur0, mood=music, seed=seed)
                    ha.write_wav_f32(bgm_wav, st, ha.SR)
                    bgm_src = bgm_wav
                else:
                    bgm_src = Path(music).resolve()
                    if not bgm_src.exists():
                        raise FileNotFoundError(f"找不到配乐文件：{bgm_src}")
                mixed_wav = td_p / "final_audio.wav"
                ha.mix_voice_bgm(voice_wav, bgm_src, mixed_wav, dur0, music_db=music_db, target_lufs=target_lufs)
                audio_track = mixed_wav

        # 2. 视频调光 + 可选轻磨皮
        vf_args: List[str] = []
        vcodec_args: List[str] = ["-c:v", "copy"]
        if grade or beauty > 0:
            frames = hg.sample_frames(src, count=3)
            params = hg.analyze_grade(frames)
            report["grade_params"] = params
            vf = hg.build_vf(params, beauty=beauty)
            vf_args = ["-vf", vf]
            vcodec_args = ["-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p"]

        # 3. 合成输出（写到临时文件再原子替换，保护原片）
        tmp_out = td_p / "polished.mp4"
        cmd = [_bin("ffmpeg"), "-nostdin", "-v", "error", "-y", "-i", str(src)]
        if audio_track is not None:
            cmd += ["-i", str(audio_track), "-map", "0:v:0", "-map", "1:a:0"]
            acodec_args = ["-c:a", "aac", "-b:a", "192k", "-ar", str(ha.SR)]
        else:
            cmd += ["-map", "0:v:0", "-map", "0:a:0?"]
            acodec_args = ["-c:a", "copy"]
        cmd += vf_args + vcodec_args + acodec_args + ["-shortest", "-movflags", "+faststart", str(tmp_out)]
        subprocess.run(cmd, check=True)

        dur1 = ha.measure_duration(tmp_out)
        drift = abs(dur1 - dur0)
        report["dur_after"] = round(dur1, 3)
        report["drift_s"] = round(drift, 4)
        if drift > 0.08:
            raise RuntimeError(f"时长漂移过大（原 {dur0:.3f}s → 现 {dur1:.3f}s，差 {drift:.3f}s > 0.08s），已中止以防字幕错位")

        out_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(tmp_out), str(out_path))
    return report


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="真人口播原片一键精修（调光/轻磨皮/人声降噪/配乐）")
    ap.add_argument("src", help="输入口播视频路径")
    ap.add_argument("--out", help="输出路径")
    ap.add_argument("--inplace", action="store_true", help="原地替换原片（首次运行自动保存 .orig 备份）")
    ap.add_argument("--preview", help="先输出调光左右对比 JPG 样张")
    ap.add_argument("--denoise", choices=("auto", "off", "light", "strong"), default="auto")
    ap.add_argument("--grade", action="store_true", help="启用人脸锚定自动调光与白平衡")
    ap.add_argument("--beauty", type=int, choices=(0, 1, 2), default=0, help="轻磨皮强度：0 关 / 1 轻 / 2 中")
    ap.add_argument("--music", help="配乐文件路径，或填 warm / bright / calm 合成无版权钢琴铺底")
    ap.add_argument("--music-db", type=float, default=-27.0, help="配乐铺底响度（默认 -27 dB）")
    ap.add_argument("--lufs", type=float, default=ha.TARGET_LUFS, help="目标人声/成片响度（默认 -14.0 LUFS）")
    ap.add_argument("--seed", type=int, default=0, help="合成配乐随机种子")
    args = ap.parse_args(argv)

    src = Path(args.src).resolve()
    if not src.exists():
        sys.exit(f"找不到输入视频：{src}")

    if args.preview:
        frames = hg.sample_frames(src, count=3)
        params = hg.analyze_grade(frames)
        p = hg.make_preview(src, Path(args.preview), params, beauty=args.beauty)
        print(f"已生成调光对比样张 → {p}（face_luma={params['face_luma']}, gamma={params['gamma']}）")
        if not args.out and not args.inplace:
            return 0

    if args.inplace:
        orig = src.with_suffix(src.suffix + ".orig")
        if not orig.exists():
            shutil.copy2(src, orig)
            print(f"已备份原片 → {orig}")
        out_path = src
    elif args.out:
        out_path = Path(args.out).resolve()
    else:
        out_path = src.with_name(src.stem + "_polished" + src.suffix)

    rep = polish_video(
        src=src,
        out_path=out_path,
        denoise=args.denoise,
        grade=args.grade,
        beauty=args.beauty,
        music=args.music,
        music_db=args.music_db,
        target_lufs=args.lufs,
        seed=args.seed,
    )
    print(
        f"精修完成 → {rep['out']} | 降噪={rep['denoise_level']} (底噪 {rep['noise_floor_db']} dB)"
        f" | 调光={'开' if rep['grade_params'] else '关'} | 磨皮={rep['beauty']}"
        f" | 时长 {rep['dur_before']}s → {rep['dur_after']}s (漂移 {rep['drift_s']}s)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

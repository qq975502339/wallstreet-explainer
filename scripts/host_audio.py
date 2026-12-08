#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""真人口播人声底噪测量、自动降噪修音、无版权钢琴铺底合成与闪避混音（scripts/host_audio.py）。

严格遵循 wallstreet-explainer 音频规范：48kHz、-14 LUFS、时长严格锁死（不偏移字幕时间）。
思路借鉴 xiaolin-talk-kit/soundlib.py (MIT)，全部独立实现且零额外第三方音频库依赖（仅用 numpy + wave + ffmpeg）。
"""
import argparse
import math
import re
import subprocess
import sys
import wave
from pathlib import Path
from typing import Iterable, List, Optional, Tuple

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
try:
    from local_bins import bin as _bin
except ImportError:
    def _bin(n: str) -> str:
        return n

SR = 48000
TARGET_LUFS = -14.0

# 三种无版权钢琴+温暖铺底和弦走向（均为自然大调，不抢人声频段）
MOODS = {
    "warm":   (60, [[0, 4, 7, 14], [-3, 0, 4, 12], [-7, -3, 0, 9], [-5, -1, 2, 11]], 78),
    "bright": (62, [[0, 4, 7, 12], [-5, -1, 2, 11], [-3, 0, 4, 12], [-7, -3, 0, 9]], 92),
    "calm":   (58, [[0, 4, 7, 11], [-7, -3, 0, 4], [-3, 0, 4, 7], [-5, -1, 2, 9]], 66),
}


def ff(*args: str) -> None:
    subprocess.run([_bin("ffmpeg"), "-nostdin", "-v", "error", "-y", *args], check=True)


def measure_duration(path: Path) -> float:
    out = subprocess.check_output(
        [_bin("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        text=True,
    ).strip()
    return float(out or 0.0)


def measure_lufs(path: Path) -> float:
    r = subprocess.run(
        [_bin("ffmpeg"), "-nostdin", "-hide_banner", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    m = re.findall(r"I:\s+(-?[\d.]+)\s+LUFS", r)
    return float(m[-1]) if m else float("nan")


def read_wav_f32(path: Path) -> Tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())
    if sw == 2:
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 4:
        data = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError(f"不支持的采样位宽: {sw}")
    if ch > 1:
        data = data.reshape(-1, ch)
    return data, sr


def write_wav_f32(path: Path, samples: np.ndarray, sr: int = SR) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    arr = np.clip(samples, -1.0, 1.0)
    ch = 1 if arr.ndim == 1 else arr.shape[1]
    pcm = (arr * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(ch)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return path


def floor_db(sig: np.ndarray, sr: int = SR, gaps: Iterable[Tuple[float, float]] = ()) -> float:
    """量环境底噪 dBFS：每 50ms 一格取最安静 8% 的平均 RMS；有停顿区间时同时取更小值。"""
    mono = sig.mean(axis=1) if sig.ndim == 2 else sig
    w = max(1, int(sr * 0.05))
    n_frames = len(mono) // w
    if n_frames == 0:
        return -70.0
    fr = mono[: n_frames * w].reshape(n_frames, w)
    rms = np.sort(np.sqrt(np.mean(fr ** 2, axis=1)))
    rms = rms[rms > 1e-6]
    q = float(rms[: max(1, len(rms) // 12)].mean()) if len(rms) else 1e-7
    segs = [mono[int(s * sr): int(e * sr)] for s, e in gaps if e - s > 0.1]
    segs = [x for x in segs if len(x) > 0]
    if segs:
        q = min(q, float(np.sqrt(np.mean(np.concatenate(segs) ** 2))))
    return float(20.0 * math.log10(max(1e-7, q)))


def pick_denoise_level(level: str, nf_db: float) -> str:
    """auto 时按实测底噪分档：<-62 dB 不动，-62..-48 用 light，更吵用 strong。"""
    if level != "auto":
        return level
    if nf_db < -62.0:
        return "off"
    if nf_db < -48.0:
        return "light"
    return "strong"


def build_voice_filter(level: str, nf_db: float, target_lufs: float = TARGET_LUFS) -> str:
    """人声修音链：切低频嗡嗡 → 降噪 → 轻压缩 → 去齿音 → 响度归一到 -14 LUFS。"""
    nf = max(-78.0, min(-22.0, nf_db + 4.0))
    chain = ["highpass=f=75"]
    if level == "light":
        chain.append(f"afftdn=nr=10:nf={nf:.0f}")
    elif level == "strong":
        chain.append(f"afftdn=nr=20:nf={nf:.0f}")
        chain.append("agate=threshold=0.008:ratio=1.5:attack=8:release=250")
    chain.extend([
        "acompressor=threshold=-21dB:ratio=2.6:attack=8:release=120:makeup=2",
        "deesser=i=0.25",
        f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=9",
    ])
    return ",".join(chain)


def clean_voice(
    src: Path,
    dst_wav: Path,
    level: str = "auto",
    target_lufs: float = TARGET_LUFS,
    total_s: Optional[float] = None,
) -> Tuple[str, float]:
    """提取并修整人声为 48kHz 单声道 WAV，严格对齐原片时长。返回 (实际档位, 实测底噪 dB)。"""
    dur = total_s if total_s is not None else measure_duration(src)
    probe_wav = dst_wav.with_suffix(".raw.wav")
    ff("-i", str(src), "-vn", "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(probe_wav))
    sig, sr = read_wav_f32(probe_wav)
    nf = floor_db(sig, sr)
    chosen = pick_denoise_level(level, nf)
    af = build_voice_filter(chosen, nf, target_lufs=target_lufs)
    ff("-i", str(probe_wav), "-af", af, "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(dst_wav))
    probe_wav.unlink(missing_ok=True)

    # 严格锁死采样点数，避免 loudnorm 产生几十毫秒漂移
    y, _ = read_wav_f32(dst_wav)
    n = int(round(dur * SR))
    if len(y) >= n:
        y = y[:n]
    else:
        y = np.concatenate([y, np.zeros(n - len(y), dtype=np.float32)])
    write_wav_f32(dst_wav, y, SR)
    return chosen, round(nf, 2)


def _midi_hz(m: int) -> float:
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def synth_bgm(total_s: float, mood: str = "warm", seed: int = 0, sr: int = SR) -> np.ndarray:
    """代码合成无版权钢琴 + 温暖铺底立体声配乐，48kHz float32 (N, 2)。"""
    if mood not in MOODS:
        raise ValueError(f"未知情绪「{mood}」，可选：{', '.join(MOODS)}")
    rng = np.random.default_rng(seed)
    root, prog, bpm = MOODS[mood]
    beat = 60.0 / bpm
    bar = beat * 4.0
    n_total = max(1, int(round(total_s * sr)))
    n_buf = n_total + sr
    L = np.zeros(n_buf, dtype=np.float64)
    R = np.zeros(n_buf, dtype=np.float64)

    def piano_note(freq: float, dur: float, vel: float) -> np.ndarray:
        m = max(1, int(dur * sr))
        t = np.arange(m, dtype=np.float64) / sr
        o = np.zeros(m, dtype=np.float64)
        for k, h in enumerate((1.0, 0.5, 0.28, 0.14, 0.07, 0.03), 1):
            o += h * np.sin(2.0 * np.pi * freq * k * (1.0 + 0.0004 * k * k) * t) * np.exp(-t * (1.6 + 0.9 * k))
        return vel * o * np.minimum(1.0, t / 0.006)

    def put(sig: np.ndarray, at_s: float, pan: float) -> None:
        s = max(0, int(at_s * sr))
        if s >= n_buf:
            return
        e = min(n_buf, s + len(sig))
        seg = sig[: e - s]
        L[s:e] += seg * (1.0 - pan)
        R[s:e] += seg * pan

    n_bars = int(math.ceil(total_s / bar)) + 1
    for b in range(n_bars):
        ch = prog[b % len(prog)]
        t0 = b * bar
        sect = (b // 8) % 3
        m_pad = int((bar + 1.2) * sr)
        tp = np.arange(m_pad, dtype=np.float64) / sr
        env = np.minimum(1.0, tp / 1.1) * np.minimum(1.0, np.maximum(0.0, (bar + 1.2 - tp) / 1.1))
        pad = np.zeros(m_pad, dtype=np.float64)
        for j, iv in enumerate(ch[:3]):
            pad += np.sin(2.0 * np.pi * _midi_hz(root + iv) * tp + j) * (1.0 + 0.08 * np.sin(2.0 * np.pi * 0.2 * tp + j))
        put(0.026 * env * pad, max(0.0, t0 - 0.5), 0.5)
        put(piano_note(_midi_hz(root + ch[0] - 12), bar * 0.92, 0.20), t0, 0.5)
        if sect != 2:
            put(piano_note(_midi_hz(root + ch[0] - 5), beat * 1.7, 0.09), t0 + beat * 2.0, 0.5)
        pat = (
            [0, 1, 2, 1, 3, 2, 1, 2] if sect == 0 else
            [0, 2, 1, 3, 2, 3, 1, 2] if sect == 1 else
            [0, None, 2, None, 3, None, 2, 1]
        )
        for k, p_idx in enumerate(pat):
            if p_idx is None or rng.random() < 0.08:
                continue
            iv = ch[p_idx % len(ch)] + (12 if (k == 7 and b % 2) else 0)
            vel = 0.11 * (1.15 if k % 4 == 0 else 0.8 + 0.2 * rng.random())
            put(piano_note(_midi_hz(root + iv), beat * 2.0, vel), t0 + k * beat * 0.5, 0.5 + 0.2 * math.sin(k * 0.9 + b))

    # 轻量房间混响（FFT 卷积）
    ir_len = int(1.2 * sr)
    ir = rng.normal(0.0, 1.0, ir_len) * np.exp(-np.arange(ir_len) / (0.3 * sr))
    ir /= max(1e-9, np.abs(ir).sum() / 5.5)

    def rev(s: np.ndarray) -> np.ndarray:
        m = len(s) + len(ir) - 1
        k = 1 << (m - 1).bit_length()
        return np.fft.irfft(np.fft.rfft(s, k) * np.fft.rfft(ir, k), k)[: len(s)]

    L = L + 0.20 * rev(L)
    R = R + 0.20 * rev(R)
    st = np.stack([L[:n_total], R[:n_total]], axis=1)
    peak = float(np.abs(st).max())
    return (st / max(1e-6, peak) * 0.68).astype(np.float32)


def mix_voice_bgm(
    voice_wav: Path,
    bgm_src: Path,
    out_wav: Path,
    total_s: float,
    music_db: float = -27.0,
    target_lufs: float = TARGET_LUFS,
) -> Path:
    """人声 + 配乐自动侧链闪避混音，输出锁定 total_s 与 target_lufs。"""
    bed_wav = out_wav.with_suffix(".bed.wav")
    ff("-stream_loop", "-1", "-i", str(bgm_src), "-vn", "-t", f"{total_s:.3f}", "-ar", str(SR), "-ac", "2", str(bed_wav))
    bed_lufs = measure_lufs(bed_wav)
    gain = (music_db - bed_lufs) if not math.isnan(bed_lufs) else -12.0
    fo = max(0.0, total_s - 2.5)
    fc = (
        f"[1:a]volume={gain:.2f}dB,highpass=f=90,lowpass=f=9000,afade=t=in:d=1.0,afade=t=out:st={fo:.3f}:d=2.5[m];"
        f"[0:a]aformat=channel_layouts=stereo,asplit=2[vs][k];"
        f"[m][k]sidechaincompress=threshold=0.02:ratio=3:attack=25:release=450[md];"
        f"[vs][md]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89:level=0[o]"
    )
    mixed = out_wav.with_suffix(".mix.wav")
    ff("-i", str(voice_wav), "-i", str(bed_wav), "-filter_complex", fc, "-map", "[o]",
       "-ar", str(SR), "-t", f"{total_s:.3f}", "-c:a", "pcm_s16le", str(mixed))
    cur_lufs = measure_lufs(mixed)
    adj = (target_lufs - cur_lufs) if not math.isnan(cur_lufs) else 0.0
    ff("-i", str(mixed), "-af", f"volume={adj:.2f}dB,alimiter=limit=0.85:level=0",
       "-ar", str(SR), "-t", f"{total_s:.3f}", "-c:a", "pcm_s16le", str(out_wav))
    bed_wav.unlink(missing_ok=True)
    mixed.unlink(missing_ok=True)
    return out_wav


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="人声自动降噪修音与无版权钢琴配乐合成")
    sub = ap.add_subparsers(dest="cmd", required=True)

    c1 = sub.add_parser("clean", help="提取并降噪修音人声到 -14 LUFS")
    c1.add_argument("src")
    c1.add_argument("--out", required=True)
    c1.add_argument("--level", choices=("auto", "off", "light", "strong"), default="auto")
    c1.add_argument("--lufs", type=float, default=TARGET_LUFS)

    c2 = sub.add_parser("synth", help="合成无版权钢琴铺底配乐 WAV")
    c2.add_argument("--duration", type=float, required=True)
    c2.add_argument("--mood", choices=tuple(MOODS), default="warm")
    c2.add_argument("--seed", type=int, default=0)
    c2.add_argument("--out", required=True)

    args = ap.parse_args(argv)
    if args.cmd == "clean":
        chosen, nf = clean_voice(Path(args.src), Path(args.out), level=args.level, target_lufs=args.lufs)
        print(f"人声修音完成：底噪 {nf} dB → 选用 {chosen} 档，已归一至 {args.lufs} LUFS → {args.out}")
    elif args.cmd == "synth":
        st = synth_bgm(args.duration, mood=args.mood, seed=args.seed)
        write_wav_f32(Path(args.out), st, SR)
        print(f"已合成 {args.duration:.1f}s {args.mood} 情绪无版权钢琴铺底 → {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

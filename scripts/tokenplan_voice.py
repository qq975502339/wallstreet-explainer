#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""通义千问 TokenPlan 批量配音 + 时间线：script.json → voice/<id>.wav + timeline.json

复用 scripts/tts_tokenplan.py 的 TokenPlan 网关（qwen-audio-3.0-tts-plus）与 scripts/local.json 的 qianwen_api_key。
用法：
  python scripts/tokenplan_voice.py film/script.json [--redo]
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

from local_bins import bin

BASE = "https://token-plan.maas.qianwenaiapi.com/api/v1"
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03"
PUNCT_WEIGHT = set("，、；：。！？,.;:!?")


def load_local() -> dict:
    p = Path(__file__).with_name("local.json")
    try:
        return json.loads(p.read_text("utf-8-sig"))
    except Exception:
        return {}


def get_key() -> str:
    local = load_local()
    k = os.environ.get("QIANWEN_API_KEY") or local.get("qianwen_api_key") or ""
    if not k or k.startswith("#"):
        sys.exit('缺 QIANWEN_API_KEY：请写入 scripts/local.json 的 "qianwen_api_key"')
    return k


def ffprobe_bin() -> str:
    ff = bin("ffmpeg")
    if ff != "ffmpeg":
        cand = Path(ff).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe")
        if cand.is_file():
            return str(cand)
    return "ffprobe"


def dur(f: Path) -> float:
    return float(
        subprocess.check_output(
            [ffprobe_bin(), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)]
        )
    )


def synth_line(text: str, voice: str, model: str, out_mp3: Path, api_key: str) -> None:
    payload = {
        "model": model,
        "input": {
            "text": text,
            "voice": voice,
            "format": "mp3",
            "sample_rate": 22050,
        },
    }
    req = urllib.request.Request(
        BASE + "/services/audio/tts/SpeechSynthesizer",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as e:
        msg = e.read()[:400].decode("utf-8", "replace").replace(api_key, "[key]")
        sys.exit(f"TokenPlan TTS HTTP {e.code}: {msg}")
    except (urllib.error.URLError, TimeoutError) as e:
        sys.exit(f"TokenPlan TTS 网络错误：{getattr(e, 'reason', e)}")

    url = (data.get("output") or {}).get("audio", {}).get("url")
    if not url:
        sys.exit(f"TokenPlan TTS 未返回音频：{json.dumps(data, ensure_ascii=False)[:400].replace(api_key, '[key]')}")
    if url.startswith("http://"):
        url = "https://" + url[len("http://") :]
    with urllib.request.urlopen(url, timeout=120) as r:
        out_mp3.write_bytes(r.read())


def build_char_times(text: str, duration: float) -> list[float]:
    """按标点停顿权重将实测音频时长均匀映射到每个字，确保字幕与镜头切点严格对齐。"""
    if not text:
        return []
    weights = [1.8 if ch in PUNCT_WEIGHT else (0.4 if ch.isspace() else 1.0) for ch in text]
    total_w = sum(weights) or 1.0
    acc = 0.0
    times = []
    usable = max(0.05, duration - 0.04)
    for w in weights:
        times.append(round(usable * (acc / total_w), 4))
        acc += w
    return times


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("用法: python scripts/tokenplan_voice.py <film/script.json> [--redo]")
    sp = Path(sys.argv[1]).resolve()
    film_dir = sp.parent
    redo = "--redo" in sys.argv
    script = json.loads(sp.read_text("utf-8-sig"))
    api_key = get_key()

    raw_voice = str(script.get("voice") or "longanlingxin").strip()
    # 兼容旧项目遗留的 zh-CN-* Edge 音色名，自动回落到 TokenPlan 默认音色
    voice = "longanlingxin" if raw_voice.startswith("zh-CN-") or not raw_voice else raw_voice
    model = str(script.get("tts_model") or "qwen-audio-3.0-tts-plus")

    vdir = film_dir / "voice"
    vdir.mkdir(exist_ok=True)
    meta_p = vdir / "tp_meta.json"
    meta = json.loads(meta_p.read_text("utf-8")) if meta_p.exists() else {}

    t = 0.15 + float(script.get("pre", 0.0))
    beats, inserts, title = [], [], None

    for ln in script["lines"]:
        lid = ln["id"]
        text = ln["text"]
        say_text = ln.get("say", text)
        wav = vdir / f"{lid}.wav"
        src_key = f"{say_text}|{voice}|{model}"

        if redo or not wav.exists() or meta.get(lid) != src_key:
            mp3 = vdir / f"{lid}.tp.mp3"
            synth_line(say_text, voice, model, mp3, api_key)
            subprocess.run(
                [
                    bin("ffmpeg"),
                    "-v",
                    "error",
                    "-y",
                    "-i",
                    str(mp3),
                    "-af",
                    f"{TRIM},areverse,{TRIM},areverse",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    str(wav),
                ],
                check=True,
            )
            try:
                mp3.unlink()
            except OSError:
                pass
            meta[lid] = src_key

        d = dur(wav)
        ct = build_char_times(text, d)
        beats.append(
            {
                "id": lid,
                "text": text,
                "start": round(t, 4),
                "end": round(t + d, 4),
                "wav": f"voice/{lid}.wav",
                "chars": [[c, round(t + x, 4)] for c, x in zip(text, ct)],
            }
        )
        t += d + float(ln.get("gap", 0.35))
        if script.get("title", {}).get("after") == lid:
            title = {"start": round(t, 4), "end": round(t + script["title"]["len"], 4)}
            t += float(script["title"]["len"])

    meta_p.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    tl = {
        "fps": 30,
        "duration": round(t + 0.95, 4),
        "pre": float(script.get("pre", 0.0)),
        "title": title,
        "beats": beats,
        "inserts": inserts,
        "tts": {"provider": "token_plan", "model": model, "voice": voice},
    }
    (film_dir / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    for b in beats:
        print(f"{b['id']:6s} {b['start']:7.2f}–{b['end']:6.2f}  {b['text'][:28]}")
    print(f"AI 配音完成，总长 {tl['duration']} 秒")


if __name__ == "__main__":
    main()

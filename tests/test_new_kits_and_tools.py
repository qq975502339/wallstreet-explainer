#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""新增成套版式（封面三件套 / 竖屏二代 / 横屏长片）与工程工具（调光降噪精修 / 商用字体库 / 长片预匹配）自动化测试。"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import fonts as fonts_mod
import host_audio as ha
import host_grade as hg
import host_polish as hp
import match_shots as ms


def _make_test_mp4(path: Path, dur: float = 2.0) -> Path:
    """用 ffmpeg 生成一条带低亮画面和轻微噪声+正弦人声的合成测试视频（约 2 秒）。"""
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-f", "lavfi", "-i", f"color=c=#3a342e:s=320x180:r=30:d={dur}",
            "-f", "lavfi", "-i", f"sine=frequency=440:sample_rate=48000:duration={dur}",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path),
        ],
        check=True,
    )
    return path


def test_ext_kits_12_components_and_gallery():
    meta = json.loads((ROOT / "kit" / "ext_meta.json").read_text(encoding="utf-8"))
    by_id = {m["id"]: m for m in meta}
    expected = [
        "cover_a", "cover_b", "cover_c",
        "vband", "vchest", "vheadside", "vbandstat",
        "wideside", "widecard", "widebanner", "wideframe", "widedata",
    ]
    for cid in expected:
        assert cid in by_id, f"缺少组件 {cid}"
        assert (ROOT / "kit" / "gallery" / "ext" / f"{cid}.jpg").is_file(), f"缺少横屏预览 {cid}.jpg"
        if not by_id[cid].get("horizOnly"):
            assert (ROOT / "kit" / "gallery" / "ext_v" / f"{cid}.jpg").is_file(), f"缺少竖屏预览 {cid}.jpg"
    # 5 个横屏长片组件应标为 horizOnly=True
    for wid in ("wideside", "widecard", "widebanner", "wideframe", "widedata"):
        assert by_id[wid].get("horizOnly") is True


def test_cover_cli_dry_run_and_real_export(tmp_path):
    r = subprocess.run(
        ["node", str(ROOT / "scripts" / "cover.mjs"), "--dry-run", "--out", str(tmp_path)],
        capture_output=True, text=True, check=True, encoding="utf-8",
    )
    assert "9 张" in r.stdout

    # 真实导出 1 张抖音 1080x1440 封面并验证尺寸
    subprocess.run(
        [
            "node", str(ROOT / "scripts" / "cover.mjs"),
            "--img", str(ROOT / "kit" / "assets" / "ph" / "stage.jpg"),
            "--l1", "黄金暴涨真相", "--l2", "央行在买什么", "--tag", "深度拆解",
            "--chips", "3100+:美元/盎司,1080吨:央行净买", "--brand", "华尔街深观察",
            "--layouts", "A", "--ratios", "douyin", "--out", str(tmp_path),
        ],
        check=True,
    )
    out_img = tmp_path / "cover_douyin_A.jpg"
    assert out_img.is_file() and out_img.stat().st_size > 10_000
    with Image.open(out_img) as im:
        assert im.size == (1080, 1440)


def test_host_grade_face_anchored_analysis_and_preview(tmp_path):
    # 构造深色背景 + 偏暗人脸框的测试帧，验证只锚定人脸亮度（不因黑背景拉爆）
    frame = np.full((180, 320, 3), 0.05, dtype=np.float32)
    frame[40:110, 120:200] = np.array([0.42, 0.36, 0.32], dtype=np.float32)
    params = hg.analyze_grade([frame], target_face_luma=0.58, face_box=(120, 40, 80, 70))
    assert 0.34 < params["face_luma"] < 0.42
    assert params["gamma"] > 1.0  # 偏暗人脸应提亮
    vf0 = hg.build_vf(params, beauty=0)
    vf1 = hg.build_vf(params, beauty=1)
    assert "bilateral" not in vf0 and "bilateral" in vf1

    mp4 = _make_test_mp4(tmp_path / "host.mp4", dur=1.5)
    prev = hg.make_preview(mp4, tmp_path / "prev.jpg", params, beauty=1)
    assert prev.is_file() and prev.stat().st_size > 3_000


def test_host_audio_denoise_and_synth_bgm(tmp_path):
    # 纯静音/极低噪声 → auto 应选 off；较强底噪 → strong
    rng = np.random.default_rng(7)
    quiet = rng.normal(0.0, 0.0002, ha.SR * 2).astype(np.float32)
    noisy = rng.normal(0.0, 0.02, ha.SR * 2).astype(np.float32)
    nf_q = ha.floor_db(quiet, ha.SR)
    nf_n = ha.floor_db(noisy, ha.SR)
    assert ha.pick_denoise_level("auto", nf_q) == "off"
    assert ha.pick_denoise_level("auto", nf_n) == "strong"

    flt = ha.build_voice_filter("light", -54.0, target_lufs=-14.0)
    assert "afftdn=nr=10" in flt and "loudnorm=I=-14.0" in flt

    bgm = ha.synth_bgm(2.0, mood="warm", seed=1)
    assert bgm.shape == (2 * ha.SR, 2)
    assert float(np.abs(bgm).max()) > 0.1
    wav_p = ha.write_wav_f32(tmp_path / "bgm.wav", bgm, ha.SR)
    assert wav_p.is_file() and wav_p.stat().st_size > 100_000


def test_host_polish_end_to_end_duration_guard(tmp_path):
    src = _make_test_mp4(tmp_path / "raw.mp4", dur=2.0)
    out = tmp_path / "polished.mp4"
    rep = hp.polish_video(src, out, denoise="light", grade=True, beauty=1, music="warm")
    assert out.is_file() and out.stat().st_size > 5_000
    assert rep["drift_s"] <= 0.08
    assert rep["denoise_level"] == "light"
    assert rep["grade_params"] is not None


def test_fonts_library_and_preview(tmp_path):
    lib = fonts_mod.load_lib()
    assert "wallstreet" in lib["packs"]
    assert "xiaolin-talk" in lib["packs"]
    assert "ziqi-wide" in lib["packs"]
    ids = fonts_mod.resolve_ids(["wallstreet"])
    assert set(ids) == {"misans-regular", "shuhei", "montserrat-vf", "bebas-neue"}

    # 生成样张验证 Pillow 渲染链路
    sheet = fonts_mod.generate_preview(tmp_path / "sheet.jpg", ["wallstreet", "ziqi-wide"])
    assert sheet.is_file() and sheet.stat().st_size > 10_000


def test_match_shots_wide_show_and_retention_hooks():
    lines = [{"id": f"b{i:02d}", "text": f"第{i}句普通叙述内容"} for i in range(1, 13)]
    lines[1]["text"] = "第一章先看全球定价权是怎么转移的"
    lines[3]["text"] = "中国光伏组件占了全球 80% 以上的市场份额"
    lines[6]["text"] = "相比之下，欧洲对手的成本高出一大截"
    plan_w = ms.match_script({"lines": lines}, vertical=False, has_host=True, wide_show=True)
    scenes = {s["id"]: s["scene"] for s in plan_w["shots"]}
    assert scenes["b02"] == "widebanner"
    assert scenes["b04"] == "widedata"
    assert scenes["b07"] == "widecard"
    notes_all = " ".join(s["note"] for s in plan_w["shots"])
    assert "【40%留人点】" in notes_all and "【80%留人点】" in notes_all

    plan_v = ms.match_script({"lines": lines}, vertical=True, has_host=True)
    v_notes = " ".join(s["note"] for s in plan_v["shots"])
    assert "vheadside" in v_notes and "vbandstat" in v_notes

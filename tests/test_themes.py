#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""验收 8 套原创骨架参数库（kit/themes.json）+ 换肤引擎（kit/theme.js & theme.css）+ 8 张实渲样张 + atlas.html 集成。"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / "kit"


def test_themes_json_and_js_syntax():
    data = json.loads((KIT / "themes.json").read_text(encoding="utf-8"))
    themes = data["themes"]
    expected = [f"S0{i}" for i in range(1, 9)]
    assert list(themes.keys()) == expected

    req_fields = ("id", "name", "tagline", "fit", "mode", "bg", "bg2", "panel", "panel2", "fg", "muted", "hot", "hot2", "tex", "radius", "border", "cap", "shape", "fontPack")
    for tid, t in themes.items():
        for f in req_fields:
            assert f in t, f"{tid} 缺少字段 {f}"
        assert t["mode"] in ("dark", "light")

    r = subprocess.run(["node", "--check", str(KIT / "theme.js")], capture_output=True, text=True)
    assert r.returncode == 0, f"theme.js 语法报错: {r.stderr}"


def test_theme_js_runtime_apply_mix_and_reset():
    js_test = r"""
    const attrs = {};
    const styles = {};
    const stage = {
      setAttribute(k, v){ attrs[k] = String(v); },
      removeAttribute(k){ delete attrs[k]; },
      style: { setProperty(k, v){ styles[k] = String(v); } }
    };
    global.window = { KIT: {} };
    global.document = { querySelector: () => stage };
    require(process.argv[1]);
    const K = global.window.KIT;
    // 1. 切浅米纸面 S03
    const s3 = K.theme('S03');
    if (attrs['data-theme'] !== 'S03' || attrs['data-mode'] !== 'light' || attrs['data-tex'] !== 'paper' || attrs['data-cap'] !== 'box') {
      throw new Error('S03 属性不对: ' + JSON.stringify(attrs));
    }
    // 2. 混搭微调
    K.theme('S03', { hot: '#2563eb', cap: 'bar' });
    if (attrs['data-theme-custom'] !== '1' || attrs['data-cap'] !== 'bar' || styles['--kt-hot'] !== '#2563eb') {
      throw new Error('混搭覆盖失败: ' + JSON.stringify({attrs, styles}));
    }
    // 3. 还原默认 S01 应清空属性零侵入
    K.theme('S01');
    if ('data-theme' in attrs || 'data-mode' in attrs) {
      throw new Error('还原 S01 未清干净属性: ' + JSON.stringify(attrs));
    }
    console.log('OK:' + Object.keys(K.THEMES).length + ':' + s3.name);
    """
    r = subprocess.run(["node", "-e", js_test, str(KIT / "theme.js")], capture_output=True, text=True, encoding="utf-8")
    assert r.returncode == 0, r.stderr
    assert "OK:8:浅米纸面手账" in r.stdout


def test_rendered_8_theme_previews_pixel_polarity():
    tdir = KIT / "gallery" / "themes"
    for i in range(1, 9):
        tid = f"S0{i}"
        p = tdir / f"{tid}.jpg"
        assert p.is_file() and p.stat().st_size > 15_000, f"缺少或过小样张 {p}"
        mean_luma = float(np.asarray(Image.open(p).convert("L"), dtype=np.float32).mean())
        if tid in ("S03", "S04"):
            assert mean_luma > 180.0, f"浅色皮肤 {tid} 画面不够亮 (mean={mean_luma:.1f})"
        else:
            assert mean_luma < 95.0, f"深色皮肤 {tid} 画面过亮 (mean={mean_luma:.1f})"


def test_starters_new_film_and_atlas_wire_themes():
    for rel in ("starter/index.html", "starter-v/index.html", "scripts/new_film.mjs"):
        txt = (ROOT / rel).read_text(encoding="utf-8")
        assert "theme.css" in txt and "theme.js" in txt, f"{rel} 未接入 theme.css / theme.js"

    atlas = (KIT / "gallery" / "atlas.html").read_text(encoding="utf-8")
    assert "06 皮肤骨架库（8）" in atlas
    assert "themes/S03.jpg" in atlas
    assert "https://" not in atlas and "http://" not in atlas

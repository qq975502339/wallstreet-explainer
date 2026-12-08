#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""验收导演宪法骨架库（kit/skeletons.json + kit/skeleton.js + --check 禁区校验）与大 V 视频逆推脚本（scripts/teardown_skeleton.py）。"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / "kit"
sys.path.insert(0, str(ROOT / "scripts"))

import teardown_skeleton as ts


def _make_multicut_vert_mp4(path: Path) -> Path:
    """生成一条 6 秒竖屏合成测试视频：前 3 秒蓝底 + 后 3 秒暗红底，底部 16% 为纯黑安全区，带句间停顿音频。"""
    fc = (
        "[0:v][1:v]concat=n=2:v=1:a=0,drawbox=x=0:y=ih*0.84:w=iw:h=ih*0.16:color=black@1:t=fill[v];"
        "[2:a][3:a][4:a]concat=n=3:v=0:a=1[a]"
    )
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-f", "lavfi", "-i", "color=c=#182438:s=270x480:r=30:d=3",
            "-f", "lavfi", "-i", "color=c=#381620:s=270x480:r=30:d=3",
            "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=16000:duration=2.5",
            "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono:d=0.4",
            "-f", "lavfi", "-i", "sine=frequency=520:sample_rate=16000:duration=3.1",
            "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path),
        ],
        check=True,
    )
    return path


def test_skeletons_json_and_js_runtime_and_check_guard():
    db = json.loads((KIT / "skeletons.json").read_text(encoding="utf-8"))
    sks = db["skeletons"]
    assert set(sks.keys()) >= {"K01", "K02", "K03", "K04"}
    for k in ("K01", "K02", "K03", "K04"):
        assert sks[k]["status"] == "production"
        assert sks[k]["locked"] and sks[k]["swappable"]
        assert sks[k]["components"]["signature"]

    r = subprocess.run(["node", "--check", str(KIT / "skeleton.js")], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr

    # 验证 KIT.skeleton('K03') 联动换肤，且 kit.js 的 lint 拦截禁区组件
    js = r"""
    const attrs = {}, styles = {};
    const stage = {
      setAttribute(k, v){ attrs[k] = String(v); },
      removeAttribute(k){ delete attrs[k]; },
      style: { setProperty(k, v){ styles[k] = String(v); } }
    };
    global.window = { STAGE: { w: 1920, h: 1080 } };
    global.document = { scripts: [], querySelector: () => stage, head: { appendChild(){} }, createElement: () => ({ getContext: () => ({ measureText: s => ({ width: String(s).length * 10 }) }) }) };
    global.Image = class { decode(){ return Promise.resolve(); } set src(v){ this._src = v; this.naturalWidth = 100; this.naturalHeight = 100; setTimeout(() => this.onload && this.onload(), 0); } };
    global.S25 = { C: x => Math.max(0, Math.min(1, x)), IO: x => x, lerp: (a, b, t) => a + (b - a) * t, camPath: () => () => ({ x: 960, y: 540, s: 1 }), L: (_c, _cp, _z, h) => h, mbF: () => '' };
    global.MV = { layFlat: () => '', still: () => '' };
    require(process.argv[1]); // kit.js
    require(process.argv[2]); // theme.js
    require(process.argv[3]); // skeleton.js

    const sk = global.window.KIT.skeleton('K03');
    if (attrs['data-skeleton'] !== 'K03' || attrs['data-theme'] !== 'S08' || attrs['data-cap'] !== 'stroke') {
      throw new Error('骨架联动换肤异常: ' + JSON.stringify(attrs));
    }
    // 注册两个测试场景并校验 K03 禁区组件 vband 触发告警
    global.window.KIT.scene('vband', { make: () => () => '<div></div>' });
    const F = {
      T: { duration: 4, pre: 0.1, beats: [{ id: 'b01', start: 0.1, end: 3.9, text: '测试句', chars: [] }] },
      shot(){}, shots: [], stage
    };
    (async () => {
      const K = await global.window.KIT.use(F);
      await K.film([{ scene: 'vband', says: '故意测试禁区组件', fx: 'sweep', until: 4 }]);
      const w = K.warns.join('\n');
      if (!w.includes('禁区组件「vband」')) throw new Error('未拦截禁区组件: ' + w);
      if (!w.includes("fx:'sweep'")) throw new Error('未拦截禁止 fx: ' + w);
      console.log('GUARD_OK:' + sk.id);
    })();
    """
    r2 = subprocess.run(
        ["node", "-e", js, str(KIT / "kit.js"), str(KIT / "theme.js"), str(KIT / "skeleton.js")],
        capture_output=True, text=True, encoding="utf-8",
    )
    assert r2.returncode == 0, r2.stderr
    assert "GUARD_OK:K03" in r2.stdout


def test_teardown_skeleton_analyze_merge_promote_remove(tmp_path):
    v1 = _make_multicut_vert_mp4(tmp_path / "sample1.mp4")
    v2 = _make_multicut_vert_mp4(tmp_path / "sample2.mp4")
    out_dir = tmp_path / "td_out"

    sk, draft_p, rep_p = ts.teardown_videos(
        inputs=[str(v1), str(v2)],
        sk_id="K99",
        name="测试逆推竖屏风",
        topics=["财经", "科技"],
        out_dir=out_dir,
        max_sec=10,
        use_vision=False,
    )
    assert draft_p.is_file() and rep_p.is_file()
    assert (out_dir / "contact_sheet_1.jpg").is_file()
    assert (out_dir / "contact_sheet_2.jpg").is_file()
    assert sk["status"] == "candidate"
    assert sk["aspect"] == "vertical"
    assert sk["measured"]["sampleCount"] == 2
    assert sk["measured"]["hasBottomBlack"] is True
    assert sk["look"]["theme"].startswith("S0")
    assert 0.08 <= sk["rhythm"]["breathCutSec"] <= 0.30

    # 在临时副本上测试 merge -> promote -> remove 完整生命周期
    tmp_db = tmp_path / "skeletons.json"
    shutil.copy2(KIT / "skeletons.json", tmp_db)
    ts.merge_skeleton(sk, skeletons_file=tmp_db, sync_js=False, rebuild_atlas=False)
    loaded = json.loads(tmp_db.read_text(encoding="utf-8"))["skeletons"]
    assert loaded["K99"]["status"] == "candidate"

    ts.promote_skeleton("K99", skeletons_file=tmp_db, sync_js=False, rebuild_atlas=False)
    loaded2 = json.loads(tmp_db.read_text(encoding="utf-8"))["skeletons"]
    assert loaded2["K99"]["status"] == "production"

    ts.remove_skeleton("K99", skeletons_file=tmp_db, sync_js=False, rebuild_atlas=False)
    loaded3 = json.loads(tmp_db.read_text(encoding="utf-8"))["skeletons"]
    assert "K99" not in loaded3


def test_atlas_contains_skeleton_library_3q_and_whitelist():
    atlas = (KIT / "gallery" / "atlas.html").read_text(encoding="utf-8")
    assert "00 骨架参数库（4）" in atlas
    assert "三问自动推荐骨架" in atlas
    assert "viewSkeletonComponents" in atlas
    assert "skAllows" in atlas
    assert "https://" not in atlas and "http://" not in atlas


def test_bilibili_ytdlp_command_builder(tmp_path):
    fake_yt = tmp_path / "yt-dlp.exe"
    fake_yt.write_bytes(b"exe")
    bili_ck = tmp_path / "www.bilibili.com_cookies.txt"
    bili_ck.write_text("# Netscape HTTP Cookie File\n" + ".bilibili.com\tTRUE\t/\tFALSE\t0\tSESSDATA\txxx\n" * 4, encoding="utf-8")
    cmd = ts.build_ytdlp_cmd("https://www.bilibili.com/video/BV1xx411c7mD", "out.mp4", ytdlp_bin=str(fake_yt))
    assert "--cookies" in cmd and str(bili_ck) in cmd
    assert "Referer:https://www.bilibili.com" in cmd

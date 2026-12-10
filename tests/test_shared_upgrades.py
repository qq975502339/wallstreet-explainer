# -*- coding: utf-8 -*-
"""4 项全赛道公共提效底座 + atlas.html 独立 07/08 模块标签验收测试。"""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))

import local_media_pool  # noqa: E402
import publish_pack  # noqa: E402
import visual_memory  # noqa: E402
import video_pipeline  # noqa: E402


def test_local_media_pool_scan_and_single_use_match(tmp_path):
    film = tmp_path / 'demo'
    loc = film / 'assets' / 'local'
    loc.mkdir(parents=True)
    Image.new('RGB', (320, 180), (40, 80, 120)).save(loc / '后厨明档现切牛肉.jpg')
    Image.new('RGB', (320, 180), (120, 80, 40)).save(loc / '国贸门头排队实拍.jpg')
    (film / 'script.json').write_text(json.dumps({
        'lines': [
            {'id': 'b01', 'text': '先看国贸这家店门头排队多夸张'},
            {'id': 'b02', 'text': '走进后厨明档看现切牛肉'},
            {'id': 'b03', 'text': '完全不相关的兜底句子'},
        ]
    }, ensure_ascii=False), encoding='utf-8')

    res = local_media_pool.match_pool_to_script(film)
    assert res['poolCount'] == 2 and res['matchedCount'] == 2
    by_id = {a['id']: a['matched'] for a in res['assignments']}
    assert by_id['b01'] == 'assets/local/国贸门头排队实拍.jpg'
    assert by_id['b02'] == 'assets/local/后厨明档现切牛肉.jpg'
    assert by_id['b03'] is None


def test_visual_memory_and_turnaround_prompt(tmp_path):
    film = tmp_path / 'mem_film'
    mem = visual_memory.init_memory(
        film, subject='30岁女主播，米白针织衫', env='暖光书房背景',
        product='银色金属榨汁杯', forbid=['不换衣', '不变发型'],
    )
    assert (film / 'visual_memory.json').is_file()
    p = visual_memory.compose_consistent_prompt(mem, '微笑举起榨汁杯特写')
    assert '30岁女主播' in p and '银色金属榨汁杯' in p and '不换衣' in p
    ta = visual_memory.build_turnaround_prompt(mem)
    assert '四视图' in ta and '正面' in ta and '背面' in ta


def test_publish_pack_srt_copy_and_aigc_metadata(tmp_path):
    film = tmp_path / 'pub_film'
    film.mkdir()
    (film / 'timeline.json').write_text(json.dumps({
        'duration': 4.0,
        'beats': [
            {'id': 'b01', 'start': 0.0, 'end': 1.8, 'text': '为什么打仗黄金反而跌？'},
            {'id': 'b02', 'start': 1.9, 'end': 3.8, 'text': '核心变量是实际利率。'},
        ]
    }, ensure_ascii=False), encoding='utf-8')
    # 生成一个 1 秒微型测试 mp4 验证 AIGC 元数据无损写入
    src_mp4 = film / 'sample.mp4'
    subprocess.run([
        video_pipeline.tool('ffmpeg'), '-y', '-loglevel', 'error',
        '-f', 'lavfi', '-i', 'color=c=0x112233:s=320x180:d=1',
        '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo:d=1',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', str(src_mp4),
    ], check=True)

    res = publish_pack.package_delivery(film, video_path=src_mp4, title='黄金真相', topic='财经', ai_generated=True)
    assert res['srtLines'] == 2
    srt_txt = Path(res['srtPath']).read_text('utf-8')
    assert '00:00:00,000 --> 00:00:01,800' in srt_txt
    assert Path(res['copyPath']).is_file()
    assert Path(res['aigcMp4']).is_file()
    probe = subprocess.run(
        [video_pipeline.tool('ffprobe'), '-v', 'error', '-show_entries', 'format_tags', '-of', 'json', res['aigcMp4']],
        capture_output=True, text=True, check=True,
    )
    assert 'GB45438-2025' in probe.stdout


def test_cut_continuity_detects_abrupt_luma_jump(tmp_path):
    # 前 1 秒纯黑、后 1 秒纯白 -> 必定触发切点亮度跳变 review
    v1 = tmp_path / 'black.mp4'
    v2 = tmp_path / 'white.mp4'
    out = tmp_path / 'jump.mp4'
    ff = video_pipeline.tool('ffmpeg')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=160x90:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(v1)], check=True)
    subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=white:s=160x90:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(v2)], check=True)
    lst = tmp_path / 'list.txt'
    lst.write_text(f"file '{v1.as_posix()}'\nfile '{v2.as_posix()}'\n", encoding='utf-8')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(out)], check=True)

    findings, jumps = video_pipeline.check_cut_continuity(out, fps=4)
    assert len(jumps) >= 1 and jumps[0]['luma_delta'] > 100
    assert findings[0]['status'] == 'review'


def test_atlas_has_independent_tabs_07_and_08_offline():
    html = (ROOT / 'kit' / 'gallery' / 'atlas.html').read_text('utf-8')
    assert '卖货模块（6 组件 · 375 模板）' in html
    assert '探店模块（6 组件 · 16 模板）' in html
    assert 'https://' not in html and 'http://' not in html

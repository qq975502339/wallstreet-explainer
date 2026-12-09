#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/publish_pack.py —— 成片一键发布打包工具（全赛道通用，原生独立实现）。

功能：
  1. 从 timeline.json 自动导出标准 .srt 字幕文件；
  2. 生成多平台（抖音/视频号/小红书/B站）标题、封面词与话题文案包（publish_pack.md）；
  3. 对成品 MP4 写入对齐国标 GB 45438-2025 的 AIGC 隐式元数据（传 --ai-generated 时写入，无损 remux）；
  4. 可选一键导出小红书 3:4 适配版本（--export-xhs，带黑底安全居中裁切或缩放）。

用法：
  python scripts/publish_pack.py <片子目录> [--video out/film.mp4] [--title "片名"] [--topic 卖货] [--ai-generated] [--export-xhs]
"""
import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
try:
    from local_bins import bin as find_bin
except ImportError:
    def find_bin(n): return n

TOPIC_TAGS = {
    '财经': ['#财经解读', '#商业思维', '#宏观经济', '#涨知识'],
    '科技': ['#科技前沿', '#AI科普', '#硬核拆解', '#商业洞察'],
    '卖货': ['#好物实测', '#实用推荐', '#闭坑指南', '#真实体验'],
    '探店': ['#本地探店', '#美食实测', '#团购验真', '#周末去哪儿'],
}


def fmt_srt_time(sec: float) -> str:
    sec = max(0.0, float(sec))
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - int(sec)) * 1000))
    if ms >= 1000:
        ms = 999
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def export_srt(timeline_path: Path, out_srt: Path) -> int:
    tl = json.loads(timeline_path.read_text('utf-8-sig'))
    beats = tl.get('beats') or []
    blocks = []
    for i, b in enumerate(beats, 1):
        txt = str(b.get('text', '')).strip()
        if not txt:
            continue
        t0 = float(b.get('start', 0.0))
        t1 = max(t0 + 0.2, float(b.get('end', t0 + 1.0)))
        blocks.append(f'{i}\n{fmt_srt_time(t0)} --> {fmt_srt_time(t1)}\n{txt}\n')
    out_srt.parent.mkdir(parents=True, exist_ok=True)
    out_srt.write_text('\n'.join(blocks), encoding='utf-8')
    return len(blocks)


def write_aigc_metadata(src_mp4: Path, dst_mp4: Path, provider: str = 'wallstreet-explainer') -> None:
    """无损 remux 写入对齐国标 GB 45438-2025 的 AIGC 隐式标识元数据。"""
    payload = json.dumps({
        'AIGC': {
            'Label': '1',
            'ContentProducer': provider,
            'ProduceID': f'wse-{int(datetime.now(timezone.utc).timestamp())}',
            'ReservedCode1': 'GB45438-2025',
        }
    }, ensure_ascii=False, separators=(',', ':'))
    dst_mp4.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run([
        find_bin('ffmpeg'), '-y', '-loglevel', 'error',
        '-i', str(src_mp4), '-c', 'copy',
        '-movflags', '+use_metadata_tags+faststart',
        '-metadata', f'comment={payload}',
        '-metadata', f'aigc_label={payload}',
        str(dst_mp4),
    ], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f'ffmpeg 写入 AIGC 元数据失败：{r.stderr}')


def export_xhs_34(src_mp4: Path, dst_mp4: Path) -> None:
    """导出小红书 3:4（1080×1440）高兼容性成片。"""
    dst_mp4.parent.mkdir(parents=True, exist_ok=True)
    vf = 'scale=1080:1440:force_original_aspect_ratio=decrease,pad=1080:1440:(ow-iw)/2:(oh-ih)/2:color=#0a0c10,setsar=1'
    r = subprocess.run([
        find_bin('ffmpeg'), '-y', '-loglevel', 'error',
        '-i', str(src_mp4), '-vf', vf,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        str(dst_mp4),
    ], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f'ffmpeg 导出 3:4 失败：{r.stderr}')


def build_copy_pack(title: str, topic: str, beats: list[dict], ai_generated: bool) -> str:
    hook = str(beats[0].get('text', '')) if beats else title
    tags = TOPIC_TAGS.get(topic, ['#知识分享', '#干货拆解', '#深度观察'])
    ai_line = '⚠️ 本片含 AI 生成画面/数字人，发布时请同步开启平台「AI 生成内容」声明并保留显式角标。' if ai_generated else '✓ 纯实拍/图表合成内容（无 AI 虚拟画面）。'
    return '\n'.join([
        f'# 多平台发布文案包 · {title}',
        '',
        f'- **赛道标签**：{topic}',
        f'- **合规状态**：{ai_line}',
        '',
        '## 1. 抖音 / 视频号（9:16 竖屏）',
        f'- **建议标题**：{title}｜{hook[:28]}',
        f'- **推荐话题**：{" ".join(tags)}',
        '',
        '## 2. 小红书（3:4 封面优先）',
        f'- **建议标题**：{title[:20]}（实测版）',
        f'- **正文首行**：{hook}',
        f'- **推荐标签**：{" ".join(tags)}',
        '',
        '## 3. B站 / YouTube（16:9 横屏）',
        f'- **建议标题**：【{topic}】{title}：一条视频把账算明白',
        f'- **简介首段**：{hook}',
        '',
    ])


def package_delivery(film_dir: Path, video_path: Path | None = None, title: str = '', topic: str = '财经',
                     ai_generated: bool = False, export_xhs: bool = False) -> dict:
    pack_dir = film_dir / 'out' / 'publish_pack'
    pack_dir.mkdir(parents=True, exist_ok=True)
    tl_p = film_dir / 'timeline.json'
    beats = []
    srt_out = None
    srt_count = 0
    if tl_p.is_file():
        beats = json.loads(tl_p.read_text('utf-8-sig')).get('beats') or []
        srt_out = pack_dir / 'subtitles.srt'
        srt_count = export_srt(tl_p, srt_out)

    real_title = title or film_dir.name
    copy_p = pack_dir / 'publish_pack.md'
    copy_p.write_text(build_copy_pack(real_title, topic, beats, ai_generated), encoding='utf-8')

    aigc_out = None
    xhs_out = None
    if video_path and video_path.is_file():
        if ai_generated:
            aigc_out = pack_dir / f'{video_path.stem}_aigc.mp4'
            write_aigc_metadata(video_path, aigc_out)
        if export_xhs:
            xhs_out = pack_dir / f'{video_path.stem}_xhs_3x4.mp4'
            export_xhs_34(aigc_out or video_path, xhs_out)

    manifest = {
        'packDir': str(pack_dir),
        'title': real_title,
        'topic': topic,
        'srtPath': str(srt_out) if srt_out else None,
        'srtLines': srt_count,
        'copyPath': str(copy_p),
        'aigcMp4': str(aigc_out) if aigc_out else None,
        'xhsMp4': str(xhs_out) if xhs_out else None,
    }
    (pack_dir / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return manifest


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='成片一键发布打包工具（SRT + 多平台文案 + 国标 AIGC 元数据 + 3:4 导出）')
    ap.add_argument('film_dir', help='片子目录')
    ap.add_argument('--video', help='成品 MP4 路径')
    ap.add_argument('--title', default='', help='视频主标题')
    ap.add_argument('--topic', default='财经', help='赛道：财经 / 科技 / 卖货 / 探店')
    ap.add_argument('--ai-generated', action='store_true', help='写入对齐 GB 45438-2025 的 AIGC 隐式元数据')
    ap.add_argument('--export-xhs', action='store_true', help='额外导出 1080×1440 小红书 3:4 版本')
    args = ap.parse_args(argv)

    res = package_delivery(
        Path(args.film_dir),
        video_path=Path(args.video) if args.video else None,
        title=args.title, topic=args.topic,
        ai_generated=args.ai_generated, export_xhs=args.export_xhs,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())

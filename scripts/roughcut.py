#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""口播毛片粗剪工具（检测说错重录 NG / 口误废词 / 长停顿冷场 → 生成确认清单 → 帧精确裁剪并导出接缝给 A3 门禁）。

用法：
  1. 分析毛片，产出可编辑清单（plan.json + plan.md）：
     python scripts/roughcut.py analyze <毛片.mp4> --out <plan.json> [--asr existing_asr.json] [--min-pause 0.7] [--keep-pause 0.25]
  2. 人工检查 plan.md / plan.json（不想删的把 "delete": true 改成 false），执行裁剪：
     python scripts/roughcut.py apply <毛片.mp4> <plan.json> <clean.mp4> [--fps 30] [--marks-film <片子目录>]

设计思路借鉴 msaysay/ningdirector（MIT）的 retakes + roughcut 流程，按本项目规范独立重写并联动 video_pipeline.py 的 cuts 接缝覆盖门禁。
"""
import argparse
import difflib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

try:
    from local_bins import bin as tool
except ImportError:
    def tool(name): return name

PUNCT_RE = re.compile(r'[，。？！：；、,.?!:;…—“”"\'（）()\[\]【】\s]+')
FILLER_ONLY_RE = re.compile(
    r'^(?:嗯+|呃+|额+|啊+|哦+|噢+|哎+|诶+|那个+|就是说?|然后呢?|重来|重录|再来一遍|卡了|说错了|不对|等一下|算了)+$'
)
RETAKE_CUE_RE = re.compile(r'(?:重来|重录|再来一遍|说错了|卡壳了|不对不对|重新说)$')


def normalize_text(text: str) -> str:
    return PUNCT_RE.sub('', str(text or '')).strip().lower()


def common_prefix_len(a: str, b: str) -> int:
    n = min(len(a), len(b))
    i = 0
    while i < n and a[i] == b[i]:
        i += 1
    return i


def probe_duration_fps(video_path: Path):
    r = subprocess.run(
        [tool('ffprobe'), '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(video_path)],
        capture_output=True, text=True, check=True,
    )
    info = json.loads(r.stdout)
    dur = float(info.get('format', {}).get('duration', 0) or 0)
    fps = 30.0
    for s in info.get('streams', []):
        if s.get('codec_type') == 'video':
            rate = str(s.get('avg_frame_rate') or s.get('r_frame_rate') or '30/1')
            if '/' in rate:
                a, b = rate.split('/', 1)
                fps = float(a) / float(b) if float(b) else 30.0
            else:
                fps = float(rate)
            break
    return dur, round(fps, 3)


def run_asr(video_path: Path):
    import numpy as np
    from faster_whisper import WhisperModel
    model_name = os.environ.get('WHISPER_DIR') or os.environ.get('WHISPER_MODEL') or 'large-v3'
    try:
        model = WhisperModel(model_name, device='cuda', compute_type='float16')
    except Exception:
        model = WhisperModel(model_name, device='cpu', compute_type='int8', cpu_threads=max(1, (os.cpu_count() or 4) - 2))
    pcm = subprocess.run(
        [tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', str(video_path), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
        capture_output=True, check=True,
    ).stdout
    segs, _ = model.transcribe(
        np.frombuffer(pcm, np.float32),
        language='zh',
        word_timestamps=True,
        beam_size=6,
        condition_on_previous_text=False,
        initial_prompt='以下是普通话的口播句子。',
    )
    out = []
    for s in segs:
        words = [[w.word, round(float(w.start), 3), round(float(w.end), 3), round(float(w.probability), 3)] for w in (s.words or [])]
        out.append({'start': round(float(s.start), 3), 'end': round(float(s.end), 3), 'text': s.text.strip(), 'words': words})
    return out


def split_asr_units(segments, split_pause=0.45):
    """把 ASR 段落按词间较长停顿细分成独立语块，便于精确抓出句中卡壳和重说。"""
    units = []
    for seg in segments:
        words = seg.get('words') or []
        if not words:
            txt = str(seg.get('text', '')).strip()
            if txt:
                units.append({'start': float(seg['start']), 'end': float(seg['end']), 'text': txt})
            continue
        cur_words = [words[0]]
        for w in words[1:]:
            gap = float(w[1]) - float(cur_words[-1][2])
            if gap >= split_pause:
                txt = ''.join(str(x[0]) for x in cur_words).strip()
                if txt:
                    units.append({'start': float(cur_words[0][1]), 'end': float(cur_words[-1][2]), 'text': txt})
                cur_words = [w]
            else:
                cur_words.append(w)
        txt = ''.join(str(x[0]) for x in cur_words).strip()
        if txt:
            units.append({'start': float(cur_words[0][1]), 'end': float(cur_words[-1][2]), 'text': txt})
    units.sort(key=lambda u: (u['start'], u['end']))
    return units


def analyze_segments(segments, duration=None, min_pause=0.7, keep_pause=0.25, pad=0.06, min_prefix=3, sim_threshold=0.58):
    """分析 ASR 语块，识别：
    1) filler：纯语气废词/口误指令；
    2) retake：与紧随其后的语块高度重复或同开头重说（保留后一次，建议删前一次）；
    3) pause：超过 min_pause 的冷场空隙（保留 keep_pause 自然气口）。
    返回结构化 plan 字典（所有删除项默认 delete=True，可人工改成 False 取消删除）。
    """
    units = split_asr_units(segments, split_pause=max(0.35, min(0.55, min_pause * 0.7)))
    if duration is None:
        duration = max((u['end'] for u in units), default=0.0)
    duration = float(duration)

    items = []
    norms = [normalize_text(u['text']) for u in units]

    for i, u in enumerate(units):
        norm = norms[i]
        kind = 'keep'
        delete = False
        reason = '保留'

        if not norm or FILLER_ONLY_RE.match(norm):
            kind = 'filler'
            delete = True
            reason = '语气词或纯口误词'
        elif RETAKE_CUE_RE.search(norm):
            kind = 'retake'
            delete = True
            reason = '含重录提示语（如重来/说错了）'
        else:
            # 向后看最多 2 个非废词单元，判断本句是不是被重说了
            checked = 0
            for j in range(i + 1, min(len(units), i + 4)):
                nxt = norms[j]
                if not nxt or FILLER_ONLY_RE.match(nxt):
                    continue
                checked += 1
                pref = common_prefix_len(norm, nxt)
                ratio = difflib.SequenceMatcher(None, norm, nxt).ratio()
                # 条件 A：完全包含/高相似重念；条件 B：开头连续 >=min_prefix 字相同且本句较短（典型说一半卡壳重来）
                if ratio >= sim_threshold:
                    kind = 'retake'
                    delete = True
                    reason = f'疑似重录（与后句相似度 {ratio:.0%}，保留后句「{units[j]["text"][:16]}」）'
                    break
                if pref >= min_prefix and len(norm) <= len(nxt) + 2 and (pref / max(1, len(norm)) >= 0.45):
                    kind = 'retake'
                    delete = True
                    reason = f'疑似卡壳重念（前 {pref} 字重复，保留后句「{units[j]["text"][:16]}」）'
                    break
                if checked >= 2:
                    break

        items.append({
            'index': len(items) + 1,
            'kind': kind,
            'start': round(max(0.0, u['start']), 3),
            'end': round(min(duration, u['end']), 3),
            'text': u['text'],
            'delete': delete,
            'reason': reason,
        })

    # 计算长停顿冷场（只统计相邻保留区间或首尾的静音空隙）
    pauses = []
    if units and units[0]['start'] > min_pause:
        cut_end = round(max(0.0, units[0]['start'] - keep_pause), 3)
        if cut_end > 0.1:
            pauses.append({
                'index': len(pauses) + 1,
                'kind': 'pause',
                'start': 0.0,
                'end': cut_end,
                'gap': round(units[0]['start'], 3),
                'delete': True,
                'reason': f'片头冷场 {units[0]["start"]:.2f}s（保留 {keep_pause:.2f}s 气口）',
            })
    for i in range(len(units) - 1):
        a, b = units[i]['end'], units[i + 1]['start']
        gap = b - a
        if gap >= min_pause:
            cut_a = round(a + keep_pause / 2.0, 3)
            cut_b = round(b - keep_pause / 2.0, 3)
            if cut_b - cut_a > 0.08:
                pauses.append({
                    'index': len(pauses) + 1,
                    'kind': 'pause',
                    'start': cut_a,
                    'end': cut_b,
                    'gap': round(gap, 3),
                    'delete': True,
                    'reason': f'句间冷场 {gap:.2f}s（压缩至 {keep_pause:.2f}s）',
                })
    if units and (duration - units[-1]['end']) > min_pause:
        cut_start = round(min(duration, units[-1]['end'] + keep_pause), 3)
        if duration - cut_start > 0.1:
            pauses.append({
                'index': len(pauses) + 1,
                'kind': 'pause',
                'start': cut_start,
                'end': round(duration, 3),
                'gap': round(duration - units[-1]['end'], 3),
                'delete': True,
                'reason': f'片尾冷场 {duration - units[-1]["end"]:.2f}s（保留 {keep_pause:.2f}s）',
            })

    plan = {
        'duration': round(duration, 3),
        'min_pause': min_pause,
        'keep_pause': keep_pause,
        'pad': pad,
        'items': items,
        'pauses': pauses,
    }
    plan['summary'] = summarize_plan(plan)
    return plan


def build_keep_ranges(plan):
    """由 plan（含用户编辑后的 delete 标志）算出最终保留区间列表及裁剪后的 jump-cut 时间点。"""
    duration = float(plan['duration'])
    pad = float(plan.get('pad', 0.06))
    removes = []
    for x in plan.get('items', []):
        if x.get('delete'):
            removes.append((max(0.0, float(x['start']) - pad), min(duration, float(x['end']) + pad)))
    for x in plan.get('pauses', []):
        if x.get('delete'):
            removes.append((max(0.0, float(x['start'])), min(duration, float(x['end']))))
    removes.sort()
    merged = []
    for a, b in removes:
        if b <= a + 0.02:
            continue
        if merged and a <= merged[-1][1] + 0.05:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))

    keeps = []
    cur = 0.0
    for a, b in merged:
        if a - cur > 0.05:
            keeps.append({'start': round(cur, 3), 'end': round(a, 3)})
        cur = max(cur, b)
    if duration - cur > 0.05:
        keeps.append({'start': round(cur, 3), 'end': round(duration, 3)})

    # 算新时间轴上的 jump-cut 接缝（两段拼接处）
    jump_cuts = []
    acc = 0.0
    for idx, k in enumerate(keeps):
        seg_len = k['end'] - k['start']
        if idx > 0:
            jump_cuts.append({
                'at': round(acc, 3),
                'src_gap': [keeps[idx - 1]['end'], k['start']],
                'origin': 'roughcut-jump-cut',
            })
        acc += seg_len
    return keeps, jump_cuts, round(acc, 3)


def summarize_plan(plan):
    keeps, cuts, new_dur = build_keep_ranges(plan)
    n_retake = sum(1 for x in plan.get('items', []) if x.get('delete') and x.get('kind') == 'retake')
    n_filler = sum(1 for x in plan.get('items', []) if x.get('delete') and x.get('kind') == 'filler')
    n_pause = sum(1 for x in plan.get('pauses', []) if x.get('delete'))
    saved = round(max(0.0, float(plan['duration']) - new_dur), 2)
    return {
        'original_duration': round(float(plan['duration']), 2),
        'clean_duration': round(new_dur, 2),
        'saved_seconds': saved,
        'retakes': n_retake,
        'fillers': n_filler,
        'pauses': n_pause,
        'keep_segments': len(keeps),
        'jump_cuts': len(cuts),
    }


def render_plan_markdown(plan) -> str:
    s = summarize_plan(plan)
    lines = [
        '# 口播毛片粗剪确认清单',
        '',
        f'- 原片时长：**{s["original_duration"]:.2f}s** → 粗剪后：**{s["clean_duration"]:.2f}s**（共省下 **{s["saved_seconds"]:.2f}s**）',
        f'- 待删项：重录 NG **{s["retakes"]}** 处 · 口误废词 **{s["fillers"]}** 处 · 长冷场 **{s["pauses"]}** 处 · 产生跳切接缝 **{s["jump_cuts"]}** 处',
        '- 如某条不想删，打开对应 `plan.json` 把该条的 `"delete": true` 改为 `false`，再执行 `apply`。',
        '',
        '## 1. 语音分段（重录 / 口误）',
        '',
        '| # | 时间 | 处理 | 分类 | 识别文本 | 原因 |',
        '|---|---|---|---|---|---|',
    ]
    for it in plan.get('items', []):
        act = '删除' if it.get('delete') else '保留'
        lines.append(f'| {it["index"]} | {it["start"]:.2f}–{it["end"]:.2f}s | {act} | {it["kind"]} | {it["text"]} | {it["reason"]} |')
    lines.extend(['', '## 2. 长停顿冷场', '', '| # | 删去区间 | 原停顿 | 处理 | 说明 |', '|---|---|---|---|---|'])
    for p in plan.get('pauses', []):
        act = '压缩' if p.get('delete') else '保留'
        lines.append(f'| {p["index"]} | {p["start"]:.2f}–{p["end"]:.2f}s | {p["gap"]:.2f}s | {act} | {p["reason"]} |')
    return '\n'.join(lines) + '\n'


def apply_roughcut(video_path: Path, plan: dict, out_video: Path, fps=None, marks_film: Path = None):
    keeps, jump_cuts, clean_dur = build_keep_ranges(plan)
    if not keeps:
        raise ValueError('粗剪后没有保留任何片段，请检查 plan.json 中的 delete 设置')
    if out_video.resolve() == video_path.resolve():
        raise ValueError('输出视频不能覆盖原片')
    out_video.parent.mkdir(parents=True, exist_ok=True)
    if fps is None:
        _, fps = probe_duration_fps(video_path)

    # 用 filter_complex 精确 trim + atrim + concat，恒定帧率避免跳帧与音画漂移
    parts = []
    inputs = []
    for i, k in enumerate(keeps):
        a, b = k['start'], k['end']
        parts.append(f'[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS[v{i}]')
        parts.append(f'[0:a]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS[a{i}]')
        inputs.append(f'[v{i}][a{i}]')
    parts.append(f'{"".join(inputs)}concat=n={len(keeps)}:v=1:a=1[vout][aout]')
    fc = ';'.join(parts)

    cmd = [
        tool('ffmpeg'), '-nostdin', '-v', 'error', '-y',
        '-i', str(video_path),
        '-filter_complex', fc,
        '-map', '[vout]', '-map', '[aout]',
        '-r', str(fps), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        str(out_video),
    ]
    subprocess.run(cmd, check=True)

    marks_payload = {
        'source': str(video_path),
        'output': str(out_video),
        'clean_duration': clean_dur,
        'keeps': keeps,
        'jump_cuts': jump_cuts,
    }
    marks_path = out_video.with_suffix('.marks.json')
    marks_path.write_text(json.dumps(marks_payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    synced = 0
    if marks_film is not None:
        synced = sync_jump_cuts_to_production(Path(marks_film), jump_cuts)
    return {'output': str(out_video), 'marks': str(marks_path), 'clean_duration': clean_dur, 'jump_cuts': jump_cuts, 'synced_to_production': synced}


def sync_jump_cuts_to_production(film_dir: Path, jump_cuts: list) -> int:
    """将粗剪产生的跳切接缝写入 <film>/production.json 的 cuts，供 A3 接缝覆盖门禁自动拦截穿帮。"""
    film_dir = Path(film_dir)
    pp = film_dir / 'production.json'
    data = json.loads(pp.read_text(encoding='utf-8-sig')) if pp.exists() else {'cuts': [], 'overlays': []}
    cuts = data.setdefault('cuts', [])
    added = 0
    for jc in jump_cuts:
        t = round(float(jc['at']), 3)
        if not any(abs(float(c.get('from', c.get('time', -9))) - t) < 0.05 and abs(float(c.get('to', c.get('time', -9))) - t) < 0.05 for c in cuts):
            cuts.append({'from': t, 'to': t, 'origin': 'roughcut-jump-cut'})
            added += 1
    pp.parent.mkdir(parents=True, exist_ok=True)
    pp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return added


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='口播毛片去口误/重录/冷场粗剪工具')
    sub = p.add_subparsers(dest='cmd', required=True)

    pa = sub.add_parser('analyze', help='分析口播毛片并生成可编辑粗剪清单')
    pa.add_argument('video', help='口播毛片路径（传 --asr 时可传虚拟路径或原片）')
    pa.add_argument('--out', required=True, help='输出 plan.json 路径（同目录自动生成 .md 清单）')
    pa.add_argument('--asr', help='已有的 ASR JSON（与 host_timeline.py 同格式），跳过重复识别')
    pa.add_argument('--duration', type=float, help='手动指定原片总时长（无视频文件纯测 ASR 时用）')
    pa.add_argument('--min-pause', type=float, default=0.7, help='超过多少秒算冷场（默认 0.7）')
    pa.add_argument('--keep-pause', type=float, default=0.25, help='冷场压缩后保留多少秒自然气口（默认 0.25）')

    pp = sub.add_parser('apply', help='按确认后的 plan.json 精确裁剪视频并导出接缝')
    pp.add_argument('video', help='原始口播视频路径')
    pp.add_argument('plan', help='确认后的 plan.json 路径')
    pp.add_argument('output', help='粗剪后的输出视频路径')
    pp.add_argument('--fps', type=float, help='输出帧率（默认沿用原片帧率）')
    pp.add_argument('--marks-film', help='片子目录：自动将跳切接缝写入其 production.json 的 cuts')

    args = p.parse_args()
    if args.cmd == 'analyze':
        vpath = Path(args.video)
        segs = json.loads(Path(args.asr).read_text(encoding='utf-8-sig')) if args.asr else run_asr(vpath)
        dur = args.duration
        if dur is None and vpath.is_file():
            dur, _ = probe_duration_fps(vpath)
        plan = analyze_segments(segs, duration=dur, min_pause=args.min_pause, keep_pause=args.keep_pause)
        out_json = Path(args.out)
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        out_md = out_json.with_suffix('.md')
        out_md.write_text(render_plan_markdown(plan), encoding='utf-8')
        s = plan['summary']
        print(f'分析完成：{s["original_duration"]:.2f}s → {s["clean_duration"]:.2f}s（省 {s["saved_seconds"]:.2f}s；NG {s["retakes"]} / 废词 {s["fillers"]} / 冷场 {s["pauses"]} / 接缝 {s["jump_cuts"]}）')
        print('清单：', out_md)
        print('配置：', out_json)
    elif args.cmd == 'apply':
        plan = json.loads(Path(args.plan).read_text(encoding='utf-8-sig'))
        res = apply_roughcut(Path(args.video), plan, Path(args.output), fps=args.fps, marks_film=Path(args.marks_film) if args.marks_film else None)
        print(f'粗剪完成：{res["output"]}（时长 {res["clean_duration"]:.2f}s，跳切接缝 {len(res["jump_cuts"])} 处）')
        print('接缝记录：', res['marks'])
        if args.marks_film:
            print(f'已同步 +{res["synced_to_production"]} 条接缝进 {args.marks_film}/production.json')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError, json.JSONDecodeError) as e:
        print(f'错误：{e}', file=sys.stderr)
        sys.exit(2)

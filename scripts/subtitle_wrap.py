#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""字幕语义断句工具（≤12–13 字短行、不拆数字/英文词组、按语义边界换行、去行末多余标点）。

用法：
  python scripts/subtitle_wrap.py preview <script.json 或 timeline.json> [--max 13]
  python scripts/subtitle_wrap.py apply <timeline.json> [--max 13] [--out timeline.json]

思路借鉴 msaysay/ningdirector（MIT）align 语义断句规范，按本项目字符级时间线格式独立实现。
"""
import argparse
import json
import re
import sys
from pathlib import Path

# 原子 token：货币/正负数字+中文或英文单位、英文词/缩写、带小数点/冒号/斜杠的数字、单个汉字或标点
TOKEN_RE = re.compile(
    r'[+\-−]?[$€¥£₩]?\d+(?:[,.:/]\d+)*(?:\s*(?:万亿|千亿|百亿|十亿|亿元|万元|亿|万|千|%|％|倍|年|月|日|天|秒|个|家|元|美元|美金|K|M|B|T))?'
    r'|[A-Za-z][A-Za-z0-9_.+-]*(?:\s+[A-Za-z0-9_.+-]+)?'
    r'|.'
)
CLAUSE_SPLIT_RE = re.compile(r'(?<=[，。？！：；、,.?!:;—])')
STRIP_END_PUNCT_RE = re.compile(r'[，。：；、,.:;—\s]+$')
STRIP_ALL_END_PUNCT_RE = re.compile(r'[，。？！：；、,.?!:;—\s]+$')

# 在这些连接词之前断行更符合中文听感
BREAK_BEFORE = (
    '但是', '不过', '然而', '因为', '所以', '而且', '并且', '如果', '要是', '其实',
    '结果', '于是', '同时', '反而', '甚至', '只是', '也就是说', '换句话说', '意味着',
    '比如', '例如', '相比', '而不是', '而是', '不是', '还有', '然后', '最后', '关键是',
)
# 在这些助词/介词之后断行较自然
BREAK_AFTER = ('的', '了', '着', '过', '呢', '吧', '吗', '啊', '里', '上', '中', '后', '前', '时', '和', '与', '或')


def visual_width(text: str) -> float:
    """估算视觉字宽：中文/全角记 1.0，英文/数字/半角记 0.55。"""
    w = 0.0
    for ch in str(text or ''):
        if '\u3000' <= ch <= '\u9fff' or '\uff00' <= ch <= '\uffef':
            w += 1.0
        elif ch.isspace():
            w += 0.3
        else:
            w += 0.55
    return w


def tokenize_atomic(text: str) -> list:
    return [m.group(0) for m in TOKEN_RE.finditer(str(text or '')) if m.group(0)]


def split_long_clause(clause: str, max_len: float) -> list:
    """将超出 max_len 的无标点长分句按语义边界均衡拆开，不劈开数字/英文原子 token，避免留 1–2 字孤字。"""
    tokens = tokenize_atomic(clause)
    if visual_width(clause) <= max_len or len(tokens) <= 1:
        return [clause]

    # 递归/迭代寻找最优切分点
    res = []
    cur_tokens = tokens
    while visual_width(''.join(cur_tokens)) > max_len and len(cur_tokens) > 1:
        total_w = visual_width(''.join(cur_tokens))
        # 目标切分宽：如果剩两行以内就尽量对半均分，否则靠近 max_len * 0.85
        target_w = total_w / 2.0 if total_w <= max_len * 1.85 else max_len * 0.88

        best_idx = None
        best_score = -1e9
        acc_w = 0.0
        prefix = ''
        full_str = ''.join(cur_tokens)

        for idx in range(1, len(cur_tokens)):
            tok = cur_tokens[idx - 1]
            acc_w += visual_width(tok)
            prefix += tok
            rem_w = total_w - acc_w
            if acc_w > max_len + 0.05:
                break
            if acc_w < 2.0:
                continue

            # 基础分：离 target_w 越近越好
            score = -abs(acc_w - target_w) * 1.4
            # 防止尾巴只剩 1–2 个孤字
            if rem_w < 2.2:
                score -= 6.0
            # 语义边界加分
            rest = full_str[len(prefix):]
            if any(rest.startswith(kw) for kw in BREAK_BEFORE):
                score += 4.5
            if prefix.endswith(BREAK_AFTER):
                score += 2.2
            # 标点后紧接切分
            if tok in '，。？！：；、,.?!:;— ':
                score += 5.0

            if score > best_score:
                best_score = score
                best_idx = idx

        if best_idx is None:
            # 兜底：切在第一个超限之前的 token（至少 1 个 token）
            acc_w = 0.0
            best_idx = 1
            for idx in range(1, len(cur_tokens)):
                acc_w += visual_width(cur_tokens[idx - 1])
                if acc_w > max_len:
                    break
                best_idx = idx

        res.append(''.join(cur_tokens[:best_idx]))
        cur_tokens = cur_tokens[best_idx:]

    if cur_tokens:
        res.append(''.join(cur_tokens))
    return res


def wrap_subtitle(text: str, max_len: float = 13.0, strip_all_punct: bool = False) -> list:
    """将一句口播切分为多条短字幕，返回列表（每项带原始字符起止下标 [start_idx, end_idx] 和干净展示文本）。"""
    raw = str(text or '')
    if not raw.strip():
        return []
    clauses = [c for c in CLAUSE_SPLIT_RE.split(raw) if c]

    # 先按标点子句合并到不超过 max_len 的块
    raw_chunks = []
    cur = ''
    for cl in clauses:
        if visual_width(cl) > max_len:
            if cur:
                raw_chunks.append(cur)
                cur = ''
            raw_chunks.extend(split_long_clause(cl, max_len))
        elif cur and visual_width(cur + cl) > max_len:
            raw_chunks.append(cur)
            cur = cl
        else:
            cur += cl
    if cur:
        raw_chunks.append(cur)

    # 合并尾部的极短孤块（如果前一块并入后不超 max_len + 1.5）
    if len(raw_chunks) >= 2 and visual_width(raw_chunks[-1].strip('，。？！：；、 ')) <= 2.0:
        if visual_width(raw_chunks[-2] + raw_chunks[-1]) <= max_len + 1.5:
            raw_chunks[-2] = raw_chunks[-2] + raw_chunks[-1]
            raw_chunks.pop()

    out = []
    pos = 0
    strip_re = STRIP_ALL_END_PUNCT_RE if strip_all_punct else STRIP_END_PUNCT_RE
    for ch in raw_chunks:
        end = pos + len(ch)
        clean = strip_re.sub('', ch).lstrip()
        if clean:
            out.append({'text': clean, 'raw': ch, 'char_start': pos, 'char_end': end, 'width': round(visual_width(clean), 2)})
        pos = end
    return out


def apply_to_timeline(timeline: dict, max_len: float = 13.0, strip_all_punct: bool = False) -> dict:
    """为 timeline.json 的每个 beat 预生成带精确时刻的 sub_chunks（film_base.js 会优先使用）。"""
    for beat in timeline.get('beats', []):
        chunks = wrap_subtitle(beat.get('text', ''), max_len=max_len, strip_all_punct=strip_all_punct)
        chars = beat.get('chars') or []
        enriched = []
        for ck in chunks:
            idx = ck['char_start']
            t = chars[idx][1] if idx < len(chars) and chars[idx][1] is not None else beat.get('start', 0)
            enriched.append({'text': ck['text'], 'at': round(float(t), 3), 'char_start': ck['char_start'], 'char_end': ck['char_end']})
        beat['sub_chunks'] = enriched
    return timeline


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='字幕语义断句工具')
    sub = p.add_subparsers(dest='cmd', required=True)

    p1 = sub.add_parser('preview', help='预览 script.json 或 timeline.json 的语义断句结果')
    p1.add_argument('path')
    p1.add_argument('--max', type=float, default=13.0, help='单行最大视觉字宽（竖屏推荐 12–13，横屏 15–16）')
    p1.add_argument('--no-punct', action='store_true', help='去掉全部行末标点（含问号感叹号）')

    p2 = sub.add_parser('apply', help='将语义断句结果写入 timeline.json 的 sub_chunks')
    p2.add_argument('timeline')
    p2.add_argument('--max', type=float, default=13.0)
    p2.add_argument('--no-punct', action='store_true')
    p2.add_argument('--out', help='输出路径（默认原地更新）')

    args = p.parse_args()
    if args.cmd == 'preview':
        data = json.loads(Path(args.path).read_text(encoding='utf-8-sig'))
        rows = data.get('beats') or data.get('lines') or []
        for r in rows:
            chunks = wrap_subtitle(r.get('text', ''), max_len=args.max, strip_all_punct=args.no_punct)
            joined = '  /  '.join(f'{c["text"]}({c["width"]:g})' for c in chunks)
            print(f'{str(r.get("id", "")):5s} {joined}')
    elif args.cmd == 'apply':
        tp = Path(args.timeline)
        data = json.loads(tp.read_text(encoding='utf-8-sig'))
        apply_to_timeline(data, max_len=args.max, strip_all_punct=args.no_punct)
        out = Path(args.out) if args.out else tp
        out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'已写入语义断句 sub_chunks（{len(data.get("beats", []))} 句，max={args.max:g}）→ {out}')
    return 0


if __name__ == '__main__':
    sys.exit(main())

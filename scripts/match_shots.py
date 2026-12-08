#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""规则驱动的“文案 → 导演表初稿”预匹配器（17+ 类台词信号 → 精准 @句id:词 锚点 + 横/竖屏场景 + 主持人位置 + 音效卡点）。

用法：
  python scripts/match_shots.py <script.json> [--timeline timeline.json] [--out director_draft.md] [--json match_plan.json] [--vertical] [--host]

思路借鉴 msaysay/ningdirector（MIT）motion-match 与本仓库 references/shot-grammar.md（12 句型 + 42 场景触发），独立重写。
产出物为“带待审标记的初稿”，供 AI 与人工快速微调，减少长片漏镜和弱模型乱排镜头。
"""
import argparse
import json
import re
import sys
from pathlib import Path

NUM_RE = re.compile(r'[$€¥£₩]?\d[\d,]*(?:\.\d+)?\s*(?:万亿|千亿|百亿|十亿|亿元|万元|亿|万|千|%|％|倍|美元|美金|元)?')
YEAR_RE = re.compile(r'(?:19|20)\d{2}\s*年?')
CN_NUM_RE = re.compile(r'[一二两三四五六七八九十百千万亿]{2,}')

# 按优先级排列的规则：(signal_id, label, regex, scene_h, scene_v, host_mode, material_tier, sfx)
RULES = [
    ('chapter', '章节切换', re.compile(r'(第[一二三四五六七八九十\d]+[章条节步个]|先说第|接下来看|最后说)'), 'agenda', 'vp-chapter', '不在(章节卡)', '结构卡', 'whoosh'),
    ('evidence_doc', '原文/公告证据', re.compile(r'(财报|公告|公报|原文|报道|条款|文件|白皮书|声明|研报|起诉书|写着|披露)'), 'article', 'vp-paper', '圆窗(pip)', '新闻/文件原文截图', 'tick'),
    ('quote_person', '当事人原话', re.compile(r'(原话|亲口说|公开表示|发文称|宣称|放话|警告称|接受采访时说)'), 'quote', 'vp-quote', '圆窗(pip)', '当事人原声/引语卡', 'bgm_duck'),
    ('causal_chain', '多步因果链', re.compile(r'(因为.*(?:导致|所以|就会)|就会.*导致|一步步|连锁反应|传导到)'), 'chain', 'vp-chain', '竖窗(window)', '因果链图形', 'tick'),
    ('change_jump', '倍数/剧烈变化', re.compile(r'(从.{1,10}(?:涨到|跌到|降到|升到|飙到|变成)|翻了?\d*倍|翻倍|腰斩|暴跌|暴涨|飙升|暴增|骤降)'), 'change', 'vp-number', '挂墙/换世界', '变化数字+实拍', 'impact'),
    ('equation_calc', '算账/测算公式', re.compile(r'(算一笔账|摊到每天|平均每|相当于每|等于|测算|公式|加起来|一共砸了|总计)'), 'equation', 'vp-number', '挂墙/图形', '算式/图形', 'impact'),
    ('ranking_top', '排名/榜单', re.compile(r'(排第[一二三四五六七八九十\d]|榜首|前[三五十大]|第一名|甩开|反超|排名)'), 'ranking', 'vp-rank', '圆窗(pip)', '排行条形图', 'tick'),
    ('share_pct', '占比/份额', re.compile(r'(占比|份额|市场份额|占了|超过一半|每\s*100|百分之|成以上)'), 'share', 'vp-share', '圆窗(pip)', '占比/点阵图', 'tick'),
    ('money_flow', '资金流/股权关系', re.compile(r'(持股|投资了|注资|流向|供应链|上下游|收购|并购|入股|母公司|子公司)'), 'network', 'vp-chain', '竖窗(window)', '关系网络+公司Logo', 'whoosh'),
    ('compare_vs', '对比/反差', re.compile(r'(相比|对比|比起|高于|低于|而不是|一面是|一边是|差距|对手|碾压|反观)'), 'compare', 'vp-versus', '竖窗(window)', '左右对比+真图/Logo', 'whoosh'),
    ('geo_map', '地理/国家/航线', re.compile(r'(产地|航线|运往|出口到|全球分布|美国.*中国|欧洲|中东|东南亚|海峡|工厂建在)'), 'map', 'vp-photo', '圆窗(pip)', '地图/航线+实拍', 'whoosh'),
    ('timeline_hist', '时间线/历程', re.compile(r'((?:19|20)\d{2}\s*年.*(?:19|20)\d{2}\s*年|过去[几三五十年]+|从\s*(?:19|20)\d{2}\s*年开始|一路走来|时间线)'), 'timeline', 'vp-timeline', '圆窗(pip)', '时间线+历史真图', 'tick'),
    ('term_def', '术语/概念解释', re.compile(r'(叫做|号称|被称作|史称|也叫|这叫|简称|说白了就是|本质上是)'), 'statement', 'vp-words', '换世界(swap)', '术语核心词卡', 'riser'),
    ('myth_turn', '反转/反常识', re.compile(r'(你以为|很多人以为|但其实|真相是|恰恰相反|结果呢|没想到|问题出在|误区)'), 'bubble', 'vp-reject', '换世界(swap)', '反常识卡/口播重拍', 'impact'),
    ('question', '设问/抛出问题', re.compile(r'(为什么|凭什么|怎么回事|到底.*吗|怎么办|这谁受得了|[？?]$)'), 'host', 'vp-ask', '房间推近(zoom)', '口播近景/大问号', 'riser'),
    ('scene_story', '具体案例/现场', re.compile(r'(你看|比如|举个例子|当时|有一次|发布会|现场|视频里|镜头里|车间|工厂)'), 'footage', 'vp-photo', '圆窗(pip)', '真实实拍/官方画面', 'whoosh'),
    ('conclusion', '阶段总结/金句', re.compile(r'(所以说|总之|归根结底|记住这句话|核心就一句|说到底|结论很明确)'), 'statement', 'vp-verdict', '房间全景/大字', '金句总结卡', 'impact'),
]


def extract_trigger_word(text: str, match: re.Match = None) -> str:
    """挑出最适合挂 `@句id:词` 锚点的短词（优先数字或正则命中词的前几个字）。"""
    m_num = NUM_RE.search(text)
    if m_num:
        return m_num.group(0).strip()
    if match:
        tok = match.group(0).strip()
        # 截到合理短词，保证在原文里原样存在
        if len(tok) <= 6:
            return tok
        return tok[:4]
    # 兜底取句子前 2-4 个非标点字
    clean = re.sub(r'^[，。？！：；、\s]+', '', text)
    return clean[:3] if len(clean) >= 3 else clean


def match_line(line: dict, idx: int, total: int, beat_map: dict, vertical: bool = False, has_host: bool = False) -> dict:
    lid = str(line.get('id') or f'b{idx + 1:02d}')
    text = str(line.get('text') or '').strip()
    beat = beat_map.get(lid)
    t0 = round(float(beat['start']), 2) if beat else None
    t1 = round(float(beat['end']), 2) if beat else None

    nums = NUM_RE.findall(text)
    years = YEAR_RE.findall(text)

    signal = 'narrative'
    label = '常规推进'
    scene_h, scene_v = ('host' if has_host else 'footage'), ('vp-words' if has_host else 'vp-photo')
    host_mode = '房间全景' if has_host else '无主持人'
    tier = '口播/实拍空镜'
    sfx = 'none'
    trigger = ''

    # 1. 片头前两句优先钩子
    if idx == 0:
        signal, label = 'hook_open', '开场钩子'
        scene_h = 'host' if has_host else 'flash'
        scene_v = 'vp-words' if has_host else 'vp-ask'
        host_mode = '房间近景开口' if has_host else '无主持人'
        tier = '强反差真画面/口播钩子'
        sfx = 'impact'
        trigger = extract_trigger_word(text)
    else:
        matched = False
        for sig, lbl, rx, sh, sv, hm, tr, fx in RULES:
            m = rx.search(text)
            if m:
                signal, label, scene_h, scene_v, tier, sfx = sig, lbl, sh, sv, tr, fx
                host_mode = hm if has_host else '无主持人'
                trigger = extract_trigger_word(text, m)
                matched = True
                break
        if not matched:
            if len(nums) >= 2 or (len(years) >= 2 and nums) or re.search(r'(走势|逐年|几年|曲线|日线|收盘)', text):
                signal, label = 'multi_num_trend', '多数据/走势'
                scene_h, scene_v = ('line' if re.search(r'(走势|日线|收盘|曲线)', text) else 'chart'), ('vp-line' if re.search(r'(走势|日线|收盘|曲线)', text) else 'vp-bars')
                host_mode = '圆窗(pip)' if has_host else '无主持人'
                tier = '数据图表（需核账本）'
                sfx = 'tick'
                trigger = nums[0].strip() if nums else extract_trigger_word(text)
            elif nums or CN_NUM_RE.search(text):
                signal, label = 'single_num', '关键大数字'
                scene_h, scene_v = 'number', 'vp-number'
                host_mode = '挂墙/换世界' if has_host else '无主持人'
                tier = '大数字+背景真图'
                sfx = 'impact'
                trigger = nums[0].strip() if nums else CN_NUM_RE.search(text).group(0)
            elif len(re.findall(r'[、，,]', text)) >= 2 and len(text) <= 28:
                signal, label = 'enum_list', '并列要点'
                scene_h, scene_v = 'stats', 'vp-list'
                host_mode = '挂墙/竖窗' if has_host else '无主持人'
                tier = '要点卡片'
                sfx = 'tick'
                trigger = extract_trigger_word(text)
            else:
                trigger = extract_trigger_word(text)

    # 原声插段提示
    has_bite = bool(line.get('bite'))
    if has_bite:
        sfx = 'bgm_duck'

    anchor = f'@{lid}:{trigger}' if trigger and trigger in text else f'@{lid}'
    chosen_scene = scene_v if vertical else scene_h

    return {
        'shot_no': idx + 1,
        'id': lid,
        'start': t0,
        'end': t1,
        'duration': round(t1 - t0, 2) if (t0 is not None and t1 is not None) else None,
        'spoken': text,
        'signal': signal,
        'signal_label': label,
        'anchor': anchor,
        'scene': chosen_scene,
        'scene_h': scene_h,
        'scene_v': scene_v,
        'host_mode': host_mode,
        'material_tier': tier,
        'sfx': sfx,
        'has_bite': has_bite,
        'needs_review': True,
        'note': '',
    }


def match_script(script: dict, timeline: dict = None, vertical: bool = False, has_host: bool = False, wide_show: bool = False) -> dict:
    lines = script.get('lines', [])
    beat_map = {str(b['id']): b for b in (timeline or {}).get('beats', [])}
    rows = [match_line(l, i, len(lines), beat_map, vertical=vertical, has_host=has_host) for i, l in enumerate(lines)]

    # 横屏栏目长片模式（--wide-show）：自动映射为子祺见微式顶部章节条长片套组
    if wide_show and not vertical:
        wide_map = {
            'chapter': 'widebanner',
            'scene_story': 'wideframe',
            'share_pct': 'widedata',
            'single_num': 'widedata',
            'compare_vs': 'widecard',
            'evidence_doc': 'widecard',
            'narrative': 'wideside',
            'question': 'wideside',
        }
        for r in rows:
            if r['signal'] in wide_map:
                r['scene'] = wide_map[r['signal']]
                r['scene_h'] = r['scene']

    # 竖屏口播二代挂件提示（vertical + has_host）
    if vertical and has_host:
        v2_map = {
            'compare_vs': 'vheadside',
            'enum_list': 'vchest',
            'share_pct': 'vbandstat',
            'scene_story': 'vband',
        }
        for r in rows:
            if r['signal'] in v2_map:
                r['note'] = (r['note'] + '；' if r['note'] else '') + f'口播二代推荐 `{v2_map[r["signal"]]}`'

    # 长片 40% / 80% 留人钩子检查点标注
    n = len(rows)
    if n >= 10:
        idx40 = max(1, int(round(n * 0.4)))
        idx80 = min(n - 1, int(round(n * 0.8)))
        for idx_mark, tag in ((idx40, '【40%留人点】建议放反常识转折或翻背面账本'), (idx80, '【80%留人点】建议给可落地结论或反方边界检验')):
            rows[idx_mark]['note'] = (rows[idx_mark]['note'] + '；' if rows[idx_mark]['note'] else '') + tag

    # 后处理防呆：检测连续 3 镜同场景，给出合并或换实拍提醒
    for i in range(2, len(rows)):
        if rows[i]['scene'] == rows[i - 1]['scene'] == rows[i - 2]['scene']:
            rows[i]['note'] = (rows[i]['note'] + '；' if rows[i]['note'] else '') + f'连续 3 镜都是 {rows[i]["scene"]}：建议合并成一镜多 step，或中间插一段实拍/口播换节奏'

    # 统计分布
    counts = {}
    for r in rows:
        counts[r['scene']] = counts.get(r['scene'], 0) + 1

    return {
        'mode': 'vertical' if vertical else ('wide_show' if wide_show else 'horizontal'),
        'has_host': has_host,
        'wide_show': wide_show,
        'total_lines': len(rows),
        'scene_counts': counts,
        'shots': rows,
    }


def render_director_markdown(plan: dict) -> str:
    mode_zh = '竖屏 9:16（vpro）' if plan['mode'] == 'vertical' else '横屏 16:9（kit）'
    host_zh = '真人口播模式' if plan['has_host'] else '无人动效包装模式'
    lines = [
        '# 导演表初稿（规则预匹配 · 待人工/AI 复核）',
        '',
        f'- 模式：**{mode_zh}** · **{host_zh}** · 共 **{plan["total_lines"]}** 句',
        '- 场景分布：' + ' · '.join(f'`{k}`×{v}' for k, v in sorted(plan['scene_counts'].items(), key=lambda kv: -kv[1])),
        '- 使用提示：核对每一镜的 `says`（观众多懂了什么）和真素材出处；合并相邻同主题短句，避免逐句碎切。',
        '',
        '| 镜 | 句ID | 时间 | 文案 | 命中信号 | 建议场景 | 触发锚点 | 她在哪 | 素材建议 | 音效 | 备注 |',
        '|---|---|---|---|---|---|---|---|---|---|---|',
    ]
    for r in plan['shots']:
        tm = f'{r["start"]:.1f}–{r["end"]:.1f}s' if r['start'] is not None else '待对齐'
        lines.append(
            f'| {r["shot_no"]} | `{r["id"]}` | {tm} | {r["spoken"]} | {r["signal_label"]} | `{r["scene"]}` | `{r["anchor"]}` | {r["host_mode"]} | {r["material_tier"]} | {r["sfx"]} | {r["note"]} |'
        )
    return '\n'.join(lines) + '\n'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='文案规则预匹配器：自动产出带锚点、场景与音效建议的导演表初稿')
    p.add_argument('script', help='script.json 路径')
    p.add_argument('--timeline', help='可选 timeline.json 路径（填入精确时间）')
    p.add_argument('--out', help='输出 Markdown 导演表初稿路径（默认同目录 director_draft.md）')
    p.add_argument('--json', help='可选输出结构化 JSON 路径')
    p.add_argument('--vertical', action='store_true', help='按竖屏 9:16（vp- 精装组件）推荐')
    p.add_argument('--host', action='store_true', help='开启真人口播模式（附带“她在哪”机位建议）')
    p.add_argument('--wide-show', action='store_true', help='开启横屏深度栏目长片模式（wideside/widecard/widebanner/wideframe/widedata）')
    args = p.parse_args()

    sp = Path(args.script)
    script = json.loads(sp.read_text(encoding='utf-8-sig'))
    tl = json.loads(Path(args.timeline).read_text(encoding='utf-8-sig')) if args.timeline else None
    plan = match_script(script, timeline=tl, vertical=args.vertical, has_host=args.host, wide_show=args.wide_show)

    out_md = Path(args.out) if args.out else sp.parent / 'director_draft.md'
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text(render_director_markdown(plan), encoding='utf-8')
    if args.json:
        jp = Path(args.json)
        jp.parent.mkdir(parents=True, exist_ok=True)
        jp.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    print(f'预匹配完成：{plan["total_lines"]} 句，覆盖 {len(plan["scene_counts"])} 种候选场景 → {out_md}')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ValueError, KeyError, OSError, json.JSONDecodeError) as e:
        print(f'错误：{e}', file=sys.stderr)
        sys.exit(2)

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/store_visit/visit_check.py —— 本地探店模块真实性与商单合规扫雷器（原生独立实现）。

用法：
  python modules/store_visit/visit_check.py --text "全市最好吃的火锅，绝对不踩雷"
  python modules/store_visit/visit_check.py <片子目录或 script.json> [--strict] [--json]
"""
import argparse
import json
import re
import sys
from pathlib import Path

VISIT_RULES = [
    {
        'category': '绝对化吹捧',
        'severity': 'high',
        'suggestion': '本地生活探店禁止绝对化排名表述，请改为「个人吃过很靠前 / 这一带人气很高 / 复购挺多」等主观体验',
        'terms': [
            '全市最好吃', '全城第一', '全国第一', '全网最低团购价', '全网最低价',
            '绝对不踩雷', '百分百好评', '100%不踩雷', '史上最好吃', '天花板第一',
            '最佳', '最好', '最强', '顶级', '独一无二', '绝对',
        ],
    },
    {
        'category': '虚假团购紧迫',
        'severity': 'med',
        'suggestion': '团购券限时/限量表述必须与商家团购页一致，切勿编造“马上撤券/今天最后一批”',
        'terms': ['马上撤券', '今天最后一批', '错过再无', '手慢无', '不囤后悔', '全网断货'],
    },
    {
        'category': '油腻探店模板腔',
        'severity': 'low',
        'suggestion': '去掉“家人们/宝藏小店/冲就完了”等套话，直接切进具体菜品、价格或排队实况',
        'terms': ['家人们谁懂啊', '宝藏小店', '冲就完了', '闭眼冲', '直接封神'],
    },
]

CHECKLIST_HINTS = [
    ('per_capita', r'人均|每位|\d+元|\d+块|¥\d+', '未检测到明确价格/人均数字：探店视频建议交代实测人均或团购实付价，提升实用度'),
    ('disclosure', r'自费|商单|合作|邀约|探店体验|广告', '未检测到消费性质说明：如为商家邀约/推广合作，请按平台规范如实标注'),
]


def scan_visit_text(text: str, source: str = 'text') -> list[dict]:
    if not text:
        return []
    occupied = [False] * len(text)
    flat = []
    for grp in VISIT_RULES:
        for term in grp['terms']:
            flat.append((len(term), term, grp))
    flat.sort(key=lambda x: -x[0])

    hits = []
    for _, term, grp in flat:
        start = 0
        while True:
            idx = text.find(term, start)
            if idx < 0:
                break
            end = idx + len(term)
            if not any(occupied[idx:end]):
                for k in range(idx, end):
                    occupied[k] = True
                ctx = text[max(0, idx - 10):min(len(text), end + 10)].replace('\n', ' ')
                hits.append({
                    'source': source,
                    'term': term,
                    'category': grp['category'],
                    'severity': grp['severity'],
                    'context': ctx,
                    'suggestion': grp['suggestion'],
                })
            start = end
    return hits


def check_target(target: Path) -> tuple[list[dict], list[str]]:
    hits = []
    joined = []
    if target.is_dir():
        sp = target / 'script.json'
        if sp.is_file():
            h, j = check_target(sp)
            hits.extend(h); joined.extend(j)
        fp = target / 'film.js'
        if fp.is_file():
            txt = fp.read_text('utf-8', errors='ignore')
            hits.extend(scan_visit_text(txt, source='film.js'))
            joined.append(txt)
    elif target.suffix.lower() == '.json':
        data = json.loads(target.read_text('utf-8-sig'))
        for line in data.get('lines', []):
            t = str(line.get('text', ''))
            hits.extend(scan_visit_text(t, source=f'{target.name}:{line.get("id", "?")}'))
            joined.append(t)
    else:
        t = target.read_text('utf-8', errors='ignore')
        hits.extend(scan_visit_text(t, source=target.name))
        joined.append(t)

    full = '\n'.join(joined)
    reminders = []
    for _, pat, msg in CHECKLIST_HINTS:
        if not re.search(pat, full):
            reminders.append(msg)
    reminders.append('探店铁律：菜品特写、后厨明档与环境画面严禁使用 AI 生成图冒充实拍。')
    return hits, reminders


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='探店独立模块合规与真实性扫雷器')
    ap.add_argument('target', nargs='?', help='片子目录、script.json 或文本文件')
    ap.add_argument('--text', help='直接检查一段探店文案')
    ap.add_argument('--strict', action='store_true', help='命中任何高/中风险均返回退出码 1')
    ap.add_argument('--json', action='store_true', help='以 JSON 格式输出')
    args = ap.parse_args(argv)

    if args.text:
        hits = scan_visit_text(args.text, source='--text')
        reminders = [msg for _, pat, msg in CHECKLIST_HINTS if not re.search(pat, args.text)]
    elif args.target:
        p = Path(args.target)
        if not p.exists():
            print(f'找不到目标：{p}', file=sys.stderr)
            return 2
        hits, reminders = check_target(p)
    else:
        ap.print_help()
        return 1

    highs = [h for h in hits if h['severity'] == 'high']
    meds = [h for h in hits if h['severity'] == 'med']
    if args.json:
        print(json.dumps({'total': len(hits), 'high': len(highs), 'hits': hits, 'reminders': reminders}, ensure_ascii=False, indent=2))
    else:
        if not hits:
            print('探店扫雷通过：未发现高危违禁或套话表达 ✓')
        else:
            print(f'探店扫雷发现 {len(hits)} 处风险（高危 {len(highs)}）：')
            for h in hits:
                print(f'  [{h["severity"]}·{h["category"]}] ({h["source"]}) 命中「{h["term"]}」…{h["context"]}…')
                print(f'      建议：{h["suggestion"]}')
        if reminders:
            print('探店必核提醒：')
            for r in reminders:
                print(f'  - {r}')

    if highs or (args.strict and (highs or meds)):
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())

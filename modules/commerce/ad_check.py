#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/commerce/ad_check.py —— 卖货模块《广告法》与平台合规扫雷器（原生独立实现）。

用法：
  python modules/commerce/ad_check.py --text "全网最低价，三天见效根治脱发"
  python modules/commerce/ad_check.py <片子目录或 script.json> [--strict] [--json]
"""
import argparse
import json
import re
import sys
from pathlib import Path

RULE_GROUPS = [
    {
        'category': '绝对化用语',
        'severity': 'high',
        'suggestion': '《广告法》第9条禁用绝对化表述，建议改为「热门之选 / 较出色 / 更适合 / 实测表现靠前」等相对说法',
        'terms': [
            '全网最低价', '全网最低', '史上最低', '历史最低', '最低价',
            '全网第一', '销量第一', '行业第一', '排名第一', '第一品牌', '销量冠军',
            '国家级', '世界级', '最高级', '最佳', '最好', '最优', '最强',
            '顶级', '顶尖', '极致', '绝对', '万能', '无敌', '独一无二',
            '领导品牌', '首选品牌', '百分百', '100%', '史上最',
        ],
    },
    {
        'category': '医疗/虚假功效',
        'severity': 'high',
        'suggestion': '普通商品严禁宣称疾病治疗/医疗功效，请改为真实使用体感或可验证的物理参数',
        'terms': [
            '药到病除', '立竿见影', '永不复发', '彻底根除', '三天见效', '七天见效',
            '根治', '包治', '治愈', '疗效', '抗癌', '消炎', '杀菌', '特效药',
            '处方药', '药妆', '医学级', '医疗级',
        ],
    },
    {
        'category': '需认证宣称',
        'severity': 'med',
        'suggestion': '「纯天然/零添加/有机」须持有权威检测或认证报告，无证请删去或改写具体配料表成分',
        'terms': ['100%天然', '纯天然', '零添加', '无添加', '有机食品', '零防腐剂'],
    },
    {
        'category': '虚假紧迫营销',
        'severity': 'med',
        'suggestion': '平台严查虚构限时/缺货焦虑；仅在真实有活动截止时间时客观说明，去掉煽动词',
        'terms': ['最后3分钟', '最后三分钟', '错过再无', '马上下架', '错过等一年', '全网断货', '手慢无', '不买后悔'],
    },
]


def scan_text(text: str, source: str = 'text') -> list[dict]:
    """扫描文本中的广告法风险词，采用最长词优先去重，避免重叠重复报警。"""
    if not text:
        return []
    occupied = [False] * len(text)
    flat = []
    for grp in RULE_GROUPS:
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
                ctx0 = max(0, idx - 10)
                ctx1 = min(len(text), end + 10)
                hits.append({
                    'source': source,
                    'term': term,
                    'category': grp['category'],
                    'severity': grp['severity'],
                    'context': text[ctx0:ctx1].replace('\n', ' '),
                    'suggestion': grp['suggestion'],
                })
            start = end
    hits.sort(key=lambda x: (0 if x['severity'] == 'high' else 1, x['term']))
    return hits


def scan_target(target: Path) -> list[dict]:
    hits = []
    if target.is_dir():
        sp = target / 'script.json'
        if sp.is_file():
            hits.extend(scan_target(sp))
        fp = target / 'film.js'
        if fp.is_file():
            hits.extend(scan_text(fp.read_text('utf-8', errors='ignore'), source='film.js'))
        return hits

    if target.suffix.lower() == '.json':
        data = json.loads(target.read_text('utf-8-sig'))
        for line in data.get('lines', []):
            lid = line.get('id', '?')
            hits.extend(scan_text(str(line.get('text', '')), source=f'{target.name}:{lid}'))
        return hits

    return scan_text(target.read_text('utf-8', errors='ignore'), source=target.name)


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='卖货模块《广告法》违禁词扫雷器')
    ap.add_argument('target', nargs='?', help='片子目录、script.json 或文本文件')
    ap.add_argument('--text', help='直接检查一段文本')
    ap.add_argument('--strict', action='store_true', help='命中任何高/中风险均返回退出码 1')
    ap.add_argument('--json', action='store_true', help='以 JSON 格式输出')
    args = ap.parse_args(argv)

    if args.text:
        hits = scan_text(args.text, source='--text')
    elif args.target:
        p = Path(args.target)
        if not p.exists():
            print(f'找不到目标：{p}', file=sys.stderr)
            return 2
        hits = scan_target(p)
    else:
        ap.print_help()
        return 1

    highs = [h for h in hits if h['severity'] == 'high']
    if args.json:
        print(json.dumps({'total': len(hits), 'high': len(highs), 'hits': hits}, ensure_ascii=False, indent=2))
    else:
        if not hits:
            print('广告法扫雷通过：未发现高危或常见违禁表述 ✓')
        else:
            print(f'广告法扫雷发现 {len(hits)} 处风险（高危 {len(highs)}）：')
            for h in hits:
                lv = '高危' if h['severity'] == 'high' else '提醒'
                print(f'  [{lv}·{h["category"]}] ({h["source"]}) 命中「{h["term"]}」…{h["context"]}…')
                print(f'      建议：{h["suggestion"]}')

    if highs or (args.strict and hits):
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())

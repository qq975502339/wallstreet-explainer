#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/commerce/match_commerce.py —— 卖货独立模块分镜预匹配与模板检索器（原生独立实现）。

用法：
  python modules/commerce/match_commerce.py --list [--group product_show] [--category beauty] [--search 咖啡]
  python modules/commerce/match_commerce.py --script script.json --template turntable_hero [--out plan.md]
"""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ad_check  # noqa: E402


def load_json(name: str) -> dict:
    return json.loads((HERE / name).read_text('utf-8-sig'))


def load_catalog():
    tpls = load_json('templates.json')['templates']
    cams = {x['id']: x for x in load_json('camera_presets.json')['presets']}
    looks = {x['id']: x for x in load_json('look_presets.json')['presets']}
    return tpls, cams, looks


def resolve_template(tpl_id: str, tpls, cams, looks) -> dict | None:
    for t in tpls:
        if t['id'] == tpl_id:
            cam_desc = {}
            for k, v in (t.get('cameraPlan') or {}).items():
                c = cams.get(v)
                cam_desc[k] = f"{c['name']['zh']}（{c['prompt']['zh']}）" if c else v
            lk = looks.get(t.get('look', ''))
            return {
                **t,
                'resolvedCamera': cam_desc,
                'resolvedLook': lk['name']['zh'] + ' · ' + lk['image']['zh'] if lk else t.get('look', ''),
            }
    return None


def pick_scene_for_line(text: str, idx: int, total: int) -> tuple[str, str]:
    """根据卖货台词信号自动推荐 cm_* 卖货组件或竖屏/横屏口播。"""
    if idx == total - 1 and re.search(r'链接|左下角|小黄车|下单|扫码|领券|点击|看看|放这了|橱窗', text):
        return ('cm_cta', '结尾转化引导，自动避让底部 300px 与右侧按钮')
    if re.search(r'扫码|二维码|长按|私域|商品页', text):
        return ('cm_shopqr', '扫码直达收尾卡')
    if re.search(r'原价|日常价|直降|到手|只要|折|省下|立省|¥|\d+元|\d+块', text):
        return ('cm_pricedrop', '报价高潮：原价划线 → 到手价大字')
    if re.search(r'对比|以前|以前用|前后|换了之后|秒杀|差了|缩减|比普通', text):
        return ('cm_beforeafter', '前后/竞品实测对比卡')
    if re.search(r'截止|今晚|档期|赠品|库存|限量|活动|倒计时', text):
        return ('cm_countdown', '真实活动节点进度条')
    if re.search(r'参数|成分|配料|续航|容量|重量|功率|质保|三大|三点|核心|实测|毫安|克|瓦', text):
        return ('cm_bullets', '量化核心卖点胶囊卡（3–4 条）')
    if idx == 0:
        return ('vband', '前 3 秒实拍痛点/开箱抓眼钩子（建议 2–3 秒内快切）')
    return ('v-host', '真人口播 / 实物近景实拍推进')


def match_commerce_script(script_data: dict, tpl_id: str = '') -> dict:
    tpls, cams, looks = load_catalog()
    tpl = resolve_template(tpl_id, tpls, cams, looks) if tpl_id else None
    lines = script_data.get('lines', [])
    shots = []
    all_hits = []
    for i, ln in enumerate(lines):
        lid = ln.get('id', f'b{i+1:02d}')
        txt = str(ln.get('text', '')).strip()
        sc, reason = pick_scene_for_line(txt, i, len(lines))
        hits = ad_check.scan_text(txt, source=lid)
        all_hits.extend(hits)
        shots.append({
            'id': lid,
            'text': txt,
            'scene': sc,
            'reason': reason,
            'adWarnings': [f"[{h['category']}] {h['term']}" for h in hits],
        })
    return {'template': tpl, 'shots': shots, 'adHits': all_hits}


def render_markdown(plan: dict) -> str:
    out = ['# 卖货模块 · 导演分镜初稿', '']
    tpl = plan.get('template')
    if tpl:
        out.append(f"- **选用原版模板**：`{tpl['id']}` {tpl['name']['zh']}（{tpl['tagline']['zh']}）")
        out.append(f"- **分镜与脚本指引**：{tpl['scriptHint']['zh']}")
        out.append(f"- **画面色调 Look**：{tpl['resolvedLook']}")
        if tpl.get('resolvedCamera'):
            cams_s = '；'.join(f'{k}: {v}' for k, v in tpl['resolvedCamera'].items())
            out.append(f"- **运镜方案**：{cams_s}")
        out.append('')
    out.append('| 句号 | 推荐组件 | 理由 | 口播台词 | 广告法提醒 |')
    out.append('| :--- | :--- | :--- | :--- | :--- |')
    for s in plan['shots']:
        w = '、'.join(s['adWarnings']) if s['adWarnings'] else '✓'
        out.append(f"| `{s['id']}` | `{s['scene']}` | {s['reason']} | {s['text']} | {w} |")
    if plan['adHits']:
        out.append('')
        out.append('## ⚠️ 广告法扫雷提醒（配音前必须确认）')
        for h in plan['adHits']:
            out.append(f"- `{h['source']}` 命中 **「{h['term']}」**（{h['category']}）：{h['suggestion']}")
    return '\n'.join(out) + '\n'


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='卖货模块分镜预匹配与原版模板检索器')
    ap.add_argument('--list', action='store_true', help='列出/筛选卖货原版模板')
    ap.add_argument('--group', default='', help='按分组筛选（product_show/lifestyle/presenter/story/promo/creative）')
    ap.add_argument('--category', default='', help='按品类筛选（beauty/food/home/fashion/digital）')
    ap.add_argument('--search', default='', help='关键词搜索模板')
    ap.add_argument('--script', help='script.json 路径')
    ap.add_argument('--template', default='', help='指定原版模板 ID')
    ap.add_argument('--out', help='输出 Markdown 路径')
    ap.add_argument('--json', action='store_true', help='以 JSON 格式输出')
    args = ap.parse_args(argv)

    tpls, cams, looks = load_catalog()
    if args.list:
        res = []
        q = args.search.strip().lower()
        for t in tpls:
            if args.group and t.get('group') != args.group:
                continue
            if args.category and args.category not in (t.get('goodFor') or []):
                continue
            hay = f"{t['id']} {t['name']['zh']} {t['tagline']['zh']} {t['scriptHint']['zh']}".lower()
            if q and q not in hay:
                continue
            res.append(t)
        if args.json:
            print(json.dumps({'count': len(res), 'templates': res}, ensure_ascii=False, indent=2))
        else:
            print(f'匹配到 {len(res)}/{len(tpls)} 套卖货原版模板：')
            for t in res[:40]:
                print(f"  {t['id']:24s} {t['name']['zh']:10s} [{t['group']}] {t['tagline']['zh']}")
            if len(res) > 40:
                print(f'  ... 还有 {len(res) - 40} 套，可加 --group / --category / --search 缩小范围')
        return 0

    if not args.script:
        ap.print_help()
        return 1

    sdata = json.loads(Path(args.script).read_text('utf-8-sig'))
    plan = match_commerce_script(sdata, tpl_id=args.template)
    if args.json:
        print(json.dumps(plan, ensure_ascii=False, indent=2))
    else:
        md = render_markdown(plan)
        if args.out:
            Path(args.out).write_text(md, encoding='utf-8')
            print(f'已输出卖货导演表初稿 -> {args.out}')
        else:
            print(md)
    return 0


if __name__ == '__main__':
    sys.exit(main())

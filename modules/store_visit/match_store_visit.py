#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/store_visit/match_store_visit.py —— 本地探店独立模块分镜匹配与模板检索器（原生独立实现）。

用法：
  python modules/store_visit/match_store_visit.py --list [--search 后厨]
  python modules/store_visit/match_store_visit.py --script script.json --template store_visit [--out shots.md]
"""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import visit_check  # noqa: E402


def load_catalog():
    tpls = json.loads((HERE / 'templates.json').read_text('utf-8-sig'))['templates']
    cams = {x['id']: x for x in json.loads((HERE / 'camera_presets.json').read_text('utf-8-sig'))['presets']}
    looks = {x['id']: x for x in json.loads((HERE / 'look_presets.json').read_text('utf-8-sig'))['presets']}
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


def pick_visit_scene(text: str, idx: int, total: int) -> tuple[str, str]:
    if idx == total - 1 and re.search(r'左下角|定位|囤券|团购|地址|去吃|路过|可以试试', text):
        return ('sv_cta', '结尾团购定位 CTA 浮条，避让左下角 POI 定位与底部按钮')
    if idx == 0 and re.search(r'人均|商圈|地铁|门头|位置|等位|这家店|推门', text):
        return ('sv_storecard', '进店坐标、人均与排队实况卡')
    if re.search(r'后厨|明档|卫生|现切|现炒|日期|隔音|分贝|床垫|验真', text):
        return ('sv_kitchen', '后厨明档/细节放大验真镜（须用现场真拍）')
    if re.search(r'排队.*同款|在家.*复刻|不用排队|门店.*在家|线上同款', text):
        return ('sv_store2home', '探店排队 vs 居家/线上同款对比卡')
    if re.search(r'团购|套券|双人餐|门市价|挂牌|随时退|单点|值不值|折', text):
        return ('sv_dealaudit', '团购券价格验真账本卡')
    if re.search(r'招牌|打分|必点|踩雷|第一道|第二道|口感|拉丝|爆汁', text):
        return ('sv_menucheck', '招牌菜/项目实测打分单')
    if idx == 0 or re.search(r'人均|商圈|地铁|门头|位置|等位|这家店|推门', text):
        return ('sv_storecard', '进店坐标、人均与排队实况卡')
    return ('v-clip', '现场实拍宽带镜头（切菜品/环境近景）')


def match_visit_script(script_data: dict, tpl_id: str = '') -> dict:
    tpls, cams, looks = load_catalog()
    tpl = resolve_template(tpl_id, tpls, cams, looks) if tpl_id else None
    lines = script_data.get('lines', [])
    shots = []
    all_hits = []
    for i, ln in enumerate(lines):
        lid = ln.get('id', f'b{i+1:02d}')
        txt = str(ln.get('text', '')).strip()
        sc, reason = pick_visit_scene(txt, i, len(lines))
        hits = visit_check.scan_visit_text(txt, source=lid)
        all_hits.extend(hits)
        shots.append({
            'id': lid,
            'text': txt,
            'scene': sc,
            'reason': reason,
            'warnings': [f"[{h['category']}] {h['term']}" for h in hits],
        })
    return {'template': tpl, 'shots': shots, 'visitHits': all_hits}


def render_markdown(plan: dict) -> str:
    out = ['# 本地探店模块 · 导演分镜初稿', '']
    tpl = plan.get('template')
    if tpl:
        out.append(f"- **选用原版模板**：`{tpl['id']}` {tpl['name']['zh']}（{tpl['tagline']['zh']}）")
        out.append(f"- **分镜与脚本指引**：{tpl['scriptHint']['zh']}")
        out.append(f"- **画面色调 Look**：{tpl['resolvedLook']}")
        if tpl.get('resolvedCamera'):
            cams_s = '；'.join(f'{k}: {v}' for k, v in tpl['resolvedCamera'].items())
            out.append(f"- **运镜方案**：{cams_s}")
        out.append('')
    out.append('| 句号 | 推荐组件 | 理由 | 口播台词 | 合规提醒 |')
    out.append('| :--- | :--- | :--- | :--- | :--- |')
    for s in plan['shots']:
        w = '、'.join(s['warnings']) if s['warnings'] else '✓'
        out.append(f"| `{s['id']}` | `{s['scene']}` | {s['reason']} | {s['text']} | {w} |")
    if plan['visitHits']:
        out.append('')
        out.append('## ⚠️ 探店合规扫雷提醒')
        for h in plan['visitHits']:
            out.append(f"- `{h['source']}` 命中 **「{h['term']}」**（{h['category']}）：{h['suggestion']}")
    return '\n'.join(out) + '\n'


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='探店模块分镜预匹配与原版模板检索器')
    ap.add_argument('--list', action='store_true', help='列出探店原版模板')
    ap.add_argument('--search', default='', help='关键词搜索探店模板')
    ap.add_argument('--script', help='script.json 路径')
    ap.add_argument('--template', default='', help='指定探店原版模板 ID')
    ap.add_argument('--out', help='输出 Markdown 路径')
    ap.add_argument('--json', action='store_true', help='以 JSON 格式输出')
    args = ap.parse_args(argv)

    tpls, cams, looks = load_catalog()
    if args.list:
        q = args.search.strip().lower()
        res = [t for t in tpls if not q or q in f"{t['id']} {t['name']['zh']} {t['tagline']['zh']} {t['scriptHint']['zh']}".lower()]
        if args.json:
            print(json.dumps({'count': len(res), 'templates': res}, ensure_ascii=False, indent=2))
        else:
            print(f'探店原版模板共 {len(res)}/{len(tpls)} 套：')
            for t in res:
                print(f"  {t['id']:20s} {t['name']['zh']:10s} [{t['group']}] {t['tagline']['zh']}")
        return 0

    if not args.script:
        ap.print_help()
        return 1

    sdata = json.loads(Path(args.script).read_text('utf-8-sig'))
    plan = match_visit_script(sdata, tpl_id=args.template)
    if args.json:
        print(json.dumps(plan, ensure_ascii=False, indent=2))
    else:
        md = render_markdown(plan)
        if args.out:
            Path(args.out).write_text(md, encoding='utf-8')
            print(f'已输出探店导演表初稿 -> {args.out}')
        else:
            print(md)
    return 0


if __name__ == '__main__':
    sys.exit(main())

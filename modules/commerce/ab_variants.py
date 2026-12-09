#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/commerce/ab_variants.py —— 卖货 Hook × CTA 批量 A/B 变体矩阵生成器（原生独立实现）。

设计原则：
  1. 默认 --dry-run 预演，只展示将生成的变体数量与清单，不写文件；传 --apply 才正式落盘；
  2. 只替换 script.json 的首句钩子（Hook）与尾句转化（CTA），中段实拍/卖点镜头保持完全不变，
     配合主仓库 scripts/render.mjs --cache 增量缓存，换开头/结尾只需重渲首尾几秒，极大省时省钱；
  3. 生成前自动用 ad_check.py 扫雷，避免把违禁词批量复制到多条变体中。

用法：
  python modules/commerce/ab_variants.py <片子目录> --hooks "钩子A|钩子B" --ctas "收尾1|收尾2" [--apply]
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ad_check  # noqa: E402


def compile_matrix(film_dir: Path, hooks: list[str], ctas: list[str], apply: bool = False) -> dict:
    sp = film_dir / 'script.json'
    if not sp.is_file():
        raise FileNotFoundError(f'找不到 {sp}')
    base = json.loads(sp.read_text('utf-8-sig'))
    lines = base.get('lines') or []
    if len(lines) < 2:
        raise ValueError('script.json 至少需要 2 句（首句 Hook + 尾句 CTA）才能编译变体矩阵')

    variants = []
    warnings = []
    out_root = film_dir / 'variants'
    idx = 0
    for hi, h in enumerate(hooks, 1):
        for ci, c in enumerate(ctas, 1):
            idx += 1
            vid = f'H{hi}_C{ci}'
            h_hits = ad_check.scan_text(h, source=f'{vid}:hook')
            c_hits = ad_check.scan_text(c, source=f'{vid}:cta')
            warnings.extend(h_hits + c_hits)
            new_script = json.loads(json.dumps(base))
            new_script['lines'][0]['text'] = h
            new_script['lines'][-1]['text'] = c
            out_file = out_root / f'script_{vid}.json'
            if apply:
                out_root.mkdir(parents=True, exist_ok=True)
                out_file.write_text(json.dumps(new_script, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            variants.append({
                'id': vid,
                'hook': h,
                'cta': c,
                'scriptPath': str(out_file),
                'adHits': len(h_hits) + len(c_hits),
            })

    manifest = {
        'mode': 'apply' if apply else 'dry_run',
        'filmDir': str(film_dir),
        'axes': {'hooks': len(hooks), 'ctas': len(ctas)},
        'totalVariants': len(variants),
        'cacheHint': '中段镜头指纹不变，配音重算时间线后使用 render.mjs --cache 可直接复用中段缓存帧',
        'variants': variants,
        'adWarnings': warnings,
    }
    if apply:
        (out_root / 'matrix_manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return manifest


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='卖货 Hook × CTA 批量 A/B 变体矩阵生成器')
    ap.add_argument('film_dir', help='已有片子目录（内含 script.json）')
    ap.add_argument('--hooks', required=True, help='多个开头钩子，用 | 分隔')
    ap.add_argument('--ctas', required=True, help='多个结尾 CTA，用 | 分隔')
    ap.add_argument('--apply', action='store_true', help='确认正式写入 variants/ 目录（默认仅 dry-run 预演）')
    ap.add_argument('--json', action='store_true', help='以 JSON 输出')
    args = ap.parse_args(argv)

    hooks = [x.strip() for x in args.hooks.split('|') if x.strip()]
    ctas = [x.strip() for x in args.ctas.split('|') if x.strip()]
    if not hooks or not ctas:
        print('hooks 和 ctas 至少各提供 1 条', file=sys.stderr)
        return 1

    res = compile_matrix(Path(args.film_dir), hooks, ctas, apply=args.apply)
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        tag = '已正式落盘' if args.apply else '预演模式（加 --apply 正式落盘）'
        print(f'A/B 变体矩阵 [{tag}]：{res["axes"]["hooks"]} 钩子 × {res["axes"]["ctas"]} CTA = {res["totalVariants"]} 条变体')
        for v in res['variants']:
            flag = f' ⚠️广告法提醒:{v["adHits"]}' if v['adHits'] else ' ✓'
            print(f'  {v["id"]}: Hook=「{v["hook"]}」 | CTA=「{v["cta"]}」{flag}')
        if res['adWarnings']:
            print(f'共检出 {len(res["adWarnings"])} 处广告法风险，请先修改后再批量投产。')
    return 0


if __name__ == '__main__':
    sys.exit(main())

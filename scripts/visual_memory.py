#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/visual_memory.py —— 项目视觉记忆与主播四视图定妆锚（全赛道通用，原生独立实现）。

作用：
  1. 在 <片子>/visual_memory.json 中锁定跨镜头一致性锚点（人物外观/服装/商品细节/场景光线/禁止变化项）；
  2. 给 gen_image.py 或 autodl_video.py（H3 数字人）自动拼装统一的一致性前缀提示词；
  3. 一键生成「正/侧/背/特写」四视图定妆照提示词，供数字主持人跨镜头不换脸。

用法：
  python scripts/visual_memory.py init <片子目录> --subject "30岁女主播，米白针织衫" --env "暖光书房书架背景" --forbid "不换衣服,不变发型,镜头不推拉漂移"
  python scripts/visual_memory.py prompt <片子目录> --shot "手持咖啡杯微笑讲解"
  python scripts/visual_memory.py turnaround <片子目录>
"""
import argparse
import json
import sys
from pathlib import Path


def memory_path(film_dir: Path) -> Path:
    return film_dir / 'visual_memory.json'


def init_memory(film_dir: Path, subject: str, env: str = '', product: str = '',
                lighting: str = '自然柔光 5000K', forbid: list[str] | None = None) -> dict:
    film_dir.mkdir(parents=True, exist_ok=True)
    data = {
        'version': '1.0',
        'subject': subject.strip(),
        'environment': env.strip(),
        'productAnchor': product.strip(),
        'lighting': lighting.strip(),
        'forbidChanges': [x.strip() for x in (forbid or ['禁止换脸', '禁止改变服装颜色与款式', '禁止背景结构漂移']) if x.strip()],
    }
    memory_path(film_dir).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return data


def load_memory(film_dir: Path) -> dict:
    p = memory_path(film_dir)
    if not p.is_file():
        raise FileNotFoundError(f'未初始化视觉记忆：{p}（先运行 visual_memory.py init）')
    return json.loads(p.read_text('utf-8-sig'))


def compose_consistent_prompt(mem: dict, shot_prompt: str) -> str:
    parts = [f"【人物/主体锁定】{mem['subject']}"]
    if mem.get('productAnchor'):
        parts.append(f"【商品/道具锚点】{mem['productAnchor']}")
    if mem.get('environment'):
        parts.append(f"【环境与机位】{mem['environment']}")
    if mem.get('lighting'):
        parts.append(f"【光线色调】{mem['lighting']}")
    if mem.get('forbidChanges'):
        parts.append(f"【禁止变化红线】{'；'.join(mem['forbidChanges'])}")
    parts.append(f"【本镜动作与画面】{shot_prompt.strip()}")
    return ' | '.join(parts)


def build_turnaround_prompt(mem: dict) -> str:
    subj = mem.get('subject') or '写实亚洲主播'
    light = mem.get('lighting') or '干净均匀影棚柔光'
    return (
        f"角色四视图定妆照（2×2 清晰四格拼图，严格同一人物身份、同一发型、同一服装）："
        f"左上=正面半身平视，右上=左侧 45 度半身，左下=背面轮廓，右下=面部自然特写。"
        f"主体描述：{subj}；光线：{light}；干净浅灰无缝背景，写实摄影质感，无文字水印。"
    )


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='项目视觉记忆与主播四视图定妆锚工具')
    sub = ap.add_subparsers(dest='cmd', required=True)

    p1 = sub.add_parser('init', help='初始化 <片子>/visual_memory.json')
    p1.add_argument('film_dir')
    p1.add_argument('--subject', required=True, help='核心人物/主体外观与服装锚点')
    p1.add_argument('--env', default='', help='固定环境背景描述')
    p1.add_argument('--product', default='', help='固定商品外观锚点（可选）')
    p1.add_argument('--lighting', default='自然柔光 5000K', help='固定光线与色温')
    p1.add_argument('--forbid', default='', help='禁止变化项，逗号分隔')

    p2 = sub.add_parser('prompt', help='将单镜描述与视觉记忆拼装为跨镜一致提示词')
    p2.add_argument('film_dir')
    p2.add_argument('--shot', required=True, help='本镜动作或画面描述')

    p3 = sub.add_parser('turnaround', help='生成主播正/侧/背/特写四视图定妆照提示词')
    p3.add_argument('film_dir')

    args = ap.parse_args(argv)
    fd = Path(args.film_dir)
    if args.cmd == 'init':
        forbid = [x for x in args.forbid.replace('，', ',').split(',') if x.strip()] if args.forbid else None
        res = init_memory(fd, args.subject, args.env, args.product, args.lighting, forbid)
        print(f'已写入视觉记忆 -> {memory_path(fd)}')
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0
    mem = load_memory(fd)
    if args.cmd == 'prompt':
        print(compose_consistent_prompt(mem, args.shot))
        return 0
    print(build_turnaround_prompt(mem))
    return 0


if __name__ == '__main__':
    sys.exit(main())

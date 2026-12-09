#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/local_media_pool.py —— 本地实拍素材池索引与自动配镜器（全赛道通用，原生独立实现）。

将手机拍的探店/商品/现场实拍视频与照片丢进 <片子>/assets/local/，本工具自动：
  1. 扫描所有图片（jpg/png/webp）与视频（mp4/mov/webm/mkv），探测宽高与时长；
  2. 支持按文件名、手动 tags（assets/local/tags.json）进行零网络语义打分匹配 script.json 每一句；
  3. 严守单次使用不循环原则（每个实拍文件默认只分配一次，避免全片重复画面）。

用法：
  python scripts/local_media_pool.py scan <片子目录>
  python scripts/local_media_pool.py match <片子目录> [--script script.json] [--out local_match.json]
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
try:
    from local_bins import bin as find_bin
except ImportError:
    def find_bin(n): return n

IMG_EXT = {'.jpg', '.jpeg', '.png', '.webp'}
VID_EXT = {'.mp4', '.mov', '.webm', '.mkv', '.m4v'}


def probe_media(fp: Path) -> dict:
    ext = fp.suffix.lower()
    kind = 'video' if ext in VID_EXT else 'image'
    info = {
        'file': fp.name,
        'relPath': f'assets/local/{fp.name}',
        'kind': kind,
        'bytes': fp.stat().st_size,
        'sha1': hashlib.sha1(fp.read_bytes()[:65536]).hexdigest()[:12],
        'width': 0,
        'height': 0,
        'duration': 0.0,
    }
    if kind == 'image':
        try:
            from PIL import Image
            with Image.open(fp) as im:
                info['width'], info['height'] = im.size
        except Exception:
            pass
    else:
        try:
            r = subprocess.run(
                [find_bin('ffprobe'), '-v', 'error', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', str(fp)],
                capture_output=True, text=True, timeout=15,
            )
            if r.returncode == 0:
                j = json.loads(r.stdout)
                for st in j.get('streams') or []:
                    if st.get('width') and st.get('height'):
                        info['width'], info['height'] = int(st['width']), int(st['height'])
                        break
                dur = (j.get('format') or {}).get('duration')
                if dur:
                    info['duration'] = round(float(dur), 2)
        except Exception:
            pass
    return info


def extract_tokens(text: str) -> set[str]:
    low = re.sub(r'[_\-\.\s/\\,，。？！：；、()（）【】\[\]]+', ' ', str(text or '').lower())
    toks = set()
    for part in low.split():
        if not part:
            continue
        toks.add(part)
        # 中文按 2-gram 切分，提升文件名与台词模糊命中率
        zh = ''.join(re.findall(r'[\u4e00-\u9fff]+', part))
        for i in range(max(0, len(zh) - 1)):
            toks.add(zh[i:i + 2])
    return toks


def scan_pool(film_dir: Path) -> dict:
    local_dir = film_dir / 'assets' / 'local'
    local_dir.mkdir(parents=True, exist_ok=True)
    tags_map = {}
    tp = local_dir / 'tags.json'
    if tp.is_file():
        try:
            tags_map = json.loads(tp.read_text('utf-8-sig'))
        except Exception:
            tags_map = {}

    items = []
    seen_sha = set()
    for fp in sorted(local_dir.iterdir()):
        if not fp.is_file() or fp.suffix.lower() not in (IMG_EXT | VID_EXT):
            continue
        meta = probe_media(fp)
        if meta['sha1'] in seen_sha:
            meta['duplicate'] = True
        else:
            seen_sha.add(meta['sha1'])
            meta['duplicate'] = False
        extra_tags = tags_map.get(fp.name, [])
        if isinstance(extra_tags, str):
            extra_tags = [extra_tags]
        meta['tags'] = extra_tags
        meta['tokens'] = sorted(extract_tokens(fp.stem + ' ' + ' '.join(extra_tags)))
        items.append(meta)

    idx = {'filmDir': str(film_dir), 'count': len(items), 'items': items}
    (local_dir / 'pool_index.json').write_text(json.dumps(idx, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return idx


def match_pool_to_script(film_dir: Path, script_path: Path | None = None) -> dict:
    idx = scan_pool(film_dir)
    sp = script_path or (film_dir / 'script.json')
    if not sp.is_file():
        raise FileNotFoundError(f'找不到文案文件：{sp}')
    sdata = json.loads(sp.read_text('utf-8-sig'))
    avail = [it for it in idx['items'] if not it.get('duplicate')]
    used = set()
    assignments = []

    for ln in sdata.get('lines', []):
        lid = ln.get('id', '?')
        txt = str(ln.get('text', ''))
        ltoks = extract_tokens(txt)
        best, best_score = None, 0
        for it in avail:
            if it['file'] in used:
                continue
            ov = len(ltoks & set(it.get('tokens') or []))
            score = ov * 3 + (1 if it['kind'] == 'video' else 0)
            if ov > 0 and score > best_score:
                best, best_score = it, score
        if best:
            used.add(best['file'])
            assignments.append({'id': lid, 'text': txt, 'matched': best['relPath'], 'kind': best['kind'], 'score': best_score, 'source': 'local_pool'})
        else:
            assignments.append({'id': lid, 'text': txt, 'matched': None, 'kind': None, 'score': 0, 'source': 'need_fallback'})

    return {
        'poolCount': len(avail),
        'matchedCount': sum(1 for a in assignments if a['matched']),
        'totalLines': len(assignments),
        'assignments': assignments,
    }


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='本地实拍素材池扫描与自动配镜工具')
    sub = ap.add_subparsers(dest='cmd', required=True)
    p1 = sub.add_parser('scan', help='扫描 <片子>/assets/local/ 建立素材索引')
    p1.add_argument('film_dir')
    p2 = sub.add_parser('match', help='将本地实拍素材按语义自动匹配给 script.json（单次使用不重复）')
    p2.add_argument('film_dir')
    p2.add_argument('--script', help='自定义 script.json 路径')
    p2.add_argument('--out', help='输出匹配计划 JSON 路径')
    args = ap.parse_args(argv)

    fd = Path(args.film_dir)
    if args.cmd == 'scan':
        res = scan_pool(fd)
        print(f'已扫描本地素材池：{res["count"]} 个文件 -> {fd / "assets/local/pool_index.json"}')
        return 0
    res = match_pool_to_script(fd, Path(args.script) if args.script else None)
    if args.out:
        Path(args.out).write_text(json.dumps(res, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'已输出本地素材匹配计划 -> {args.out}')
    else:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())

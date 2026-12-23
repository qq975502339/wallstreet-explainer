# -*- coding: utf-8 -*-
"""生成一张透明道具图。
默认使用火山方舟 Seedream 5.5 按量生图，1600×1600 透明 PNG，密钥见项目根目录 .env 的 ARK_API_KEY。
也可以 --provider codex 用本机 Codex CLI 的生图。

  python gen_prop.py <输出目录> <名字> "<东西的描述>" ["<这条片的颜色，英文>"] [--style ghibli|sticker25d] [--dry-run] [--provider seedream|codex]
  横屏默认 sticker25d；竖屏工程目录自动使用吉卜力水彩，外部目录用 --style ghibli。
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from env_util import external_env, load_env
import volc_media

load_env()

PALETTE = 'warm cream, coral orange and teal'
GHIBLI_PALETTE = 'warm cream, deep teal, leaf green, soft rose and muted gold'
STYLES = ('sticker25d', 'ghibli')


def prompt(subject, palette, provider='seedream', style_name='sticker25d'):
    if style_name == 'ghibli':
        style = (
            'Fixed style ghibli watercolor: hand-painted gouache and watercolor illustration, '
            'soft wet-on-wet washes, gentle deep-teal ink contour, visible paper grain, '
            'warm natural light from top left, muted storybook palette, no hard gloss or neon. '
            f'Palette: {palette}. Subject: {subject}. '
            'Centered, generous margin. No floor, cast shadow, text, numbers, logos, watermark '
            'or additional objects. '
        )
    else:
        style = (
            'Fixed style sticker25d: 2.5D illustrated sticker, chunky rounded silhouette, '
            'thin dark brown contour, warm soft gradients, light from top left, '
            'friendly commercial editorial illustration. '
            f'Palette: {palette}. Subject: {subject}. '
            'Centered, generous margin. No floor, cast shadow, text, numbers, logos, watermark '
            'or additional objects. '
        )
    if provider == 'seedream':
        return ('Create a single isolated prop. ' + style +
                ' Center the complete silhouette with a small transparent margin on all sides. '
                'Use a transparent background without a floor or scenery. '
                'Do not add a title, labels, a watermark or a mockup.')
    if provider == 'codex':
        return (
            'Use your built-in image generation tool to create ONE isolated 1024x1024 PNG '
            'prop on a fully transparent background. ' + style +
            'Reply with just the absolute path of the generated PNG.'
        )
    raise ValueError('生图服务只支持 seedream 或 codex')


def executable():
    cli = os.environ.get('CODEX_BIN') or shutil.which('codex')
    if cli:
        return str(Path(cli).resolve())
    base = Path.home() / 'AppData/Local/OpenAI/Codex/bin'
    options = sorted(base.glob('*/codex.exe'), key=lambda p: p.stat().st_mtime, reverse=True)
    if not options:
        raise SystemExit('找不到 Codex CLI，请设置 CODEX_BIN')
    return str(options[0])


def images(log):
    pattern = r"""(?:[A-Za-z]:[\\/]|/)[^\r\n"'<>]*?generated_images[\\/][^\r\n"'<>]*?\.png"""
    return re.findall(pattern, log, re.I)


def make_transparent(raw_path, final_path):
    """把纯色底（默认白底）抠成透明 RGBA，只删和画面边缘连通的背景，道具内部的白色不会被吃掉。"""
    import numpy as np
    from PIL import Image, ImageFilter
    try:
        import cv2
    except ImportError:
        raise SystemExit('抠白底需要 opencv-python：pip install opencv-python')
    with Image.open(raw_path) as source:
        volc_media.check_size(*source.size)
        im = source.convert('RGBA')
    arr = np.asarray(im)
    if im.getchannel('A').getextrema()[0] == 0 and im.getchannel('A').getextrema()[1] == 255:
        # 已经是透明图（比如 Codex 直出）：直接用
        im.save(final_path, optimize=True)
        return
    rgb = np.ascontiguousarray(arr[..., :3])
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]], axis=0).astype(np.int16)
    bg_color = np.median(border, axis=0)
    tol = 38
    # 从四条边里颜色接近底色的点出发做连通填充，把外部底色标出来
    work = rgb.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    flags = 4 | cv2.FLOODFILL_FIXED_RANGE | cv2.FLOODFILL_MASK_ONLY | (255 << 8)
    for x in range(w):
        for y in (0, h - 1):
            if mask[y + 1, x + 1]:
                continue
            if np.abs(rgb[y, x].astype(np.int16) - bg_color).max() <= tol:
                cv2.floodFill(work, mask, (x, y), 0, (tol, tol, tol), (tol, tol, tol), flags)
    for y in range(h):
        for x in (0, w - 1):
            if mask[y + 1, x + 1]:
                continue
            if np.abs(rgb[y, x].astype(np.int16) - bg_color).max() <= tol:
                cv2.floodFill(work, mask, (x, y), 0, (tol, tol, tol), (tol, tol, tol), flags)
    bg = mask[1:-1, 1:-1] > 0
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    if alpha.max() == 0:
        raise SystemExit('整张图都被当成背景了：检查生成的图是不是空白 / 纯色')
    # 收一点边、再柔化一点，去掉白边
    a_img = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    out = Image.fromarray(rgb).convert('RGBA')
    out.putalpha(a_img)
    bbox = a_img.point(lambda v: 255 if v > 10 else 0).getbbox()
    if not bbox:
        raise SystemExit('抠完没有剩下内容：检查生成的图')
    out = out.crop(bbox)
    # 放回透明方图，居中（prop_prep.py 会再统一成 768 等尺寸）
    side = max(out.size)
    volc_media.check_size(side, side)
    frame = Image.new('RGBA', (side, side))
    frame.alpha_composite(out, ((side - out.width) // 2, (side - out.height) // 2))
    frame.save(final_path, optimize=True)
    cover = float((np.asarray(a_img) > 128).mean())
    print(f'透明底：去背景 {100 * (1 - cover):.0f}%，主体占原图 {100 * cover:.0f}%', file=sys.stderr)


def seedream_generate(request):
    data = volc_media.sticker(request)
    tmp = Path(tempfile.mkdtemp(prefix='genprop_')) / 'raw.png'
    tmp.write_bytes(data)
    return tmp


def vertical_project(folder):
    folder = folder.resolve()
    for root in (folder, *folder.parents):
        index = root / 'index.html'
        if index.is_file() and (root / 'lib/vert.css').is_file():
            return 'vert.css' in index.read_text(encoding='utf-8')
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('out', type=Path)
    parser.add_argument('name')
    parser.add_argument('subject')
    parser.add_argument('palette', nargs='?')
    parser.add_argument('--visual', type=Path, help='使用片目录的 visual.json 中的配色和贯穿元素')
    parser.add_argument('--style', choices=STYLES,
                        help='道具画风：横屏默认 sticker25d，竖屏用 ghibli 吉卜力水彩')
    parser.add_argument('--provider', choices=['seedream', 'codex'],
                        default=os.environ.get('GEN_PROP_PROVIDER') or 'seedream',
                        help='默认 seedream 使用火山方舟按量接口')
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--keep-raw', action='store_true', help='保留模型生成的原图 <名字>.raw.png')
    args = parser.parse_args()
    if args.provider not in ('seedream', 'codex'):
        parser.error('GEN_PROP_PROVIDER 只能是 seedream 或 codex')
    if not re.fullmatch(r'[\w -]+', args.name) or not args.name.strip():
        parser.error('名字只用中英文、数字、空格、下划线或短横线')
    vertical = vertical_project(args.out) or (args.visual and vertical_project(args.visual.parent))
    palette = args.palette
    style = args.style or 'sticker25d'
    if args.visual:
        visual = json.loads(args.visual.read_text(encoding='utf8'))
        vs = visual.get('道具画风')
        if vs and vs not in STYLES:
            parser.error('道具画风只支持 ghibli 或 sticker25d')
        if not args.style and vs:
            style = vs
        palette = palette or visual.get('配色画风')
    if vertical:
        if args.style and args.style != 'ghibli':
            parser.error('竖屏工程固定使用 ghibli 水彩道具')
        style, palette = 'ghibli', GHIBLI_PALETTE
    request = prompt(args.subject, palette or (GHIBLI_PALETTE if style == 'ghibli' else PALETTE), args.provider, style)
    if args.visual and visual.get('贯穿元素'):
        request += ' Visual continuity reference only, depict just the requested object: ' + visual['贯穿元素']
    if args.dry_run:
        print(f'[provider={args.provider}]\n{request}')
        return
    args.out.mkdir(parents=True, exist_ok=True)
    target = args.out / (args.name + '.png')
    if args.provider == 'codex':
        cli = executable()
        logfile = args.out / f'log_{args.name}.txt'
        with logfile.open('wb') as stream, tempfile.TemporaryFile() as prompt_file:
            prompt_file.write(request.encode('utf8'))
            prompt_file.seek(0)
            result = subprocess.run(
                [cli, 'exec', '--skip-git-repo-check', '-s', 'workspace-write',
                 '--enable', 'image_generation', '-'],
                cwd=args.out, stdin=prompt_file, stdout=stream,
                stderr=subprocess.STDOUT, env=external_env(), timeout=900, check=False)
        if result.returncode == 0:
            for path in reversed(images(logfile.read_text(encoding='utf8', errors='replace'))):
                if Path(path).is_file():
                    make_transparent(Path(path), target)
                    print(target)
                    return
        raise SystemExit(f'未生成有效 PNG，检查 {logfile}')
    raw = seedream_generate(request)
    try:
        make_transparent(raw, target)
        if args.keep_raw:
            shutil.copyfile(raw, args.out / (args.name + '.raw.png'))
        print(target)
    except SystemExit:
        fallback = args.out / (args.name + '.raw.png')
        shutil.copyfile(raw, fallback)
        print(f'处理透明底失败，原图留在 {fallback}', file=sys.stderr)
        raise
    finally:
        shutil.rmtree(raw.parent, ignore_errors=True)


if __name__ == '__main__':
    main()

# -*- coding: utf-8 -*-
"""Generate one transparent sticker25d prop.
默认使用火山引擎 Agent Plan 的 doubao-seedream-5.5，密钥见 .env.agent-plan.local。
也可以 --provider codex 用本机 Codex CLI 的生图。

  python gen_prop.py <输出目录> <名字> "<东西的描述>" ["<这条片的颜色，英文>"] [--dry-run] [--provider qwen|codex]

千问输出的是纯白底 PNG，脚本会把白底抠掉、存成透明 RGBA（也就是 prop_prep.py 要的格式）。
"""
import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

from env_util import load_env

load_env()

PALETTE = 'warm cream, coral orange and teal'


def prompt(subject, palette, provider='seedream'):
    style = (
        'Fixed style sticker25d: 2.5D illustrated sticker, chunky rounded silhouette, '
        'thin dark brown contour, warm soft gradients, light from top left, '
        'friendly commercial editorial illustration. '
        f'Palette: {palette}. Subject: {subject}. '
        'Centered, generous margin. No floor, cast shadow, text, numbers, logos, watermark '
        'or additional objects. '
    )
    if provider == 'seedream':
        return (f'Create a single isolated 2.5D sticker prop depicting {subject}. '
                f'Palette: {palette}. ' + style +
                ' Center the complete silhouette with a small transparent margin on all sides. '
                'Use a transparent background without a floor or scenery. '
                'Do not add a title, labels, a watermark or a mockup.')
    if provider == 'codex':
        return (
            'Use your built-in image generation tool to create ONE isolated 1024x1024 PNG '
            'prop on a fully transparent background. ' + style +
            'Reply with just the absolute path of the generated PNG.'
        )
    return (
        'Create ONE isolated 1024x1024 PNG prop illustration on a flat pure white '
        'background (#FFFFFF). ' + style +
        'Keep the background completely white and empty around the object.'
    )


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


def find_image(res):
    """从千问 Token Plan 返回里找图片 URL 或 base64。"""
    def walk(v):
        if isinstance(v, str):
            value = v.strip()
            if value.startswith(('https://', 'http://')):
                return value
            if value.startswith('data:'):
                header, _, value = value.partition(',')
                if not re.fullmatch(r'data:image/[^;,]+;base64', header, re.I):
                    return None
                return 'b64:' + ''.join(value.split())
            encoded = ''.join(value.split())
            if encoded.startswith(('iVBORw0KGgo', '/9j/', 'UklGR', 'R0lGOD', 'Qk')) or (
                    len(encoded) > 200 and re.fullmatch(r'[A-Za-z0-9+/]+={0,2}', encoded)):
                return 'b64:' + encoded
        elif isinstance(v, dict):
            for key in ('image', 'image_url', 'b64_json', 'b64', 'base64', 'url', 'data',
                        'output', 'choices', 'message', 'content', 'results'):
                if key in v:
                    found = walk(v[key])
                    if found:
                        return found
        elif isinstance(v, list):
            for item in v:
                found = walk(item)
                if found:
                    return found
        return None

    return walk(res)


def qwen_generate(request, out_dir, name):
    """保留旧调用签名，所有道具请求统一走火山 Agent Plan。"""
    return seedream_generate(request)


def _legacy_qwen_generate(request, out_dir, name):
    """旧版请求实现，仅留作历史格式兼容参考，当前入口不调用。"""
    key = os.environ.get('TOKEN_PLAN_API_KEY', '').strip()
    if not key:
        raise SystemExit('缺少 TOKEN_PLAN_API_KEY：在 wallstreet-explainer/.env 里写 TOKEN_PLAN_API_KEY=sk-sp-...（格式见 .env.example）')
    base = os.environ.get('TOKEN_PLAN_BASE_URL', 'https://token-plan.cn-beijing.maas.aliyuncs.com').rstrip('/')
    model = os.environ.get('QWEN_IMAGE_MODEL') or 'qwen-image-3.0-pro'
    body = {
        'model': model,
        'input': {'messages': [{'role': 'user', 'content': [{'text': request}]}]},
        'parameters': {'size': '1024*1024'},
    }
    url = f'{base}/api/v1/services/aigc/multimodal-generation/generation'
    req = urllib.request.Request(
        url, data=json.dumps(body, ensure_ascii=False).encode('utf-8'), method='POST',
        headers={'Content-Type': 'application/json'})
    req.add_unredirected_header('Authorization', f'Bearer {key}')
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            raw_text = r.read().decode('utf-8')
            res = json.loads(raw_text)
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', 'replace')[:1000]
        raise SystemExit(f'千问图像生成请求失败 HTTP {e.code}：{detail}\n检查 .env 里的 TOKEN_PLAN_API_KEY（sk-sp- 开头）和 QWEN_IMAGE_MODEL')
    except urllib.error.URLError as e:
        raise SystemExit(f'千问图像生成连不上：{e.reason}')
    logfile = out_dir / f'log_{name}.txt'
    logfile.write_text(f'model: {model}\nrequest_id: {res.get("request_id", "")}\n', encoding='utf-8')
    found = find_image(res)
    if not found:
        raise SystemExit(f'千问图像生成返回里没找到图片 URL / base64，检查 {logfile}')
    if found.startswith('b64:'):
        try:
            data = base64.b64decode(found[4:], validate=True)
        except ValueError as exc:
            raise SystemExit('千问返回的图片 Base64 无效') from exc
    else:
        with urllib.request.urlopen(urllib.request.Request(found, headers={'User-Agent': 'wallstreet-explainer'}), timeout=180) as r:
            data = r.read()
    tmp = Path(tempfile.mkdtemp(prefix='genprop_')) / 'raw.png'
    tmp.write_bytes(data)
    return tmp


def make_transparent(raw_path, final_path):
    """把纯色底（默认白底）抠成透明 RGBA，只删和画面边缘连通的背景，道具内部的白色不会被吃掉。"""
    import numpy as np
    from PIL import Image, ImageFilter
    try:
        import cv2
    except ImportError:
        raise SystemExit('抠白底需要 opencv-python：pip install opencv-python')
    im = Image.open(raw_path).convert('RGBA')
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
    frame = Image.new('RGBA', (side, side))
    frame.alpha_composite(out, ((side - out.width) // 2, (side - out.height) // 2))
    frame.save(final_path, optimize=True)
    cover = float((np.asarray(a_img) > 128).mean())
    print(f'透明底：去背景 {100 * (1 - cover):.0f}%，主体占原图 {100 * cover:.0f}%', file=sys.stderr)


def seedream_generate(request):
    import ark_plan
    data = ark_plan.sticker(request)
    tmp = Path(tempfile.mkdtemp(prefix='genprop_')) / 'raw.png'
    tmp.write_bytes(data)
    return tmp


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('out', type=Path)
    parser.add_argument('name')
    parser.add_argument('subject')
    parser.add_argument('palette', nargs='?')
    parser.add_argument('--visual', type=Path, help='使用片目录的 visual.json 中的配色和贯穿元素')
    parser.add_argument('--provider', choices=['seedream', 'codex', 'qwen'],
                        default=os.environ.get('GEN_PROP_PROVIDER') or 'seedream',
                        help='默认 seedream 使用火山方舟 Agent Plan，旧名称 qwen 自动迁移')
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--keep-raw', action='store_true', help='保留模型生成的原图 <名字>.raw.png')
    args = parser.parse_args()
    if args.provider == 'qwen':
        print('旧生图配置 qwen 已迁移至 Seedream 5.5。', file=sys.stderr)
        args.provider = 'seedream'
    if args.provider not in ('seedream', 'codex'):
        parser.error('GEN_PROP_PROVIDER 只能是 seedream 或 codex')
    if not re.fullmatch(r'[\w -]+', args.name) or not args.name.strip():
        parser.error('名字只用中英文、数字、空格、下划线或短横线')
    palette = args.palette
    if args.visual:
        visual = json.loads(args.visual.read_text(encoding='utf8'))
        if visual.get('道具画风') != 'sticker25d':
            parser.error('道具画风只支持 sticker25d')
        palette = palette or visual.get('配色画风')
    request = prompt(args.subject, palette or PALETTE, args.provider)
    if args.visual:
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
                stderr=subprocess.STDOUT, timeout=900, check=False)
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

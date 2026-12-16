"""Normalize transparent sticker25d props to a common footprint. Requires Pillow."""
import argparse
import json
from pathlib import Path
from PIL import Image


def prepare(files, dest, size):
    if not 128 <= size <= 4096:
        raise ValueError('size 应在 128–4096 之间')
    dest.mkdir(parents=True, exist_ok=True)
    manifest = dest / 'props.json'
    records = json.loads(manifest.read_text(encoding='utf8')) if manifest.exists() else {}
    for src in files:
        out = dest / (src.stem + '.png')
        if out.resolve() == src.resolve():
            raise ValueError('请选择与原图不同的输出目录')
        with Image.open(src) as original:
            rgba = original.convert('RGBA')
        alpha = rgba.getchannel('A')
        bounds = alpha.point(lambda a: 255 if a > 10 else 0).getbbox()
        if not bounds or alpha.getextrema()[0] > 10:
            raise ValueError(f'{src} 需要带透明背景的非空道具')
        cropped = rgba.crop(bounds)
        scale = size * .88 / max(cropped.size)
        sticker = cropped.resize(tuple(max(1, round(x * scale)) for x in cropped.size), Image.Resampling.LANCZOS)
        frame = Image.new('RGBA', (size, size))
        frame.alpha_composite(sticker, ((size-sticker.width)//2, (size-sticker.height)//2))
        frame.save(out, optimize=True)
        records[out.name] = dict(source=src.name, look='sticker25d', bounds=bounds, size=size)
    manifest.write_text(json.dumps(records, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='+', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--size', type=int, default=768)
    args = parser.parse_args()
    prepare(args.images, args.out, args.size)


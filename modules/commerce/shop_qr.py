#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""modules/commerce/shop_qr.py —— 商品/团购带 UTM 参数的链接规范化与二维码 PNG 生成器（原生独立实现）。

用法：
  python modules/commerce/shop_qr.py "https://example.com/item/123" --out qr.png [--source douyin] [--campaign spring]
"""
import argparse
import hashlib
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse


def build_shop_link(raw_url: str, source: str = '', medium: str = 'short_video', campaign: str = '') -> str:
    u = (raw_url or '').strip()
    parsed = urlparse(u)
    if parsed.scheme not in ('http', 'https') or not parsed.netloc:
        raise ValueError(f'无效的商品链接（须以 http:// 或 https:// 开头）：{raw_url}')
    qs = dict(parse_qsl(parsed.query, keep_blank_values=True))
    if source:
        qs.setdefault('utm_source', source)
    if medium and (source or campaign):
        qs.setdefault('utm_medium', medium)
    if campaign:
        qs.setdefault('utm_campaign', campaign)
    return urlunparse(parsed._replace(query=urlencode(qs)))


def render_qr_png(url: str, out_path: Path, size: int = 420) -> dict:
    """优先用 qrcode/segno 生成标准可扫二维码；未安装时退化为确定性高对比占位方阵（并明确标记 fallback）。"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    size = max(160, min(1600, int(size)))

    try:
        import qrcode  # type: ignore
        qr = qrcode.QRCode(border=2, box_size=10)
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(fill_color='#111111', back_color='#ffffff').convert('RGB').resize((size, size))
        img.save(out_path)
        return {'url': url, 'out': str(out_path), 'engine': 'qrcode', 'scannable': True}
    except ImportError:
        pass

    from PIL import Image, ImageDraw
    n = 21
    pad = 2
    cell = size // (n + pad * 2)
    real_sz = cell * (n + pad * 2)
    im = Image.new('RGB', (real_sz, real_sz), (255, 255, 255))
    dr = ImageDraw.Draw(im)

    def draw_finder(r0, c0):
        for r in range(7):
            for c in range(7):
                on = r in (0, 6) or c in (0, 6) or (2 <= r <= 4 and 2 <= c <= 4)
                if on:
                    x0, y0 = (pad + c0 + c) * cell, (pad + r0 + r) * cell
                    dr.rectangle([x0, y0, x0 + cell - 1, y0 + cell - 1], fill=(17, 17, 17))

    draw_finder(0, 0)
    draw_finder(0, n - 7)
    draw_finder(n - 7, 0)
    digest = hashlib.sha256(url.encode('utf-8')).digest()
    bit_i = 0
    for r in range(n):
        for c in range(n):
            if (r < 8 and c < 8) or (r < 8 and c >= n - 8) or (r >= n - 8 and c < 8):
                continue
            b = digest[(bit_i // 8) % len(digest)]
            if (b >> (bit_i % 8)) & 1:
                x0, y0 = (pad + c) * cell, (pad + r) * cell
                dr.rectangle([x0, y0, x0 + cell - 1, y0 + cell - 1], fill=(17, 17, 17))
            bit_i += 1
    im = im.resize((size, size), Image.NEAREST)
    im.save(out_path)
    return {
        'url': url,
        'out': str(out_path),
        'engine': 'pillow_placeholder',
        'scannable': False,
        'hint': '未安装 qrcode 库，当前生成的是占位方阵；需要真扫码请运行 pip install qrcode',
    }


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='商品/团购链接 UTM 拼接与二维码尾卡生成器')
    ap.add_argument('url', help='商品或团购链接（https://...）')
    ap.add_argument('--out', required=True, help='输出 PNG 路径')
    ap.add_argument('--source', default='', help='utm_source（如 douyin / shipinhao）')
    ap.add_argument('--campaign', default='', help='utm_campaign（如 618 / spring）')
    ap.add_argument('--size', type=int, default=420, help='输出尺寸（像素）')
    args = ap.parse_args(argv)

    link = build_shop_link(args.url, source=args.source, campaign=args.campaign)
    res = render_qr_png(link, Path(args.out), size=args.size)
    print(f"已生成二维码：{res['out']}（engine={res['engine']}，scannable={res['scannable']}）\n链接：{res['url']}")
    if res.get('hint'):
        print('提示：' + res['hint'])
    return 0


if __name__ == '__main__':
    sys.exit(main())

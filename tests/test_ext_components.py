# -*- coding: utf-8 -*-
"""验收 5 期全部 100 个华尔街化扩展组件 + 179 张横竖屏实渲样张 + 工程模板集成 + atlas.html 零破图。"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / 'kit'


def test_all_seven_extension_js_bundles_syntax_valid():
    for fn in ('ext_core.js', 'ext_data.js', 'ext_evidence.js', 'ext_logic.js', 'ext_editorial.js', 'ext_tech.js', 'ext_pro.js', 'ext_kits.js'):
        p = KIT / fn
        assert p.is_file(), f'缺少扩展包 {fn}'
        r = subprocess.run(['node', '--check', str(p)], capture_output=True, text=True)
        assert r.returncode == 0, f'{fn} 语法报错: {r.stderr}'


def test_ext_meta_exact_132_components_and_234_previews():
    meta = json.loads((KIT / 'ext_meta.json').read_text(encoding='utf-8-sig'))
    assert len(meta) == 132, f'期望正好 132 个扩展组件，当前为 {len(meta)}'
    ids = [m['id'] for m in meta]
    assert len(set(ids)) == 132, '存在重复的扩展组件 id'

    # 校验 7 个包的精确数量：16 + 22 + 21 + 29 + 12 + 20 + 12 = 132
    by_pack = {}
    for m in meta:
        by_pack[m['pack']] = by_pack.get(m['pack'], 0) + 1
    assert by_pack == {
        'ext_data': 16,
        'ext_evidence': 22,
        'ext_logic': 21,
        'ext_editorial': 29,
        'ext_tech': 12,
        'ext_pro': 20,
        'kits': 12,
    }

    # 校验横竖屏划分：102 双端通用 + 30 横屏专属
    vert_ok = [m for m in meta if not m.get('horizOnly')]
    horiz_only = [m for m in meta if m.get('horizOnly')]
    assert len(vert_ok) == 102
    assert len(horiz_only) == 30

    # 校验全部 132 张横屏实渲图 + 102 张竖屏实渲图真实存在且非空
    for m in meta:
        hp = KIT / 'gallery' / 'ext' / f'{m["id"]}.jpg'
        assert hp.is_file() and hp.stat().st_size > 2000, f'缺少或损坏横屏样张: {hp}'
    for m in vert_ok:
        vp = KIT / 'gallery' / 'ext_v' / f'{m["id"]}.jpg'
        assert vp.is_file() and vp.stat().st_size > 2000, f'缺少或损坏竖屏样张: {vp}'


def test_starters_and_new_film_include_extensions():
    nf = (ROOT / 'scripts' / 'new_film.mjs').read_text(encoding='utf-8')
    sh = (ROOT / 'starter' / 'index.html').read_text(encoding='utf-8')
    sv = (ROOT / 'starter-v' / 'index.html').read_text(encoding='utf-8')
    for fn in ('ext.css', 'ext_core.js', 'ext_data.js', 'ext_evidence.js', 'ext_logic.js', 'ext_editorial.js', 'ext_tech.js', 'ext_pro.js', 'ext_kits.js'):
        assert fn in nf, f'new_film.mjs 漏拷 {fn}'
        assert fn in sh, f'starter/index.html 漏引 {fn}'
        assert fn in sv, f'starter-v/index.html 漏引 {fn}'


def test_atlas_contains_173_horiz_and_136_vert():
    html_text = (KIT / 'gallery' / 'atlas.html').read_text(encoding='utf-8')
    assert '02 横屏场景（173）' in html_text
    assert '03 竖屏场景（136）' in html_text
    assert '05 画面效果 fx（6）' in html_text
    assert 'https://' not in html_text and 'http://' not in html_text


def test_all_309_atlas_component_gifs_exist_and_wired():
    import re
    from PIL import Image
    html_text = (KIT / 'gallery' / 'atlas.html').read_text(encoding='utf-8')
    m = re.search(r'const DATA = (\{.*?\});', html_text, re.S)
    assert m, 'atlas.html 中未找到 DATA 载荷'
    data = json.loads(m.group(1))
    assert len(data['horiz']) == 173
    assert len(data['vpro']) == 136
    gal = KIT / 'gallery'
    for bucket in ('horiz', 'vpro'):
        for item in data[bucket]:
            img = item['img']
            assert img.endswith('.gif'), f'{bucket}/{item["id"]} 未使用 GIF: {img}'
            fp = gal / img
            assert fp.is_file() and fp.stat().st_size > 5000, f'缺少或损坏 GIF: {fp}'
    # 抽检代表性 GIF 确保均为多帧动图
    for rel in ('gif_h/number.gif', 'gif_h/footage.gif', 'gif_h/host.gif', 'gif_v/vp-words.gif', 'gif_v/v-host-cards.gif', 'ext/wideside.gif', 'ext_v/vband.gif'):
        im = Image.open(gal / rel)
        assert getattr(im, 'n_frames', 1) >= 8, f'{rel} 帧数不足'

# -*- coding: utf-8 -*-
"""独立卖货模块（modules/commerce/）全量验收测试。"""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MOD = ROOT / 'modules' / 'commerce'
sys.path.insert(0, str(MOD))

import ad_check  # noqa: E402
import match_commerce  # noqa: E402
import ab_variants  # noqa: E402
import shop_qr  # noqa: E402


def test_commerce_js_syntax_and_6_components_12_gifs():
    js = MOD / 'commerce_kits.js'
    assert js.is_file()
    r = subprocess.run(['node', '--check', str(js)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr

    meta = json.loads((MOD / 'components_meta.json').read_text('utf-8-sig'))
    assert len(meta) == 6
    ids = [m['id'] for m in meta]
    assert set(ids) == {'cm_pricedrop', 'cm_bullets', 'cm_beforeafter', 'cm_countdown', 'cm_cta', 'cm_shopqr'}
    for cid in ids:
        for fn in (f'{cid}.gif', f'{cid}_v.gif'):
            gp = MOD / 'gallery' / fn
            assert gp.is_file() and gp.stat().st_size > 5000, f'缺少或损坏 GIF: {gp}'
            im = Image.open(gp)
            assert getattr(im, 'n_frames', 1) >= 8


def test_commerce_templates_presets_and_exact_391_split():
    cm_t = json.loads((MOD / 'templates.json').read_text('utf-8-sig'))['templates']
    sv_t = json.loads((ROOT / 'modules' / 'store_visit' / 'templates.json').read_text('utf-8-sig'))['templates']
    assert len(cm_t) == 375
    assert len(cm_t) + len(sv_t) == 391
    assert len({x['id'] for x in cm_t} | {x['id'] for x in sv_t}) == 391

    cams = {x['id'] for x in json.loads((MOD / 'camera_presets.json').read_text('utf-8-sig'))['presets']}
    looks = {x['id'] for x in json.loads((MOD / 'look_presets.json').read_text('utf-8-sig'))['presets']}
    assert len(cams) == 22 and len(looks) == 14
    for t in cm_t:
        assert t['look'] in looks
        for v in (t.get('cameraPlan') or {}).values():
            assert v in cams


def test_commerce_ad_check_and_matcher():
    hits = ad_check.scan_text('全网最低价，三天见效根治脱发，纯天然最后3分钟！')
    cats = {h['category'] for h in hits}
    assert {'绝对化用语', '医疗/虚假功效', '需认证宣称', '虚假紧迫营销'} <= cats
    # 最长匹配去重：全网最低价不重复报“最低价”
    terms = [h['term'] for h in hits]
    assert '全网最低价' in terms and '最低价' not in terms

    script = {
        'lines': [
            {'id': 'b01', 'text': '租房桌面总是乱糟糟的怎么收拾'},
            {'id': 'b02', 'text': '拆开看三个硬核参数：容量20000毫安续航三天'},
            {'id': 'b03', 'text': '对比传统款耗时直接缩减一半'},
            {'id': 'b04', 'text': '原价299今天活动到手只要149'},
            {'id': 'b05', 'text': '同款链接放左下角小黄车了刚需看看'},
        ]
    }
    plan = match_commerce.match_commerce_script(script, tpl_id='turntable_hero')
    assert plan['template']['id'] == 'turntable_hero'
    by_id = {s['id']: s['scene'] for s in plan['shots']}
    assert by_id['b02'] == 'cm_bullets'
    assert by_id['b03'] == 'cm_beforeafter'
    assert by_id['b04'] == 'cm_pricedrop'
    assert by_id['b05'] == 'cm_cta'


def test_commerce_ab_variants_shop_qr_and_on_demand_mount(tmp_path):
    film = tmp_path / 'shop_film'
    r = subprocess.run(['node', str(ROOT / 'scripts' / 'new_film.mjs'), str(film), '--vertical', '--module', 'commerce'], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    idx_html = (film / 'index.html').read_text('utf-8')
    assert 'lib/commerce.css' in idx_html and 'lib/commerce_kits.js' in idx_html
    assert 'store_visit' not in idx_html
    assert (film / 'lib' / 'commerce_kits.js').is_file()

    # Dry-run 不落盘
    dry = ab_variants.compile_matrix(film, ['钩子A', '钩子B'], ['链接放左下角了', '刚需自取'], apply=False)
    assert dry['totalVariants'] == 4 and not (film / 'variants').exists()
    # Apply 正式落盘
    app = ab_variants.compile_matrix(film, ['钩子A', '钩子B'], ['链接放左下角了', '刚需自取'], apply=True)
    assert app['totalVariants'] == 4 and (film / 'variants' / 'script_H1_C1.json').is_file()

    # QR 链接与 PNG 生成
    link = shop_qr.build_shop_link('https://shop.example.com/p/1', source='douyin', campaign='618')
    assert 'utm_source=douyin' in link and 'utm_campaign=618' in link
    qr_png = tmp_path / 'qr.png'
    res = shop_qr.render_qr_png(link, qr_png, size=240)
    assert qr_png.is_file() and Image.open(qr_png).size == (240, 240)
    assert res['url'] == link

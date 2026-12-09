# -*- coding: utf-8 -*-
"""独立探店模块（modules/store_visit/）全量验收测试。"""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MOD = ROOT / 'modules' / 'store_visit'
sys.path.insert(0, str(MOD))

import visit_check  # noqa: E402
import match_store_visit  # noqa: E402


def test_store_visit_js_syntax_and_6_components_12_gifs():
    js = MOD / 'store_visit_kits.js'
    assert js.is_file()
    r = subprocess.run(['node', '--check', str(js)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr

    meta = json.loads((MOD / 'components_meta.json').read_text('utf-8-sig'))
    assert len(meta) == 6
    ids = [m['id'] for m in meta]
    assert set(ids) == {'sv_storecard', 'sv_menucheck', 'sv_dealaudit', 'sv_kitchen', 'sv_store2home', 'sv_cta'}
    for cid in ids:
        for fn in (f'{cid}.gif', f'{cid}_v.gif'):
            gp = MOD / 'gallery' / fn
            assert gp.is_file() and gp.stat().st_size > 5000, f'缺少或损坏 GIF: {gp}'
            im = Image.open(gp)
            assert getattr(im, 'n_frames', 1) >= 8


def test_store_visit_templates_and_compliance_matcher():
    sv_t = json.loads((MOD / 'templates.json').read_text('utf-8-sig'))['templates']
    assert len(sv_t) == 16
    assert any(t['id'] == 'store_visit' for t in sv_t)
    assert any(t['id'] == 'open_kitchen' for t in sv_t)
    assert any(t['id'] == 'overnight_report' for t in sv_t)

    hits = visit_check.scan_visit_text('家人们谁懂啊，全市最好吃的火锅，马上撤券闭眼冲')
    cats = {h['category'] for h in hits}
    assert {'绝对化吹捧', '虚假团购紧迫', '油腻探店模板腔'} <= cats

    script = {
        'lines': [
            {'id': 'b01', 'text': '国贸地铁口这家牛腩煲人均68我替你实测了'},
            {'id': 'b02', 'text': '先看三道招牌菜逐项打分'},
            {'id': 'b03', 'text': '直接切后厨明档看现切牛肉和当日日期标签'},
            {'id': 'b04', 'text': '门市价186的双人餐团购99到底值不值'},
            {'id': 'b05', 'text': '定位和团购券挂左下角了路过可以试试'},
        ]
    }
    plan = match_store_visit.match_visit_script(script, tpl_id='open_kitchen')
    assert plan['template']['id'] == 'open_kitchen'
    by_id = {s['id']: s['scene'] for s in plan['shots']}
    assert by_id['b01'] == 'sv_storecard'
    assert by_id['b02'] == 'sv_menucheck'
    assert by_id['b03'] == 'sv_kitchen'
    assert by_id['b04'] == 'sv_dealaudit'
    assert by_id['b05'] == 'sv_cta'


def test_store_visit_on_demand_mount_and_default_purity(tmp_path):
    # 1. 挂载 store_visit 不混入 commerce
    sv_dir = tmp_path / 'visit_film'
    r = subprocess.run(['node', str(ROOT / 'scripts' / 'new_film.mjs'), str(sv_dir), '--vertical', '--module', 'store_visit'], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    html_sv = (sv_dir / 'index.html').read_text('utf-8')
    assert 'lib/store_visit.css' in html_sv and 'lib/store_visit_kits.js' in html_sv
    assert 'commerce' not in html_sv

    # 2. 默认建片不挂载任何业务模块（主库保持纯净）
    fin_dir = tmp_path / 'finance_film'
    r2 = subprocess.run(['node', str(ROOT / 'scripts' / 'new_film.mjs'), str(fin_dir)], capture_output=True, text=True)
    assert r2.returncode == 0, r2.stderr
    html_fin = (fin_dir / 'index.html').read_text('utf-8')
    assert 'commerce' not in html_fin and 'store_visit' not in html_fin

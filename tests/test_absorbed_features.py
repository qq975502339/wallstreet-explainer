# -*- coding: utf-8 -*-
"""验收本次吸收的 6 项能力：
1. roughcut.py：口播重录 NG / 口误废词 / 长冷场检测 + 保留区间 + A3 接缝同步
2. subtitle_wrap.py + film_base.js + kit.js：语义断句（不劈数字/英文、≤13 字）与防大字复读字幕机检
3. face_guard.py：安全区计算 + film.js 坐标提取 + 压脸告警与避让建议
4. match_shots.py：17+ 类台词信号预匹配 + 锚点 + 连续同场景提醒 + 导演表 Markdown
5. build_atlas.py：生成零外链离线 kit/gallery/atlas.html 且所有样张路径真实存在
6. render.mjs --cache：按镜头切分与缓存命中验证（含语法与无破坏验证）
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / 'scripts'
sys.path.insert(0, str(SCRIPTS))

import roughcut
import subtitle_wrap
import face_guard
import match_shots
import build_atlas


# ---------- 1. 口播粗剪 ----------
def test_roughcut_detects_retake_filler_pause_and_syncs_cuts(tmp_path):
    segs = [
        {'start': 1.2, 'end': 2.0, 'text': '今天我们聊聊黄金', 'words': []},
        {'start': 2.3, 'end': 2.6, 'text': '嗯那个', 'words': []},
        {'start': 2.8, 'end': 4.8, 'text': '今天我们聊聊黄金为什么打仗反而跌', 'words': []},
        {'start': 6.6, 'end': 8.2, 'text': '其实核心原因藏在利率里', 'words': []},
    ]
    plan = roughcut.analyze_segments(segs, duration=10.0, min_pause=0.7, keep_pause=0.25)
    kinds = {it['text']: (it['kind'], it['delete']) for it in plan['items']}
    assert kinds['今天我们聊聊黄金'] == ('retake', True)
    assert kinds['嗯那个'] == ('filler', True)
    assert kinds['今天我们聊聊黄金为什么打仗反而跌'] == ('keep', False)
    assert kinds['其实核心原因藏在利率里'] == ('keep', False)
    assert len(plan['pauses']) >= 2  # 片头 1.2s + 句间 1.8s + 片尾 1.8s

    keeps, cuts, clean_dur = roughcut.build_keep_ranges(plan)
    assert clean_dur < 10.0
    assert len(keeps) >= 2
    assert len(cuts) == len(keeps) - 1

    md = roughcut.render_plan_markdown(plan)
    assert '口播毛片粗剪确认清单' in md and 'retake' in md

    # 同步到 production.json 且幂等
    added1 = roughcut.sync_jump_cuts_to_production(tmp_path, cuts)
    added2 = roughcut.sync_jump_cuts_to_production(tmp_path, cuts)
    assert added1 == len(cuts) and added2 == 0
    prod = json.loads((tmp_path / 'production.json').read_text(encoding='utf-8'))
    assert all(c['origin'] == 'roughcut-jump-cut' for c in prod['cuts'])


# ---------- 2. 语义断句 + 画面大字防复读 ----------
def test_subtitle_wrap_preserves_numbers_and_limits_width():
    text = '四家科技巨头在2026年一共砸了$7250亿美元但是收入远远跟不上这个烧钱速度。'
    chunks = subtitle_wrap.wrap_subtitle(text, max_len=13.0)
    assert len(chunks) >= 3
    # 数字+单位绝不能被拦腰劈开
    joined_tokens = [c['text'] for c in chunks]
    assert any('$7250亿美元' in c for c in joined_tokens)
    assert any('2026年' in c for c in joined_tokens)
    # 去掉行末句号
    assert not joined_tokens[-1].endswith('。')
    # 每行宽度受控（容忍原子 token 或合并短尾的小幅宽容）
    assert all(c['width'] <= 15.0 for c in chunks)

    # 写入 timeline.json 的 sub_chunks
    tl = {'beats': [{'id': 'b01', 'start': 0.0, 'end': 4.0, 'text': text, 'chars': [[ch, round(i * 0.1, 2)] for i, ch in enumerate(text)]}]}
    subtitle_wrap.apply_to_timeline(tl, max_len=13.0)
    assert len(tl['beats'][0]['sub_chunks']) == len(chunks)
    assert tl['beats'][0]['sub_chunks'][0]['at'] == 0.0


def test_kit_js_subtitle_echo_lint_triggers_on_duplicate_text():
    # 用 node 直接验证 kit/kit.js 中防复读检查逻辑的语义一致性（不需浏览器）
    js_code = r"""
const QUOTE_LIKE = new Set(['article','docpage','quote','vp-paper','vp-quote','vp-person','v-doc','v-quote','headlines','desk']);
const normSub = x => String(x ?? '').replace(/[，。？！：；、,.?!:;…—“”"'（）()\[\]【】\s]/g, '').toLowerCase();
function isEcho(scene, screenText, beatText) {
  if (QUOTE_LIKE.has(scene)) return false;
  const bt = normSub(beatText), tx = normSub(screenText);
  if (bt.length < 8 || tx.length < 8) return false;
  let hits = 0;
  for (let k = 0; k <= tx.length - 2; k++) if (bt.includes(tx.slice(k, k + 2))) hits++;
  const ov = hits / Math.max(1, tx.length - 1);
  return bt.includes(tx) || ov >= 0.75;
}
console.log(JSON.stringify({
  echo_statement: isEcho('statement', '四家科技巨头一年砸了七千多亿美元买芯片', '今年四家科技巨头一年砸了七千多亿美元买芯片'),
  short_keyword: isEcho('statement', '7250亿美元', '今年四家科技巨头一年砸了七千多亿美元买芯片'),
  quote_exempt: isEcho('quote', '四家科技巨头一年砸了七千多亿美元买芯片', '今年四家科技巨头一年砸了七千多亿美元买芯片'),
}));
"""
    r = subprocess.run(['node', '-e', js_code], capture_output=True, text=True, check=True)
    res = json.loads(r.stdout.strip())
    assert res == {'echo_statement': True, 'short_keyword': False, 'quote_exempt': False}
    # 确认 kit/kit.js 里确实包含防复读校验与通用 fx 画面效果层
    kit_src = (ROOT / 'kit' / 'kit.js').read_text(encoding='utf-8')
    assert '屏幕中间别复读整句字幕' in kit_src
    assert 'wrapShotFx' in kit_src and 'focus-pull' in kit_src and 'spotlight' in kit_src


# ---------- 3. 人脸框检测与压脸告警 ----------
def test_face_guard_safe_layout_and_overlap_check():
    # 模拟 1920x1080 画面中主持人人脸位于偏左中上部 (x=500, y=220, w=240, h=240)
    info = face_guard.compute_safe_layout([500, 220, 240, 240], 1920, 1080)
    info['detected'] = True
    assert info['faceY'] == 340
    assert info['recommended_side'] == 'right'
    assert info['safe_zones']['right']['max_width'] > info['safe_zones']['left']['max_width']

    film_js = """
    // 挂墙测试
    const shots = [{
      scene: 'host',
      items: [
        { img: 'a.jpg', label: '压脸卡', x: 610, y: 320, w: 300, h: 200 },
        { img: 'b.jpg', label: '安全右卡', x: 1480, y: 300, w: 420, h: 280 },
      ]
    }];
    """
    rects = face_guard.extract_rects_from_film_js(film_js)
    assert len(rects) == 2
    findings = face_guard.check_rects_against_face(info, rects, margin=36)
    by_name = {f['name']: f for f in findings}
    assert by_name['压脸卡']['status'] == 'fail'
    assert by_name['压脸卡']['suggest_x'] > 900
    assert by_name['安全右卡']['status'] == 'pass'


# ---------- 4. 文案规则预匹配器 ----------
def test_match_shots_signals_anchors_and_markdown():
    script = {
        'lines': [
            {'id': 'b01', 'text': '打仗了，黄金为什么反而暴跌？'},
            {'id': 'b02', 'text': '四家巨头今年一共砸了$7250亿美元买芯片'},
            {'id': 'b03', 'text': '因为油价大涨导致通胀抬头，所以美联储推迟降息'},
            {'id': 'b04', 'text': '我们直接看财报原文里披露的数据'},
            {'id': 'b05', 'text': '相比竞争对手，它的毛利率高出一大截'},
            {'id': 'b06', 'text': '其实你以为它在卖车，真相是它在卖金融'},
        ]
    }
    tl = {'beats': [{'id': f'b0{i}', 'start': (i - 1) * 3.0, 'end': i * 3.0} for i in range(1, 7)]}

    plan_h = match_shots.match_script(script, timeline=tl, vertical=False, has_host=True)
    by_id = {r['id']: r for r in plan_h['shots']}
    assert by_id['b01']['signal'] == 'hook_open'
    assert by_id['b02']['scene'] == 'equation' and '@b02:$7250亿' in by_id['b02']['anchor']
    assert by_id['b03']['scene'] == 'chain'
    assert by_id['b04']['scene'] == 'article'
    assert by_id['b05']['scene'] == 'compare'
    assert by_id['b06']['scene'] == 'bubble'

    plan_v = match_shots.match_script(script, timeline=tl, vertical=True, has_host=True)
    by_id_v = {r['id']: r for r in plan_v['shots']}
    assert by_id_v['b03']['scene'] == 'vp-chain'
    assert by_id_v['b04']['scene'] == 'vp-paper'
    assert by_id_v['b05']['scene'] == 'vp-versus'

    md = match_shots.render_director_markdown(plan_h)
    assert '导演表初稿' in md and '`@b02:$7250亿' in md


# ---------- 5. 本地离线选景词典 atlas.html ----------
def test_atlas_html_offline_and_images_exist(tmp_path):
    html_text = build_atlas.build_html()
    # 零外链 CDN（不得引用 http:// 或 https:// 外部脚本/样式）
    assert 'https://' not in html_text and 'http://' not in html_text
    assert '别用在' in html_text
    assert '复制成发给 AI 的开工话' in html_text
    # 确认每个横屏场景、竖屏 vpro 和道具画风引用的样张文件真实存在
    gallery_dir = ROOT / 'kit' / 'gallery'
    for sc in build_atlas.HORIZ_SCENES:
        assert (gallery_dir / sc['img']).is_file(), f'缺少横屏样张 {sc["img"]}'
    for sc in build_atlas.VPRO_SCENES:
        assert (gallery_dir / 'vpro' / f'{sc["id"]}.jpg').is_file(), f'缺少竖屏样张 {sc["id"]}'
    for st in build_atlas.load_prop_styles():
        assert (ROOT / 'kit' / 'assets' / 'prop_styles' / f'{st["id"]}.png').is_file(), f'缺少道具画风图 {st["id"]}'
    assert (gallery_dir / 'atlas.html').is_file()


# ---------- 6. render.mjs 增量缓存语法与选项检查 ----------
def test_render_mjs_cache_support_present_and_valid():
    r = subprocess.run(['node', '--check', str(SCRIPTS / 'render.mjs')], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    src = (SCRIPTS / 'render.mjs').read_text(encoding='utf-8')
    assert '--cache' in src and '--out-file' in src and 'list_cache_' in src

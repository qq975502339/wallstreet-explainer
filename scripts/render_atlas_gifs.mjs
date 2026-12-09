// scripts/render_atlas_gifs.mjs —— 批量实渲全部 309 个组件（173 横屏 + 136 竖屏）的真实动效 GIF 小样
// 覆盖：
//   - core_h (41)  -> kit/gallery/gif_h/<id>.gif    (480x270)
//   - core_v (34)  -> kit/gallery/gif_v/<id>.gif    (270x394)
//   - ext_h  (132) -> kit/gallery/ext/<id>.gif      (480x270)
//   - ext_v  (102) -> kit/gallery/ext_v/<id>.gif    (270x394)
//
// 用法：
//   node scripts/render_atlas_gifs.mjs
//   node scripts/render_atlas_gifs.mjs --only number,bars,vp-words,kline
//   node scripts/render_atlas_gifs.mjs --only core_h --concurrency 6
//   node scripts/render_atlas_gifs.mjs --skip-existing
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let LOCAL = {};
try { LOCAL = JSON.parse(fsSync.readFileSync(path.join(ROOT, 'scripts/local.json'), 'utf8')); } catch {}

function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_FROM, LOCAL.playwright_from, path.join(ROOT, 'package.json'), fileURLToPath(import.meta.url)].filter(Boolean)) {
    try { return createRequire(t)('playwright'); } catch {}
  }
  throw new Error('找不到 playwright');
}
const {chromium} = loadPlaywright();
const FFMPEG = LOCAL.ffmpeg || 'ffmpeg';

const args = process.argv.slice(2);
const arg = (k, d = null) => { const i = args.indexOf(k); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; };
const has = k => args.includes(k);
const ONLY = arg('--only', '') ? new Set(arg('--only').split(',').map(s => s.trim()).filter(Boolean)) : null;
const CONCURRENCY = Math.max(1, Math.min(10, parseInt(arg('--concurrency', '6'), 10) || 6));
const SKIP_EXISTING = has('--skip-existing');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
};

const PH = 'assets/kit/ph/';

// ---------- 41 个核心横屏场景演示参数（数值时刻，确保 0..3.6s 内完整演示动效） ----------
const CORE_H_DEMOS = {
  number: {scene: 'number', says: '四家加起来一年 7250 亿', value: '$7250亿', brow: '四家 · 2026 AI 资本开支', en: 'BIG FOUR · AI CAPEX 2026', roll: {from: '$1800亿', at: 0.3, stop: 2.3}},
  equation: {scene: 'equation', says: '一年七千多亿摊到每天二十亿', brow: '四家 · 2026 AI 资本开支', en: 'BIG FOUR · AI CAPEX',
    terms: [{value: '$7250亿', label: '一年', at: 0.2}, {op: '÷'}, {value: '365', label: '天', at: 1.0}, {op: '≈'}, {value: '$20亿', label: '每天', at: 1.9}]},
  change: {scene: 'change', says: '两年市值涨了七成多', brow: '英伟达 · 市值', en: 'NVIDIA · MARKET CAP',
    from: {value: '$3万亿', label: '2024 年'}, to: {value: '$5.2万亿', label: '2026 年', at: 1.1}, mult: '×1.7'},
  stats: {scene: 'stats', says: '投入估值市值放在一起看',
    items: [{label: '四家一年投入', value: '$7250亿', at: 0.25}, {label: 'OpenAI 估值', value: '$8520亿', at: 1.05}, {label: '英伟达市值', value: '$5.2万亿', at: 1.85}]},
  bars: {scene: 'bars', says: '投入和回报差一大截',
    bars: [{label: '每年砸进去', value: '$7250亿', color: 'red', at: 0.25}, {label: '收回来的', value: '?', n: 900, color: 'slate', at: 1.15}],
    gap: {at: 2.0, a: 1, b: 0, text: '差一大截'}},
  versus: {scene: 'versus', says: 'OpenAI 估值很高收入很小',
    items: [{id: 'val', name: '估值', color: 'openai', tag: {label: 'OpenAI 估值', value: '$8520亿'}}, {id: 'rev', name: '收入', color: 'openai', tag: {label: '今年收入', value: '$360亿'}, at: 1.2}]},
  chart: {scene: 'chart', says: '累计净烧钱', title: 'OpenAI 累计净烧钱（示意）', en: 'Cumulative cash burn',
    x: ['2026', '2027', '2028', '2029', '2030'], values: [-120, -380, -860, -1600, -2780], unit: '亿',
    draw: {at: 0.3, until: 2.4}, total: {label: '累计净烧', from: '$0', to: '-$2780亿'}},
  line: {scene: 'line', says: '日线走势',
    data: {points: [['2025-01-02', 100], ['2025-02-02', 118], ['2025-03-02', 112], ['2025-04-02', 140], ['2025-05-02', 165], ['2025-06-02', 150], ['2025-07-02', 190], ['2025-08-02', 220], ['2025-09-02', 210], ['2025-10-02', 260], ['2025-11-02', 300]]},
    title: '示意走势（演示数据）', en: 'DEMO LINE', draw: {at: 0.25, until: 2.3}, marks: [{at: 1.45, date: '2025-06-02', text: '回踩'}]},
  share: {scene: 'share', says: '英伟达一家占了八成左右', title: '全球 AI 芯片',
    parts: [{label: '英伟达', value: 80, color: 'nvidia'}, {label: '其他', value: 20, color: 'slate'}], focus: [{at: 1.3, i: 0}]},
  ranking: {scene: 'ranking', says: '排个队差距一眼可见', title: '示例数据 · 资本开支对比',
    rows: [{name: '公司甲', value: '$1800亿', color: 'blue'}, {name: '公司乙', value: '$1500亿', color: 'steel'}, {name: '公司丙', value: '$1200亿', color: 'amber'},
      {name: '公司丁', value: '$900亿', color: 'teal'}, {name: '公司戊', value: '$500亿', color: 'brick'}, {name: '公司己', value: '$300亿', color: 'slate'}],
    climb: 0.4},
  compare: {scene: 'compare', says: '甲赚得多乙长得快', brow: '示例数据 · 逐项对比',
    left: {title: '公司甲', color: 'green'}, right: {title: '公司乙', color: 'red'},
    rows: [{label: '营收', left: '$600亿', right: '$250亿', win: 'left', at: 0.4},
      {label: '利润率', left: '55%', right: '10%', win: 'left', at: 1.2},
      {label: '增速', left: '20%', right: '60%', win: 'right', at: 2.0}]},
  calc: {scene: 'calc', says: '现场算账', title: '咖啡开销计算器（演示）', sub: '每天一杯',
    fields: [{l: '每杯价格', v: '30', u: '元', at: 0.35}, {l: '一年天数', v: '365', u: '天', at: 1.15}],
    res: [{l: '一年花费', f: '30×365', v: 10950, u: '元', at: 1.95, total: true}]},
  stack: {scene: 'stack', says: '钱一张张叠成堆', n: 12, value: '$12万', brow: '叠了十二张', unit: '一张 = 一个月房租（演示）'},
  grid: {scene: 'grid', says: '百格比例', n: 100, hi: 37, hiAt: 0.9, value: '37%', brow: '受影响比例', label: '100 个样本（演示）'},
  discs: {scene: 'discs', says: '砸钱的是这四家',
    items: [{id: 'goog', name: '谷歌', color: 'google', at: 0.3}, {id: 'msft', name: '微软', color: 'microsoft', at: 0.85}, {id: 'amzn', name: '亚马逊', color: 'amazon', at: 1.4}, {id: 'meta', name: 'Meta', color: 'meta', at: 1.95}],
    steps: [{at: 2.55, light: 'all'}]},
  network: {scene: 'network', says: '钱在三家之间转了一圈',
    nodes: [{id: 'nvda', name: '英伟达', color: 'nvidia', photo: PH + 'face_a.jpg'}, {id: 'oai', name: 'OpenAI', color: 'openai', photo: PH + 'face_b.jpg'}, {id: 'orcl', name: '甲骨文', color: 'oracle', photo: PH + 'face_c.jpg'}],
    links: [{from: 'nvda', to: 'oai', text: '投资'}, {from: 'oai', to: 'orcl', text: '买算力'}, {from: 'orcl', to: 'nvda', text: '买芯片'}],
    steps: [{at: 0.2, focus: 'nvda'}, {at: 0.85, link: 'nvda>oai', focus: ['nvda', 'oai']}, {at: 1.55, link: 'oai>orcl', focus: ['oai', 'orcl']}, {at: 2.2, link: 'orcl>nvda', focus: 'all', loop: ['nvda>oai', 'oai>orcl', 'orcl>nvda']}]},
  flow: {scene: 'flow', says: '步骤流程图',
    nodes: [{id: 'c1', title: '算力', color: 'steel', pos: [0, 0], at: 0.2}, {id: 'c2', title: '模型', color: 'navy', pos: [1, 0], at: 0.75}, {id: 'c3', title: '应用', color: 'teal', pos: [2, 0], at: 1.3}, {id: 'c4', title: '收回钱', color: 'red', pos: [3, 0], at: 1.85}],
    links: [{from: 'c1', to: 'c2'}, {from: 'c2', to: 'c3'}, {from: 'c3', to: 'c4'}],
    steps: [{at: 0.9, mark: {c1: 'ok'}}, {at: 1.5, mark: {c2: 'ok'}}, {at: 2.1, mark: {c3: 'ok'}}, {at: 2.55, focus: 'c4', gray: 'c4'}]},
  chain: {scene: 'chain', says: '因果传导链',
    items: [{at: 0.2, title: '打仗', img: PH + 'city.jpg'}, {at: 0.85, title: '油价', img: PH + 'chip.jpg'}, {at: 1.5, title: '通胀', img: PH + 'crowd.jpg'}, {at: 2.15, title: '利率', img: PH + 'news_a.jpg'}]},
  tree: {scene: 'tree', says: '利润拆成收入和成本',
    root: {id: 'p', l: '利润', t: 0.2, c: [
      {id: 'r', l: '收入', op: '+', t: 0.75, c: [{l: '咖啡', t: 1.25}, {l: '甜点', t: 1.55}]},
      {id: 'c', l: '成本', op: '−', t: 1.85, c: [{l: '原料', t: 2.2}, {l: '房租', t: 2.45}, {l: '人工', t: 2.7}]}]},
    focus: [[0.8, 'r'], [1.9, 'c']]},
  timeline: {scene: 'timeline', says: '三年时间线',
    nodes: [{id: 'y22', year: '2022', title: 'ChatGPT 上线', color: 'openai', at: 0.3}, {id: 'y24', year: '2024', title: '市值破三万亿', color: 'nvidia', at: 1.25}, {id: 'y26', year: '2026', title: '四家砸 7250 亿', color: 'red', at: 2.2}]},
  map: {scene: 'map', says: '跨三地芯片航线',
    nodes: [{id: 'ca', lon: -121.96, lat: 37.35, label: '加州 · 设计', at: 0.25}, {id: 'hc', lon: 120.97, lat: 24.8, label: '新竹 · 制造', at: 1.05}, {id: 'nl', lon: 5.4, lat: 51.41, label: '荷兰 · 光刻机'}],
    links: [{from: 'ca', to: 'hc', text: '设计图'}, {from: 'nl', to: 'hc', text: '光刻机'}],
    steps: [{at: 1.15, link: 'ca>hc'}, {at: 1.9, show: 'nl', link: 'nl>hc', focus: 'all'}]},
  cards3d: {scene: 'cards3d', says: '一群里拎出一个',
    cards: [{title: '美国'}, {title: '欧盟'}, {title: '日本'}, {title: '英国'}, {title: '法国'}, {title: '德国'}, {title: '韩国'}, {title: '印度'}],
    key: 0, keyAt: 1.15, text: {zh: '出手最大', at: 1.65}},
  board: {scene: 'board', says: '自由世界白板', layout: 'row', pre: 'gray',
    nodes: [{id: 'a', type: 'disc', name: '上游算力', color: 'nvidia', r: 145, at: 0.25}, {id: 'b', type: 'card', title: '核心模型', sub: '烧钱黑洞', color: 'openai', at: 1.05}, {id: 'c', type: 'disc', name: '下游变现', color: 'gold', r: 145, at: 1.85}],
    links: [{from: 'a', to: 'b', text: '买卡'}, {from: 'b', to: 'c', text: 'API'}],
    steps: [{at: 1.2, link: 'a>b'}, {at: 2.0, link: 'b>c', focus: 'all'}]},
  person: {scene: 'person', says: '人物立于巨字前', img: PH + 'person.png', color: 'nvidia', words: ['5.2', '万亿'], brow: '英伟达 · 市值', en: 'NVIDIA · MARKET CAP',
    flip: [{at: 1.55, words: ['全球', '第一']}]},
  profile: {scene: 'profile', says: '人物档案卡', name: '黄仁勋', en: 'Jensen Huang', title: '英伟达创始人、CEO', img: PH + 'person.png', color: 'nvidia',
    facts: [{text: '1993 年创立英伟达', at: 0.45}, {text: '从游戏显卡做起', at: 1.2}, {text: '掌舵三十余年', at: 1.95}]},
  quote: {scene: 'quote', says: '当事人原话卡', text: '买得越多，省得越多。', hl: '省得越多', hlAt: 1.25,
    who: {name: '黄仁勋', title: '英伟达 CEO', photo: PH + 'face_a.jpg', color: 'nvidia'},
    orig: 'The more you buy, the more you save.', source: '2023 年台北电脑展'},
  host: {scene: 'host', says: '真人口播墙上挂证', zoom: [{at: 0, s: 1.0}, {at: 1.6, s: 1.09, x: -0.35}],
    items: [{at: 0.35, img: PH + 'chip.jpg', label: 'AI 芯片', x: 1480, y: 340, w: 460, h: 300, side: 'r'}, {at: 1.15, value: '$7250亿', vlabel: '四家年投入', x: 430, y: 360, w: 420, h: 220, side: 'l'}]},
  footage: {scene: 'footage', says: '全屏真实实拍', img: PH + 'chip.jpg', settle: true, push: [1.0, 1.09]},
  montage: {scene: 'montage', says: '快切串烧+前景钉物', pin: {value: '$7250亿', brow: '一年'}, items: [PH + 'site.jpg', PH + 'servers.jpg', PH + 'chip.jpg', PH + 'city.jpg']},
  frames: {scene: 'frames', says: '多画框并列', pin: {value: '$7250亿'},
    items: [{img: PH + 'chip.jpg', label: '芯片', at: 0.3}, {img: PH + 'servers.jpg', label: '数据中心', at: 1.1}], fill: {i: 0, at: 2.35}},
  article: {scene: 'article', says: '原文截图刷黄',
    mock: {source: '报道', date: '2026-10-02', title: 'OpenAI 预计 2030 年前累计烧钱约 2780 亿美元',
      body: ['报道称，这家公司在算力上的投入会继续增加，收入的增长暂时追不上支出。'], mark: '2780 亿美元'},
    zoom: 0.9, stamp: {text: '已核实', color: 'green', at: 2.05}},
  docpage: {scene: 'docpage', says: '逐字条款页',
    paras: [['title', '关于渐进式调整政策条款的说明'], ['meta', '2024 年 9 月 · 第二条'], ['gap', ''],
      ['p', '第二条 自实施之日起，将最低缴费年限[[0|由十五年逐步提高至二十年]]，每年稳步调整六个月。']],
    marks: [{at: 1.35, kind: 'hl'}], zoom: 0.7},
  desk: {scene: 'desk', says: '新闻桌面摊开',
    items: [{img: PH + 'news_a.jpg', at: 0.25}, {img: PH + 'news_b.jpg', at: 0.8, hl: [176, 306, 272, 80]}, {img: PH + 'news_c.jpg', at: 1.35}],
    all: 1.85, read: {i: 1, at: 2.3}},
  popup: {scene: 'popup', says: '证据弹出小窗', img: PH + 'tv.jpg', back: 3.35},
  headlines: {scene: 'headlines', says: '媒体标题墙',
    items: [{src: '资讯', date: '10-02', title: 'AI 芯片还要排多久的队'}, {src: '评论', date: '10-05', title: '数据中心的电从哪里来'},
      {src: '资讯', date: '10-08', title: '大模型价格战打到了几分钱'}, {src: '问答', date: '10-11', title: '这钱什么时候能赚回来？'},
      {src: '视频', date: '10-13', title: '一年砸七千亿到底值不值'}, {src: '资讯', date: '10-16', title: '算力租金还在涨'}],
    pick: {i: 3, at: 1.3}, mark: '什么时候能赚回来'},
  device: {scene: 'device', says: '设备产品界面', img: PH + 'app.jpg', hl: [48, 1150, 984, 250], zoom: 1.15, label: '掏钱的人（示意）'},
  title: {scene: 'title', says: '片名卡', title: 'AI到底有多烧钱', brow: '$725,000,000,000', en: 'How much is AI burning',
    items: [PH + 'servers.jpg', PH + 'site.jpg', PH + 'city.jpg', PH + 'chip.jpg']},
  agenda: {scene: 'agenda', says: '长片目录进度', title: 'AI 这笔钱，分四段讲',
    items: ['钱从哪来', '钱去哪了', '谁在赚钱', '能不能赚回来'], at: [0.3, 0.95, 1.6, 2.25]},
  statement: {scene: 'statement', says: '核心金句大字', brow: '说到底', lines: ['卖铲子的', '最赚钱'], hl: ['最赚钱'], at: [0.35, 1.25],
    items: [PH + 'site.jpg', PH + 'servers.jpg', PH + 'chip.jpg']},
  flash: {scene: 'flash', says: '开头快闪钩子', keyword: '烧钱',
    items: [{cat: '资讯 · 10-02', left: '大模型的', right: '竞赛', sum: '投入都在涨'}, {cat: '问答 · 10-05', left: 'AI 到底有多', right: '？', sum: '开放问题'},
      {cat: '视频 · 10-08', left: '数据中心', right: '千亿级', sum: '算力竞赛'}, {cat: '讨论 · 10-13', left: '这样', right: '值不值', sum: '激烈争论'},
      {cat: '问答 · 10-20', left: '谁在', right: '谁在赚钱', sum: '资金流向'}, {cat: '视频 · 10-24', left: '一年', right: '七千亿', sum: '总投入'}]},
  bubble: {scene: 'bubble', says: '误区气泡打叉',
    items: [{who: '网友甲', text: '买黄金保值', at: 0.25}, {who: '网友乙', text: '乱世才买黄金', at: 0.85}, {who: '网友丙', text: '黄金不会跌', at: 1.45}],
    pick: {i: 2, at: 2.15}},
};

// ---------- 34 个核心竖屏场景演示参数（20 个 vp-* + 14 个 v-*） ----------
const CORE_V_DEMOS = {
  'vp-words': {scene: 'vp-words', says: '口播重词卡点', zoom: [{at: 0, s: 1.0}, {at: 1.2, s: 1.12}], en: 'PLOT TWIST',
    words: [{text: '英伟达', at: 0.3, col: 'white'}, {text: '又反转了', at: 1.25, col: 'accent', fx: 'flip'}]},
  'vp-newspile': {scene: 'vp-newspile', says: '新闻卡摞叠', bg: PH + 'city.jpg', brow: '上周 · 财经热搜',
    items: [{img: PH + 'news_a.jpg', pic: PH + 'stage.jpg', pos: '50% 24%', at: 0.25}, {img: PH + 'news_b.jpg', at: 0.9}, {img: PH + 'news_c.jpg', pic: PH + 'servers.jpg', pos: '50% 40%', at: 1.55}],
    stamp: {text: '辞职', en: 'RESIGNED', at: 2.25}},
  'vp-person': {scene: 'vp-person', says: '当事人抠像+原话', cut: PH + 'person.png', bg: PH + 'stage.jpg', brow: '创始人 · 首次发声',
    name: '黄仁勋', sub: '昨天 · 公开发文', quote: '若符合公司利益，愿意重返岗位', cardOut: 1.9,
    lines: ['愿意重返', 'CEO岗位'], at: [0.35, 1.15]},
  'vp-reject': {scene: 'vp-reject', says: '反转/被拒砸字', zoom: [{at: 0, s: 1.08}, {at: 1.35, s: 1.22}],
    stamp: {text: '不买账', at: 0.45}, drop: {text: '泼冷水', at: 1.45}},
  'vp-paper': {scene: 'vp-paper', says: '报头原文刷黄', img: PH + 'news_a.jpg', mast: '财经观察报', mastSub: 'FINANCIAL OBSERVER', brow: '财报电话会', title: '董事长<em>亲口说</em>',
    hl: [{x: 0.12, y: 0.28, w: 0.65, h: 0.1, at: 1.1}], tag: {text: '董事会正式回应', at: 1.85}},
  'vp-verdict': {scene: 'vp-verdict', says: '全片最重结论', hero: true, lines: ['董事会拍板', '不让回'], bg: PH + 'servers.jpg', cut: PH + 'person.png', at: [0.3, 1.15],
    en: 'THE BOARD SAYS NO', sub: '财报电话会正式声明', note: {label: '核心原话', text: '无意让他<em>恢复原职</em>'}},
  'vp-voices': {scene: 'vp-voices', says: '各方表态被压下', zoom: [{at: 0, s: 1.08}, {at: 1.7, s: 1.2}],
    items: [{img: PH + 'face_a.jpg', name: '投资人甲', tag: '对冲基金创始人', say: '错上加错', at: 0.3},
      {img: PH + 'face_b.jpg', name: '投资人乙', tag: '科技行业观察', say: '是个错误', at: 1.0}],
    deny: {at: 1.75}, bar: {text: '立规矩', en: 'RULES', at: 2.15}},
  'vp-number': {scene: 'vp-number', says: '收尾巨数', zoom: 1.0, value: '1158', unit: '亿美元', label: '单季营收 · 同比', pct: '+103%', at: 0.45},
  'vp-ask': {scene: 'vp-ask', says: '抛问观众大问号', lines: ['黄金为什么', '反而跌'], at: [0.3, 1.1]},
  'vp-bars': {scene: 'vp-bars', says: '3D长方柱对比', title: '单季<em>营收</em>', brow: '亿美元', unit: '亿美元',
    items: [{label: '去年同期', value: '570'}, {label: '上季', value: '1010'}, {label: '本季', value: '1158', hl: true}]},
  'vp-versus': {scene: 'vp-versus', says: '双边正面对决', title: '拿着哪个<em>划算</em>', brow: '一年能拿多少',
    left: {name: '黄金', value: '0%', sub: '不生利息'}, right: {name: '美债', value: '4.9%', sub: '每年稳拿'}, win: {side: 'right'}},
  'vp-chain': {scene: 'vp-chain', says: '因果传导链', title: '一环<em>扣一环</em>',
    items: [{title: '打仗推高油价', value: '$104', sub: '国际油价'}, {title: '通胀压不住', value: '3.6%', sub: '美国通胀'}, {title: '美联储加息', sub: '推迟降息'}]},
  'vp-list': {scene: 'vp-list', says: '要点逐条翻出', title: '董事会的<em>三句话</em>',
    items: [{text: '一致接受辞职', mark: 'ok'}, {text: '无意让他复职', mark: 'no', hl: true}, {text: '业务照常推进', sub: '单季营收 1158 亿', mark: 'ok'}]},
  'vp-line': {scene: 'vp-line', says: '真实走势画线', title: '金价<em>走势</em>', unit: '美元/盎司', down: true, source: '示意数据',
    data: [3900, 3960, 4100, 4300, 4480, 4700, 4950, 5180, 5318, 5200, 5050, 4800, 4620, 4500, 4380, 4210, 4100, 3990, 3920, 3899],
    marks: [{i: 8, text: '1月最高 $5,318'}, {i: -1, text: '一年多新低'}]},
  'vp-photo': {scene: 'vp-photo', says: '大窗主图证据', img: PH + 'servers.jpg', title: '核心<em>数据中心</em>', brow: '加州 · 硅谷',
    tags: ['超万卡算力集群', '最新季度投产'], source: '示意照片'},
  'vp-quote': {scene: 'vp-quote', says: '人物引语卡', brow: '公开讲话', lines: ['买得越多', '<em>省得越多</em>'], name: '黄仁勋', tag: '科技企业创始人', img: PH + 'face_a.jpg'},
  'vp-timeline': {scene: 'vp-timeline', says: '日期节点时间线', title: '这<em>一周</em>',
    items: [{date: '11月12日', text: '突然宣布辞职'}, {date: '11月17日', text: '董事会拒绝复职', hl: true}, {date: '11月18日', text: '单季营收创新高'}]},
  'vp-share': {scene: 'vp-share', says: '圆环占比图', title: '市场<em>怎么押</em>', value: '75%', label: '押注年底再加息', note: 'CME FedWatch'},
  'vp-rank': {scene: 'vp-rank', says: '横条排行榜', title: '算力<em>投入排行</em>', brow: '示意数据',
    items: [{name: '巨头甲', value: '$1800亿', hl: true}, {name: '巨头乙', value: '$1500亿'}, {name: '巨头丙', value: '$1200亿'}]},
  'vp-chapter': {scene: 'vp-chapter', says: '分段章节小标', no: '02', title: '钱照赚', en: 'BUSINESS AS USUAL'},

  // 14 个旧版 v- 独有补充场景
  'v-clip': {scene: 'v-clip', says: '实拍宽带画面', img: PH + 'site.jpg', title: '中东还在<em>打</em>', brow: '现场',
    tags: [{text: '油轮还在冒烟', at: 0.4}, {text: '金价掉头往下', at: 1.3}], source: '占位图'},
  'v-phone': {scene: 'v-phone', says: '竖屏手机滑动框', img: PH + 'app.jpg', title: '打开软件', scroll: 0.6,
    tags: [{text: '黄金 -6.9%', at: 0.5}, {text: '满屏绿的', at: 1.4}]},
  'v-collage': {scene: 'v-collage', says: '多图并列拼贴', title: '一根线上',
    items: [{img: PH + 'chip.jpg', label: '金条', at: 0.3}, {img: PH + 'site.jpg', label: '油轮', at: 1.05}, {img: PH + 'stage.jpg', label: '交易所', at: 1.8}]},
  'v-meme': {scene: 'v-meme', says: '梗图吐槽卡', img: PH + 'crowd.jpg', title: '网友：？？？', caption: '说好的乱世买黄金呢'},
  'v-table': {scene: 'v-table', says: '多列横向对比表', title: '放一起比', cols: ['', '黄金', '美债', '美股'],
    rows: [['利息', '没有', '4.9%', '看分红'], ['风险', '中', '低', '高'], ['好卖', '最好卖', '好卖', '好卖']],
    rowAt: [0.35, 1.05, 1.75], hlCol: 1},
  'v-data': {scene: 'v-data', says: '多行指标名+数', title: '三个数',
    rows: [{label: '油价', value: '$104', at: 0.3}, {label: '通胀', value: '3.6%', at: 1.0}, {label: '美债利率', value: '4.9%', hl: true, at: 1.7}]},
  'v-move': {scene: 'v-move', says: '数字原地翻变', title: '金价', label: '美元 / 盎司', from: '4186', to: '3898', at: 0.9, delta: '-6.9%', color: 'red'},
  'v-sum': {scene: 'v-sum', says: '逐项累加算总账', title: '100 万黄金',
    items: [{label: '少赚利息', value: '4.9万', at: 0.3}, {label: '跌价', value: '6.9万', at: 1.05}], total: {label: '一共亏', value: '11.8万', at: 1.85}},
  'v-quiz': {scene: 'v-quiz', says: '互动选择题', q: '问题出在哪？', options: ['战争', '美元', '利率'], answer: 2, at: 1.7},
  'v-brand': {scene: 'v-brand', says: '品牌色块墙', title: '谁说了算',
    items: [{name: '美联储', sub: '加不加息', color: 'navy', keep: true, at: 0.25}, {name: '财政部', sub: '发多少债', color: 'steel', at: 0.75}, {name: '华尔街', sub: '押哪边', color: 'charcoal', at: 1.25}], dimAt: 1.9},
  'v-host': {scene: 'v-host', says: '纯口播景别切', zoom: [{at: 0, s: 1.0}, {at: 1.4, s: 1.15}], caption: '深度解读', name: '主讲人', role: '宏观研究员', nameAt: 0.45},
  'v-host-cards': {scene: 'v-host-cards', says: '口播胸前弹卡片', title: '三个核心变量',
    items: [{title: '油价', value: '$104', at: 0.3}, {title: '通胀', value: '3.6%', at: 1.05}, {title: '利率', value: '4.9%', color: 'gold', at: 1.8}]},
  'v-host-bubbles': {scene: 'v-host-bubbles', says: '口播头两侧气泡',
    items: [{text: '乱世买黄金', mark: '？', at: 0.35}, {text: '打仗应该涨啊', mark: '！', at: 1.15}, {text: '为什么反而跌', mark: '？', at: 1.95}]},
  'v-host-sides': {scene: 'v-host-sides', says: '口播两侧人物照',
    items: [{img: PH + 'face_a.jpg', name: '巨头甲', tag: '算力方', at: 0.4}, {img: PH + 'face_b.jpg', name: '巨头乙', tag: '模型方', at: 1.35}]},
};

function makeHarnessHTML(mode) {
  const isVert = mode === 'ext_v' || mode === 'core_v';
  const W = isVert ? 1080 : 1920;
  const H = isVert ? 1920 : 1080;
  const cssLinks = isVert
    ? '<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/vert.css"><link rel="stylesheet" href="/kit/vpro.css"><link rel="stylesheet" href="/kit/ext.css">'
    : '<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/ext.css">';
  const coreScripts = isVert
    ? '<script src="/kit/vert.js"></script><script src="/kit/vpro.js"></script>'
    : '<script src="/kit/scenes.js"></script><script src="/kit/scenes_plus.js"></script><script src="/kit/host.js"></script>';
  const extScripts = (mode === 'ext_h' || mode === 'ext_v')
    ? `<script src="/kit/ext_core.js"></script>
       <script src="/kit/ext_data.js"></script>
       <script src="/kit/ext_evidence.js"></script>
       <script src="/kit/ext_logic.js"></script>
       <script src="/kit/ext_editorial.js"></script>
       <script src="/kit/ext_tech.js"></script>
       <script src="/kit/ext_pro.js"></script>
       <script src="/kit/ext_kits.js"></script>`
    : '';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
${cssLinks}
<style>html,body{margin:0;background:#0a0c10;overflow:hidden}#stage{position:relative;width:${W}px;height:${H}px;transform-origin:0 0}</style>
</head><body><main id="stage"></main>
<script>window.STAGE={w:${W},h:${H}};</script>
<script src="/scripts/stage25d.js"></script>
<script src="/scripts/film_base.js"></script>
<script src="/scripts/moves.js"></script>
<script src="/kit/kit.js"></script>
${coreScripts}
${extScripts}
<script>
const SW = ${W}, SH = ${H}, MODE = ${JSON.stringify(mode)};
const stage = document.querySelector('#stage');
stage.style.transform = 'scale(' + Math.min(innerWidth / SW, innerHeight / SH) + ')';

let currentFn = null;

function fixImg(v) {
  if (typeof v === 'string') return v.replace(/^assets\\/kit\\/ph\\//, '/kit/assets/ph/');
  if (Array.isArray(v)) return v.map(fixImg);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = fixImg(v[k]); return o; }
  return v;
}

window.loadFonts = async () => {
  try { await document.fonts.ready; } catch {}
};

window.prepareExt = async (id) => {
  const meta = window.KIT_EXT.META[id];
  const T = {fps: 30, duration: 3.6, pre: 0, beats: [{id: 'b01', start: 0, end: 3.6, text: '示例', chars: [['示', 0], ['例', .2]]}], inserts: []};
  const F = {T, A: '/kit/assets/', stage, C: window.KIT.C, B: () => 0, BE: () => 3.6, cue: () => 0, INS: {}, CL: {}, fr: () => '', clipSrc: () => '', shot: () => {}, shots: [], go: () => {}, subAt: () => null};
  const K = {F, T: window.KIT.timer(T), warns: [], shots: []};
  const def = window.KIT.SCENES[id];
  const demo = JSON.parse(JSON.stringify(meta.demo || {}));
  const p = {scene: id, says: meta.use, ...fixImg(demo)};
  const c = {i: 0, t0: 0, t1: 3.6, d: 3.6, T: K.T, K, p, enter: 'cut', prev: null, tag: id, warn: () => {},
    at: v => typeof v === 'number' ? v : 0.4,
    bg: (t, cam, camp, o = {}) => '<div class="k-full" style="z-index:0">' + window.KIT.stage({...o, t}) + '</div>'};
  currentFn = def.make(p, c);
  // 预加载首帧和末帧用到的图片
  stage.innerHTML = currentFn(3.2);
  await Promise.all([...document.images].map(im => im.decode().catch(() => {})));
  return true;
};

window.prepareCore = async (spec) => {
  const isPop = spec.scene === 'popup';
  const dur = isPop ? 4.2 : 3.6;
  const T = {fps: 30, duration: dur, pre: 0, beats: [{id: 'b01', start: 0, end: dur, text: '示例', chars: [['示', 0], ['例', .2]]}], inserts: []};
  const shots = [];
  const F = {
    T, A: '/kit/assets/', stage, C: window.KIT.C,
    B: () => 0, BE: () => dur, cue: () => 0, INS: {}, CL: {host: 120},
    fr: (n) => '/assets/clips/' + n + '/0001.jpg',
    clipSrc: (n) => '/assets/clips/' + n + '/0001.jpg',
    shot: (t0, t1, fn) => { shots.push({t0, t1, fn}); },
    shots, go: () => shots, subAt: () => null
  };
  const K = await window.KIT.use(F);
  if (MODE === 'core_v') {
    await window.KIT_VERT.use(K, {skin: 'dark', pattern: 'chart', brand: '示例频道', host: {name: 'host', fps: 30, w: 1080, h: 1574, faceY: 488, cx: 540}});
    window.KIT_VPRO.theme({accent: '#8a86ee', bg: 'assets/kit/ph/servers.jpg'});
  } else if (spec.scene === 'host') {
    await window.KIT_HOST.use(K, {name: 'host', fps: 30, faceY: 340});
  }
  const list = isPop
    ? [{scene: 'desk', until: 0.5, says: '底镜', items: [{img: 'assets/kit/ph/news_a.jpg', at: 0}]}, {...spec, says: spec.says || 'popup'}]
    : [spec];
  await K.film(list);
  const s = shots[shots.length - 1];
  currentFn = (t) => s.fn(isPop ? 0.5 + t : t);
  stage.innerHTML = currentFn(3.2);
  await Promise.all([...document.images].map(im => im.decode().catch(() => {})));
  return true;
};

window.renderAt = async (t) => {
  stage.innerHTML = currentFn(t);
  await Promise.all([...document.images].filter(im => !im.complete).map(im => im.decode().catch(() => {})));
};
</script></body></html>`;
}

function runFfmpegGif(frameDir, outGif) {
  return new Promise((resolve, reject) => {
    const vf = 'tpad=stop_mode=clone:stop_duration=0.65,split[s0][s1];[s0]palettegen=max_colors=80:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle';
    const cp = spawn(FFMPEG, [
      '-y', '-loglevel', 'error',
      '-framerate', '8',
      '-i', path.join(frameDir, 'f_%02d.png'),
      '-vf', vf,
      '-loop', '0',
      outGif,
    ]);
    let err = '';
    cp.stderr.on('data', d => { err += d.toString(); });
    cp.on('error', reject);
    cp.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}: ${err}`)));
  });
}

// 16 个非均匀采样时刻（前 1 秒密采入场动效，后段完整展现主动画与定格）
const TIMES = [0.00, 0.12, 0.25, 0.40, 0.56, 0.74, 0.94, 1.16, 1.40, 1.66, 1.94, 2.24, 2.56, 2.90, 3.25, 3.55];

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath.startsWith('/_harness_')) {
    const m = urlPath.slice('/_harness_'.length, -'.html'.length);
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(makeHarnessHTML(m));
    return;
  }
  if (urlPath === '/assets/clips/counts.json') {
    res.writeHead(200, {'Content-Type': 'application/json'}).end('{"host":120}');
    return;
  }
  if (urlPath === '/assets/cut/host/box.json') {
    res.writeHead(200, {'Content-Type': 'application/json'}).end('{"src_w":1920,"src_h":1080,"cx":[960]}');
    return;
  }
  let fp;
  if (urlPath.startsWith('/assets/kit/')) {
    fp = path.join(ROOT, 'kit', 'assets', urlPath.slice('/assets/kit/'.length));
  } else if (urlPath.startsWith('/assets/clips/host/')) {
    fp = path.join(ROOT, 'kit', 'assets', 'ph', 'stage.jpg');
  } else if (urlPath.startsWith('/assets/cut/host/')) {
    fp = path.join(ROOT, 'kit', 'assets', 'ph', 'person.png');
  } else {
    fp = path.join(ROOT, urlPath.replace(/^\/+/, ''));
  }
  try {
    const buf = await fs.readFile(fp);
    res.writeHead(200, {'Content-Type': MIME[path.extname(fp).toLowerCase()] ?? 'application/octet-stream'}).end(buf);
  } catch {
    res.writeHead(404).end();
  }
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const launchOpt = {args: ['--force-color-profile=srgb', '--disable-lcd-text']};
let browser;
try { browser = await chromium.launch(launchOpt); }
catch { browser = await chromium.launch({...launchOpt, channel: 'msedge'}); }

// 先读取 132 个扩展组件 ID
const probe = await browser.newPage({viewport: {width: 480, height: 270}});
await probe.goto(`http://127.0.0.1:${port}/_harness_ext_h.html`, {waitUntil: 'load'});
const extMeta = await probe.evaluate(() => window.KIT_EXT.META);
await probe.close();

const extAllIds = Object.keys(extMeta);
const extVertIds = extAllIds.filter(id => !extMeta[id].horizOnly);

const outDirs = {
  core_h: path.join(ROOT, 'kit/gallery/gif_h'),
  core_v: path.join(ROOT, 'kit/gallery/gif_v'),
  ext_h: path.join(ROOT, 'kit/gallery/ext'),
  ext_v: path.join(ROOT, 'kit/gallery/ext_v'),
};
for (const d of Object.values(outDirs)) await fs.mkdir(d, {recursive: true});

const tasks = [];
const want = (bucket, id) => !ONLY || ONLY.has(bucket) || ONLY.has(id);

for (const [id, spec] of Object.entries(CORE_H_DEMOS)) {
  if (want('core_h', id)) tasks.push({bucket: 'core_h', id, spec, out: path.join(outDirs.core_h, `${id}.gif`), vert: false});
}
for (const [id, spec] of Object.entries(CORE_V_DEMOS)) {
  if (want('core_v', id)) tasks.push({bucket: 'core_v', id, spec, out: path.join(outDirs.core_v, `${id}.gif`), vert: true});
}
for (const id of extAllIds) {
  if (want('ext_h', id)) tasks.push({bucket: 'ext_h', id, out: path.join(outDirs.ext_h, `${id}.gif`), vert: false});
}
for (const id of extVertIds) {
  if (want('ext_v', id)) tasks.push({bucket: 'ext_v', id, out: path.join(outDirs.ext_v, `${id}.gif`), vert: true});
}

const todo = [];
for (const t of tasks) {
  if (SKIP_EXISTING && fsSync.existsSync(t.out) && fsSync.statSync(t.out).size > 2000) continue;
  todo.push(t);
}

console.log(`准备渲染 ${todo.length}/${tasks.length} 个组件 GIF（并发 ${CONCURRENCY}）...`);
const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'atlas_gif_'));
const tStart = Date.now();
let done = 0;
const failures = [];

// 按 bucket 分组跑，每个 worker 复用同一类型页面，零重复加载脚本
const buckets = ['core_h', 'core_v', 'ext_h', 'ext_v'];
for (const bucket of buckets) {
  const list = todo.filter(t => t.bucket === bucket);
  if (!list.length) continue;
  const isVert = bucket === 'core_v' || bucket === 'ext_v';
  const vp = isVert ? {width: 270, height: 480} : {width: 480, height: 270};
  const clip = isVert ? {x: 0, y: 0, width: 270, height: 394} : undefined;
  let idx = 0;

  const workers = Array.from({length: Math.min(CONCURRENCY, list.length)}, async (_, wi) => {
    const page = await browser.newPage({viewport: vp});
    const pageErrs = [];
    page.on('pageerror', e => pageErrs.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/_harness_${bucket}.html`, {waitUntil: 'load'});
    await page.evaluate(() => window.loadFonts());
    while (true) {
      const i = idx++;
      if (i >= list.length) break;
      const item = list[i];
      const fdir = path.join(tmpBase, `${bucket}_${item.id}_${wi}`);
      await fs.mkdir(fdir, {recursive: true});
      try {
        pageErrs.length = 0;
        if (bucket.startsWith('ext_')) await page.evaluate(x => window.prepareExt(x), item.id);
        else await page.evaluate(x => window.prepareCore(x), item.spec);
        for (let fi = 0; fi < TIMES.length; fi++) {
          await page.evaluate(tt => window.renderAt(tt), TIMES[fi]);
          const fp = path.join(fdir, `f_${String(fi).padStart(2, '0')}.png`);
          await page.screenshot({path: fp, type: 'png', clip});
        }
        await runFfmpegGif(fdir, item.out);
        if (pageErrs.length) throw new Error('pageerror: ' + pageErrs.join('; '));
        done++;
        if (done % 15 === 0 || done === todo.length) {
          const sec = ((Date.now() - tStart) / 1000).toFixed(1);
          const kb = Math.round(fsSync.statSync(item.out).size / 1024);
          console.log(`[${done}/${todo.length}] ${bucket}/${item.id}.gif (${kb} KB) · ${sec}s`);
        }
      } catch (e) {
        failures.push({bucket, id: item.id, err: e.message});
        console.error(`FAIL ${bucket}/${item.id}: ${e.message}`);
      } finally {
        await fs.rm(fdir, {recursive: true, force: true}).catch(() => {});
      }
    }
    await page.close();
  });
  await Promise.all(workers);
}

await fs.rm(tmpBase, {recursive: true, force: true}).catch(() => {});
await browser.close();
server.close();

const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
console.log(`完成：${done}/${todo.length} 个 GIF，耗时 ${elapsed}s，失败 ${failures.length} 个`);
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}

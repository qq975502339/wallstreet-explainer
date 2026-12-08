// scripts/render_ext_gallery.mjs —— 批量实渲全部 100 个扩展组件的横屏 (100 张) + 竖屏 (79 张) 真实样张，并导出 kit/ext_meta.json
// 用法：node scripts/render_ext_gallery.mjs
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function loadPlaywright() {
  let local = {};
  try { local = JSON.parse(fsSync.readFileSync(path.join(ROOT, 'scripts/local.json'), 'utf8')); } catch {}
  for (const t of [process.env.PLAYWRIGHT_FROM, local.playwright_from, path.join(ROOT, 'package.json'), fileURLToPath(import.meta.url)].filter(Boolean)) {
    try { return createRequire(t)('playwright'); } catch {}
  }
  throw new Error('找不到 playwright');
}
const {chromium} = loadPlaywright();

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};

function makeHarnessHTML(vert) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/ext.css">
<style>html,body{margin:0;background:#0a0c10;overflow:hidden}#stage{position:relative;width:${vert?1080:1920}px;height:${vert?1920:1080}px;transform-origin:0 0}</style>
</head><body><main id="stage"></main>
<script>window.STAGE={w:${vert?1080:1920},h:${vert?1920:1080}};</script>
<script src="/scripts/stage25d.js"></script>
<script src="/scripts/film_base.js"></script>
<script src="/scripts/moves.js"></script>
<script src="/kit/kit.js"></script>
<script src="/kit/ext_core.js"></script>
<script src="/kit/ext_data.js"></script>
<script src="/kit/ext_evidence.js"></script>
<script src="/kit/ext_logic.js"></script>
<script src="/kit/ext_editorial.js"></script>
<script src="/kit/ext_tech.js"></script>
<script src="/kit/ext_pro.js"></script>
<script src="/kit/ext_kits.js"></script>
<script>
window.renderOne = async (id) => {
  const meta = window.KIT_EXT.META[id];
  const stage = document.querySelector('#stage');
  const SW = window.STAGE.w, SH = window.STAGE.h;
  stage.style.transform = 'scale(' + Math.min(innerWidth / SW, innerHeight / SH) + ')';
  const T = {fps: 30, duration: 4.0, pre: 0, beats: [{id: 'b01', start: 0, end: 3.8, text: '示例', chars: [['示', 0], ['例', .2]]}], inserts: []};
  const F = {T, A: '/kit/assets/', stage, C: window.KIT.C, B: () => 0, BE: () => 3.8, cue: () => 0, INS: {}, CL: {}, fr: () => '', clipSrc: () => '', shot: () => {}, shots: [], go: () => {}, subAt: () => null};
  const K = {F, T: window.KIT.timer(T), warns: [], shots: []};
  const def = window.KIT.SCENES[id];
  const demo = JSON.parse(JSON.stringify(meta.demo || {}));
  // 把 assets/kit/ph/ 重写为 /kit/assets/ph/
  const fixImg = v => {
    if (typeof v === 'string') return v.replace(/^assets\\/kit\\/ph\\//, '/kit/assets/ph/');
    if (Array.isArray(v)) return v.map(fixImg);
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = fixImg(v[k]); return o; }
    return v;
  };
  const p = {scene: id, says: meta.use, ...fixImg(demo)};
  const c = {i: 0, t0: 0, t1: 4.0, d: 4.0, T: K.T, K, p, enter: 'cut', prev: null, tag: id, warn: () => {}, at: v => typeof v === 'number' ? v : 0.4,
    bg: (t, cam, camp, o = {}) => '<div class="k-full" style="z-index:0">' + window.KIT.stage({...o, t}) + '</div>'};
  const fn = def.make(p, c);
  stage.innerHTML = fn(3.1);
  await Promise.all([...document.images].map(im => im.decode().catch(() => {})));
  return true;
};
</script></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/_harness_h.html') { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(makeHarnessHTML(false)); return; }
  if (urlPath === '/_harness_v.html') { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(makeHarnessHTML(true)); return; }
  try {
    const fp = path.join(ROOT, urlPath.replace(/^\/+/, ''));
    const buf = await fs.readFile(fp);
    res.writeHead(200, {'Content-Type': mime[path.extname(fp).toLowerCase()] ?? 'application/octet-stream'}).end(buf);
  } catch { res.writeHead(404).end(); }
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const opt = {args: ['--force-color-profile=srgb', '--disable-lcd-text']};
let browser;
try { browser = await chromium.launch(opt); }
catch { browser = await chromium.launch({...opt, channel: 'msedge'}); }

const outH = path.join(ROOT, 'kit/gallery/ext');
const outV = path.join(ROOT, 'kit/gallery/ext_v');
await fs.mkdir(outH, {recursive: true});
await fs.mkdir(outV, {recursive: true});

// 1. 横屏 100 张 + 导出元数据
const pageH = await browser.newPage({viewport: {width: 960, height: 540}});
const errsH = [];
pageH.on('pageerror', e => errsH.push(e.message));
await pageH.goto(`http://127.0.0.1:${port}/_harness_h.html`, {waitUntil: 'load'});
const metaMap = await pageH.evaluate(() => window.KIT_EXT.META);
const allIds = Object.keys(metaMap);
const vertIds = allIds.filter(id => !metaMap[id].horizOnly);

for (const id of allIds) {
  await pageH.evaluate(x => window.renderOne(x), id);
  await pageH.screenshot({path: path.join(outH, `${id}.jpg`), type: 'jpeg', quality: 88});
}
await pageH.close();

// 2. 竖屏 79 张（只截上部 83% 画面区，裁掉底部平台黑条，让网页画廊卡片清爽统一）
const pageV = await browser.newPage({viewport: {width: 450, height: 800}});
const errsV = [];
pageV.on('pageerror', e => errsV.push(e.message));
await pageV.goto(`http://127.0.0.1:${port}/_harness_v.html`, {waitUntil: 'load'});
for (const id of vertIds) {
  await pageV.evaluate(x => window.renderOne(x), id);
  await pageV.screenshot({path: path.join(outV, `${id}.jpg`), type: 'jpeg', quality: 88, clip: {x: 0, y: 0, width: 450, height: 656}});
}
await pageV.close();

await browser.close();
server.close();

// 保存干净元数据到 kit/ext_meta.json（去掉 demo 字段，供 build_atlas.py 与测试读取）
const cleanMeta = allIds.map(id => {
  const m = metaMap[id];
  return {id: m.id, name: m.name, pack: m.pack, group: m.group, horizOnly: !!m.horizOnly, vertAlt: m.vertAlt ?? '', use: m.use, avoid: m.avoid, params: m.params ?? ''};
});
await fs.writeFile(path.join(ROOT, 'kit/ext_meta.json'), JSON.stringify(cleanMeta, null, 2) + '\n', 'utf8');

console.log(`实渲完成：横屏 ${allIds.length} 张 -> kit/gallery/ext/，竖屏 ${vertIds.length} 张 -> kit/gallery/ext_v/，元数据 -> kit/ext_meta.json`);
if (errsH.length || errsV.length) {
  console.error('页面报错：', {errsH, errsV});
  process.exit(1);
}

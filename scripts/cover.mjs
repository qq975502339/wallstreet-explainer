#!/usr/bin/env node
// scripts/cover.mjs —— 封面三件套批量生成器（A 大字压底 / B 满图描边 / C 撞色斜切分屏 × 抖音 1080×1440 / 视频号 1080×1260 / 横版 1920×1080）
// 用法：
//   node scripts/cover.mjs --img photo.jpg --l1 "黄金暴涨真相" --l2 "央行在买什么" --tag "深度拆解" --chips "3100+:美元/盎司,1080吨:央行净买" --brand "华尔街深观察" --out out/covers
// 可选：--layouts A,B,C  --ratios douyin,shipin,wide  --face-x 0.5  --face-y 0.3  --hot "#e5b85c"  --bg "#0a0c10"  --dry-run
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RATIOS = {
  douyin: {w: 1080, h: 1440, label: '抖音 3:4'},
  shipin: {w: 1080, h: 1260, label: '视频号 6:7'},
  wide:   {w: 1920, h: 1080, label: '横版 16:9'},
};
export const LAYOUTS = {A: 'cover_a', B: 'cover_b', C: 'cover_c'};

export function parseArgs(argv) {
  const opts = {
    img: '', l1: '黄金暴涨真相', l2: '央行在买什么', tag: '', brand: '',
    chips: [], layouts: ['A', 'B', 'C'], ratios: ['douyin', 'shipin', 'wide'],
    faceX: 0.5, faceY: 0.32, hot: '#e5b85c', bg: '#0a0c10', fg: '#f4f2ec',
    out: path.join(ROOT, 'out', 'covers'), dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = argv[i + 1];
    if (a === '--img') { opts.img = v; i++; }
    else if (a === '--l1') { opts.l1 = v; i++; }
    else if (a === '--l2') { opts.l2 = v; i++; }
    else if (a === '--tag') { opts.tag = v; i++; }
    else if (a === '--brand') { opts.brand = v; i++; }
    else if (a === '--hot') { opts.hot = v; i++; }
    else if (a === '--bg') { opts.bg = v; i++; }
    else if (a === '--fg') { opts.fg = v; i++; }
    else if (a === '--face-x') { opts.faceX = Number(v); i++; }
    else if (a === '--face-y') { opts.faceY = Number(v); i++; }
    else if (a === '--out') { opts.out = path.resolve(v); i++; }
    else if (a === '--layouts') { opts.layouts = v.split(',').map(s => s.trim().toUpperCase()).filter(s => LAYOUTS[s]); i++; }
    else if (a === '--ratios') { opts.ratios = v.split(',').map(s => s.trim().toLowerCase()).filter(s => RATIOS[s]); i++; }
    else if (a === '--chips') {
      opts.chips = v.split(',').map(s => s.trim()).filter(Boolean).slice(0, 3).map(item => {
        const idx = item.indexOf(':');
        return idx > 0 ? [item.slice(0, idx).trim(), item.slice(idx + 1).trim()] : [item, ''];
      });
      i++;
    } else if (a === '--dry-run') { opts.dryRun = true; }
  }
  return opts;
}

function loadPlaywright() {
  let local = {};
  try { local = JSON.parse(fsSync.readFileSync(path.join(ROOT, 'scripts/local.json'), 'utf8')); } catch {}
  for (const t of [process.env.PLAYWRIGHT_FROM, local.playwright_from, path.join(ROOT, 'package.json'), fileURLToPath(import.meta.url)].filter(Boolean)) {
    try { return createRequire(t)('playwright'); } catch {}
  }
  throw new Error('找不到 playwright，请先 npm install');
}

function buildHTML(w, h, sceneId, props) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/ext.css">
<style>html,body{margin:0;background:#0a0c10;overflow:hidden}#stage{position:relative;width:${w}px;height:${h}px}</style>
</head><body><main id="stage"></main>
<script>window.STAGE={w:${w},h:${h}};</script>
<script src="/scripts/stage25d.js"></script><script src="/scripts/film_base.js"></script>
<script src="/scripts/moves.js"></script><script src="/kit/kit.js"></script>
<script src="/kit/ext_core.js"></script><script src="/kit/ext_kits.js"></script>
<script>
const p = ${JSON.stringify(props)};
const T = {fps:30,duration:3,pre:0,beats:[{id:'b01',start:0,end:3,text:'封面',chars:[]}],inserts:[]};
const stage = document.querySelector('#stage');
const F = {T,A:'/kit/assets/',stage,C:window.KIT.C,B:()=>0,BE:()=>3,cue:()=>0,INS:{},CL:{},fr:()=>'',clipSrc:()=>'',shot:()=>{},shots:[],go:()=>{},subAt:()=>null};
const K = {F,T:window.KIT.timer(T),warns:[],shots:[]};
const c = {i:0,t0:0,t1:3,d:3,T:K.T,K,p,enter:'cut',prev:null,tag:'${sceneId}',warn:()=>{},at:v=>typeof v==='number'?v:0.2,bg:()=>''};
const fn = window.KIT.SCENES['${sceneId}'].make(p, c);
stage.innerHTML = fn(2.5);
</script></body></html>`;
}

export async function generateCovers(opts) {
  const jobs = [];
  for (const r of opts.ratios) {
    for (const l of opts.layouts) {
      jobs.push({ratio: r, layout: l, w: RATIOS[r].w, h: RATIOS[r].h, sceneId: LAYOUTS[l], file: path.join(opts.out, `cover_${r}_${l}.jpg`)});
    }
  }
  if (opts.dryRun) return jobs;

  const imgAbs = opts.img ? path.resolve(opts.img) : path.join(ROOT, 'kit/assets/ph/stage.jpg');
  if (!fsSync.existsSync(imgAbs)) throw new Error(`找不到主图：${imgAbs}`);
  await fs.mkdir(opts.out, {recursive: true});

  const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
  let curHTML = '';
  const server = http.createServer(async (req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/_cover.html') { res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(curHTML); return; }
    if (u === '/_img') {
      const buf = await fs.readFile(imgAbs);
      res.writeHead(200, {'Content-Type': mime[path.extname(imgAbs).toLowerCase()] || 'image/jpeg'}).end(buf);
      return;
    }
    try {
      const fp = path.join(ROOT, u.replace(/^\/+/, ''));
      const buf = await fs.readFile(fp);
      res.writeHead(200, {'Content-Type': mime[path.extname(fp).toLowerCase()] || 'application/octet-stream'}).end(buf);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const {chromium} = loadPlaywright();
  const launchOpt = {args: ['--force-color-profile=srgb', '--disable-lcd-text']};
  let browser;
  try { browser = await chromium.launch(launchOpt); }
  catch { browser = await chromium.launch({...launchOpt, channel: 'msedge'}); }

  const props = {
    img: '/_img', tag: opts.tag, l1: opts.l1, l2: opts.l2, chips: opts.chips,
    brand: opts.brand, bg: opts.bg, hot: opts.hot, fg: opts.fg,
    faceX: opts.faceX, faceY: opts.faceY,
  };
  for (const job of jobs) {
    const page = await browser.newPage({viewport: {width: job.w, height: job.h}});
    curHTML = buildHTML(job.w, job.h, job.sceneId, props);
    await page.goto(`http://127.0.0.1:${port}/_cover.html`, {waitUntil: 'networkidle'});
    await page.evaluate(() => Promise.all([...document.images].map(im => im.decode().catch(() => {}))));
    await page.screenshot({path: job.file, type: 'jpeg', quality: 92});
    await page.close();
  }
  await browser.close();
  server.close();
  return jobs;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const jobs = await generateCovers(opts);
  console.log(`封面三件套已生成（${jobs.length} 张）→ ${opts.out}`);
  for (const j of jobs) console.log(`  - ${path.basename(j.file)} (${j.w}x${j.h})`);
}

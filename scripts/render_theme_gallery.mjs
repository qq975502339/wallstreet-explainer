#!/usr/bin/env node
// scripts/render_theme_gallery.mjs —— 实渲 8 套原创骨架皮肤（S01–S08）在真实组件与字幕下的换装样张 → kit/gallery/themes/S01..S08.jpg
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

const HARNESS = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/ext.css"><link rel="stylesheet" href="/kit/theme.css">
<style>
  html,body{margin:0;background:#0a0c10;overflow:hidden}
  #stage{position:relative;width:1920px;height:1080px;transform-origin:0 0}
  .sub{position:absolute;left:80px;right:80px;bottom:48px;text-align:center;font-family:var(--k-ui,sans-serif);font-size:48px;font-weight:800;z-index:40;color:#fff;text-shadow:0 4px 12px rgba(0,0,0,.7)}
</style></head><body><main id="stage"></main>
<script>window.STAGE={w:1920,h:1080};</script>
<script src="/scripts/stage25d.js"></script><script src="/scripts/film_base.js"></script>
<script src="/scripts/moves.js"></script><script src="/kit/kit.js"></script><script src="/kit/theme.js"></script>
<script src="/kit/ext_core.js"></script><script src="/kit/ext_data.js"></script>
<script>
window.renderTheme = async (id) => {
  const stage = document.querySelector('#stage');
  stage.style.transform = 'scale(' + Math.min(innerWidth / 1920, innerHeight / 1080) + ')';
  const cfg = window.KIT.theme(id);
  const T = {fps:30,duration:4,pre:0,beats:[{id:'b01',start:0,end:3.8,text:'示例',chars:[]}],inserts:[]};
  const F = {T,A:'/kit/assets/',stage,C:window.KIT.C,B:()=>0,BE:()=>3.8,cue:()=>0,INS:{},CL:{},fr:()=>'',clipSrc:()=>'',shot:()=>{},shots:[],go:()=>{},subAt:()=>null};
  const K = {F,T:window.KIT.timer(T),warns:[],shots:[]};
  const def = window.KIT.SCENES['kpicards'];
  const p = {
    scene: 'kpicards',
    brow: cfg.id + ' · ' + cfg.name.toUpperCase(),
    title: '全球央行连续三年增持黄金',
    sub: cfg.tagline,
    items: [
      {label: '年度净购金', value: '1,080 吨', delta: '+18.4%', up: true, spark: [45, 58, 62, 88, 102, 108]},
      {label: '现货金价', value: '$3,120', delta: '+34%', up: true, spark: [18, 20, 23, 26, 29, 31]},
      {label: '美债占比', value: '58.4%', delta: '-4.2pt', up: false, spark: [66, 65, 63, 61, 60, 58]}
    ]
  };
  const c = {
    i:0,t0:0,t1:4,d:4,T:K.T,K,p,enter:'cut',prev:null,tag:'kpicards',warn:()=>{},at:v=>typeof v==='number'?v:0.3,
    bg:(t,cam,camp,o={})=>'<div class="k-full" style="z-index:0">'+window.KIT.stage({...o,t})+'</div>'
  };
  const fn = def.make(p, c);
  stage.innerHTML = fn(3.2) + '<div class="sub">这就是同一组镜头一键换皮后的真实成片效果</div>';
  return cfg.id;
};
</script></body></html>`;

const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
const server = http.createServer(async (req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/_theme.html') { res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(HARNESS); return; }
  try {
    const fp = path.join(ROOT, u.replace(/^\/+/, ''));
    const buf = await fs.readFile(fp);
    res.writeHead(200, {'Content-Type': mime[path.extname(fp).toLowerCase()] || 'application/octet-stream'}).end(buf);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const {chromium} = loadPlaywright();
const opt = {args: ['--force-color-profile=srgb', '--disable-lcd-text']};
let browser;
try { browser = await chromium.launch(opt); }
catch { browser = await chromium.launch({...opt, channel: 'msedge'}); }

const outDir = path.join(ROOT, 'kit', 'gallery', 'themes');
await fs.mkdir(outDir, {recursive: true});
const themesJson = JSON.parse(await fs.readFile(path.join(ROOT, 'kit', 'themes.json'), 'utf8'));
const ids = Object.keys(themesJson.themes);

const page = await browser.newPage({viewport: {width: 960, height: 540}});
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${port}/_theme.html`, {waitUntil: 'load'});

for (const id of ids) {
  await page.evaluate(x => window.renderTheme(x), id);
  await page.screenshot({path: path.join(outDir, `${id}.jpg`), type: 'jpeg', quality: 90});
}
await browser.close();
server.close();
if (errs.length) { console.error('渲染报错:', errs); process.exit(1); }
console.log(`8 套皮肤样张实渲完成（${ids.length} 张）→ kit/gallery/themes/`);

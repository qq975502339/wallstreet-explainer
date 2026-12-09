// scripts/render_module_gifs.mjs —— 独立模块（commerce / store_visit）横竖屏动效 GIF 实渲与元数据导出
// 产出：
//   modules/commerce/gallery/<id>.gif    (横屏 480x270) + <id>_v.gif (竖屏 270x394) + components_meta.json
//   modules/store_visit/gallery/<id>.gif (横屏 480x270) + <id>_v.gif (竖屏 270x394) + components_meta.json
// 用法：node scripts/render_module_gifs.mjs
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

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2',
};

const MODULES = [
  {name: 'commerce', css: '/modules/commerce/commerce.css', js: '/modules/commerce/commerce_kits.js', globalKey: 'KIT_COMMERCE'},
  {name: 'store_visit', css: '/modules/store_visit/store_visit.css', js: '/modules/store_visit/store_visit_kits.js', globalKey: 'KIT_STORE_VISIT'},
];

const TIMES = [0.00, 0.14, 0.28, 0.44, 0.62, 0.82, 1.04, 1.28, 1.54, 1.82, 2.12, 2.45, 2.80, 3.15, 3.45];

function makeHTML(mod, isVert) {
  const W = isVert ? 1080 : 1920, H = isVert ? 1920 : 1080;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link rel="stylesheet" href="/kit/kit.css"><link rel="stylesheet" href="/kit/ext.css"><link rel="stylesheet" href="${mod.css}">
<style>html,body{margin:0;background:#0a0c10;overflow:hidden}#stage{position:relative;width:${W}px;height:${H}px;transform-origin:0 0}</style>
</head><body><main id="stage"></main>
<script>window.STAGE={w:${W},h:${H}};</script>
<script src="/scripts/stage25d.js"></script>
<script src="/scripts/film_base.js"></script>
<script src="/scripts/moves.js"></script>
<script src="/kit/kit.js"></script>
<script src="/kit/ext_core.js"></script>
<script src="${mod.js}"></script>
<script>
const SW=${W}, SH=${H};
const stage=document.querySelector('#stage');
stage.style.transform='scale('+Math.min(innerWidth/SW, innerHeight/SH)+')';
let curFn=null;
const fixImg=v=>{
  if(typeof v==='string') return v.replace(/^assets\\/kit\\/ph\\//, '/kit/assets/ph/');
  if(Array.isArray(v)) return v.map(fixImg);
  if(v&&typeof v==='object'){const o={};for(const k in v)o[k]=fixImg(v[k]);return o;}
  return v;
};
window.getMeta=()=>window[${JSON.stringify(mod.globalKey)}].META;
window.prepareComp=async id=>{
  await document.fonts.ready.catch(()=>{});
  const meta=window[${JSON.stringify(mod.globalKey)}].META[id];
  const T={fps:30,duration:3.6,pre:0,beats:[{id:'b01',start:0,end:3.6,text:'示例',chars:[['示',0],['例',.2]]}],inserts:[]};
  const F={T,A:'/kit/assets/',stage,C:window.KIT.C,B:()=>0,BE:()=>3.6,cue:()=>0,INS:{},CL:{},fr:()=>'',clipSrc:()=>'',shot:()=>{},shots:[],go:()=>{},subAt:()=>null};
  const K={F,T:window.KIT.timer(T),warns:[],shots:[]};
  const p={scene:id,says:meta.use,...fixImg(JSON.parse(JSON.stringify(meta.demo||{})))};
  const c={i:0,t0:0,t1:3.6,d:3.6,T:K.T,K,p,enter:'cut',prev:null,tag:id,warn:()=>{},at:v=>typeof v==='number'?v:0.4,
    bg:(t,cam,camp,o={})=>'<div class="k-full" style="z-index:0">'+window.KIT.stage({...o,t})+'</div>'};
  curFn=window.KIT.SCENES[id].make(p,c);
  stage.innerHTML=curFn(3.2);
  await Promise.all([...document.images].map(im=>im.decode().catch(()=>{})));
};
window.renderAt=async t=>{
  stage.innerHTML=curFn(t);
  await Promise.all([...document.images].filter(im=>!im.complete).map(im=>im.decode().catch(()=>{})));
};
</script></body></html>`;
}

function encodeGif(fdir, outGif) {
  return new Promise((resolve, reject) => {
    const vf = 'tpad=stop_mode=clone:stop_duration=0.65,split[s0][s1];[s0]palettegen=max_colors=88:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle';
    const cp = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '8', '-i', path.join(fdir, 'f_%02d.png'), '-vf', vf, '-loop', '0', outGif]);
    let err = '';
    cp.stderr.on('data', d => { err += d.toString(); });
    cp.on('error', reject);
    cp.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${err}`)));
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const hm = /^\/_mod_([a-z_]+)_(h|v)\.html$/.exec(urlPath);
  if (hm) {
    const mod = MODULES.find(m => m.name === hm[1]);
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(makeHTML(mod, hm[2] === 'v'));
    return;
  }
  const fp = urlPath.startsWith('/assets/kit/')
    ? path.join(ROOT, 'kit', 'assets', urlPath.slice('/assets/kit/'.length))
    : path.join(ROOT, urlPath.replace(/^\/+/, ''));
  try {
    const buf = await fs.readFile(fp);
    res.writeHead(200, {'Content-Type': MIME[path.extname(fp).toLowerCase()] ?? 'application/octet-stream'}).end(buf);
  } catch { res.writeHead(404).end(); }
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const opt = {args: ['--force-color-profile=srgb', '--disable-lcd-text']};
let browser;
try { browser = await chromium.launch(opt); } catch { browser = await chromium.launch({...opt, channel: 'msedge'}); }

const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'mod_gif_'));
let totalDone = 0;

for (const mod of MODULES) {
  const gdir = path.join(ROOT, 'modules', mod.name, 'gallery');
  await fs.mkdir(gdir, {recursive: true});

  const pageH = await browser.newPage({viewport: {width: 480, height: 270}});
  await pageH.goto(`http://127.0.0.1:${port}/_mod_${mod.name}_h.html`, {waitUntil: 'load'});
  const metaMap = await pageH.evaluate(() => window.getMeta());
  const ids = Object.keys(metaMap);

  const pageV = await browser.newPage({viewport: {width: 270, height: 480}});
  await pageV.goto(`http://127.0.0.1:${port}/_mod_${mod.name}_v.html`, {waitUntil: 'load'});

  for (const id of ids) {
    for (const [tag, page, clip, outName] of [
      ['h', pageH, undefined, `${id}.gif`],
      ['v', pageV, {x: 0, y: 0, width: 270, height: 394}, `${id}_v.gif`],
    ]) {
      const fdir = path.join(tmpBase, `${mod.name}_${id}_${tag}`);
      await fs.mkdir(fdir, {recursive: true});
      await page.evaluate(x => window.prepareComp(x), id);
      for (let i = 0; i < TIMES.length; i++) {
        await page.evaluate(tt => window.renderAt(tt), TIMES[i]);
        await page.screenshot({path: path.join(fdir, `f_${String(i).padStart(2, '0')}.png`), type: 'png', clip});
      }
      const outGif = path.join(gdir, outName);
      await encodeGif(fdir, outGif);
      await fs.rm(fdir, {recursive: true, force: true}).catch(() => {});
      totalDone++;
    }
  }

  const cleanMeta = ids.map(id => {
    const m = metaMap[id];
    return {
      id: m.id, name: m.name, module: mod.name, group: m.group,
      use: m.use, avoid: m.avoid, params: m.params || '',
      gifH: `../../modules/${mod.name}/gallery/${id}.gif`,
      gifV: `../../modules/${mod.name}/gallery/${id}_v.gif`,
    };
  });
  await fs.writeFile(path.join(ROOT, 'modules', mod.name, 'components_meta.json'), JSON.stringify(cleanMeta, null, 2) + '\n', 'utf8');
  await pageH.close();
  await pageV.close();
  console.log(`模块 ${mod.name} 渲染完成：${ids.length} 组件 × 2 画幅 = ${ids.length * 2} 张 GIF`);
}

await fs.rm(tmpBase, {recursive: true, force: true}).catch(() => {});
await browser.close();
server.close();
console.log(`全部独立模块 GIF 实渲完成：共 ${totalDone} 张`);

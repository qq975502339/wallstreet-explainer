import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const repo = fileURLToPath(new URL('../', import.meta.url));
const project = await fs.mkdtemp(path.join(os.tmpdir(), 'wallstreet-vertical-'));
const stills = process.argv[2] && path.resolve(process.argv[2]);
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2'};
const server = http.createServer(async (req, res) => {
  const file = path.join(project, new URL(req.url, 'http://localhost').pathname.slice(1));
  try {
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    const body = await fs.readFile(file);
    res.end(body);
  } catch { res.writeHead(404).end(); }
});

const ph = 'assets/kit/ph/';
const faces = ['face_a.jpg','face_b.jpg','face_c.jpg'].map((file, i) => ({img: ph + file, name: `出镜者 ${i+1}`, say: '这是占位台词'}));
const bars = [{label:'去年',value:'30'},{label:'今年',value:'50',hl:true}];
const extra = [
  {scene:'v-host',caption:'开场口播'},
  {scene:'v-host-cards',items:[{title:'利润',value:'3.6亿'},{title:'支出',value:'2.4亿'}]},
  {scene:'v-host-num',value:'12345',behind:true,label:'总量'},
  {scene:'v-host-words',words:[{text:'反转',hl:true}]},
  {scene:'v-host-bubbles',items:[{text:'为什么?',mark:'？'},'成本更高了吗？']},
  {scene:'v-host-sides',items:faces.slice(0,2)},
  {scene:'vp-words',words:[{text:'翻倍',col:'accent'}]},
  {scene:'vp-newspile',items:['news_a.jpg','news_b.jpg'].map(file=>({img:ph+file})),stamp:{text:'报道'}},
  {scene:'vp-person',cut:ph+'person.png',lines:['亲自回应'],name:'出镜者',quote:'这是占位台词'},
  {scene:'vp-reject',stamp:{text:'不接受'},drop:{text:'拒绝'}},
  {scene:'vp-paper',img:ph+'news_c.jpg',mast:'样例日报',title:'一份原文'},
  {scene:'vp-verdict',lines:['两份报告','同个结论']},
  {scene:'vp-voices',items:faces},
  {scene:'vp-number',value:'12.5%',label:'利润率',host:false},
  {scene:'vp-bars',title:'同比增幅',items:bars,skin:'paper'},
  {scene:'vp-versus',left:{name:'黄金',value:'0%'},right:{name:'国债',value:'4.9%'},win:{side:'right'}},
  {scene:'vp-chain',items:['成本增加','定价调整','需求变化'].map(title=>({title}))},
  {scene:'vp-list',items:[{text:'增加供给',mark:'ok'},{text:'暂停扩张',mark:'no',hl:true}]},
  {scene:'vp-line',title:'走势',data:[5,9,7,15,18],source:'演示数据'},
  {scene:'vp-photo',img:ph+'city.jpg',title:'城市现场'},
  {scene:'vp-quote',lines:['准备继续投入'],name:'出镜者',img:faces[0].img},
  {scene:'vp-timeline',items:[{date:'周一',text:'首次公告'},{date:'周三',text:'公布结果',hl:true}]},
  {scene:'vp-share',value:'75%',label:'样例占比',note:'演示数据'},
  {scene:'vp-rank',items:[...bars,{label:'前一年',value:'20'}]},
  {scene:'vp-chapter',title:'第三部分',no:'03'},
  {scene:'vp-ask',host:false,lines:['为什么有差距']},
].map((shot,i)=>({...shot,says:'竖屏组件渲染检查',until:4*(i+1)}));

let browser;
try {
  execFileSync(process.execPath, [path.join(repo, 'scripts/new_film.mjs'), project, '--demo-v']);
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const write = (name, value) => fs.writeFile(path.join(project, name), value);
  const fontsLink = path.join(project, 'fonts');
  const fontStat = await fs.lstat(fontsLink).catch(error => { if (error.code !== 'ENOENT') throw error; });
  if (fontStat) {
    await fs.rename(fontsLink, path.join(project, 'original-fonts'));
    await fs.mkdir(fontsLink);
    for (const name of await fs.readdir(path.join(project, 'original-fonts'))) {
      if (name !== 'NotoSerifSC.ttf' && /\.(ttf|otf|woff2?)$/i.test(name)) {
        await fs.copyFile(path.join(project, 'original-fonts', name), path.join(fontsLink, name));
      }
    }
  }
  await write('extra.html', (await read('index.html')).replace('film.js', 'extra.js'));
  await write('extra-timeline.json', JSON.stringify({duration: extra.length*4, beats: extra.map((s,i)=>({
    id:`s${i}`,text:'竖屏组件测试',start:i*4,end:i*4+3.7,chars:[],
  }))}));
  await write('assets/clips/extra.json', '{"host":1}');
  for (const [folder, source, file] of [['clips','face_a.jpg','0001.jpg'],['cut','person.png','0001.png']]) {
    const dir = path.join(project, 'assets', folder, 'host');
    await fs.mkdir(dir,{recursive:true});
    await fs.copyFile(path.join(project, ph, source),path.join(dir, file));
  }
  await write('assets/cut/host/box.json', '{"src_w":1920,"src_h":1080}');
  await write('extra.js', `window.ready=(async()=>{
    const F=await FB.init({timeline:'extra-timeline.json',counts:['assets/clips/extra.json'],fonts:KIT.FONTS});
    const K=await KIT.use(F); await KIT_VERT.use(K,{host:{name:'host'}});
    await K.film(${JSON.stringify(extra)}); return K.go();
  })();`);
  if (stills) await fs.mkdir(stills,{recursive:true});
  await new Promise(resolve=>server.listen(0, '127.0.0.1', resolve));
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:540,height:960}});
  const failures = [], covered = new Set();
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => { if (response.status() >= 400 && !/\/(meta|box)\.json$/.test(response.url())) failures.push(`${response.status()} ${response.url()}`); });
  for (const file of ['index.html','extra.html']) {
    await page.goto(`http://127.0.0.1:${server.address().port}/${file}`);
    const {shots, font} = await page.evaluate(async()=>{
      await window.ready;
      return {shots: KIT_REPORT.shots, font: [...document.fonts].some(f=>f.family==='NSerif'&&f.status==='loaded')};
    });
    assert.ok(font, 'bundled Song typeface must load');
    for (const shot of shots) {
      const name = shot.scene;
      const time = shot.t0 + (shot.t1-shot.t0)*.8;
      const frame = await page.evaluate(async t=>{
        await window.seek(t);
        const root = document.querySelector('.v-root');
        const subtitle = document.querySelector('#stage .sub');
        return {html:root?.innerHTML, subtitle:subtitle && getComputedStyle(subtitle).webkitTextStroke,
          plates:[...root.querySelectorAll('.v-bg')].map(el=>el.className), cut:!!root.querySelector('img[src*="assets/cut/host"]')};
      },time);
      assert.ok(frame.html, name);
      assert.doesNotMatch(frame.html,/\b(?:NaN|Infinity)\b/,name);
      if (name==='vp-bars') assert.deepEqual(frame.plates,['v-bg v-bgp']);
      if (name.startsWith('v-host')) assert.match(frame.subtitle??'',/^8px rgb\(33, 70, 67\)$/);
      if (name==='v-host-num') assert.ok(frame.cut,'number behind the host uses the cutout');
      if (name==='v-sum') {
        const opacity = await page.evaluate(async()=>{
          const {beats} = await fetch('timeline.json').then(response=>response.json());
          const beat = beats.find(item=>item.id==='d19');
          await window.seek(beat.chars[beat.text.indexOf('跌价')][1]+.03);
          return getComputedStyle(document.querySelector('.v-total')).opacity;
        });
        assert.equal(opacity,'1','the total is opaque from its first visible frame');
      }
      if (stills) await page.screenshot({path:path.join(stills,`${name}${covered.has(name)?'-paper':''}.jpg`),type:'jpeg',quality:82});
      covered.add(name);
    }
  }
  const source = (await read('lib/vert.js'))+'\n'+(await read('lib/vpro.js'));
  const registered = [...source.matchAll(/\bS\('(v[p]?-[\w-]+)'/g)].map(match=>match[1]);
  assert.deepEqual([...covered].sort(),registered.sort());
  assert.deepEqual(failures,[]);
  process.stdout.write(`${covered.size} vertical components rendered\n`);
} finally {
  await browser?.close();
  server.close();
  for (const name of ['fonts','original-fonts']) {
    const dir = path.join(project,name);
    if ((await fs.lstat(dir).catch(()=>null))?.isSymbolicLink()) await fs.unlink(dir);
  }
  await fs.rm(project,{recursive:true,force:true});
}

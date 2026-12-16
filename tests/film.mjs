import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Exercise generated bundles. DOM mocks test logic only.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ws-film-'));
const root=fileURLToPath(new URL('../',import.meta.url));
const script=(name,...args)=>{
  const r=spawnSync(process.execPath,[path.join(root,'scripts',name+'.mjs'),dir,...args],{stdio:['ignore','ignore','inherit']});
  assert.equal(r.status,0,r.error?.message);
};
const run=async mode=>{
  script('new_film',mode);
  const read=u=>fs.readFileSync(path.join(dir,u),'utf8');
  const original=['index.html','film.js','script.json'].map(read);
  script('new_film','--sync');
  assert.deepEqual(['index.html','film.js','script.json'].map(read),original);
  const urls=[...read('index.html').matchAll(/script src="(.*?)"/g)].map(m=>m[1]);
  const stage={style:{setProperty(){}}};
  const context={console:{log(){},warn:s=>{if(/不读参数|来不及|越界|滚动视口/.test(s))throw Error(s)}},innerWidth:1920,innerHeight:1080,addEventListener(){},
    fetch:async u=>({ok:true,text:async()=>read(u),json:async()=>JSON.parse(read(u))}),
    Image:class{set src(u){assert.ok(fs.existsSync(path.join(dir,u)),u);this.naturalWidth=3200;this.naturalHeight=2000;this.onload()}async decode(){}},
    document:{scripts:urls.map(src=>({src})),images:[],body:{appendChild(){}},head:{appendChild(){}},fonts:{load:async()=>{},ready:Promise.resolve()},
      createElement:()=>({style:{setProperty(){}},offsetHeight:800,remove(){},getBoundingClientRect:()=>({x:0,y:0}),querySelectorAll:()=>[{},{},{}],
        getContext:()=>({measureText:s=>({width:String(s).length*32}),drawImage(){},getImageData:()=>({data:[]})})}),
      createRange:()=>({setStart(){},setEnd(){},getClientRects:()=>[{x:150,y:240,width:150,height:30}]}),
      getElementById:()=>null,querySelector:()=>stage}};
  context.window=context;
  if(mode==='--demo-v')context.STAGE={w:1080,h:1920};
  vm.createContext(context);
  const exec=s=>vm.runInContext(s,context);
  for(const file of urls)vm.runInContext(read(file),context,{filename:file});
  await context.ready;
  const report=context.KIT_REPORT;
  assert.ok(report.shots.length);
  for(const s of report.shots){
    for(const k of [.01,.18,.4,.7,.94,.99,.27]){
      await context.seek(s.t0+(s.t1-s.t0)*k);
      const html=stage.innerHTML;
      assert.ok(html&&!/NaN|Infinity/.test(html),s.scene+' '+html?.match(/.{0,60}(NaN|Infinity).{0,30}/)?.[0]);
    }
  }
  console.log(mode,report.shots.length,'shots OK');
  if(mode!=='--demo3')return;
  assert.equal(report.shots.length,15);
  assert.ok(fs.existsSync(path.join(dir,'visual.md')));
  fs.writeFileSync(path.join(dir,'out/check.json'),JSON.stringify(report));
  script('plan','--director');
  script('plan','--visual');
  assert.equal(JSON.parse(read('visual.json'))['道具画风'],'sticker25d');
  assert.match(read('out/director.md'),/从平台流向门店/);
  assert.equal(exec("KIT.X.calculate('2*(4+6)÷5',new Map())"),4);
  assert.throws(()=>exec("KIT.X.calculate('1/0',new Map())"),/零/);
  assert.throws(()=>exec("KIT.X.style({look:'unknown'})"),/sticker25d/);
  const single=async spec=>exec("(async()=>{const k=await KIT.use(await FB.init());return (await k.film(["+JSON.stringify({until:5,says:'测试',...spec})+"]))[0]})()");
  const img='assets/stickers/cup.png';
  await assert.rejects(single({scene:'pictogram',grid:{n:10,hi:7,percent:60},img}),/百分比/);
  await assert.rejects(single({scene:'calculator',fields:[{id:'a',value:3,label:'甲'}],results:[{id:'b',label:'乙',expr:'a+2',value:6}]}),/结果不一致/);
  await assert.rejects(single({scene:'tree',root:{label:'甲'},factIds:['F01']}),/未核实/);
  fs.writeFileSync(path.join(dir,'facts.md'),'```json\n{"F01":{"status":"verified","source":"测试","text":"甲","value":5,"date":"2026","unit":"杯"}}\n```');
  script('plan');
  const grid=await single({scene:'pictogram',img,grid:{n:10,hi:'$fact:F01.value'},factIds:['F01']});
  assert.equal(grid.p.grid.hi,5);
  await assert.rejects(single({scene:'tree',root:{label:'甲'},elements:[{kind:'prop',img,look:'unknown'}]}),/sticker25d/);
  const layer=await single({scene:'tree',root:{label:'甲'},elements:[
    {img,path:[[150,200],[550,330],[840,400]],alt:'assets/stickers/coin.png',swapAt:1,d:2,orient:true},
    {kind:'slider',min:0,max:10,a:1,b:7,at:.1},{kind:'arrow',from:[240,80],to:[620,75]},
    {kind:'scribble',x:450,y:240,shape:'box'},{kind:'people',img,n:3}]});
  const early=layer.f(.6);
  assert.doesNotMatch(early,/coin.png/);
  assert.match(layer.f(3),/coin.png/);
  assert.equal(layer.f(.6),early);
  const eq={scene:'equation',verify:true,terms:[{value:4,replace:{at:2,value:5}},{op:'×'},{value:2},{op:'='},{value:8,replace:{at:2,value:10}}]};
  await single(eq);
  eq.terms[4].replace.value=9;
  await assert.rejects(single(eq),/计算结果不一致/);
  const doc=await single({scene:'article',img,browser:true,marks:[{r:[[50,50,100,40],[50,100,130,40]],at:1}]});
  assert.equal(doc.f(3).match(/wx-article-mark/g).length,2);
  assert.match(doc.f(3),/left:42.875px/);
  fs.writeFileSync(path.join(dir,img+'.boxes.json'),JSON.stringify({cssW:1600,hits:[
    {k:'成本',rects:[[40,50,40,20]]},{k:'成本',rects:[[170,850,68,24],[40,880,43,24]]}]}));
  const news=await single({scene:'article',img,marks:[{q:'成本',occurrence:2,at:2}]});
  assert.equal(news.f(3).match(/wx-article-mark/g).length,2);
  assert.match(news.f(3),/left:155.375px/);
  await assert.rejects(single({scene:'article',img,marks:[{q:'不存在',at:2}]}),/未找到标注/);
  const cam=await single({scene:'network',nodes:[{id:'a',name:'甲',x:360,y:300,move:[{at:1,x:440,y:490}]},
    {id:'b',name:'乙',x:1200,y:400}],links:[{from:'a',to:'b',vehicle:{img,d:2,at:1}}]});
  const transit=cam.f(2);
  assert.match(transit,/cup.png/);
  assert.doesNotMatch(transit,/NaN|Infinity/);
  cam.f(4);
  // The stock dotted path renderer allocates a fresh SVG mask ID on every call.
  const normalize=html=>html.replace(/km\d+/g,'km');
  assert.equal(normalize(cam.f(2)),normalize(transit));
  const film=async(list,opts={})=>exec(`(async()=>{const k=await KIT.use(await FB.init());return await k.film(${JSON.stringify(list)},${JSON.stringify(opts)})})()`);
  const autoShots=await film([{scene:'tree',root:{label:'甲'},says:'甲',until:2},{scene:'number',value:100,says:'乙',until:4}]);
  assert.equal(autoShots[1].enter,'flat');assert.equal(autoShots[1].enterAuto,true);
  const manualShots=await film([{scene:'tree',root:{label:'甲'},says:'甲',until:2},{scene:'number',value:100,says:'乙',until:4,enter:'cut'}]);
  assert.equal(manualShots[1].enter,'cut');assert.equal(!!manualShots[1].enterAuto,false);
  const offShots=await film([{scene:'tree',root:{label:'甲'},says:'甲',until:2},{scene:'number',value:100,says:'乙',until:4}],{autoEnter:false});
  assert.equal(offShots[1].enter,'cut');
  const resumed=await film([
    {scene:'number',keep:'cost',value:100,says:'甲',until:2},
    {scene:'title',title:'打断',says:'打断',until:3},
    {scene:'number',resume:'cost',says:'回来',until:5}]);
  assert.equal(resumed[2].scene,'number');
  assert.equal(resumed[2].resume,'cost');
  assert.equal(normalize(resumed[2].f(3)),normalize(resumed[0].f(2)));
  assert.equal(normalize(resumed[2].f(4.5)),normalize(resumed[0].f(3.5)));
  await assert.rejects(film([{scene:'number',resume:'nope',says:'断',until:5}]),/没有带 keep/);
  const vf=path.join(dir,'visual.md');
  const goodVisual=fs.readFileSync(vf,'utf8');
  fs.writeFileSync(vf,goodVisual.replace('| 道具画风 | sticker25d |','| 道具画风 | flat |'));
  const bad=spawnSync(process.execPath,[path.join(root,'scripts','plan.mjs'),dir,'--visual'],{encoding:'utf8'});
  assert.notEqual(bad.status,0);
  assert.match(bad.stderr,/sticker25d/);
  fs.writeFileSync(vf,goodVisual);
};
try{
  for(const mode of process.argv.slice(2).length?process.argv.slice(2):['--demo3','--demo','--demo2','--demo-v']){
    await run(mode);
    const fonts=path.join(dir,'fonts');
    if(fs.lstatSync(fonts,{throwIfNoEntry:false})?.isSymbolicLink())fs.unlinkSync(fonts);
    fs.rmSync(dir,{recursive:true,force:true});
  }
}finally{fs.rmSync(dir,{recursive:true,force:true})}

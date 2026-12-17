import fs from 'node:fs';
import {hostShots} from '../scripts/lib/host_shots.mjs';
import {auditVisual} from '../scripts/lib/visual.mjs';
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
  if(mode==='--demo-v'){
    assert.equal(hostShots(report.shots).length,0,'无主持人的竖屏示例不应提交数字人任务');
    for(const spec of [{scene:'v-clip',img:'assets/kit/ph/site.jpg'},{scene:'v-host'},{scene:'vp-words',words:['成本']}]){
      const resumedVertical=await exec(`(async()=>{
        const k=await KIT.use(await FB.init());
        await KIT_VERT.use(k,{host:true});
        const img='assets/kit/ph/site.jpg';
        return k.film([{...${JSON.stringify(spec)},keep:'clip',says:'出镜',until:2},
          {scene:'v-full',img,says:'插播',until:5},{resume:'clip',says:'接回',until:8}]);
      })()`);
      context.KIT_VERT.HOST.frames=300;
      assert.match(resumedVertical[2].f(6),/host\/0181.jpg/);
      assert.deepEqual(Array.from(hostShots(context.KIT_REPORT.shots),s=>s.id),['shot01','shot03']);
    }
    for(const enabled of [true,false]){
      await exec(`(async()=>{
        const k=await KIT.use(await FB.init());
        await KIT_VERT.use(k,{host:${enabled}});
        const img='assets/kit/ph/site.jpg';
        await k.film([
          {scene:'v-clip',img,says:'默认头像',until:3},
          {scene:'v-clip',img,says:'关闭头像',avatar:false,until:6},
          {scene:'v-full',img,says:'默认无头像',until:9},
          {scene:'v-full',img,says:'显示头像',avatar:true,until:12}
        ]);
      })()`);
      assert.deepEqual(Array.from(hostShots(context.KIT_REPORT.shots),s=>s.id),enabled?['shot01','shot04']:[]);
    }
  }
  if(mode!=='--demo3')return;
  assert.equal(report.shots.length,15);
  assert.ok(fs.existsSync(path.join(dir,'visual.md')));
  fs.writeFileSync(path.join(dir,'out/check.json'),JSON.stringify(report));
  script('plan','--director');
  script('plan','--visual');
  assert.equal(JSON.parse(read('visual.json'))['道具画风'],'sticker25d');
  assert.match(read('out/director.md'),/从平台流向门店/);
  assert.match(read('out/director.md'),/主道具引用镜号/);
  const audit=auditVisual(dir,report.shots);
  assert.ok(audit.used.includes(2)&&audit.used.length>1);
  assert.deepEqual(audit.warnings,[]);
  assert.match(report.shots[1].assets.join(),/cup\.png/);
  assert.ok(report.shots.some(s=>s.enterAuto&&s.enterReason));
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

  // A 10-second animation advances only while the retained scene is on screen.
  const moving={scene:'number',keep:'n',value:100,until:2,says:'移动',
    elements:[{kind:'prop',img,from:[100,500],to:[1100,500],linear:true,d:10,at:0}]};
  const away={scene:'tree',root:{label:'中间'},says:'插播',until:3};
  const back={resume:'n',says:'继续',until:5};
  const seq=await film([moving,away,back,{...away,until:6},{...back,until:8}],{autoEnter:false});
  const pos=(i,t)=>seq[i].f(t).match(/wx-sticker[^>]*?left:([^;]+)/)[1];
  assert.equal(pos(4,6),'500.0px');
  assert.equal(pos(2,3),'300.0px');
  assert.equal(pos(0,1.9999),pos(2,3));
  assert.equal(pos(2,4),'400.0px');
  assert.equal(pos(4,7),'600.0px');
  const timeline=JSON.parse(read('timeline.json'));
  const returnAt=timeline.beats[2].start;
  const anchored=await film([{...moving,until:'@b1',elements:[{kind:'tag',text:'费用更新',at:'@b2+1'}]},
    {...away,until:'@b2'},{...back,until:'@b3',keyframes:[{at:'@b2+1.6',label:'更新后'}]}]);
  assert.doesNotMatch(anchored[2].f(returnAt+.8),/费用更新/);
  assert.match(anchored[2].f(returnAt+1.5),/费用更新/);
  assert.equal(context.KIT_REPORT.shots[2].keyframes[0].t,returnAt+1.6);
  const calc=await film([{scene:'calculator',keep:'n',says:'余款',until:2,
    fields:[{id:'fee',label:'服务费',value:2}],results:[{id:'balance',expr:'(12-fee)*8',label:'余额',unit:'元'}],
    changes:[{at:4,values:{fee:3}}]},away,back]);
  assert.match(calc[2].f(3.5),/80元/);
  assert.match(calc[2].f(4.7),/72元/);
  await assert.rejects(film([{...moving,host:'pip'}]),/KIT_HOST.use/);
  const cited=await film([{...moving,factIds:['F01']},away,{...back,factIds:[]}]);
  assert.deepEqual(Array.from(cited[2].p.factIds),['F01']);
  assert.deepEqual(Array.from(context.KIT_REPORT.shots[2].facts),['F01']);
  assert.ok(auditVisual(dir,context.KIT_REPORT.shots).warnings.some(w=>w.includes('F01 在镜头中使用')));
  const presenter=async(list,options={})=>exec(`(async()=>{const k=await KIT.use(await FB.init());await KIT_HOST.use(k);return k.film(${JSON.stringify(list)},${JSON.stringify(options)})})()`);
  const resumedHost=await presenter([{scene:'host',keep:'h',says:'开场',until:2},
    {...away,until:5},{resume:'h',says:'继续',until:8}]);
  Object.assign(context.KIT_HOST.HOST,{frames:300,fps:30});
  assert.match(resumedHost[2].f(6),/host\/0181.jpg/);
  assert.match(resumedHost[0].f(1),/host\/0031.jpg/);
  const updated=await presenter([{...moving,plan:{action:'原镜头'}},away,
    {...back,plan:{action:'接续'},host:'pip',enter:'flat',factIds:['F01']}]);
  const row=context.KIT_REPORT.shots[2];
  assert.match(updated[2].f(3.4),/rotateX\(/);
  assert.equal(row.host,'pip');assert.equal(row.plan.action,'接续');assert.equal(row.facts[0],'F01');
  assert.equal(context.KIT_REPORT.shots[0].plan.action,'原镜头');
  const off=await presenter([away,{...moving,until:6}],{autoEnter:false});
  assert.equal(off[1].enter,'cut');
  const room={scene:'host',says:'主持人',until:6};
  const prompt=[{time_range:[0,3],prompt:'Lower the raised hand.'}];
  await presenter([{...away,host:'pip',prompt:'Nod.'},{...room,prompt}]);
  assert.equal(context.KIT_REPORT.shots[0].prompt,'Nod.');
  assert.equal(JSON.stringify(context.KIT_REPORT.shots[1].prompt),JSON.stringify(prompt));
  const exported=JSON.parse(JSON.stringify(hostShots([
    {...context.KIT_REPORT.shots[0],t1:16.25}, {i:1,scene:'number'},
    {...context.KIT_REPORT.shots[1],i:2,t0:19,t1:22}
  ])));
  assert.deepEqual(exported.map(s=>s.id),['shot01','shot03']);
  assert.equal(exported[0].t1,16.25);
  assert.deepEqual(exported[1].prompt,prompt);
  for(const enter of ['grow','drop']){
    const shots=await presenter([{...away,host:'pip'},{...room,enter}]);
    assert.equal(shots[1].enter,enter);
    assert.equal(context.KIT_REPORT.shots[1].enter,enter);
    assert.doesNotMatch(shots[1].f(3.2),/NaN|Infinity/);
  }
  assert.equal((await presenter([{...away,host:'pip'},room]))[1].enter,'grow');
  const docShot={scene:'article',img,marks:[{r:[50,50,200,40],at:4}],until:6,says:'证据'};
  assert.equal((await film([away,docShot]))[1].enter,'through');
  assert.equal((await film([away,{...moving,until:3.8}]))[1].enter,'cut');
  console.log('continuity, timers, transitions and presenter OK');
  const vf=path.join(dir,'visual.md');
  const goodVisual=fs.readFileSync(vf,'utf8');
  const spec=JSON.parse(read('visual.json'));
  const compiled=path.join(dir,'visual.json');
  fs.writeFileSync(compiled,JSON.stringify({...spec,'主道具':'assets/stickers/coin.png'}));
  const rebound=await single({scene:'pictogram',img:'$visual:主道具',grid:{n:10,hi:5}});
  assert.equal(rebound.p.img,'assets/stickers/coin.png');
  fs.writeFileSync(compiled,JSON.stringify({...spec,'道具画风':'flat'}));
  await assert.rejects(single({scene:'pictogram',img:'$visual:主道具',grid:{n:10,hi:5}}),/sticker25d/);
  fs.writeFileSync(compiled,JSON.stringify(spec));
  fs.writeFileSync(vf,goodVisual.replace('示例账单','F02 示例账单'));
  const flagged=auditVisual(dir,[{i:0,plan:{mainProp:true},facts:['F01'],assets:[]}]).warnings.join(' ');
  for(const reason of ['过期','第 1 镜','全片未引用','F02 缺少','F01 在镜头中使用'])assert.ok(flagged.includes(reason),flagged);
  fs.writeFileSync(vf,goodVisual.replace('| 道具画风 | sticker25d |','| 道具画风 | flat |'));
  // A file descriptor also works on Windows hosts that forbid child-process pipes.
  const log=path.join(dir,'visual-error.log'),fd=fs.openSync(log,'w');
  try{
    const bad=spawnSync(process.execPath,[path.join(root,'scripts','plan.mjs'),dir,'--visual'],{stdio:['ignore','ignore',fd]});
    if(bad.error)throw bad.error;
    assert.equal(bad.status,1);
  }finally{fs.closeSync(fd)}
  assert.match(read('visual-error.log'),/sticker25d/);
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

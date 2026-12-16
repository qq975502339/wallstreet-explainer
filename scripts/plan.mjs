import fs from 'node:fs';
import path from 'node:path';
import {parseVisual} from './lib/visual.mjs';

const dir=path.resolve(process.argv.slice(2).find(x=>!x.startsWith('--'))??'.');
if(process.argv.includes('--visual')){
  const file=path.join(dir,'visual.md');
  if(!fs.existsSync(file))throw Error('缺 visual.md：先复制 starter/visual.md 并填写选题视觉设计表');
  const {data,errors,warnings}=parseVisual(fs.readFileSync(file,'utf8'),dir);
  if(warnings.length)console.warn(warnings.map(x=>'- '+x).join('\n'));
  if(errors.length)throw Error('选题视觉设计表有问题：\n- '+errors.join('\n- '));
  fs.writeFileSync(path.join(dir,'visual.json'),JSON.stringify({...data,warnings},null,2)+'\n');
  console.log('visual.json',Object.keys(data).length,'项');
  process.exit(0);
}
const input=fs.readFileSync(path.join(dir,'facts.md'),'utf8').match(/```json\s+([\s\S]*?)```/);
if(!input)throw Error('facts.md 需要一个 JSON 代码块');
const db=JSON.parse(input[1]);
if(!db||Array.isArray(db)||typeof db!=='object')throw Error('事实表必须是对象');
const nonempty=x=>typeof x==='string'&&x.trim();
for(const [id,v] of Object.entries(db)){
  if(!/^F[\w-]+$/.test(id)||!v||!nonempty(v.text)||!['verified','draft'].includes(v.status))throw Error(`事实格式错误 ${id}`);
  if(v.status==='verified'&&(!nonempty(v.source)||!nonempty(v.date)))throw Error(`${id} 缺来源或日期`);
  if(v.value!=null&&(!Number.isFinite(v.value)||!nonempty(v.unit)))throw Error(`${id} 缺有效数值或单位`);
}
const dest=path.join(dir,'facts.json'),payload=JSON.stringify(db,null,2)+'\n';
if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==payload)fs.writeFileSync(dest,payload);
console.log('facts.json',Object.keys(db).length);
if(process.argv.includes('--director')){
  const {shots}=JSON.parse(fs.readFileSync(path.join(dir,'out','check.json'),'utf8'));
  const rows=[['镜号','秒','意图','场景','进场','事实 ID','主素材或出处','主题道具','动作','替代方案'],Array(10).fill('---')];
  for(const {i,t0,t1,says,scene,enter,plan={},assets=[],facts=[]} of shots){
    const refs=[facts].flat().map(id=>{
      if(db[id]?.status!=='verified')throw Error(`第 ${i+1} 镜引用未核实事实 ${id}`);
      return db[id].source;
    });
    rows.push([i+1,`${t0}–${t1}`,says,scene,enter,[facts].flat().join('、'),plan.asset||refs.join('、')||assets[0],plan.prop,plan.action,plan.fallback]);
  }
  const cell=v=>String(v??'').replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
  fs.writeFileSync(path.join(dir,'out','director.md'),rows.map(r=>'| '+r.map(cell).join(' | ')+' |').join('\n')+'\n');
}


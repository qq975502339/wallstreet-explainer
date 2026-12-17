import fs from 'node:fs';
import path from 'node:path';
import {exportVisual,auditVisual} from './lib/visual.mjs';

const dir=path.resolve(process.argv.slice(2).find(x=>!x.startsWith('--'))??'.');
if(process.argv.includes('--visual')){
  const {data,warnings}=exportVisual(dir);
  for(const w of warnings)console.warn('- '+w);
  console.log('visual.json',Object.keys(data).length,'项');
  if(!process.argv.includes('--director'))process.exit(0);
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
  const {data,used,warnings}=auditVisual(dir,shots);
  for(const w of warnings)console.warn('视觉表：'+w);
  const rows=[['镜号','秒','意图','场景','进场','转场依据','复用','事实 ID','主素材或出处','主题道具','动作','替代方案'],Array(12).fill('---')];
  for(const {i,t0,t1,says,scene,enter,enterReason,keep,resume,plan={},assets=[],facts=[]} of shots){
    const refs=[facts].flat().map(id=>{
      if(db[id]?.status!=='verified')throw Error(`第 ${i+1} 镜引用未核实事实 ${id}`);
      return db[id].source;
    });
    rows.push([i+1,`${t0}–${t1}`,says,scene,enter,enterReason,keep?'保留 '+keep:resume?'接回 '+resume:'',[facts].flat().join('、'),plan.asset||refs.join('、')||assets[0],plan.prop||(used.includes(i+1)?data['主道具']:''),plan.action,plan.fallback]);
  }
  const cell=v=>String(v??'').replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
  const intro=data?['# '+cell(data['选题']),'',...Object.entries(data).map(([k,v])=>'- **'+k+'**　'+cell(v)),
    '- **主道具引用镜号**　'+(used.join('、')||'无'),'',...warnings.map(w=>'> '+cell(w)),''].join('\n')+'\n':'';
  fs.writeFileSync(path.join(dir,'out','director.md'),intro+rows.map(r=>'| '+r.map(cell).join(' | ')+' |').join('\n')+'\n');
}


import fs from 'node:fs';
import path from 'node:path';

// 选题视觉设计表：starter/visual.md 的 markdown 表格解析与校验。
export const VISUAL_FIELDS = ['选题', '视觉主张', '主隐喻', '主道具', '道具画风', '辅助道具', '贯穿元素', '背景方案', '实拍与证据', '配色画风', '禁用项'];

const clean = s => String(s ?? '').replace(/\*\*/g, '').replace(/`/g, '').trim();
const placeholder = s => !s || /^[（(]?待填|^<.*>$|^TODO\b|^待补充|^占位/.test(s);

export function parseVisual(text, dir) {
  const data = {}, errors = [], warnings = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = /^\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|/.exec(line.trim());
    if (!m) continue;
    const k = clean(m[1]), v = clean(m[2]);
    if (k === '项' || /^-+$/.test(k)) continue;
    if(!VISUAL_FIELDS.includes(k))continue;
    if(Object.hasOwn(data,k))errors.push('重复填写「'+k+'」');
    data[k] = v;
  }
  for (const k of VISUAL_FIELDS) {
    if (!(k in data)) errors.push(`缺少「${k}」`);
    else if (k !== '禁用项' && placeholder(data[k])) errors.push(`「${k}」还没填`);
  }
  if (data['道具画风'] && !placeholder(data['道具画风']) && data['道具画风'] !== 'sticker25d')
    errors.push(`「道具画风」只能是 sticker25d，现在是「${data['道具画风']}」`);
  const prop = data['主道具'];
  if (prop && !placeholder(prop) && /\.(png|jpe?g|webp|svg)$/i.test(prop) && dir) {
    const rel = prop.replace(/^\.\//, '');
    if (!fs.existsSync(path.join(dir, rel))) warnings.push(`主道具图片还不存在：${rel}`);
  }
  return {data, errors, warnings};
}

export function exportVisual(dir){
  const file=path.join(dir,'visual.md');
  if(!fs.existsSync(file))throw Error('缺 visual.md：先复制 starter/visual.md 并填写选题视觉设计表');
  const result=parseVisual(fs.readFileSync(file,'utf8'),dir);
  const {data,errors,warnings}=result;
  if(errors.length)throw Error('选题视觉设计表有问题：\n- '+errors.join('\n- '));
  fs.writeFileSync(path.join(dir,'visual.json'),JSON.stringify({...data,warnings},null,2)+'\n');
  return result;
}

// 以手写设计表为准，检查导出是否过期，并用最终镜头表核对素材与事实 ID。
export function auditVisual(dir,shots){
  const md=path.join(dir,'visual.md'),file=path.join(dir,'visual.json');
  if(!fs.existsSync(md))return {warnings:['缺 visual.md，请先填写选题视觉设计表'],used:[]};
  const {data,errors,warnings}=parseVisual(fs.readFileSync(md,'utf8'),dir);
  if(errors.length)return {warnings:[...errors,...warnings],used:[]};
  let compiled;
  if(fs.existsSync(file)){
    try{compiled=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
  }
  if(!compiled||VISUAL_FIELDS.some(k=>compiled[k]!==data[k]))
    warnings.push('visual.json 缺失或已过期，先运行 plan.mjs <片目录> --visual，再检查镜头');
  const normalize=s=>path.posix.normalize(s.replace(/\\/g,'/').split('?')[0]);
  const prop=data['主道具'],used=[];
  if(/\.(png|jpe?g|webp|svg)$/i.test(prop)){
    for(const shot of shots){
      const has=shot.assets?.some(a=>normalize(a)===normalize(prop));
      if(has)used.push(shot.i+1);
      if(shot.plan?.mainProp===true&&!has)warnings.push('第 '+(shot.i+1)+' 镜计划使用主道具，但没有引用 '+prop);
    }
    if(!used.length)warnings.push('全片未引用主道具 '+prop);
    else if(shots.length>2&&used.length===1)warnings.push('主道具只在第 '+used[0]+' 镜出现，请复查贯穿设计');
  }else warnings.push('主道具未写图片路径，无法核对实际引用');
  const ids=[...new Set(data['实拍与证据'].match(/(?<![A-Za-z0-9_])F\d[\w-]*/g)??[])];
  const actual=new Set(shots.flatMap(s=>s.facts??[]));
  if(ids.length){
    let db;
    try{db=JSON.parse(fs.readFileSync(path.join(dir,'facts.json'),'utf8'))}catch{}
    for(const id of ids){
      if(db?.[id]?.status!=='verified'||!db[id].source||!db[id].date)warnings.push(id+' 缺少已核实的事实记录');
      if(!actual.has(id))warnings.push(id+' 在设计表中列出，但镜头未引用');
    }
    for(const id of actual)if(!ids.includes(id))warnings.push(id+' 在镜头中使用，但未列入设计表');
  }
  return {data,used,ids,warnings};
}

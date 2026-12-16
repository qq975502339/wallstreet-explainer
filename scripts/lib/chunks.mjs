import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

// Custom shots can read files outside the declared assets. Hash all local inputs.
export async function fingerprint(root, out, settings){
  const hash=createHash('sha256');
  hash.update(JSON.stringify(settings));
  async function walk(dir,parents){
    const real=await fs.promises.realpath(dir);
    if(parents.includes(real))throw Error(`循环链接 ${dir}`);
    for(const name of (await fs.promises.readdir(dir)).sort()){
      const file=path.join(dir,name);
      if(file===out||name==='.git'||name==='node_modules'||file===path.join(root,'out'))continue;
      const stat=await fs.promises.stat(file);
      if(stat.isDirectory())await walk(file,[...parents,real]);
      else if(stat.isFile()){
        hash.update(JSON.stringify([path.relative(root,file),stat.size]));
        for await(const bytes of fs.createReadStream(file))hash.update(bytes);
      }
    }
  }
  if(root===out)throw Error('断点渲染需要独立的输出目录');
  await walk(root,[]);
  return hash.digest('hex');
}
export function countFrames(file,probe){
  const report=file+'.probe';
  const fd=fs.openSync(report,'w');
  try{
    const r=spawnSync(probe,['-v','error','-select_streams','v:0','-count_frames','-show_entries','stream=nb_read_frames','-of','csv=p=0',file],{stdio:['ignore',fd,'inherit']});
    if(r.error)throw r.error;
    return r.status===0?Number(fs.readFileSync(report,'utf8').trim()):NaN;
  }finally{fs.closeSync(fd);fs.rmSync(report,{force:true})}
}
export async function chunks({from,to,size,workers,retries,run,file,signature,probe,invalidate}){
  if(![from,to,size,workers,retries].every(Number.isSafeInteger)||from<0||to<=from||size<1||workers<1||retries<0)throw Error('无效帧区间、分块长度、重试或并发数');
  if(invalidate&&(!signature||invalidate.length!==2||!invalidate.every(Number.isFinite)||invalidate[0]>=invalidate[1]))throw Error('--invalidate 需要 --resume 和 起秒:止秒');
  const starts=[];
  for(let a=from;a<to;a+=size)starts.push(a);
  let next=0,failed;
  async function consume(){
    while(!failed&&next<starts.length){
      const a=starts[next++],z=Math.min(to,a+size);
      const video=file(a),meta=video+'.json';
      const key=JSON.stringify({signature,a,z});
      const force=invalidate&&a<invalidate[1]&&z>invalidate[0];
      const valid=()=>fs.existsSync(video)&&probe(video)===z-a;
      if(signature&&!force&&fs.existsSync(meta)&&fs.readFileSync(meta,'utf8')===key&&valid()){
        console.log('复用帧',a,z);
        continue;
      }
      fs.rmSync(meta,{force:true});
      for(let attempt=0;attempt<=retries;attempt++){
        try{
          await run(a,z);
          if(signature){
            if(!valid())throw Error(`片段 ${a}–${z} 解码帧数不符`);
            fs.writeFileSync(meta,key);
          }
          break;
        }catch(e){
          if(attempt===retries){failed=e;return}
          console.warn('重试',a,z,e.message);
        }
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(workers,starts.length)},consume));
  if(failed)throw failed;
  return starts;
}


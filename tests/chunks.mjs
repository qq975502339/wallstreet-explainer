import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import assert from 'node:assert/strict';import {chunks,fingerprint} from '../scripts/lib/chunks.mjs';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ws-chunks-'));
try{
  const out=path.join(dir,'out');
  fs.mkdirSync(out);
  const asset=path.join(dir,'asset.txt');
  fs.writeFileSync(asset,'1');
  const signature=await fingerprint(dir,out,{fps:30});
  const file=a=>path.join(out,a+'.mp4');
  const calls=[];
  const task={signature,from:0,to:29,size:10,workers:2,retries:1,file,
    probe:f=>Number(fs.readFileSync(f,'utf8')),run:async(a,z)=>{
      calls.push(a);
      if(calls.length===1)throw Error('模拟中断');
      fs.writeFileSync(file(a),String(z-a));
    }};
  assert.deepEqual(await chunks(task),[0,10,20]);
  assert.equal(calls.length,4);
  calls.length=0;
  await chunks(task);
  assert.equal(calls.length,0);
  assert.equal(await fingerprint(dir,out,{fps:30}),signature);
  fs.writeFileSync(file(10),'4');
  calls.push(-1);
  await chunks({...task,invalidate:[20,25]});
  assert.deepEqual(calls,[-1,10,20]);
  fs.writeFileSync(asset,'2');
  assert.notEqual(await fingerprint(dir,out,{fps:30}),signature);
  await assert.rejects(chunks({...task,workers:0}));
  await assert.rejects(chunks({...task,invalidate:[0,1],run:async()=>{throw Error('fail')}}));
  assert.ok(!fs.existsSync(file(0)+'.json'));
  console.log('resume OK');
}finally{fs.rmSync(dir,{recursive:true,force:true})}


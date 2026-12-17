import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

// 同时记录缺失的输入，防止导出后才新增镜头配置。
export function hostInputs(dir,page='index.html'){
  const files=['timeline.json','film.js','script.json','facts.json','visual.json',page,
    'lib/kit.js','lib/host.js','lib/vert.js','lib/vpro.js','lib/scenes_plus.js'];
  return Object.fromEntries(files.map(name=>{
    const file=path.join(dir,name);
    return [name,fs.existsSync(file)?createHash('sha256').update(fs.readFileSync(file)).digest('hex'):null];
  }));
}

// Keep original shot numbers so gaps in presenter footage stay aligned with the film.
export function hostShots(shots) {
  return shots.filter(s => s.host).map(({i, scene, t0, t1, host, says, prompt}) => ({
    i, id: 'shot' + String(i + 1).padStart(2, '0'), scene, t0, t1, host,
    says: says ?? '', ...(prompt == null ? {} : {prompt})
  }));
}

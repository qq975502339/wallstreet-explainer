import fs from 'node:fs/promises';
import path from 'node:path';

// Executed in the page after seek. Only check foreground annotations, since
// intentional camera cropping and full-bleed backgrounds are common.
export function inspectFrame(pip){
  const flags=new Set();
  const stage=document.querySelector('#stage'),r=stage.getBoundingClientRect();
  for(const el of stage.querySelectorAll('img')){
    if(!el.complete||!el.naturalWidth)flags.add('图片未载入 '+el.getAttribute('src'));
  }
  for(const el of stage.querySelectorAll('.wx-text,.wx-token,.wx-node,.wx-overlay img,.wx-article-mark,.wx-sticker')){
    const b=el.getBoundingClientRect();
    if(!b.width||!b.height||+getComputedStyle(el).opacity<.02)continue;
    const id=(el.innerText||el.getAttribute('src')||el.className).slice(0,48);
    const x=(b.left-r.left)/r.width*1920,y=(b.top-r.top)/r.height*1080;
    const right=x+b.width/r.width*1920,bottom=y+b.height/r.height*1080;
    if(el.classList.contains('wx-article-mark')){
      const clip=el.closest('.wx-body').parentElement.getBoundingClientRect();
      if(b.bottom<clip.top||b.top>clip.bottom)continue;
    }
    if(x<-2||right>1922||y<-2||bottom>1082)flags.add('可能越界 '+id);
    if(bottom>936&&x<1670&&right>250)flags.add('可能遮挡字幕 '+id);
    if(pip&&Math.hypot(Math.max(x-215,215-right,0),Math.max(y-792,792-bottom,0))<146)flags.add('可能与口播圆窗重叠 '+id);
    if(el.scrollWidth>el.clientWidth+3&&!el.matches('img,.wx-article-mark'))flags.add('文字过宽 '+id);
  }
  return [...flags];
}
export async function review(p,out,fps,total){
  const shots=await p.evaluate(()=>window.KIT_REPORT?.shots);
  if(!shots?.length)throw Error('需要先用 K.film 创建镜头表');
  const frames=[];
  for(const s of shots){
    for(const cue of s.keyframes??[{t:(s.t0+s.t1)/2,label:s.says}]){
      const frame=Math.max(0,Math.min(total-1,Math.ceil(s.t1*fps)-1,Math.round(cue.t*fps)));
      const file=`review_${s.i+1}_${frame}.png`;
      await p.evaluate(t=>window.seek(t),frame/fps);
      const flags=await p.evaluate(inspectFrame,s.host==='pip');
      await p.screenshot({path:path.join(out,file)});
      frames.push({shot:s.i+1,scene:s.scene,label:cue.label,file,frame,flags});
      if(flags.length)console.warn(file,flags);
    }
  }
  await fs.writeFile(path.join(out,'keyframes.json'),JSON.stringify({fps,total,frames},null,2));
  console.log('审片帧',frames.length,'需复查',frames.filter(f=>f.flags.length).length);
}


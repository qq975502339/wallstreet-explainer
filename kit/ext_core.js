// kit/ext_core.js —— 100 个华尔街扩展组件的公共底座（横竖屏自适应安全区、确定性动效工具、统一注册与元信息表）
(()=>{
const K=window.KIT;
if(!K)throw Error('请先载入 kit.js 再载入 ext_core.js');
const {C,IO,E,lerp,col,mixc,alpha,f1,f2,f3}=K;

const PAL=['#dfb45f','#4e88db','#4fb87d','#d9534f','#a27ae6','#d9843b','#3eb0b8','#7d8aa0'];
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const isVert=()=>((window.STAGE?.h??1080)>(window.STAGE?.w??1920));
function box(hasHead=true){
 const V=isVert(),W=V?1080:1920,H=V?1920:1080;
 if(V)return {V:true,W,H,x0:64,x1:1016,w:952,y0:hasHead?270:140,y1:1350,h:hasHead?1080:1210,cx:540,cy:hasHead?810:745};
 return {V:false,W,H,x0:110,x1:1810,w:1700,y0:hasHead?200:96,y1:870,h:hasHead?670:774,cx:960,cy:hasHead?535:483};
}
const prog=(t,at,d=.45)=>E(C((t-at)/Math.max(.05,d)));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const colorOf=(c,i=0)=>c?col(c):PAL[i%PAL.length];
const fmtVal=v=>typeof v==='number'?(Math.abs(v)>=1000?v.toLocaleString('en-US'):String(v)):String(v??'');

function headHTML(p,u=1){
 if(!p.title&&!p.brow&&!p.sub)return '';
 const dy=(1-u)*16;
 return `<div class="ke-head" style="opacity:${f3(u)};transform:translateY(${f1(dy)}px)">`
  +(p.brow?`<div class="ke-brow">${esc(p.brow)}</div>`:'')
  +(p.title?`<div class="ke-title">${esc(p.title)}</div>`:'')
  +(p.sub?`<div class="ke-sub">${esc(p.sub)}</div>`:'')
  +`</div>`;
}
function atOf(c,v,fallback){return v!=null?c.at(v):fallback;}
function stepTimes(c,items,t0,t1,pad=.18){
 const n=Math.max(1,items.length),span=Math.max(.4,(t1-t0)*.62);
 return items.map((it,i)=>{
  if(it&&typeof it==='object'&&it.at!=null)return c.at(it.at);
  return t0+pad+(n>1?i*(span/(n-1)):0);
 });
}

const META={};
function reg(id,meta,makeFn){
 META[id]={id,horizOnly:false,...meta};
 const autoHelp={...(meta.help??{})};
 for(const k of String(meta.params||'').split(',').map(s=>s.replace(/\(.*$/,'').trim()).filter(Boolean)){
  if(!(k in autoHelp))autoHelp[k]=k;
 }
 for(const k of Object.keys(meta.demo||{})){
  if(!(k in autoHelp))autoHelp[k]=k;
 }
 K.scene(id,{
  says:meta.use,
  vert:!meta.horizOnly,
  help:autoHelp,
  defaults:meta.defaults??{},
  check(p,c){
   if(meta.horizOnly&&isVert()){
    c.warn(`${id}（${meta.name}）是横屏 16:9 专属组件，在竖屏手机上太密看不清${meta.vertAlt?`；竖屏建议改用 ${meta.vertAlt}`:''}`);
   }
   meta.check?.(p,c);
  },
  make(p,c){
   const V=isVert(),hasHead=!!(p.title||p.brow||p.sub);
   const B=box(hasHead);
   const inner=makeFn(p,c,B);
   return t=>{
    const uHead=prog(t,c.t0,.35);
    const bg=c.bg(t,{x:B.W/2,y:B.H/2,s:1},{x:B.W/2,y:B.H/2,s:1},{tone:p.tone});
    const content=inner(t,B);
    return bg
     +`<div class="ke-root${V?' vert':''}">`
     +(meta.noHead?'':headHTML(p,uHead))
     +content
     +(p.note&&!meta.noNote?`<div class="ke-note">${esc(p.note)}</div>`:'')
     +(V?'<div class="ke-vbar"></div>':'')
     +`</div>`;
   };
  }
 });
}

window.KIT_EXT={META,PAL,esc,isVert,box,prog,clamp,colorOf,fmtVal,headHTML,atOf,stepTimes,reg,C,IO,E,lerp,col,mixc,alpha,f1,f2,f3};
})();

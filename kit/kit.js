// kit.js —— 模板档的核心：一条片 = 一张镜头表。每镜选一个场景模板（scenes.js），只填这一镜的内容；
// 镜头怎么走、东西怎么出现、前后层、运动模糊、字号颜色，都由模板管。同一个 t 永远画出同一帧。
// 载入顺序：stage25d.js → film_base.js → moves.js → kit.js → scenes.js → film.js（kit.css 放在 <head>）
// 用法（film.js）：
//   window.ready=(async()=>{
//     const F=await FB.init({counts:['assets/clips/counts.json'],fonts:KIT.FONTS});
//     const K=await KIT.use(F);
//     await K.film([
//       {scene:'number', until:'@b03', says:'四家加起来一年砸七千多亿', value:'$7250亿', brow:'四家 · 2026 AI 资本开支'},
//       {scene:'discs',  says:'钱流向谁', items:[...], steps:[...]},   // 最后一镜不写 until = 到片尾
//     ]);
//     return K.go();
//   })();
// 时刻一律写成字符串：'@b03'（这句开口）、'@b03:英伟达'（念到这个词）、'@b03:END'（这句说完）、'@b03:英伟达#2'（第二次出现）、
// 可以带偏移 '@b03:英伟达+0.2'；原声插段 '@bite_b10b' / '@bite_b10b:END'；片名 '@title' / '@title:END'。
// 场景清单、参数和例子：kit/README.md。规则：references/rules.md。
(()=>{
const {C,IO,lerp,camPath,L,mbF}=S25;
const E=x=>1-(1-C(x))**3, EI=x=>C(x)**3;
const f1=v=>(+v).toFixed(1),f2=v=>(+v).toFixed(2),f3=v=>(+v).toFixed(3);
const A=v=>v==null?[]:Array.isArray(v)?v:[v];
const SAFE={x0:100,x1:1820,y0:80,y1:870};   // 字幕带 y≥900 不放内容

// ---------- 颜色：名字 → 色值；公司名 → 品牌色（全片同一家同一个颜色） ----------
const COLORS={blue:'#2f6bd1',sky:'#3b8ee0',steel:'#4d6f99',navy:'#22407e',amber:'#d68a1f',orange:'#de6a2c',gold:'#c7a03c',green:'#3c9a3e',lime:'#6fae1e',
 teal:'#1d8b7b',cyan:'#1a9db3',brick:'#b5482f',red:'#c63038',wine:'#7c2230',purple:'#6a3fb3',violet:'#8a52d6',pink:'#cf4f8a',gray:'#6a707b',slate:'#475263',black:'#2a2d33'};
const BRAND={google:'blue',谷歌:'blue',microsoft:'steel',微软:'steel',amazon:'amber',亚马逊:'amber',meta:'blue',nvidia:'green',英伟达:'green',openai:'teal',
 oracle:'brick',甲骨文:'brick',apple:'gray',苹果:'gray',tesla:'red',特斯拉:'red',spacex:'slate',xai:'black',anthropic:'orange',alibaba:'orange',阿里:'orange',阿里巴巴:'orange',
 tencent:'sky',腾讯:'sky',bytedance:'cyan',字节:'cyan',字节跳动:'cyan',huawei:'red',华为:'red',tsmc:'brick',台积电:'brick',amd:'red',intel:'sky',英特尔:'sky',
 broadcom:'red',博通:'red',samsung:'navy',三星:'navy',softbank:'gold',软银:'gold',美联储:'navy',fed:'navy'};
// 舞台底色（中心、四周、中段过渡）。默认 navy 为极简石墨 G2；charcoal 暖哑光深碳；wine 勃艮第暗酒红（算总账 / 亏钱，一条片最多一段）。
// 公司的品牌色不当整屏底色，只在 person（人身后）染色；写了别的 tone 按 navy 画，--check 提醒。
const TONE={navy:['#24272d','#090a0c','#121418'],charcoal:['#262523','#0b0b0a','#131211'],wine:['#381b23','#0b0507','#1a0c10']};
const col=c=>{if(!c)return COLORS.steel;if(c[0]==='#'||c.startsWith('rgb'))return c;const k=String(c).toLowerCase();return COLORS[k]??COLORS[BRAND[k]??BRAND[c]]??COLORS.steel;};
const rgb=h=>{h=col(h).replace('#','');if(h.length===3)h=[...h].map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
const mixc=(a,b,k)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*k).toString(16).padStart(2,'0')).join('');};
const alpha=(c,a)=>`rgba(${rgb(c).join(',')},${a})`;
const shade=c=>{const b=col(c);return `--c:${b};--hi:${mixc(b,'#ffffff',.42)};--lo:${mixc(b,'#000000',.58)};--gl:${alpha(b,.3)}`;};

// ---------- 数字：'$7250亿' '5.2万亿' '€75,000,000,000' '30%' '-2780亿' 725e9 ----------
const UNIT={'万':1e4,'亿':1e8,'万亿':1e12,'千亿':1e11,'百亿':1e10,'十亿':1e9,K:1e3,M:1e6,B:1e9,T:1e12};
function num(v){
 if(v==null)return null;
 if(typeof v==='object'&&'n' in v)return v;
 if(typeof v==='number')return {neg:v<0,cur:'',n:Math.abs(v),unit:'',dec:(String(v).split('.')[1]||'').length,sep:Math.abs(v)>=1e5};
 const m=String(v).trim().match(/^([+\-−]?)([$€¥£₩]?)\s*([\d,]*\.?\d+)\s*(.*)$/);
 if(!m)return {text:String(v)};
 const s=m[3].replace(/,/g,'');
 return {neg:m[1]==='-'||m[1]==='−',cur:m[2],n:+s,unit:m[4].trim(),dec:(s.split('.')[1]||'').length,sep:m[3].includes(',')};
}
// 换成满位数：7250亿 → 725,000,000,000（跳动的位数本身在说"有多大"）
const full=p=>{const k=UNIT[p.unit];return k?{...p,n:p.n*k,unit:'',dec:0,sep:true}:{...p,sep:true};};
function fmtN(p,n=p.n,rolling=false){
 let x=n;if(rolling&&p.sep&&x>=1e10)x=Math.round(x/1e9)*1e9;   // 满位数滚的时候按十亿取整，后面全是 0
 return x.toLocaleString('en-US',{minimumFractionDigits:p.dec,maximumFractionDigits:p.dec,useGrouping:!!p.sep});
}
const numText=(p,n)=>p.text??`${p.neg?'-':''}${p.cur}${fmtN(p,n)}${p.unit}`;
// 大数字的 HTML：o.n 当前值（滚的时候传），o.fixed 每一位等宽（滚的时候不抖）
function numHTML(p,o={}){
 if(p.text)return `<span class="g">${p.text}</span>`;
 const s=fmtN(p,o.n??p.n,o.rolling),dg=[...s].map(ch=>ch===','?`<span class="cm">,</span>`:`<span class="g${o.fixed?' w':''}">${ch}</span>`).join('');
 return `${p.neg?'<span class="g">-</span>':''}${p.cur?`<span class="c">${p.cur}</span>`:''}${dg}${p.unit?`<span class="u">${p.unit}</span>`:''}`;
}
const unitHTML=p=>p.text??`${p.neg?'-':''}${p.cur?`<span class="c">${p.cur}</span>`:''}${fmtN(p)}${p.unit?`<span class="u">${p.unit}</span>`:''}`;

// ---------- 量字宽（字体已载入，结果确定） ----------
const vw=s=>[...String(s??'')].reduce((a,ch)=>a+(/[㐀-鿿　-〿＀-￯]/.test(ch)?1:.55),0);   // 看起来有几个字宽（中文 1，英文数字 0.55）
const cv=document.createElement('canvas').getContext('2d');
const textW=(s,font)=>{cv.font=font;return cv.measureText(String(s)).width;};
const FAM={num:"Num,'Bebas Neue',Bahnschrift,Impact",han:"Shu,'Alimama ShuHeiTi','Noto Sans SC','Microsoft YaHei'",ui:"Mi,MiSans,'Noto Sans SC','Microsoft YaHei'",en:"Mont,Montserrat,'Segoe UI'"};   // 单引号：要塞进 style="..." 里
// 巨字宽度（和 S25.mega 一样拆：数字用 Num、字号 size；汉字用数黑体、0.6 倍）和让它不超过 maxW 的字号
function megaW(txt,size){let w=0;String(txt).replace(/([0-9.,$−+]+)|([^0-9.,$−+]+)/g,(m,d,h)=>{w+=d?textW(d,`${size}px ${FAM.num}`):textW(h,`${size*.6}px ${FAM.han}`)+size*.036;return m;});return w;}
const megaFit=(txt,size,maxW)=>{const w=megaW(txt,size);return w>maxW?Math.floor(size*maxW/w):size;};
// 让一段字不超过 maxW：返回字号
const fitPx=(s,fam,size,maxW,ls=0)=>{const w=textW(s,`${size}px ${FAM[fam]??fam}`)+ls*size*String(s).length;return w>maxW?Math.floor(size*maxW/w):size;};

// ---------- 时刻 ----------
function timer(T){
 const BT=Object.fromEntries(T.beats.map(b=>[b.id,b])),INS=Object.fromEntries((T.inserts||[]).map(i=>[i.id,i]));
 return v=>{
  if(typeof v==='number')return v;
  if(typeof v!=='string'||v[0]!=='@')throw Error(`时刻要写成 '@句id' 或 '@句id:词'，现在是 ${JSON.stringify(v)}`);
  let s=v.slice(1),off=0;const om=s.match(/^(.*?)([+-]\d*\.?\d+)$/);
  if(om&&om[1]&&!om[1].endsWith(':')){off=+om[2];s=om[1];}   // '@b03:-2780' 里的 -2780 是词，不是偏移
  let nth=1;const hm=s.match(/#(\d+)$/);if(hm){nth=+hm[1];s=s.slice(0,-hm[0].length);}
  const i=s.indexOf(':'),id=i<0?s:s.slice(0,i),w=i<0?null:s.slice(i+1);
  if(id==='title'){if(!T.title)throw Error(`timeline.json 里没有片名的位置，用不了 ${v}：script.json 里加 "title":{"after":"片名前那句的 id","len":片名停几秒}，再重跑 timeline_stub.mjs`);return (w==='END'?T.title.end:T.title.start)+off;}
  if(INS[id])return (w==='END'?INS[id].end:INS[id].start)+off;
  const b=BT[id];if(!b)throw Error(`timeline.json 里没有句子 ${id}（${v}）。有的句子：${Object.keys(BT).join(' ')}${/^bite_/.test(id)?'（原声插段写在 script.json 那一句的 bite 里，再重跑 timeline_stub.mjs）':''}`);
  if(w==null||w==='')return b.start+off;if(w==='END')return b.end+off;
  let k=-1;for(let n=0;n<nth;n++){k=b.text.indexOf(w,k+1);if(k<0)break;}
  if(k<0)throw Error(`句子 ${id} 里找不到「${w}」${nth>1?`第 ${nth} 次`:''}（${v}）。timeline.json 里这句是：${b.text}。词要照这句一字不差地抄（念法：'一百三十亿' 不是 '130亿'，'〇' 不是 '零'）`);
  return b.chars[k][1]+off;
 };
}

// ---------- 状态随时间变：set(时刻, 值, 过渡秒数)，at(t) 取值（两头缓） ----------
function track(v0){const ev=[];return {set(t,v,d=.3){ev.push([t,v,d]);ev.sort((a,b)=>a[0]-b[0]);return this;},
 at(t){let v=v0;for(const [te,ve,de] of ev){if(t<te)break;v=de>0?v+(ve-v)*IO((t-te)/de):ve;}return v;},ev};}
// 东西出现：淡入 0.25 秒加十几像素上移（朴素，不弹、不回弹、不打字机）
const appear=(t,ta,d=.25,rise=14)=>{const k=C((t-ta)/d);return {o:k,dy:(1-E(k))*rise,k};};

// ---------- 机位：框住这几样东西（世界坐标的框 [x0,y0,x1,y1]），避开字幕带 ----------
function fit(box,o={}){
 const pad=o.pad??70,w=Math.max(1,box[2]-box[0]+2*pad),h=Math.max(1,box[3]-box[1]+2*pad);
 const aw=SAFE.x1-SAFE.x0,ah=SAFE.y1-SAFE.y0,cyS=o.cy??(SAFE.y0+SAFE.y1)/2;
 const s=Math.max(o.min??.42,Math.min(o.max??2.2,Math.min(aw/w,ah/h)*(o.fill??1)));
 return {x:(box[0]+box[2])/2,y:(box[1]+box[3])/2+(540-cyS)/s,s};
}
const unionBox=bs=>bs.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1e9,1e9,-1e9,-1e9]);
// 一次换位多长：距离越远、缩放差越大越长，0.55–1.1 秒（参考片 0.5–1 秒）
const moveDur=(a,b)=>Math.max(.55,Math.min(1.1,.5+Math.hypot(a.x-b.x,a.y-b.y)*Math.min(a.s,b.s)/2600+Math.abs(Math.log(b.s/a.s))*.7));
// 关键机位序列 → 每一刻的机位。keys=[{t,cam,d?}]：第一项是起点，后面每一项是一次换位（d 秒，两头缓）。
// 上一次还没走完、下一次就开始时，新的一次从"正在走的那条路"上平滑接过去（位置和速度都连续），不跳、不顿。
// 停下来以后慢慢往里推（drift 每秒，参考片约 3%/秒）。缩放按对数插值，推拉速度均匀。
// 远距离换位（地图上跨大洲、世界舞台的两头）：中途先拉远再推近，像地图软件里"飞过去"，屏幕上走的路不超过一屏多，不会糊成一片。
function camSeq(keys,drift=.02){
 const ks=keys.map((k,i)=>{if(!i)return {...k,d:0,arc:0};
  const a=keys[i-1].cam,b=k.cam,dd=Math.hypot(a.x-b.x,a.y-b.y),arc=k.arc??Math.max(0,(Math.log(a.s)+Math.log(b.s))/2-Math.log(Math.max(.3,1250/Math.max(1,dd))));
  return {...k,arc:arc>.05?arc:0,d:Math.max(.05,k.d??(arc>.05?Math.min(1.6,Math.max(moveDur(a,b),.9+arc*.4)):moveDur(a,b)))};});
 const hold=(k,t0)=>t=>({...k.cam,s:k.cam.s*(1+drift*Math.max(0,t-t0))});
 const at=(i,t)=>{
  const k=ks[i];
  if(i===0)return hold(k,k.t)(t);
  const u=(t-k.t)/k.d;
  if(u>=1)return hold(k,k.t+k.d)(t);
  const a=at(i-1,t),e=k.arc?.5-.5*Math.cos(Math.PI*C(u)):IO(u);
  return {x:lerp(a.x,k.cam.x,e),y:lerp(a.y,k.cam.y,e),s:Math.exp(lerp(Math.log(a.s),Math.log(k.cam.s),e)-k.arc*Math.sin(Math.PI*e))};
 };
 return t=>{let i=ks.length-1;while(i>0&&t<ks[i].t)i--;return at(i,t);};
}

// ---------- 画面零件（都返回 HTML，位置是世界坐标；st 是状态 {o,dy,sc,br,sat,blur}） ----------
function fx(st={},base='translate(-50%,-50%)'){
 const f=[];if(st.br!=null&&Math.abs(st.br-1)>.005)f.push(`brightness(${f3(st.br)})`);if(st.sat!=null&&Math.abs(st.sat-1)>.005)f.push(`saturate(${f3(st.sat)})`);
 if((st.blur??0)>.3)f.push(`blur(${f1(st.blur)}px)`);
 const tr=`${base}${st.dy?` translateY(${f1(st.dy)}px)`:''}${st.dx?` translateX(${f1(st.dx)}px)`:''}${st.sc!=null&&Math.abs(st.sc-1)>.0005?` scale(${f3(st.sc)})`:''}`;
 return `transform:${tr};${f.length?`filter:${f.join(' ')};`:''}${st.o!=null&&st.o<.999?`opacity:${f3(C(st.o))};`:''}`;
}
// 舞台底：极简石墨 G2 双层精密暗格，底光明暗稳住不动，仅双层暗格通过 translate3d 按 30px/s（30fps 下每帧精确 +1px, -1px）向右上方 45° 绝对匀速无缝漂移。
// o.tone 底色（navy / charcoal / wine）；o.tint 品牌色染色（person 用）；o.glow 颜色光；o.t 当前秒数（驱动网格无缝移动）
function stage(o={}){
 let a,b,m;
 if(o.tint){const c=col(o.tint);a=mixc(c,'#04060b',.46);b=mixc(c,'#020306',.9);m=mixc(a,b,.55);}
 else [a,b,m]=TONE[o.tone]??TONE.navy;
 const g=o.glow?col(o.glow):null,tt=o.t??0;
 const tx=f2((tt*30)%120),ty=f2(-((tt*30)%120));
 const gx=(g||o.tint)?(o.gx??'50%'):'50%',gy=(g||o.tint)?(o.gy??'46%'):'46%';
 return `<div class="k-stage" style="--a:${a};--m:${m??b};--b:${b};--gx:${gx};--gy:${gy};--tx:${tx}px;--ty:${ty}px${g?`;--g:${alpha(mixc(g,'#ffffff',.3),o.go??.34)}`:''}"><div class="tex"></div>${g?'<div class="glow"></div>':''}${o.rings?'<div class="rings"></div>':''}</div>`;
}
// 照片圆盘：{x,y,r,color,name,en,photo,pos(照片的 object-position),logo(白色单色 logo 图),gray}
// 品牌色实心盘；有 photo 时照片铺满盘、底部压一层品牌色，名字压在盘的下半。lt（文字 logo）不再画，只在没有 name 时当名字用。
// 盘太小（r<72）、名字又放不下时，名字写在盘下面
function disc(o,st={}){
 const r=o.r??120,c=col(o.gray?'#6b707a':o.color),nm=o.name??o.lt??'',small=r<72,inside=!small||vw(nm)<=2.4;
 const s2=o.gray?{...st,sat:0,br:(st.br??1)*.62}:st;
 let h='';
 if(o.photo)h+=`<div class="ph"><img src="${o.photo}"${o.pos?` style="object-position:${o.pos}"`:''}></div>`;
 else if(o.logo)h+=`<img class="lg" src="${o.logo}"${nm?'':' style="top:50%"'}>`;
 if(nm&&inside){
  const ny=o.photo?.75:o.logo?.7:(o.en&&!small?.46:.5);
  const fs=o.photo?fitPx(nm,'han',r*.27,r*1.36,.06):small?fitPx(nm,'han',r*.6,r*1.5,.04):fitPx(nm,'han',r*.34,r*1.5,.06);
  h+=`<div class="nm" style="top:${f1(2*r*ny)}px;font-size:${f1(fs)}px">${nm}</div>`;
  if(o.en&&!o.photo&&!o.logo&&!small)h+=`<div class="en" style="top:${f1(2*r*(ny+.15))}px">${o.en}</div>`;
 }else if(nm)h+=`<div class="out">${nm}${o.en?`<i>${o.en}</i>`:''}</div>`;
 return `<div class="k-disc" style="left:${f1(o.x)}px;top:${f1(o.y)}px;--r:${f1(r)}px;--rim:${f1(Math.max(1.5,r*.022))}px;--c:${c};--hi:${mixc(c,'#ffffff',.12)};--lo:${mixc(c,'#000000',.28)};--sh:${alpha(c,.6)};${fx(s2)}">${h}</div>`;
}
// 卡片（平的品牌色块）：{x,y,w,h,color,title,en,img(底图),flag(小旗图片),value('$500亿')}
function card(o,st){
 const w=o.w??300,h=o.h??150,ts=fitPx(o.title??'','han',o.size??Math.min(52,h*.3),w*.82,.14),v=o.value?num(o.value):null,b=mixc(col(o.gray?'#555a63':o.color),'#2b303a',.18);
 return `<div class="k-card${o.gray?' gray':''}" style="left:${f1(o.x)}px;top:${f1(o.y)}px;width:${w}px;height:${h}px;--c:${mixc(b,'#000000',.14)};--hi:${mixc(b,'#ffffff',.06)};${fx(st)}">${o.img?`<div class="bi" style="background-image:url(${o.img})"></div>`:''}${o.title?`<div class="tt" style="font-size:${ts}px">${o.title}</div>`:''}${o.en?`<div class="en">${o.en}</div>`:''}${o.flag?`<img class="fl" src="${o.flag}">`:''}${v?`<div class="vl" style="font-size:${Math.round(h*.34)}px">${unitHTML(v)}</div>`:''}</div>`;
}
// 价签（盘下面）：{x,y(顶),label,value,size}
const tag=(o,st)=>{const v=num(o.value);return `<div class="k-tag" style="left:${f1(o.x)}px;top:${f1(o.y)}px;font-size:${o.size??46}px;${fx(st,'translate(-50%,0)')}">${o.label?`<small>${o.label}</small>`:''}${unitHTML(v)}</div>`;};
// 小牌（流程图里的金额）：{x,y,value,size,kind:'green'|'red'|'gold'|'dark'}
const pill=(o,st)=>`<div class="k-pill ${o.kind??''}" style="left:${f1(o.x)}px;top:${f1(o.y)}px;font-size:${o.size??40}px;${fx(st)}">${unitHTML(num(o.value))}</div>`;
const MARK={ok:'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.3 4.3L19 7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 no:'<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>'};
const mark=(o,st)=>`<div class="k-mark ${o.kind==='no'?'no':'ok'}" style="left:${f1(o.x)}px;top:${f1(o.y)}px;width:${o.s??56}px;height:${o.s??56}px;${fx(st)}">${MARK[o.kind==='no'?'no':'ok']}</div>`;
const label=(o,st)=>`<div class="k-label" style="left:${f1(o.x)}px;top:${f1(o.y)}px;font-size:${o.size??40}px;${fx(st)}">${o.text}${o.en?`<i>${o.en}</i>`:''}</div>`;
// 大数字：{x,y(中线),value,n(当前值),size,anchor:'c'|'l'|'r',color:'gold'|'red'|'white',maxW}
function bignum(o,st){
 const p=typeof o.value==='object'&&o.value&&'n' in o.value?o.value:num(o.value),size=o.maxW?fitPx(numText(p),'num',o.size??260,o.maxW*.92):o.size??260;
 const ax=o.anchor==='l'?'0':o.anchor==='r'?'-100%':'-50%';
 return `<div class="k-num ${o.color&&o.color!=='gold'?o.color:''}" style="left:${f1(o.x)}px;top:${f1(o.y)}px;font-size:${size}px;transform-origin:${o.anchor==='l'?'0':o.anchor==='r'?'100%':'50%'} 50%;${fx(st,`translate(${ax},-50%)`)}">${numHTML(p,{n:o.n,fixed:o.rolling,rolling:o.rolling})}</div>`;
}
// 眉题：{x,y,zh,en,anchor}
const brow=(o,st)=>{const ax=o.anchor==='l'?'0':o.anchor==='r'?'-100%':'-50%';
 return `<div class="k-brow" style="left:${f1(o.x)}px;top:${f1(o.y)}px;text-align:${{l:'left',r:'right'}[o.anchor]??'center'};${fx(st,`translate(${ax},0)`)}"><b${o.size?` style="font-size:${o.size}px"`:''}>${o.zh}</b>${o.en?`<i>${o.en}</i>`:''}</div>`;};
// 白边画框：{x,y(中心),w,h,src,label}
const frame=(o,st)=>`<div class="k-frame" style="left:${f1(o.x-o.w/2)}px;top:${f1(o.y-o.h/2)}px;width:${f1(o.w)}px;height:${f1(o.h)}px;${o.bw!=null?`border-width:${f1(o.bw)}px;`:''}${o.r!=null?`border-radius:${f1(o.r)}px;`:''}${fx(st,'translate(0,0)')}">${o.html??`<img src="${o.src}"${o.pos?` style="object-position:${o.pos}"`:''}>`}</div>`+
 (o.label?label({x:o.x,y:o.y-o.h/2-46,text:o.label,size:o.lsize??38},{o:st?.o}):'');

// 盖章（证据上的"判决"）：{x,y,text:'谣言'|'官方'|'已核实'|自定,color:'red'|'green'|'gold',rot,size,blend}
// 盖下去那一下由调用方给 st：sc 从 1.7 收到 1、rot 从 -14 收到 -8（快、不弹）。blend 默认 multiply（印在白纸上是油墨）；织物上写 'normal'
function stamp(o,st={}){
 const c=col(o.color??'red');
 return `<div class="k-stamp" style="left:${f1(o.x)}px;top:${f1(o.y)}px;--sc:${c};font-size:${f1(o.size??110)}px;mix-blend-mode:${o.blend??'multiply'};${fx(st,`translate(-50%,-50%) rotate(${f1(o.rot??-8)}deg)`)}">${o.text}</div>`;
}
// 手绘圈注（荧光笔之外的第二种标注）：{x,y,w,h,kind:'circle'|'under'|'arrow',color,seed,k(0..1 画出来的进度),wd}
// 抖动用 hashf(seed)：同一个 t 同一笔，不随机跳。circle 画一圈多一点（手绘不收口）
function scribble(o,st={}){
 const k=o.k??1;if(k<=0)return '';
 const c=col(o.color??'gold'),sd=o.seed??7,j=(i,a)=>(hashf(i,sd)-.5)*a;
 let d='';
 if(o.kind==='under'){const n=14;for(let i=0;i<=n;i++){const u=i/n;d+=(i?'L':'M')+f1(o.x+o.w*u+j(i,6))+' '+f1(o.y+o.h+j(i,7));}}
 else if(o.kind==='arrow'){const n=10;for(let i=0;i<=n;i++){const u=i/n;d+=(i?'L':'M')+f1(o.x+o.w*u+j(i,8))+' '+f1(o.y+o.h*u-Math.sin(u*Math.PI)*o.h*.35+j(i,8));}
  d+=`M${f1(o.x+o.w-26)} ${f1(o.y+o.h-20)}L${f1(o.x+o.w)} ${f1(o.y+o.h)}L${f1(o.x+o.w-30)} ${f1(o.y+o.h+14)}`;}
 else{const cx=o.x+o.w/2,cy=o.y+o.h/2,rx=o.w/2+18,ry=o.h/2+16,n=30;
  for(let i=0;i<=n+4;i++){const a=-Math.PI/2+i/n*2*Math.PI*1.08;d+=(i?'L':'M')+f1(cx+Math.cos(a)*(rx+j(i,10)))+' '+f1(cy+Math.sin(a)*(ry+j(i+50,8)));}}
 return `<svg class="k-full" width="1920" height="1080" style="overflow:visible;${st.o!=null?`opacity:${f3(C(st.o))}`:''}"><path d="${d}" fill="none" stroke="${c}" stroke-width="${o.wd??5}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-k)}" style="filter:drop-shadow(0 0 6px ${alpha(c,.45)})"/></svg>`;
}

// ---------- 道具（v1.4/v1.5 接入）：透明抠图小演员，任何场景都能放 ----------
// 路径取点：u∈[0,1] 按弧长匀速；返回 [x,y,段角度deg,dx符号]
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function polyAt(pts, u) {
  const L = [0]; let tot = 0;
  for (let i = 1; i < pts.length; i++) { tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(tot); }
  const d = clamp(u) * tot; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const seg = L[i] - L[i - 1] || 1, f = (d - L[i - 1]) / seg;
  const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
  return [pts[i - 1][0] + dx * f, pts[i - 1][1] + dy * f, Math.atan2(dy, dx) * 180 / Math.PI, Math.sign(dx) || 1];
}
// 戏服阴影（深底分支；look 见 kit/prop_styles.json；lift 0..1 浮起高度）
const PROP_SH = { sticker25d: ['soft'], papercut: ['paper'], chalk: ['none'], clay: ['soft'], toy3d: ['soft'], vintage_ad: ['soft'], risograph: ['paper'], flat_editorial: ['soft'], mono_line: ['none'], comic_pop: ['paper'], product_photo: ['soft'], watercolor: ['paper'], engraving: ['paper'], woodcut: ['paper'], ink_wash: ['paper'], collage: ['paper'], lineart_white: ['glow', '255,255,255'], cutaway: ['soft'], neon: ['glow', '255,120,200'], pixel16: ['hard'] };
function propShadow(look = 'product_photo', lift = 0) {
  const [sh, gc] = PROP_SH[look] || PROP_SH.product_photo;
  if (sh === 'none') return '';
  if (sh === 'glow') return `drop-shadow(0 0 ${(6 + 4 * lift).toFixed(0)}px rgba(${gc},.55)) drop-shadow(0 0 ${(18 + 8 * lift).toFixed(0)}px rgba(${gc},.28))`;
  if (sh === 'hard') return `drop-shadow(${(6 + 4 * lift).toFixed(0)}px ${(6 + 4 * lift).toFixed(0)}px 0 rgba(0,0,0,.55))`;
  if (sh === 'paper') return `drop-shadow(0 ${(3 + 6 * lift).toFixed(0)}px ${(4 + 8 * lift).toFixed(0)}px rgba(0,0,0,${(0.55 + 0.1 * lift).toFixed(2)}))`;
  return `drop-shadow(0 ${(12 + 10 * lift).toFixed(0)}px ${(16 + 14 * lift).toFixed(0)}px rgba(0,0,0,${(0.5 + 0.1 * lift).toFixed(2)}))`;
}
// K.prop(o, t, st)：o={img,x,y,w,h?,ax=.5,ay=1,at,look,idle:'sway'|'breathe'|'shake'|'wobble',
//   path:[[x,y]…],pt0,pdur,hop,strides,orient(0..1 跟坡倾斜),flip:'auto',copies,cgap(秒),tint,show:[t0,t1],lift}
// 入场守 kit 规矩（朴素淡入+小位移）；运动是状态驱动（path 进度由 t 算）；st 由宿主场景给（o/br/blur 等）
function prop(o, t, st = {}) {
  const t0 = o.at ?? 0;
  if (t < t0 - 1e-6 || (o.show && (t < o.show[0] || t > o.show[1]))) return '';
  const ap = appear(t, t0, .25, 14);
  const w = o.w, h = o.h ?? o.w;
  const one = (u, extraO) => {
    let x = o.x, y = o.y, rot = o.rot ?? 0, sc = 1, flip = 1;
    if (o.path && o.path.length > 1) {
      const [px, py, ang, dir] = polyAt(o.path, u);
      x = px; y = py;
      if (o.orient) rot += ang * o.orient;
      if (o.flip === 'auto' && dir < 0) flip = -1;
      if (o.hop) y -= Math.abs(Math.sin(u * (o.strides ?? 6) * Math.PI)) * o.hop;
    }
    const it = Math.max(0, t - t0);
    if (o.idle === 'sway') rot += Math.sin(it * 2.2) * 2.2;
    else if (o.idle === 'breathe') sc *= 1 + Math.sin(it * 3.1) * .012;
    else if (o.idle === 'shake') { x += Math.sin(it * 13) * 2; rot += Math.sin(it * 17) * 1.2; }
    else if (o.idle === 'wobble') rot += Math.sin(it * 4.2) * 4 * Math.exp(-it / 2);
    const inner = o.tint
      ? `<div style="width:100%;height:100%;background:${col(o.tint)};-webkit-mask-image:url(${o.img});mask-image:url(${o.img});-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center"></div>`
      : `<img src="${o.img}" style="width:100%;height:100%;object-fit:contain;display:block">`;
    return `<div style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;transform:translate(${-(o.ax ?? .5) * 100}%,${-(o.ay ?? 1) * 100}%) rotate(${f1(rot)}deg) scale(${f3(sc * flip)},${f3(sc)});filter:${propShadow(o.look, o.lift ?? 0)};opacity:${f3(clamp(ap.o * (st.o ?? 1) * extraO))}">${inner}</div>`;
  };
  if (o.copies > 1) {
    let h = '';
    for (let k = 0; k < o.copies; k++) {
      const u = clamp((t - (o.pt0 ?? t0) - k * (o.cgap ?? .3)) / (o.pdur ?? 1));
      if (t < (o.pt0 ?? t0) + k * (o.cgap ?? .3)) continue;
      h += one(u, 1);
    }
    return h;
  }
  return one(clamp((t - (o.pt0 ?? t0)) / (o.pdur ?? 1)), 1);
}

// C3 条目笔触六键：x 划线(过时) / h 荧光笔(正在讲) / b 大字(主角) / p 胶囊(标签) / m 小灰字(辅助) / a 箭头(方向)
function pen(k, t, o = {}) {
  const s = String(t ?? '');
  if (k === 'x') return `<span style="text-decoration:line-through;text-decoration-thickness:.06em;opacity:.55">${s}</span>`;
  if (k === 'h') return `<span style="background:linear-gradient(transparent 52%,rgba(232,176,96,.5) 52% 94%,transparent 94%)">${s}</span>`;
  if (k === 'b') return `<span style="font-weight:900;font-size:1.15em;background:linear-gradient(180deg,#fff4d2,#f6dc8e 55%,#dcb058);-webkit-background-clip:text;background-clip:text;color:transparent">${s}</span>`;
  if (k === 'p') return `<span style="display:inline-block;padding:.06em .5em;border-radius:.6em;background:${col(o.color ?? 'teal')};color:#0b0e13;font-size:.62em;vertical-align:.16em;font-weight:600">${s}</span>`;
  if (k === 'm') return `<span style="font-size:.5em;color:#9aa0ab;letter-spacing:.22em">${s}</span>`;
  if (k === 'a') return `<span style="color:#e8cf86;font-size:.85em;padding:0 .18em">${s}</span>`;
  return s;
}

// 连线（一组，世界坐标）：e={a:[x,y],b:[x,y],curve,color,style:'dots'|'dash'|'solid',w,k(画出来的进度),flow(流动偏移),arrow,o,pulse(0..1 亮点位置)}
let UID=0;
const qpt=(e,u)=>{const [ax,ay]=e.a,[bx,by]=e.b,[cx,cy]=ctrl(e);return [(1-u)**2*ax+2*(1-u)*u*cx+u*u*bx,(1-u)**2*ay+2*(1-u)*u*cy+u*u*by];};
function ctrl(e){const [ax,ay]=e.a,[bx,by]=e.b,mx=(ax+bx)/2,my=(ay+by)/2,dx=bx-ax,dy=by-ay,c=e.curve??0;return [mx-dy*c,my+dx*c];}
const ECOL={blue:'#8ab6f2',green:'#6bd28f',red:'#f07f8c',gold:'#ecd08a',white:'#f2f2f2',purple:'#b48cf0',teal:'#6fd6c6'};
function edges(es){
 let defs='',body='';
 for(const e of es){
  if((e.k??1)<=0||(e.o??1)<=0)continue;
  const [cx,cy]=ctrl(e),d=`M${f1(e.a[0])} ${f1(e.a[1])} Q${f1(cx)} ${f1(cy)} ${f1(e.b[0])} ${f1(e.b[1])}`,c=ECOL[e.color]??col(e.color??'#d8dde6'),w=e.w??7,id='km'+(++UID);
  const dash=e.style==='solid'?'':e.style==='dash'?`stroke-dasharray:${f1(w*2.6)} ${f1(w*1.7)};`:`stroke-dasharray:0.01 ${f1(w*2.3)};`;
  const k=e.k??1,mk=k<1?` mask="url(#${id})"`:'';
  if(k<1)defs+=`<mask id="${id}" maskUnits="userSpaceOnUse" x="-6000" y="-6000" width="16000" height="16000"><path d="${d}" pathLength="1" stroke="#fff" stroke-width="${w*4}" fill="none" stroke-dasharray="${f3(k)} 2"/></mask>`;
  body+=`<path d="${d}"${mk} fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" style="${dash}stroke-dashoffset:${f1(-(e.flow??0))};opacity:${f3(e.o??1)};filter:drop-shadow(0 0 ${f1(w*.6)}px ${alpha(c,.32)})"/>`;
  if(e.arrow!==false&&k>.85){const [px,py]=qpt(e,.985),[qx,qy]=e.b,a=Math.atan2(qy-py,qx-px)*180/Math.PI,s=w*2.3;
   body+=`<path d="M${f1(-s*1.1)} ${f1(-s)} L${f1(s*.5)} 0 L${f1(-s*1.1)} ${f1(s)} Z" fill="${c}" transform="translate(${f1(qx)} ${f1(qy)}) rotate(${f1(a)})" style="opacity:${f3((e.o??1)*C((k-.85)/.15))}"/>`;}
  if(e.pulse!=null&&e.pulse>0&&e.pulse<1){const [px,py]=qpt(e,e.pulse);body+=`<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(w*1.9)}" fill="#fff" style="filter:drop-shadow(0 0 ${f1(w*2.5)}px ${c}) drop-shadow(0 0 ${f1(w*5)}px ${c})"/>`;}
  if(e.text&&k>.6){const [px,py]=qpt(e,e.tpos??.5);body+=`<foreignObject x="${f1(px-260)}" y="${f1(py-40)}" width="520" height="80" style="overflow:visible;opacity:${f3(C((k-.6)/.3)*(e.o??1))}"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;justify-content:center;align-items:center;height:80px"><span style="font:${e.ts??40}px ${FAM.han};color:#f4efdc;letter-spacing:.08em;background:rgba(10,12,16,.72);padding:6px 18px 4px;border-radius:8px;box-shadow:0 0 0 1.5px ${alpha(c,.7)};white-space:nowrap">${e.text}</span></div></foreignObject>`;}
 }
 return `<svg class="k-full" width="1920" height="1080" style="overflow:visible">${defs?`<defs>${defs}</defs>`:''}${body}</svg>`;
}

// 人像抠图（一张透明 PNG）：自动找头和肩（量图片的透明通道），按 headX/headY 放；h = 人在画面里多高（像素）
const MEAS={};
async function measure(src){
 if(MEAS[src])return MEAS[src];
 const im=await loadImg(src),w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,400/Math.max(w,h)),cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k));
 const c=document.createElement('canvas');c.width=cw;c.height=ch;const g=c.getContext('2d');g.drawImage(im,0,0,cw,ch);
 const a=g.getImageData(0,0,cw,ch).data;let x0=cw,x1=-1,y0=ch,y1=-1;
 for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)if(a[(y*cw+x)*4+3]>40){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
 if(x1<0){MEAS[src]={w,h,box:[0,0,w,h],head:[w/2,h*.2],top:0};return MEAS[src];}
 // 头：外框上面两成里不透明像素的水平中心
 let sx=0,n=0;const yh=y0+(y1-y0)*.2;for(let y=y0;y<=yh;y++)for(let x=x0;x<=x1;x++)if(a[(y*cw+x)*4+3]>40){sx+=x;n++;}
 MEAS[src]={w,h,box:[x0/k,y0/k,(x1+1)/k,(y1+1)/k],head:[(n?sx/n:(x0+x1)/2)/k,(y0+(y1-y0)*.12)/k],top:y0/k};
 return MEAS[src];
}
// person({src,x,y?,h,...}) x = 头的中心落在哪，top = 头顶落在哪（默认 150），h = 人像整张图在画面里的高度
function person(o,st){
 const m=MEAS[o.src];if(!m)throw Error(`人像 ${o.src} 没有量过（K.film 会自动量；手写镜头先 await KIT.measure(src)）`);
 const sc=(o.h??1250)/m.h,left=o.x-m.head[0]*sc,top=(o.top??150)-m.top*sc;
 return `<img src="${o.src}" style="position:absolute;left:${f1(left)}px;top:${f1(top)}px;width:${f1(m.w*sc)}px;height:${f1(m.h*sc)}px;filter:contrast(1.04) saturate(.96)${o.rim?` drop-shadow(0 0 ${o.rimR??50}px ${o.rim})`:''};${fx(st,'translate(0,0)')}">`;
}
const halo=(x,y,r,c,o=.2)=>`<div class="k-halo" style="left:${f1(x-r)}px;top:${f1(y-r)}px;width:${f1(2*r)}px;height:${f1(2*r)}px;background:radial-gradient(circle,${col(c)} 0%,${alpha(col(c),0)} 70%);opacity:${f3(o)}"></div>`;

// 前景浮尘（K.dust）已经去掉：不是原版的东西，前后层用实拍和抠像来做。函数留着（老片子调用不报错），返回空，用了就提醒一次
const hashf=(i,s=1)=>{const x=Math.sin(i*127.1+s*311.7)*43758.5453;return x-Math.floor(x);};
let dustWarned=false;
function dust(){if(!dustWarned){dustWarned=true;const m='K.dust（前景浮尘）已经去掉了，现在什么都不画：前后层用实拍和抠像来做';console.warn('[kit] '+m);window.KIT_REPORT?.warns?.push(m);}return '';}
// 地图：worldmap.png（等距圆柱，每度 10 像素）铺在世界里，经纬度 0,0 落在 (960,540)
const MAP={img:'assets/kit/worldmap.png',x:960-1800,y:540-840,w:3600,h:1420};
const lonlat=(lon,lat)=>[960+lon*10,540-lat*10];
// 截图上的框（hl）按多宽的坐标算：snap_news.mjs 截的图是 2 倍像素（3200 宽），它打印的框是网页坐标（1600 宽）；别的截图按图片像素。cssW 可以自己写
const cssScale=(im,cssW)=>im.naturalWidth/(cssW??(im.naturalWidth===3200?1600:im.naturalWidth));

// ---------- 素材 ----------
const IMG={};
function loadImg(src){
 if(!IMG[src])IMG[src]=new Promise((res,rej)=>{const im=new Image();im.onload=()=>im.decode().then(()=>res(im),()=>res(im));im.onerror=()=>rej(Error(`找不到图片 ${src}（路径相对片子目录，比如 assets/img/xx.jpg）`));im.src=src;});
 return IMG[src];
}
// 镜头表里所有图片路径（.jpg/.png/.webp）：先全部载入，缺了直接报错，不出黑屏
// 只走普通对象和数组；'_' 开头的是模板自己存的东西（比如载入好的图片元素），不走进去
function scanImgs(v,out=new Set()){if(typeof v==='string'){if(/\.(jpe?g|png|webp|gif|svg)(\?.*)?$/i.test(v))out.add(v);}else if(Array.isArray(v))v.forEach(x=>scanImgs(x,out));else if(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)for(const k in v)if(k[0]!=='_')scanImgs(v[k],out);return out;}

// ---------- 场景登记（scenes.js 用） ----------
const SCENES={};
// def = {says,use,avoid 说明; need 必填参数; help 参数说明; defaults; check(p,c); prep(p,c) 异步准备（量图片）; make(p,c) → t=>HTML}
const scene=(name,def)=>{SCENES[name]=def;return def;};

// ---------- 开场的接法：enter ----------
// 'cut' 直接切（默认）· 'push' / 'push-right' 横推换人 · 'through' 推过镜头 · 'blur' 上一镜虚化当底 · 'flat' 上一镜倒成桌面当底
// 'whip' / 'whip-left' 新画面甩进来盖住上一镜 · 'fade' 0.3 秒叠化（少用）
const ENTERS=['cut','push','push-right','through','blur','flat','whip','whip-left','fade'];
function wrapEnter(f,c){
 const e=c.enter,prev=c.prev,t0=c.t0,why=c.p.says??'';
 if(!prev||e==='cut'||e==='flat')return f;
 if(e==='push'||e==='push-right')return t=>MV.pushSwap(t,{t0,d:.42,dir:e==='push'?-1:1,from:prev,to:tt=>f(tt),why});
 if(e==='through')return t=>MV.pushThrough(t,{t0,d:.3,from:prev,to:f,s:c.p.throughScale??1.6,at:c.p.throughAt,why});
 if(e==='blur')return t=>MV.blurToBase(t,{t0,d:.45,from:prev,to:f,why});
 if(e==='fade')return t=>{const k=C((t-t0)/.3);return k>=1?f(t):`<div class="k-full">${MV.still(prev,t0-.01)}</div><div class="k-full" style="opacity:${f3(k)}">${f(t)}</div>`;};
 if(e==='whip'||e==='whip-left')return t=>{if(t>=t0+.34)return f(t);const w=MV.whipIn(t,{t0,d:.32,dir:e==='whip'?1:-1,html:f(t),why});return `<div class="k-full">${MV.still(prev,t0-.01)}</div>${w.html}`;};
 throw Error(`enter 只能是：${ENTERS.join(' / ')}，现在是 ${e}`);
}

// ---------- 通用画面效果层（fx）：任何场景都能直接挂，纯时间 t 确定性计算 ----------
// 支持：'focus-pull' | 'spotlight' | 'bw' | 'vintage' | 'glass' | 'frame' | 'sweep'，可传字符串、对象 {kind, at, dur, x, y, r, ...} 或数组
const FX_KINDS=new Set(['focus-pull','spotlight','bw','vintage','glass','frame','sweep']);
function wrapShotFx(baseFn,fxSpec,t0,T,warn){
 const list=A(fxSpec).map(x=>typeof x==='string'?{kind:x}:x).filter(x=>x&&x.kind);
 if(!list.length)return baseFn;
 for(const item of list)if(!FX_KINDS.has(item.kind))warn(`不认识的 fx 效果 '${item.kind}'（支持：${[...FX_KINDS].join(' / ')}）`);
 const valid=list.filter(x=>FX_KINDS.has(x.kind));
 if(!valid.length)return baseFn;
 const SW=window.STAGE?.w??1920,SH=window.STAGE?.h??1080;
 const parsed=valid.map(o=>({...o,ta:o.at!=null?T(o.at):t0,dur:o.dur??(o.kind==='sweep'?0.9:0.65)}));
 return t=>{
  let html=baseFn(t);
  const filters=[];let scale=1,overlays='';
  for(const o of parsed){
   const u=C((t-o.ta)/Math.max(0.05,o.dur)),e=E(u);
   if(o.kind==='focus-pull'){
    const b=(1-e)*(o.blur??16);if(b>0.08)filters.push(`blur(${f2(b)}px)`);
    scale*=1+(1-e)*(o.zoom??0.035);
   }else if(o.kind==='bw'){
    filters.push(`saturate(${f3(1-e)}) contrast(${f3(1+e*0.08)})`);
   }else if(o.kind==='vintage'){
    filters.push(`saturate(${f3(1-e*0.62)}) sepia(${f3(e*0.24)}) contrast(${f3(1+e*0.05)}) brightness(${f3(1-e*0.04)})`);
   }else if(o.kind==='spotlight'){
    const cx=o.x??SW/2,cy=o.y??SH*(SH>SW?0.40:0.46),r=o.r??(SH>SW?240:310),op=(o.alpha??0.68)*e;
    overlays+=`<div class="k-full" style="z-index:72;pointer-events:none;background:radial-gradient(circle ${f1(r)}px at ${f1(cx)}px ${f1(cy)}px,rgba(0,0,0,0) 0%,rgba(0,0,0,0) 58%,rgba(5,7,11,${f3(op)}) 100%)"></div>`;
   }else if(o.kind==='glass'){
    const w=o.w??Math.round(SW*0.76),h=o.h??Math.round(SH*0.52),cx=o.x??SW/2,cy=o.y??SH*(SH>SW?0.42:0.46);
    overlays+=`<div style="position:absolute;left:${f1(cx-w/2)}px;top:${f1(cy-h/2)}px;width:${w}px;height:${h}px;z-index:68;border-radius:18px;background:rgba(16,20,28,${f3(0.46*e)});backdrop-filter:blur(${f1(14*e)}px);-webkit-backdrop-filter:blur(${f1(14*e)}px);border:1px solid rgba(223,180,95,${f3(0.32*e)});box-shadow:0 20px 60px rgba(0,0,0,${f3(0.35*e)});pointer-events:none"></div>`;
   }else if(o.kind==='frame'){
    const pad=o.pad??44,bw=SW-pad*2,bh=SH-pad*2,c=col(o.color??'gold');
    overlays+=`<svg class="k-full" width="${SW}" height="${SH}" style="z-index:74;pointer-events:none"><rect x="${pad}" y="${pad}" width="${bw}" height="${bh}" rx="6" fill="none" stroke="${c}" stroke-opacity="0.72" stroke-width="${o.wd??2}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-e)}"/></svg>`;
   }else if(o.kind==='sweep'){
    const pos=-40+e*180,op=u>0&&u<1?Math.sin(u*Math.PI)*(o.alpha??0.34):0;
    if(op>0.005)overlays+=`<div class="k-full" style="z-index:76;pointer-events:none;overflow:hidden"><div style="position:absolute;inset:-30%;transform:translateX(${f1(pos)}%) skewX(-24deg);background:linear-gradient(90deg,rgba(232,207,134,0) 35%,rgba(232,207,134,${f3(op)}) 50%,rgba(232,207,134,0) 65%)"></div></div>`;
   }
  }
  const wrapped=(filters.length||Math.abs(scale-1)>0.0005)?`<div class="k-full" style="${filters.length?`filter:${filters.join(' ')};`:''}${Math.abs(scale-1)>0.0005?`transform:scale(${f3(scale)});transform-origin:50% 50%;`:''}">${html}</div>`:html;
  return wrapped+overlays;
 };
}

// ---------- 绑定一条片 ----------
async function use(F){
 const T=timer(F.T);
 F.stage.style.setProperty('--s25-grain','url(assets/kit/grain.png)');
 await Promise.all(['assets/kit/fabric.jpg','assets/kit/grain.png'].map(s=>loadImg(s).catch(()=>{throw Error(`缺模板库纹理 ${s}：用 scripts/new_film.mjs 建片子，或从 kit/assets 拷到 assets/kit/`);})));
 const K={F,T,warns:[],shots:[]};
 const warn=m=>{K.warns.push(m);console.warn('[kit] '+m);};
 // 镜头表里的 '@...' 先全部解析一遍：哪一镜哪一处写错了，一次报出来
 function checkTimes(v,path,errs){
  if(typeof v==='string'&&v[0]==='@'){try{T(v);}catch(e){errs.push(`${path}：${e.message}`);}}
  else if(Array.isArray(v))v.forEach((x,i)=>checkTimes(x,`${path}[${i}]`,errs));
  else if(v&&typeof v==='object')for(const k in v)checkTimes(v[k],`${path}.${k}`,errs);
 }
 // ---------- 参数名查一遍：写错的参数（lable、untill）模板不认识，会被静默丢掉，看不了图的模型根本发现不了 ----------
 // 每个场景只认自己的参数：help、defaults、need 里写了的，加上模板代码里读到的 p.xxx（board 家族的代码在 def.code 里）。
 // 嵌套在 items / nodes / steps 里的字段名，对照模板代码里出现过的所有名字。note 随便写备注，'_' 开头的不查，custom 不查。
 const FREE=['scene','until','says','enter','tone','glow','dust','throughAt','throughScale','note','host','pipIn','props','cam','skin','hero','fx'];   // host：'pip' / 'window'，真人口播层（host.js）；props/cam：通用道具层（K.film 统一挂）；skin/hero：竖屏（vert.js）；fx：通用画面效果层
 let VOCAB;
 async function vocab(){
  if(VOCAB!==undefined)return VOCAB;
  const urls=[...document.scripts].map(s=>s.src).filter(s=>/\/(stage25d|film_base|moves|kit|scenes|scenes_plus|host|vert|vpro|ext_core|ext_data|ext_evidence|ext_logic|ext_editorial|ext_tech|ext_pro|ext_kits|theme|skeleton)\.js(\?.*)?$/.test(s));
  try{const set=new Set();for(const u of urls){const t=await (await fetch(u)).text();for(const m of t.matchAll(/[A-Za-z_$][\w$]*/g))set.add(m[0]);}VOCAB=urls.length>=2&&set.size>500?set:null;}
  catch{VOCAB=null;}   // 双击直接打开（file://）读不到源码：这一项不查
  return VOCAB;
 }
 const knownOf=def=>def._known??=new Set([...FREE,...Object.keys(def.help??{}),...Object.keys(def.defaults??{}),...(def.need??[]),
  ...[def.make,def.prep,def.check,def.beats,def.flat,...A(def.code)].filter(f=>typeof f==='function').flatMap(f=>[...String(f).matchAll(/\bp\.([A-Za-z_$][\w$]*)/g)].map(m=>m[1]))]);
 const osa=(a,b)=>{const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++)d[i][j]=i?Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1),i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]?d[i-2][j-2]+1:1e9):j;}return d[a.length][b.length];};
 const guess=(k,cands)=>{let best=null,bd=1e9;for(const c of cands){if(c===k||c.length<2)continue;const d=osa(k.toLowerCase(),c.toLowerCase())+(c[0]===k[0]?0:.5);if(d<bd){bd=d;best=c;}}return bd<=(k.length<=4?1:2)?best:null;};
 async function checkKeys(list){
  const V=await vocab(),errs=[],warns=[];if(!V)return {errs,warns};
  const fields=[...V].filter(x=>/^[a-z][A-Za-z]*$/.test(x));
  // mark:{c1:'ok'} 这种按节点 id 当键的：键是 id（或者 'a>b' 这种连线名），不是字段名，不查
  const idsOf=(v,s=new Set())=>{if(Array.isArray(v))v.forEach(x=>idsOf(x,s));else if(v&&typeof v==='object'){if(typeof v.id==='string')s.add(v.id);for(const k in v)idsOf(v[k],s);}return s;};
  let ids=new Set();
  const walk=(v,path)=>{
   if(Array.isArray(v))v.forEach((x,i)=>walk(x,`${path}[${i}]`));
   else if(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)for(const k in v){if(k[0]==='_')continue;
    if(!V.has(k)&&!ids.has(k)&&/^[A-Za-z_$][\w$]*$/.test(k)){const g=guess(k,fields);errs.push(`${path}.${k}：模板里没有 ${k} 这个字段，写了会被丢掉${g?`，是不是 ${g}？`:''}`);}
    walk(v[k],`${path}.${k}`);}
  };
  list.forEach((sp,i)=>{
   const def=SCENES[sp?.scene];if(!def||sp.scene==='custom')return;
   ids=idsOf(sp);
   const known=knownOf(def),tag=`第 ${i+1} 镜（${sp.scene}）`,can=()=>[...known].filter(x=>!FREE.includes(x)&&def.help?.[x]!=null).join('、');
   for(const k in sp){if(k[0]==='_')continue;
    if(!known.has(k)){const g=guess(k,known);
     if(!V.has(k)||g)errs.push(`${tag}：不认识参数 ${k}${g?`，是不是 ${g}？`:''}（${sp.scene} 能写的：${can()}；通用的：until、says、enter、tone、note）`);
     else warns.push(`${tag}：${sp.scene} 不读参数 ${k}，写了也不会画出来（${sp.scene} 能写的：${can()}）`);}
    else walk(sp[k],`${tag}.${k}`);}
  });
  return {errs,warns};
 }
 K.film=async list=>{
  if(!Array.isArray(list)||!list.length)throw Error('K.film([...]) 要一张镜头表（数组，每一镜一个对象）');
  const errs=[];list.forEach((sp,i)=>checkTimes(sp,`第 ${i+1} 镜`,errs));
  const ck=await checkKeys(list);
  if(ck.errs.length)errs.push(...ck.errs);
  if(errs.length)throw Error(`镜头表有 ${errs.length} 处写错了：\n`+errs.join('\n'));
  ck.warns.forEach(warn);
  await Promise.all([...scanImgs(list)].map(loadImg));
  let t0=0;const out=[];
  for(let i=0;i<list.length;i++){
   const sp=list[i],tag=`第 ${i+1} 镜（${sp.scene??'?'}${sp.says?`：${sp.says}`:''}）`,def=SCENES[sp.scene];
   if(!def)throw Error(`${tag}：没有这个场景。能用的：${Object.keys(SCENES).join('、')}`);
   const last=i===list.length-1;
   if(sp.until==null&&!last)throw Error(`${tag}：要写 until（这一镜到哪一刻结束，比如 '@b05'——下一句开口）`);
   const t1=sp.until==null?F.T.duration:T(sp.until);
   if(t1<=t0+.3)throw Error(`${tag}：until ${sp.until} = ${t1.toFixed(2)} 秒，比这一镜开始的 ${t0.toFixed(2)} 秒早，或者短于 0.3 秒`);
   const p={...(def.defaults??{}),...sp};
   for(const k of def.need??[])if(p[k]==null)throw Error(`${tag}：缺参数 ${k}${def.help?.[k]?`（${def.help[k]}）`:''}`);
   const enter=sp.enter??'cut';if(!ENTERS.includes(enter))throw Error(`${tag}：enter 只能是 ${ENTERS.join(' / ')}`);
   const c={i,t0,t1,d:t1-t0,T,K,p,enter,prev:out[i-1]?.f??null,tag,warn:m=>warn(`${tag}：${m}`)};
   c.at=v=>v==null?null:T(v);
   // 画风的硬规矩：写了也照默认画，只提醒
   if(sp.tone!=null&&!TONE[sp.tone])c.warn(`tone:'${sp.tone}' 不再当整屏底色，按 navy 画（底色只有 navy / charcoal / wine；公司颜色写在 color 里）`);
   if(p.glow&&!def.glow)c.warn(`开了 glow（颜色光）：原版只有人物镜头（person）身后有一团品牌色，别的场景开了像零几年的 PPT；确定要就留着`);
   if(sp.dust)c.warn('dust（前景浮尘）已经去掉了，写了也不画：前后层用实拍和抠像来做');
   const enN=[...A(sp.nodes),...A(sp.items),...A(sp.cards),sp.left,sp.right].filter(n=>n&&typeof n==='object'&&n.en).length;
   if(enN&&!def.vert)c.warn(`${enN} 个圆盘 / 节点 / 卡片 / 表头写了 en（英文小字）：英文小字只跟着眉题和片名，别处删掉`);
   if(sp.brow&&A(sp.nodes).some(n=>n.type==='num'&&n.brow))c.warn('整张图的 brow 和 num 节点的 brow 同时写了：一帧最多一组眉题');
   if(enter==='flat'&&c.prev&&!(typeof def.flat==='function'?def.flat(p):def.flat))c.warn(`enter:'flat'（上一镜倒成桌面）只给"站在桌面上"的场景用（${Object.keys(SCENES).filter(k=>SCENES[k].flat).join('、')}；title、statement 不带 items 时）；${sp.scene} 铺满画面，会和倒下去的上一镜叠在一起，改用 cut 或 blur`);
   // 背景：enter:'flat' 时是上一镜倒下去的桌面；其余舞台底固定在全屏 z=0（不随各镜 cam 跳位/缩放），仅凭全局时间 t 驱动暗格全片绝对连续无缝漂移
   c.bg=(t,cam,camp,o={})=>enter==='flat'&&c.prev?MV.layFlat(t,{t0:c.t0,d:.7,html:MV.still(c.prev,c.t0-.01),why:sp.says}):(o.html?L(cam,camp,o.z??.25,o.html,{zi:0}):`<div class="k-full" style="z-index:0">${stage({...o,t})}</div>`);
   if(def.prep)await def.prep(p,c);
   def.check?.(p,c);
    // 画法规矩（v1.4）：图形场景至少一样本期专属物，否则像 PPT 模板（提醒不是禁令）
    const GRAPHIC=['number','equation','change','stats','bars','versus','chart','share','ranking','compare','discs','network','flow','timeline','map','cards3d','board','tree','calc','stack','grid','bubble','title','statement'];
    if(GRAPHIC.includes(sp.scene)){const hasEp=sp.under||sp.rider||sp.img||A(sp.props).length||sp.photo||sp.logo||A(sp.nodes).some(n=>n.type==='prop'||n.img||n.photo||n.logo)||A(sp.items).some(n=>n.img||n.photo||n.logo)||A(sp.links).some(l=>l.vehicle||l.dot);
     if(!hasEp)c.warn('图形场景没有本期专属物（under 照片 / rider / img 切照片 / props / 真 img/photo/logo / vehicle / dot 至少一样）：只有骨架+数字会像 PPT 模板，见 references/treatment.md');}
   let f=wrapEnter(def.make(p,c),c);
    // 通用道具层（v1.4/v1.5）：任何一镜挂 props:[{img,x,y,w,at,look,idle,path,…}]，独立 overlay 相机（sp.cam 可给键帧）
    // vert 场景（v- / vp-）自己画 props（vpro.js 的 PROP），这里不再挂一遍，否则同一张图会画两次
    if(A(sp.props).length&&!def.vert){const pc=camSeq(A(sp.cam).length?A(sp.cam):[{t:t0,cam:{x:960,y:540,s:1}}],.02);
     const base=f;f=t=>base(t)+L(pc(t),pc(t-1/30),1.2,A(sp.props).map(o=>prop({...o,at:o.at!=null?T(o.at):t0},t,{})).join(''));}
    if(sp.fx)f=wrapShotFx(f,sp.fx,t0,T,c.warn);
   F.shot(t0,t1,f);
   out.push({i,scene:sp.scene,t0,t1,says:sp.says??'',enter,f,p,raw:sp});
   t0=t1;
  }
  lint(out);
  K.shots=out;
  const ser=v=>{try{return JSON.stringify(v,(_,x)=>typeof x==='function'?String(x):x);}catch{return String(v);}};
  window.KIT_REPORT={shots:out.map(s=>({i:s.i,scene:s.scene,t0:+s.t0.toFixed(3),t1:+s.t1.toFixed(3),says:s.says,enter:s.enter,spec:ser(s.raw),imgs:[...scanImgs(s.p)]})),warns:K.warns};
  return out;
 };
 // 整片的提醒（不是禁令：每一条答得上"为什么这里就该这样"就留着）
 function lint(out){
  const dur=F.T.duration;
  out.forEach((s,i)=>{
   const tag=`第 ${i+1} 镜（${s.scene}）`,d=s.t1-s.t0,def=SCENES[s.scene];
   if(!s.says)warn(`${tag}没写 says：这一镜让观众多懂了什么？说不出来就重想这一镜`);
   if(def.minDur&&d<def.minDur)warn(`${tag}只有 ${d.toFixed(1)} 秒，${s.scene} 至少要 ${def.minDur} 秒观众才看得清`);
   const beats=def.beats?def.beats(s.p):0;
   if(d>6.5&&beats<1)warn(`${tag}有 ${d.toFixed(1)} 秒，中间没有新的落点（steps）：观众会走神，拆成两镜，或者加一两个 step`);
   if(i>=2&&out[i-1].scene===s.scene&&out[i-2].scene===s.scene)warn(`第 ${i-1}–${i+1} 镜连着三个 ${s.scene}：同一种画面连着出现，观众会腻；能合成一个场景的多个 steps 就合`);
   if(i>=1&&s.enter!=='cut'&&s.enter===out[i-1].enter)warn(`第 ${i}、${i+1} 镜连着用 enter:'${s.enter}'：同一种接法连用，观众会看出套路`);
   const sk=window.KIT_SKELETON?.current?.();
   if(sk?.components?.forbidden?.includes(s.scene))warn(`${tag}使用了骨架 ${sk.id}（${sk.name}）禁区组件「${s.scene}」：容易破坏本套风格调性，建议换用招牌/白名单组件（${(sk.components.signature??[]).slice(0,4).join(' / ')}）`);
   if(sk?.components?.allowedFx&&s.raw?.fx){const fk=typeof s.raw.fx==='string'?s.raw.fx:s.raw.fx.kind;if(fk&&!sk.components.allowedFx.includes(fk))warn(`${tag}的 fx:'${fk}' 不在骨架 ${sk.id} 允许的画面效果范围内`);}
   if(s.enter.startsWith('push')&&s.scene!=='person')warn(`${tag}用了 push（横推）：横推是"换一个并列的主角来说"（人换人最典型，两镜都是 person 最稳；公司换公司、并列的两件事也算）。这一镜是换主角吗？是就留着，不是就改 cut 或 blur`);
   const ph=[...scanImgs(s.p)].filter(x=>x.includes('assets/kit/ph/'));if(ph.length)warn(`${tag}还在用 ${ph.length} 个占位素材（assets/kit/ph/）：成片之前换成真素材`);
   // 屏上大字不复读字幕机检（排除原文/引语证据镜，避免把底部字幕原封不动抄到大字里）
   const QUOTE_LIKE=new Set(['article','docpage','quote','vp-paper','vp-quote','vp-person','v-doc','v-quote','headlines','desk']);
   if(!QUOTE_LIKE.has(s.scene)){
    const normSub=x=>String(x??'').replace(/[，。？！：；、,.?!:;…—“”"'（）()\[\]【】\s]/g,'').toLowerCase();
    const beatTxt=(F.T.beats??[]).filter(b=>b.end>s.t0+.05&&b.start<s.t1-.05).map(b=>normSub(b.text)).join('');
    if(beatTxt.length>=8){
     const collect=(v)=>Array.isArray(v)?v.map(x=>typeof x==='string'?x:(x?.text??x?.t??x?.w??'')).join(''):(typeof v==='string'?v:'');
     const cands=[collect(s.p.lines),collect(s.p.words),collect(s.p.text),s.scene==='statement'?collect(s.p.title):''].map(normSub).filter(x=>x.length>=8&&!/^[\d.,$€¥%万亿千百十+-]+$/.test(x));
     for(const tx of cands){
      let hits=0;for(let k=0;k<=tx.length-2;k++)if(beatTxt.includes(tx.slice(k,k+2)))hits++;
      const ov=hits/Math.max(1,tx.length-1);
      if(beatTxt.includes(tx)||ov>=.75){
       warn(`${tag}画面大字「${tx.slice(0,18)}」与底部字幕高度重合（${Math.round((beatTxt.includes(tx)?1:ov)*100)}%）：屏幕中间别复读整句字幕，只留关键数字、标签或 2–6 字核心词`);
       break;
      }
     }
    }
   }
  });
  // 配额上限：≤4 分钟守原短片上限；>4 分钟按每多 3 分钟放宽 1 档，酒红底按每 5 分钟最多 1 段
  const extra=dur>240?Math.ceil((dur-240)/180):0;
  const maxRolls=2+extra,maxWine=1+Math.floor(Math.max(0,dur-1)/300),maxSt=3+extra,maxCh=3+extra;
  const rolls=out.filter(s=>s.p.roll||s.p.total||(s.p.steps??[]).some(x=>x.roll)).length;
  if(rolls>maxRolls)warn(`全片有 ${rolls} 处滚数（number.roll、chart.total、board 的 roll；当前片长上限 ${maxRolls}）：只在"累加"本身就是意思的时候滚`);
  const wine=out.filter((s,i)=>s.p.tone==='wine'&&!(i&&out[i-1].p.tone==='wine')).length;
  if(wine>maxWine)warn(`全片有 ${wine} 段酒红底（tone:'wine'；当前片长上限 ${maxWine}）：留给"算总账 / 亏钱"那一段，其余用 navy`);
  // 开口要快
  const b0=F.T.beats?.[0];
  if(b0&&b0.start>.5)warn(`第一句 ${b0.start.toFixed(2)} 秒才开口：0.5 秒内就要开口（script.json 的 pre 不超过 0.35）`);
  else if((F.T.pre??0)>.35)warn(`script.json 的 pre 是 ${F.T.pre}：开头留白不超过 0.35 秒`);
  // 真素材要够：原版一半左右的画面是实拍、新闻原文、当事人。只用了占位图（assets/kit/ph/）的镜头不算
  const onlyPh=s=>{const im=[...scanImgs(s.p)];return im.length>0&&im.every(x=>x.includes('assets/kit/ph/'));};
  const real=s=>!onlyPh(s)&&(!!SCENES[s.scene].real?.(s.p)||['footage','montage','frames','popup','person','desk','device'].includes(s.scene)||(s.scene==='article'&&s.p.img)||(['title','statement'].includes(s.scene)&&A(s.p.items).length)||(s.scene==='profile'&&(s.p.img||s.p.photo))||(s.scene==='quote'&&s.p.who?.photo));
  const nr=out.filter(real).length;
  if(out.length>=5&&nr<out.length*.4)warn(`真素材的镜头只有 ${nr}/${out.length}（footage、person、desk、article 截图、montage、frames……；只用了占位图的不算）：少于四成就会"全是图形"，原版一半左右是实拍、原文和当事人`);
  // 同一家公司全片同一个颜色
  const seen={},note=(name,color,i)=>{if(!name||!color)return;const k=String(name).trim(),cc=col(color);((seen[k]??={})[cc]??=[]).push(i+1);};
  out.forEach((s,i)=>{const p=s.p;for(const n of [...A(p.nodes),...A(p.items),...A(p.cards)])if(n&&typeof n==='object')note(n.name??n.title,n.color,i);
   note(p.left?.title,p.left?.color,i);note(p.right?.title,p.right?.color,i);note(p.who?.name,p.who?.color,i);if(s.scene==='profile')note(p.name,p.color,i);});
  for(const k in seen){const cs=Object.keys(seen[k]);if(cs.length>1)warn(`「${k}」在不同镜头里用了 ${cs.length} 种颜色（${cs.map(cc=>`${cc}：第 ${[...new Set(seen[k][cc])].join('、')} 镜`).join('；')}）：同一家公司全片同一个颜色，color 直接写公司名最稳`);}
  const nst=out.filter(s=>s.scene==='statement').length;if(nst>maxSt)warn(`全片 ${nst} 句金句（statement；当前片长上限 ${maxSt}）：多了就不金了`);
  const nch=out.filter(s=>s.scene==='title'&&s.p.kind==='chapter').length;if(nch>maxCh)warn(`全片 ${nch} 张章节卡（当前片长上限 ${maxCh}）`);
  // 竖屏片的导演自检：全片最重的一镜、她露脸的比例、证据别连太多、质感靠图
  if(out.length>=5&&out.every(s=>SCENES[s.scene].vert)){
   const hs=out.map((s,i)=>s.p.hero?i+1:0).filter(Boolean);
   if(!hs.length)warn("全片没有标最重的一镜（hero:true）：观众看完只会记住一个画面，先定是哪一镜（通常是答案、最大的那个数），在那一镜写 hero:true，它进场会多一下重拍");
   else if(hs.length>1)warn(`第 ${hs.join('、')} 镜都写了 hero:true：最重的一镜全片只能有一个，都重等于都不重`);
   const isH=s=>s.scene.startsWith('v-host');
   if(out.some(isH)){
    const ht=out.filter(isH).reduce((a,s)=>a+s.t1-s.t0,0),r=ht/dur;
    if(r<.3)warn(`她全屏出镜只占 ${Math.round(r*100)}%：少于三成，观众会忘了是谁在讲；证据之间多回到她`);
    if(r>.62)warn(`她全屏出镜占了 ${Math.round(r*100)}%：超过六成就是纯口播了，把能看见的东西（数、原文、实拍）拿出来单独给镜头`);
    let run=0,from=0;out.forEach((s,i)=>{if(isH(s)){if(run>3)warn(`第 ${from}–${i} 镜连着 ${run} 镜没回到她：每段证据最多 3 镜，中间插一镜她`);run=0;}else{if(!run)from=i+1;run++;}});
    for(let i=1;i<out.length;i++){const a=out[i-1],b=out[i],z=s=>JSON.stringify(s.p.zoom??1);if(isH(a)&&isH(b)&&z(a)===z(b))warn(`第 ${i}、${i+1} 镜她的景别一样（zoom）：连着两镜都是她，景别要换一档，不然像没剪`);}
   }
   out.forEach((s,i)=>{const tag=`第 ${i+1} 镜（${s.scene}）`;
    if(s.scene==='v-chain'&&!A(s.p.items).some(x=>x.img))warn(`${tag}每一环都没有插画（img）：白板上只有色卡会显得平，照 VERTICAL.md"质感靠图"给每环配一幅白底小插画`);
    if(s.scene==='v-title'&&!s.p.pic&&!s.p.img)warn(`${tag}只有字：下半屏会空，写 pic（下面开窗放一张图）或 img（整屏垫图）`);});
  }
  const kinds=new Set(out.map(s=>s.scene));
  if(dur>40&&kinds.size<4)warn(`全片只用了 ${kinds.size} 种场景（${[...kinds].join('、')}）：画面太单一`);
  if(out[0]&&out[0].t1>8)warn(`第一镜到 ${out[0].t1.toFixed(1)} 秒才换：开头要快，第一句话说完就进主体`);
 }
 // 整帧外面再包一层：暗角 + 每帧换位置的颗粒
 K.go=(opts={})=>F.go({frame:h=>{const f=Math.round((FB.cur.t??0)*30);
   const prog=opts.progress?`<div style="position:fixed;left:0;bottom:0;height:6px;width:${f3(Math.min(1,(FB.cur.t??0)/F.T.duration)*100)}%;background:linear-gradient(90deg,#e8cf86,#dcb058);z-index:90"></div>`:'';
   return h+prog+`<div class="k-vig" style="z-index:85"></div><div class="k-grain" style="z-index:86;background-position:${(f*137)%360}px ${(f*71)%360}px"></div>`;}});
 return K;
}

window.KIT={use,scene,SCENES,FONTS:['500 60px Mi','600 60px Mi','60px Shu','60px Num','600 30px Mont','italic 600 30px Mont'],
 C,IO,E,EI,lerp,f1,f2,f3,SAFE,COLORS,BRAND,TONE,col,rgb,mixc,alpha,shade,num,full,fmtN,numText,numHTML,unitHTML,textW,fitPx,megaW,megaFit,vw,FAM,timer,track,appear,
 fit,unionBox,moveDur,camSeq,fx,stage,disc,card,tag,pill,mark,label,bignum,brow,frame,stamp,scribble,pen,prop,propShadow,polyAt,edges,qpt,person,halo,measure,loadImg,MEAS,ENTERS,hashf,dust,MAP,lonlat,cssScale};
})();

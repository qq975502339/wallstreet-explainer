// kit/ext_data.js —— 第 1 期：财经高阶数据与市场图表（16 个：14 个横竖屏通用 + 2 个横屏专属）
// 思路借鉴 msaysay/ningdirector（MIT），按华尔街深石墨+暖金画风与横竖屏自适应架构独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,fmtVal,lerp,C,E,f1,f2,f3,PAL}=X;

// 1. waterfall 瀑布图
reg('waterfall',{
 name:'瀑布图', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'从营收一路扣掉成本、研发、费用，最后还剩多少利润（逐步加减拆账）',
 avoid:'项数超过 7 项会太挤；不是加减汇总关系的数据改用 bars',
 params:'title, brow, unit, items([{label, value, total}])',
 help:{items:'[{label, value, total?, at?}]',unit:'单位'},
 demo:{brow:'财报拆账',title:'从 1000 亿营收扣到净利润',unit:'亿元',items:[
  {label:'总营收',value:1000,total:true},{label:'硬件成本',value:-420},{label:'研发投入',value:-210},{label:'营销管理',value:-140},{label:'税费',value:-45},{label:'净利润',value:185,total:true}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0,c.t1);
 let run=0, hi=1, lo=0;
 const segs=items.map(it=>{
  if(it.total){const v=Number(it.value??run); run=v; hi=Math.max(hi,v); lo=Math.min(lo,v); return {...it,y0:0,y1:v,isTot:true};}
  const v=Number(it.value??0), a=run, b=run+v; run=b; hi=Math.max(hi,a,b); lo=Math.min(lo,a,b);
  return {...it,y0:a,y1:b,isTot:false};
 });
 const span=Math.max(1,hi-lo);
 return t=>{
  const padX=B.V?24:60, padTop=44, padBot=92;
  const x0=B.x0+padX, w=B.w-padX*2, y0=B.y0+padTop, h=B.h-padTop-padBot;
  const mapY=v=>y0+h*(1-(v-lo)/span);
  const zeroY=mapY(0), n=Math.max(1,segs.length), colW=w/n, bw=Math.min(B.V?104:156,colW*.62);
  let svg=`<line x1="${f1(x0)}" y1="${f1(zeroY)}" x2="${f1(x0+w)}" y2="${f1(zeroY)}" stroke="rgba(255,255,255,.28)" stroke-width="2"/>`;
  for(let i=0;i<segs.length;i++){
   const s=segs[i], u=prog(t,ts[i],.42);
   const cx=x0+colW*(i+.5), ya=mapY(s.y0), yb=mapY(lerp(s.y0,s.y1,u));
   const top=Math.min(ya,yb), bh=Math.max(3,Math.abs(yb-ya));
   const fill=s.isTot?'#dfb45f':(s.value>=0?'#4fb87d':'#d9534f');
   if(i>0&&u>.05){
    const px=x0+colW*(i-.5)+bw/2, ly=mapY(segs[i-1].y1);
    svg+=`<line x1="${f1(px)}" y1="${f1(ly)}" x2="${f1(cx-bw/2)}" y2="${f1(ly)}" stroke="rgba(255,255,255,.22)" stroke-dasharray="6 5" stroke-width="1.8" opacity="${f3(u)}"/>`;
   }
   svg+=`<rect x="${f1(cx-bw/2)}" y="${f1(top)}" width="${f1(bw)}" height="${f1(bh)}" rx="8" fill="${fill}" fill-opacity=".92"/>`;
   const valTxt=(s.value>0&&!s.isTot?'+':'')+fmtVal(s.value)+(p.unit&&i===0?p.unit:'');
   svg+=`<text x="${f1(cx)}" y="${f1(top-14)}" text-anchor="middle" fill="${s.isTot?'#f4df9e':'#fff'}" font-size="${B.V?28:32}" font-weight="700" font-family="Num,Bahnschrift,sans-serif" opacity="${f3(u)}">${esc(valTxt)}</text>`;
   svg+=`<text x="${f1(cx)}" y="${f1(y0+h+46)}" text-anchor="middle" fill="#cbd5e1" font-size="${B.V?22:25}" font-weight="600">${esc(s.label)}</text>`;
  }
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>`;
 };
});

// 2. moneyflow 资金流向桑基图
reg('moneyflow',{
 name:'资金流向桑基图', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'一笔巨款分成几股流向不同去向，流带粗细直观代表金额大小',
 avoid:'去向超过 6 股会缠成一团，小项请合并为“其他”',
 params:'title, brow, source({label, value}), targets([{label, value, color}])',
 help:{source:'左侧源头 {label, value}',targets:'右侧流向 [{label, value, color?, at?}]'},
 demo:{brow:'资金去向',title:'每 100 美元 AI 预算流向了哪里',source:{label:'AI 总资本开支',value:'$7250亿'},targets:[
  {label:'算力芯片 (GPU)',value:3400,color:'#dfb45f'},{label:'数据中心基建',value:1950,color:'#4e88db'},{label:'电力与散热',value:1100,color:'#4fb87d'},{label:'模型研发与人才',value:800,color:'#a27ae6'}
 ]}
},(p,c,B)=>{
 const src=p.source??{label:'总资金',value:''}, tgts=p.targets??[], ts=stepTimes(c,tgts,c.t0,c.t1);
 const tot=Math.max(1,tgts.reduce((a,x)=>a+Math.max(1,Number(x.value||0)),0));
 return t=>{
  const sx=B.x0+(B.V?10:30), sw=B.V?240:320, sy=B.y0+30, sh=B.h-60;
  const tx=B.x1-(B.V?290:380), tw=B.V?280:350;
  const gap=18, availH=sh-gap*(Math.max(1,tgts.length)-1);
  let accS=sy, accT=sy, svg='', html='';
  html+=`<div class="ke-card hl" style="position:absolute;left:${f1(sx)}px;top:${f1(sy)}px;width:${sw}px;height:${f1(sh)}px;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:20px;text-align:center">
   <div style="font-size:${B.V?24:28}px;color:#cbd5e1;font-weight:600">${esc(src.label)}</div>
   <div class="ke-num" style="font-size:${B.V?54:72}px;color:#f4df9e;margin-top:12px">${esc(src.value)}</div></div>`;
  tgts.forEach((it,i)=>{
   const u=prog(t,ts[i],.5), ratio=Math.max(.08,Number(it.value||0)/tot);
   const hS=sh*ratio, hT=Math.max(66,availH*ratio);
   const yS0=accS, yS1=accS+hS, yT0=accT, yT1=accT+hT;
   accS=yS1; accT=yT1+gap;
   const xA=sx+sw, xB=tx, mx=(xA+xB)/2, clr=colorOf(it.color,i);
   const path=`M${f1(xA)},${f1(yS0)} C${f1(mx)},${f1(yS0)} ${f1(mx)},${f1(yT0)} ${f1(xB)},${f1(yT0)} L${f1(xB)},${f1(yT1)} C${f1(mx)},${f1(yT1)} ${f1(mx)},${f1(yS1)} ${f1(xA)},${f1(yS1)} Z`;
   svg+=`<path d="${path}" fill="${clr}" fill-opacity="${f3(.34*u)}" stroke="${clr}" stroke-opacity="${f3(.6*u)}" stroke-width="1.5"/>`;
   const pct=Math.round((Number(it.value||0)/tot)*100)+'%';
   html+=`<div class="ke-card" style="position:absolute;left:${f1(tx)}px;top:${f1(yT0)}px;width:${tw}px;height:${f1(hT)}px;border-left:5px solid ${clr};padding:0 18px;display:flex;align-items:center;justify-content:space-between;opacity:${f3(u)};transform:translateX(${f1((1-u)*22)}px)">
    <div style="font-size:${B.V?22:26}px;font-weight:700;color:#fff">${esc(it.label)}</div>
    <div class="ke-num" style="font-size:${B.V?34:42}px;color:${clr}">${esc(it.display??pct)}</div></div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 3. stackedbar 构成堆叠条
reg('stackedbar',{
 name:'构成堆叠条', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'一根或多根长条按比例切开，展示收入来源、成本构成或人员结构',
 avoid:'单条超过 5 段会碎成细线，小项请合并',
 params:'title, brow, rows([{label, parts:[{name, value, color}]}])',
 help:{rows:'[{label, parts:[{name, value, color?}]}]'},
 demo:{brow:'营收构成',title:'同样赚 100 块，两家公司钱从哪来',rows:[
  {label:'硬件公司',parts:[{name:'设备销售',value:68,color:'#4e88db'},{name:'服务订阅',value:22,color:'#dfb45f'},{name:'其他',value:10,color:'#6b7280'}]},
  {label:'平台公司',parts:[{name:'云与订阅',value:54,color:'#dfb45f'},{name:'广告抽佣',value:34,color:'#4fb87d'},{name:'硬件',value:12,color:'#4e88db'}]}
 ]}
},(p,c,B)=>{
 const rows=p.rows??[], ts=stepTimes(c,rows,c.t0,c.t1);
 const legend=[];
 rows.forEach(r=>(r.parts??[]).forEach((pt,i)=>{if(!legend.some(x=>x.name===pt.name))legend.push({name:pt.name,color:colorOf(pt.color,i)});}));
 return t=>{
  const barH=B.V?76:86, gap=B.V?74:64, totH=rows.length*(barH+gap);
  const startY=B.cy-totH/2-10;
  let html='';
  rows.forEach((r,ri)=>{
   const u=prog(t,ts[ri],.55), y=startY+ri*(barH+gap);
   const sum=Math.max(1,(r.parts??[]).reduce((a,x)=>a+Number(x.value||0),0));
   let segs='';
   (r.parts??[]).forEach((pt,pi)=>{
    const pct=(Number(pt.value||0)/sum)*100, clr=colorOf(pt.color,pi);
    segs+=`<div style="width:${f2(pct*u)}%;height:100%;background:${clr};display:flex;align-items:center;justify-content:center;overflow:hidden;border-right:2px solid #0f1218">
     ${pct>=12?`<span style="font-size:${B.V?22:26}px;font-weight:700;color:#0b0e14;white-space:nowrap">${esc(pt.name)} ${Math.round(pct)}%</span>`:''}</div>`;
   });
   html+=`<div style="position:absolute;left:${B.x0}px;top:${f1(y)}px;width:${B.w}px">
    <div style="font-size:${B.V?26:28}px;font-weight:700;color:#e2e8f0;margin-bottom:12px">${esc(r.label)}</div>
    <div style="width:100%;height:${barH}px;background:rgba(255,255,255,.06);border-radius:12px;overflow:hidden;display:flex;border:1px solid rgba(255,255,255,.12)">${segs}</div></div>`;
  });
  const legHTML=legend.map(l=>`<span style="display:inline-flex;align-items:center;gap:8px;font-size:22px;color:#cbd5e1"><i style="width:16px;height:16px;border-radius:4px;background:${l.color};display:inline-block"></i>${esc(l.name)}</span>`).join('');
  html+=`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;bottom:${B.V?390:60}px;display:flex;gap:28px;flex-wrap:wrap;justify-content:center">${legHTML}</div>`;
  return html;
 };
});

// 4. barrace 排名赛跑
reg('barrace',{
 name:'排名赛跑', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'几家公司的数值随年份此消彼长、名次动态反超换位',
 avoid:'只有一个时间点别用赛跑，改用 ranking；参与者别超 6 家',
 params:'title, brow, unit, frames([{year, items:[{name, value, color}]}])',
 help:{frames:'[{year, items:[{name, value, color?}]}]',unit:'单位'},
 demo:{brow:'格局逆转',title:'全球 AI 算力市值排位演变',unit:'亿美元',frames:[
  {year:'2021',items:[{name:'苹果',value:29000,color:'#7d8aa0'},{name:'微软',value:25000,color:'#4e88db'},{name:'谷歌',value:19000,color:'#4fb87d'},{name:'英伟达',value:7300,color:'#dfb45f'}]},
  {year:'2026',items:[{name:'英伟达',value:36000,color:'#dfb45f'},{name:'苹果',value:34000,color:'#7d8aa0'},{name:'微软',value:32000,color:'#4e88db'},{name:'谷歌',value:24000,color:'#4fb87d'}]}
 ]}
},(p,c,B)=>{
 const frames=p.frames??[];
 return t=>{
  if(!frames.length)return '';
  const u=C((t-(c.t0+.25))/Math.max(.6,(c.t1-c.t0)*.72));
  const seg=(frames.length-1)*u, idx=Math.min(frames.length-2,Math.floor(seg)), loc=E(seg-idx);
  const fA=frames[Math.max(0,idx)], fB=frames[Math.min(frames.length-1,idx+1)];
  const mapA=Object.fromEntries((fA.items??[]).map(x=>[x.name,x]));
  const mapB=Object.fromEntries((fB.items??[]).map(x=>[x.name,x]));
  const names=[...new Set([...Object.keys(mapA),...Object.keys(mapB)])];
  const cur=names.map((nm,i)=>{
   const a=mapA[nm]?.value??0, b=mapB[nm]?.value??a, v=lerp(a,b,loc);
   return {name:nm,value:v,color:colorOf(mapB[nm]?.color??mapA[nm]?.color,i)};
  }).sort((a,b)=>b.value-a.value);
  const maxV=Math.max(1,...cur.map(x=>x.value));
  const rowH=B.V?96:92, gap=22, startY=B.y0+28, lblW=B.V?150:200, barMax=B.w-lblW-160;
  const yr=loc<.5?fA.year:fB.year;
  let html=`<div class="ke-num" style="position:absolute;right:${B.W-B.x1}px;bottom:${B.V?380:66}px;font-size:${B.V?120:160}px;color:rgba(223,180,95,.18)">${esc(yr)}</div>`;
  cur.forEach((it,i)=>{
   const y=startY+i*(rowH+gap), bw=Math.max(12,barMax*(it.value/maxV));
   html+=`<div style="position:absolute;left:${B.x0}px;top:${f1(y)}px;width:${B.w}px;height:${rowH}px;display:flex;align-items:center;gap:16px">
    <div style="width:${lblW}px;text-align:right;font-size:${B.V?26:30}px;font-weight:700;color:#fff;white-space:nowrap">${esc(it.name)}</div>
    <div style="width:${f1(bw)}px;height:${rowH-22}px;border-radius:10px;background:linear-gradient(90deg,${it.color}cc,${it.color});box-shadow:0 8px 24px rgba(0,0,0,.35)"></div>
    <div class="ke-num" style="font-size:${B.V?34:40}px;color:${it.color}">${fmtVal(Math.round(it.value))}${esc(p.unit??'')}</div></div>`;
  });
  return html;
 };
});

// 5. gauge 仪表盘
reg('gauge',{
 name:'仪表盘', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'展示一个水位指标：估值分位、风险热度、市场恐慌/贪婪指数',
 avoid:'不要塞多个指针；需要精确历史走势改用 line',
 params:'title, brow, value(0..100), display, status, minLabel, maxLabel',
 help:{value:'0-100 水位',display:'中央大字',status:'状态标签'},
 demo:{brow:'估值水位',title:'当前板块风险处于历史高位区间',value:84,display:'84 / 100',status:'高度过热',minLabel:'低估冷静',maxLabel:'极度过热'}
},(p,c,B)=>{
 const target=C(Number(p.value??72)/100);
 return t=>{
  const u=prog(t,c.t0+.15,.75), val=target*u;
  const cx=B.cx, cy=B.cy+(B.V?100:130), R=B.V?330:360;
  const arc=(a0,a1,clr,wd)=>{
   const p0=[cx+Math.cos(a0)*R,cy+Math.sin(a0)*R], p1=[cx+Math.cos(a1)*R,cy+Math.sin(a1)*R];
   return `<path d="M${f1(p0[0])},${f1(p0[1])} A${R},${R} 0 0,1 ${f1(p1[0])},${f1(p1[1])}" fill="none" stroke="${clr}" stroke-width="${wd}" stroke-linecap="round"/>`;
  };
  const ang=Math.PI+val*Math.PI;
  const nx=cx+Math.cos(ang)*(R-46), ny=cy+Math.sin(ang)*(R-46);
  const stClr=target>=.7?'red':(target<=.35?'green':'');
  const svg=arc(Math.PI,Math.PI*2,'rgba(255,255,255,.1)',34)
   +arc(Math.PI,Math.PI*1.35,'#4fb87d',26)+arc(Math.PI*1.37,Math.PI*1.68,'#dfb45f',26)+arc(Math.PI*1.70,Math.PI*2,'#d9534f',26)
   +`<line x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(nx)}" y2="${f1(ny)}" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`
   +`<circle cx="${f1(cx)}" cy="${f1(cy)}" r="18" fill="#dfb45f" stroke="#111" stroke-width="4"/>`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:${f1(cx-R)}px;top:${f1(cy+22)}px;width:${R*2}px;display:flex;justify-content:space-between;font-size:24px;color:#98a4b8">
    <span>${esc(p.minLabel??'低位')}</span><span>${esc(p.maxLabel??'高位')}</span></div>
   <div style="position:absolute;left:0;right:0;top:${f1(cy+46)}px;text-align:center">
    <div class="ke-num" style="font-size:${B.V?92:108}px;color:#fff">${esc(p.display??Math.round(val*100)+'%')}</div>
    ${p.status?`<div style="margin-top:12px"><span class="ke-pill ${stClr}" style="font-size:26px;padding:8px 22px">${esc(p.status)}</span></div>`:''}</div>`;
 };
});

// 6. kpicards 迷你走势指标卡
reg('kpicards',{
 name:'迷你走势指标卡', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'一组 2–4 个核心经营指标：每张卡带数值、涨跌徽章与迷你趋势折线',
 avoid:'超过 4 张卡字会太小；每个指标须同口径有来源',
 params:'title, brow, items([{label, value, delta, up, spark:[...]}])',
 help:{items:'[{label, value, delta, up?, spark:[数字序列]}]'},
 demo:{brow:'核心经营面',title:'三项关键指标走势完全分化',items:[
  {label:'季度营收',value:'$1158亿',delta:'+103%',up:true,spark:[42,55,68,84,102,116]},
  {label:'自由现金流',value:'$284亿',delta:'+41%',up:true,spark:[14,18,16,22,25,28]},
  {label:'毛利率',value:'61.2%',delta:'-3.4pt',up:false,spark:[68,67,66,64,63,61]}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0,c.t1);
 return t=>{
  const n=Math.max(1,items.length), cols=B.V?(n<=2?1:2):Math.min(4,n), rows=Math.ceil(n/cols);
  const gap=24, cw=(B.w-gap*(cols-1))/cols, ch=Math.min(B.V?380:430,(B.h-gap*(rows-1))/rows);
  const sy=B.cy-(rows*ch+(rows-1)*gap)/2;
  return items.map((it,i)=>{
   const u=prog(t,ts[i],.45), r=Math.floor(i/cols), colI=i%cols;
   const x=B.x0+colI*(cw+gap), y=sy+r*(ch+gap);
   const up=it.up!==false, clr=up?'#4fb87d':'#d9534f';
   const sp=it.spark??[30,45,42,60,72], mn=Math.min(...sp), mx=Math.max(...sp), rg=Math.max(1,mx-mn);
   const sw=cw-56, sh=110;
   const pts=sp.map((v,k)=>`${f1((k/Math.max(1,sp.length-1))*sw)},${f1(sh-((v-mn)/rg)*(sh-16)-8)}`).join(' ');
   return `<div class="ke-card" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(cw)}px;height:${f1(ch)}px;padding:28px;display:flex;flex-direction:column;justify-content:space-between;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <span style="font-size:25px;color:#cbd5e1;font-weight:600">${esc(it.label)}</span>
     ${it.delta?`<span class="ke-pill ${up?'green':'red'}">${esc(it.delta)}</span>`:''}
    </div>
    <div class="ke-num" style="font-size:${B.V?68:78}px;color:#fff">${esc(it.value)}</div>
    <svg width="${f1(sw)}" height="${sh}" style="overflow:visible">
     <polyline points="${pts}" fill="none" stroke="${clr}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-u)}"/>
    </svg></div>`;
  }).join('');
 };
});

// 7. funnel 转化漏斗
reg('funnel',{
 name:'转化漏斗', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'一层层筛下来还剩多少：曝光 → 点击 → 试用 → 付费转化',
 avoid:'超过 5 层会变扁；非递减漏斗关系别用',
 params:'title, brow, steps([{label, value, pct}])',
 help:{steps:'[{label, value, pct?, at?}]'},
 demo:{brow:'商业转化',title:'100 万曝光最后只成交了 1.2 万单',steps:[
  {label:'触达曝光',value:'100万',pct:'100%'},{label:'点击详情',value:'18万',pct:'18%'},{label:'免费试用',value:'4.5万',pct:'4.5%'},{label:'最终付费',value:'1.2万',pct:'1.2%'}
 ]}
},(p,c,B)=>{
 const steps=p.steps??[], ts=stepTimes(c,steps,c.t0,c.t1);
 return t=>{
  const n=Math.max(1,steps.length), maxW=B.V?760:1040, minW=maxW*.28;
  const gap=14, sh=(B.h-40-gap*(n-1))/n, sy=B.y0+20;
  let svg='', html='';
  steps.forEach((s,i)=>{
   const u=prog(t,ts[i],.42), w0=lerp(maxW,minW,i/n), w1=lerp(maxW,minW,(i+1)/n);
   const y0=sy+i*(sh+gap), y1=y0+sh, clr=i===n-1?'#dfb45f':PAL[i%PAL.length];
   const pts=`${f1(B.cx-w0/2)},${f1(y0)} ${f1(B.cx+w0/2)},${f1(y0)} ${f1(B.cx+w1/2)},${f1(y1)} ${f1(B.cx-w1/2)},${f1(y1)}`;
   svg+=`<polygon points="${pts}" fill="${clr}" fill-opacity="${f3((i===n-1?.88:.28)*u)}" stroke="${clr}" stroke-width="2" opacity="${f3(u)}"/>`;
   html+=`<div style="position:absolute;left:0;right:0;top:${f1(y0)}px;height:${f1(sh)}px;display:flex;align-items:center;justify-content:center;gap:22px;opacity:${f3(u)}">
    <span style="font-size:${B.V?28:32}px;font-weight:700;color:${i===n-1?'#111':'#fff'}">${esc(s.label)}</span>
    <span class="ke-num" style="font-size:${B.V?40:46}px;color:${i===n-1?'#111':'#f4df9e'}">${esc(s.value)}</span>
    ${s.pct?`<span class="ke-pill" style="${i===n-1?'background:#111;color:#f4df9e':''}">${esc(s.pct)}</span>`:''}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 8. slopechart 斜率图
reg('slopechart',{
 name:'斜率图', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'只对比“过去 vs 现在”两个时间点，几家公司谁升谁降斜率一眼看穿',
 avoid:'超过 5 条线会交叉打架；多于 2 个时间点改用 line',
 params:'title, brow, leftLabel, rightLabel, items([{name, from, to, color, hl}])',
 help:{leftLabel:'左轴时间',rightLabel:'右轴时间',items:'[{name, from, to, color?, hl?}]'},
 demo:{brow:'五年沉浮',title:'谁在扩张，谁在掉队',leftLabel:'2021',rightLabel:'2026',items:[
  {name:'云厂商 A',from:18,to:46,color:'#dfb45f',hl:true},{name:'芯片厂 B',from:12,to:38,color:'#4fb87d'},{name:'传统厂 C',from:42,to:24,color:'#d9534f'},{name:'老牌厂 D',from:28,to:22,color:'#7d8aa0'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0,c.t1);
 const vals=items.flatMap(x=>[Number(x.from||0),Number(x.to||0)]);
 const mn=Math.min(...vals,0), mx=Math.max(...vals,1), sp=Math.max(1,mx-mn);
 return t=>{
  const lx=B.x0+(B.V?200:360), rx=B.x1-(B.V?200:360), ty=B.y0+64, by=B.y1-40;
  const mapY=v=>by-((v-mn)/sp)*(by-ty);
  let svg=`<line x1="${lx}" y1="${ty-10}" x2="${lx}" y2="${by+10}" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`
   +`<line x1="${rx}" y1="${ty-10}" x2="${rx}" y2="${by+10}" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`
   +`<text x="${lx}" y="${ty-26}" text-anchor="middle" fill="#dfb45f" font-size="30" font-weight="700">${esc(p.leftLabel??'之前')}</text>`
   +`<text x="${rx}" y="${ty-26}" text-anchor="middle" fill="#dfb45f" font-size="30" font-weight="700">${esc(p.rightLabel??'现在')}</text>`;
  items.forEach((it,i)=>{
   const u=prog(t,ts[i],.5), y1=mapY(Number(it.from||0)), y2=mapY(Number(it.to||0)), clr=colorOf(it.color,i);
   const cx2=lerp(lx,rx,u), cy2=lerp(y1,y2,u), op=it.hl?1:.8;
   svg+=`<line x1="${lx}" y1="${f1(y1)}" x2="${f1(cx2)}" y2="${f1(cy2)}" stroke="${clr}" stroke-width="${it.hl?6:3.5}" opacity="${op}"/>`
    +`<circle cx="${lx}" cy="${f1(y1)}" r="${it.hl?9:6}" fill="${clr}"/>`
    +`<circle cx="${f1(cx2)}" cy="${f1(cy2)}" r="${it.hl?9:6}" fill="${clr}" opacity="${f3(u)}"/>`
    +`<text x="${lx-18}" y="${f1(y1+8)}" text-anchor="end" fill="#e2e8f0" font-size="${B.V?22:25}" font-weight="${it.hl?700:500}">${esc(it.name)} ${fmtVal(it.from)}</text>`
    +`<text x="${rx+18}" y="${f1(y2+8)}" text-anchor="start" fill="${clr}" font-size="${B.V?24:27}" font-weight="700" opacity="${f3(u)}">${fmtVal(it.to)} ${esc(it.name)}</text>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>`;
 };
});

// 9. quadrant 四象限
reg('quadrant',{
 name:'四象限', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'用两个维度给几家公司或策略定位（如价格×性能、增速×利润）',
 avoid:'点位超过 8 个标签会挤叠；两个轴必须有明确含义',
 params:'title, brow, xLabel, yLabel, qLabels([右上,左上,左下,右下]), items([{name, x(0..100), y(0..100), hl, color}])',
 help:{xLabel:'横轴名',yLabel:'纵轴名',qLabels:'四象限角标',items:'[{name, x, y, hl?, color?}]'},
 demo:{brow:'竞争格局',title:'用“价格 × 算力”把四家摆上桌',xLabel:'单价更低 →',yLabel:'性能更强 ↑',qLabels:['高性价比赢家','高端旗舰','平庸区','低价走量'],items:[
  {name:'主角 A',x:78,y:82,hl:true,color:'#dfb45f'},{name:'老牌 B',x:28,y:76,color:'#4e88db'},{name:'新锐 C',x:70,y:42,color:'#4fb87d'},{name:'追随者 D',x:32,y:28,color:'#7d8aa0'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0,c.t1), ql=p.qLabels??['领先区','潜力区','滞后区','规模区'];
 return t=>{
  const sz=Math.min(B.w-120,B.h-60), x0=B.cx-sz/2, y0=B.cy-sz/2, mx=B.cx, my=B.cy;
  let svg=`<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(sz)}" height="${f1(sz)}" rx="14" fill="rgba(22,26,34,.75)" stroke="rgba(255,255,255,.14)" stroke-width="2"/>`
   +`<rect x="${f1(mx)}" y="${f1(y0)}" width="${f1(sz/2)}" height="${f1(sz/2)}" fill="rgba(223,180,95,.07)"/>`
   +`<line x1="${f1(x0)}" y1="${f1(my)}" x2="${f1(x0+sz)}" y2="${f1(my)}" stroke="rgba(255,255,255,.28)" stroke-dasharray="6 6" stroke-width="2"/>`
   +`<line x1="${f1(mx)}" y1="${f1(y0)}" x2="${f1(mx)}" y2="${f1(y0+sz)}" stroke="rgba(255,255,255,.28)" stroke-dasharray="6 6" stroke-width="2"/>`
   +`<text x="${f1(x0+sz-18)}" y="${f1(y0+34)}" text-anchor="end" fill="#dfb45f" font-size="22" font-weight="700">${esc(ql[0])}</text>`
   +`<text x="${f1(x0+18)}" y="${f1(y0+34)}" text-anchor="start" fill="#98a4b8" font-size="22">${esc(ql[1])}</text>`
   +`<text x="${f1(x0+18)}" y="${f1(y0+sz-18)}" text-anchor="start" fill="#98a4b8" font-size="22">${esc(ql[2])}</text>`
   +`<text x="${f1(x0+sz-18)}" y="${f1(y0+sz-18)}" text-anchor="end" fill="#98a4b8" font-size="22">${esc(ql[3])}</text>`
   +`<text x="${f1(mx)}" y="${f1(y0+sz+38)}" text-anchor="middle" fill="#cbd5e1" font-size="24" font-weight="600">${esc(p.xLabel??'横轴')}</text>`
   +`<text x="${f1(x0-22)}" y="${f1(my)}" text-anchor="middle" fill="#cbd5e1" font-size="24" font-weight="600" transform="rotate(-90 ${f1(x0-22)} ${f1(my)})">${esc(p.yLabel??'纵轴')}</text>`;
  items.forEach((it,i)=>{
   const u=prog(t,ts[i],.42), px=x0+(C(it.x/100))*sz, py=y0+(1-C(it.y/100))*sz, clr=colorOf(it.color,i), r=(it.hl?22:14)*u;
   svg+=`<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(r)}" fill="${clr}" fill-opacity=".9" stroke="#fff" stroke-width="${it.hl?3:1.5}"/>`
    +`<text x="${f1(px)}" y="${f1(py-r-12)}" text-anchor="middle" fill="${it.hl?'#f4df9e':'#fff'}" font-size="${it.hl?28:23}" font-weight="700" opacity="${f3(u)}">${esc(it.name)}</text>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>`;
 };
});

// 10. dropruler 跌幅尺
reg('dropruler',{
 name:'跌幅尺', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'没有分时日线数据时，用标尺直观演出股价/金价从高点暴跌的幅度',
 avoid:'已有完整真实日线序列时优先用 line',
 params:'title, brow, high, low, close, dropPct, label',
 help:{high:'高点价',low:'盘中低点',close:'收盘价',dropPct:'跌幅文字'},
 demo:{brow:'单日重挫',title:'盘中一度抹去 12%，尾盘勉强收回一半',high:'$148.0',low:'$130.2',close:'$139.1',dropPct:'-12.0%',label:'盘中最大回撤'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.65), xLine=B.cx-(B.V?130:220), topY=B.y0+70, botY=B.y1-80, curY=lerp(topY,botY,u);
  const closeY=lerp(topY,botY,.54);
  let svg=`<line x1="${B.x0+40}" y1="${topY}" x2="${B.x1-40}" y2="${topY}" stroke="rgba(255,255,255,.32)" stroke-dasharray="8 6" stroke-width="2"/>`
   +`<line x1="${xLine}" y1="${topY}" x2="${xLine}" y2="${f1(curY)}" stroke="#d9534f" stroke-width="10" stroke-linecap="round"/>`
   +`<circle cx="${xLine}" cy="${topY}" r="11" fill="#fff"/>`
   +`<circle cx="${xLine}" cy="${f1(curY)}" r="12" fill="#d9534f"/>`;
  if(p.close&&u>.7){
   const u2=C((u-.7)/.3);
   svg+=`<line x1="${xLine-24}" y1="${f1(closeY)}" x2="${xLine+260}" y2="${f1(closeY)}" stroke="#dfb45f" stroke-width="3" opacity="${f3(u2)}"/>`;
  }
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:${xLine+36}px;top:${topY-24}px;font-size:28px;color:#cbd5e1">高点 <b class="ke-num" style="font-size:44px;color:#fff;margin-left:10px">${esc(p.high)}</b></div>
   ${p.close?`<div style="position:absolute;left:${xLine+36}px;top:${f1(closeY-44)}px;font-size:26px;color:#f4df9e;opacity:${f3(C((u-.65)/.35))}">收盘 <b class="ke-num" style="font-size:42px;margin-left:10px">${esc(p.close)}</b></div>`:''}
   <div style="position:absolute;left:${xLine+36}px;top:${f1(botY-36)}px;font-size:28px;color:#ff9b98;opacity:${f3(u)}">低点 <b class="ke-num" style="font-size:48px;margin-left:10px">${esc(p.low)}</b></div>
   <div class="ke-card red" style="position:absolute;right:${B.W-B.x1+(B.V?10:60)}px;top:${f1(B.cy-110)}px;padding:30px 40px;text-align:center;opacity:${f3(u)}">
    <div style="font-size:24px;color:#ff9b98">${esc(p.label??'最大跌幅')}</div>
    <div class="ke-num" style="font-size:${B.V?86:118}px;color:#fff;margin-top:8px">${esc(p.dropPct)}</div></div>`;
 };
});

// 11. targetcard 目标价卡
reg('targetcard',{
 name:'目标价卡', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'华尔街分析师上调或下调目标价、评级变更',
 avoid:'不要伪造机构名与评级，须核对研报日期',
 params:'title, brow, firm, ticker, rating, from, to, delta, up',
 help:{firm:'投行名',ticker:'代码',rating:'评级',from:'旧目标价',to:'新目标价',delta:'幅度'},
 demo:{brow:'华尔街研报',title:'大摩将目标价一次性上调四成',firm:'Morgan Stanley',ticker:'NVDA',rating:'增持 · OVERWEIGHT',from:'$135',to:'$190',delta:'+40.7%',up:true}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5), u2=prog(t,c.t0+.45,.45), up=p.up!==false, clr=up?'#4fb87d':'#d9534f';
  const w=Math.min(B.w,1080), h=B.V?540:420;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;padding:${B.V?36:44}px;display:flex;flex-direction:column;justify-content:space-between;opacity:${f3(u)};transform:translateY(${f1((1-u)*24)}px)">
   <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
    <div style="font-size:32px;font-weight:700;color:#fff">${esc(p.firm)} <span class="ke-mono" style="color:#dfb45f;margin-left:10px">${esc(p.ticker??'')}</span></div>
    <span class="ke-pill ${up?'green':'red'}" style="font-size:22px">${esc(p.rating??'目标价调整')}</span>
   </div>
   <div style="display:flex;align-items:center;justify-content:space-around;gap:20px;flex-wrap:wrap">
    <div style="text-align:center"><div style="font-size:22px;color:#98a4b8">原目标价</div><div class="ke-num" style="font-size:${B.V?76:96}px;color:#98a4b8;text-decoration:line-through;margin-top:8px">${esc(p.from)}</div></div>
    <div style="font-size:64px;color:#dfb45f;opacity:${f3(u2)}">→</div>
    <div style="text-align:center;opacity:${f3(u2)};transform:scale(${f3(.9+.1*u2)})"><div style="font-size:22px;color:#f4df9e">新目标价</div><div class="ke-num" style="font-size:${B.V?104:132}px;color:${clr};margin-top:8px">${esc(p.to)}</div></div>
   </div>
   <div style="text-align:center;font-size:26px;color:${clr};font-weight:700;opacity:${f3(u2)}">调整幅度 ${esc(p.delta??'')}</div></div>`;
 };
});

// 12. chipfill 格子铺满计数
reg('chipfill',{
 name:'格子铺满计数', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'销量、出货量、裁员或装机量这类“一个个堆起来”的大数体感',
 avoid:'格子总数超过 100 颗会密成马赛克',
 params:'title, brow, total(默认50), active, value, label, color',
 help:{total:'总格数',active:'点亮格数',value:'主数字',label:'单位说明'},
 demo:{brow:'产能扩张',title:'100 张算力卡里，有 74 张卖给了云巨头',total:100,active:74,value:'74%',label:'前四家云厂商吃下份额',color:'#dfb45f'}
},(p,c,B)=>{
 const tot=Math.min(100,Math.max(10,Number(p.total??50))), act=Math.min(tot,Number(p.active??36));
 return t=>{
  const u=prog(t,c.t0+.15,.75), lit=Math.round(act*u), clr=colorOf(p.color,0);
  const cols=10, rows=Math.ceil(tot/cols);
  const cell=B.V?58:52, gap=10, gw=cols*(cell+gap)-gap, gh=rows*(cell+gap)-gap;
  const gx=B.V?(B.cx-gw/2):(B.x0+40), gy=B.V?(B.y0+260):(B.cy-gh/2);
  let cells='';
  for(let i=0;i<tot;i++){
   const on=i<lit;
   cells+=`<div style="width:${cell}px;height:${cell}px;border-radius:8px;background:${on?clr:'rgba(255,255,255,.08)'};border:1px solid ${on?'rgba(255,255,255,.35)':'rgba(255,255,255,.08)'};box-shadow:${on?`0 0 14px ${clr}55`:'none'}"></div>`;
  }
  const numBox=B.V
   ?`left:${B.x0}px;top:${B.y0+16}px;width:${B.w}px;text-align:center`
   :`left:${f1(gx+gw+70)}px;top:${f1(B.cy-120)}px;width:${f1(B.x1-(gx+gw+70))}px`;
  return `<div style="position:absolute;${numBox}">
    <div class="ke-num" style="font-size:${B.V?128:160}px;color:${clr}">${esc(p.value??`${lit}/${tot}`)}</div>
    <div style="font-size:${B.V?28:32}px;color:#cbd5e1;margin-top:10px;font-weight:600">${esc(p.label??'')}</div></div>
   <div style="position:absolute;left:${f1(gx)}px;top:${f1(gy)}px;width:${gw}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:${gap}px">${cells}</div>`;
 };
});

// 13. nearzero 断崖归零
reg('nearzero',{
 name:'断崖归零', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'某项收入、份额或销量从高峰直接跌到几乎归零的震撼落差',
 avoid:'只是温和下跌 10%–20% 时别用，改用 change 或 dropruler',
 params:'title, brow, fromLabel, fromVal, toLabel, toVal, ratio(0..0.15)',
 help:{fromLabel:'高峰期',fromVal:'高峰数',toLabel:'现在',toVal:'谷底数'},
 demo:{brow:'断崖式萎缩',title:'三年时间，这项业务几乎归零',fromLabel:'2022 峰值',fromVal:'$184亿',toLabel:'2025 仅剩',toVal:'$3.2亿',ratio:0.025}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.45), u2=prog(t,c.t0+.45,.55);
  const bw=B.V?220:280, maxH=B.h-160, baseY=B.y1-64, x1=B.cx-(B.V?180:260)-bw/2, x2=B.cx+(B.V?180:260)-bw/2;
  const h1=maxH*u1, h2=Math.max(10,maxH*Math.min(.15,Number(p.ratio??.03))*u2);
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">
   <line x1="${B.x0+40}" y1="${baseY}" x2="${B.x1-40}" y2="${baseY}" stroke="rgba(255,255,255,.26)" stroke-width="2"/>
   <rect x="${f1(x1)}" y="${f1(baseY-h1)}" width="${bw}" height="${f1(h1)}" rx="12" fill="#4e88db"/>
   <rect x="${f1(x2)}" y="${f1(baseY-h2)}" width="${bw}" height="${f1(h2)}" rx="4" fill="#d9534f"/>
   <path d="M${f1(x1+bw+24)},${f1(baseY-maxH*.72)} Q${f1(B.cx)},${f1(baseY-maxH*.72)} ${f1(x2-20)},${f1(baseY-36)}" fill="none" stroke="#d9534f" stroke-width="5" stroke-dasharray="10 8" opacity="${f3(u2)}"/>
  </svg>
  <div style="position:absolute;left:${f1(x1)}px;top:${f1(baseY-h1-74)}px;width:${bw}px;text-align:center;opacity:${f3(u1)}"><div class="ke-num" style="font-size:66px;color:#fff">${esc(p.fromVal)}</div></div>
  <div style="position:absolute;left:${f1(x2)}px;top:${f1(baseY-h2-84)}px;width:${bw}px;text-align:center;opacity:${f3(u2)}"><div class="ke-num" style="font-size:68px;color:#ff8f8c">${esc(p.toVal)}</div></div>
  <div style="position:absolute;left:${f1(x1)}px;top:${baseY+18}px;width:${bw}px;text-align:center;font-size:26px;color:#cbd5e1">${esc(p.fromLabel??'过去')}</div>
  <div style="position:absolute;left:${f1(x2)}px;top:${baseY+18}px;width:${bw}px;text-align:center;font-size:26px;color:#ff9b98;font-weight:700">${esc(p.toLabel??'现在')}</div>`;
 };
});

// 14. earnings 财报双行卡
reg('earnings',{
 name:'财报双行卡', pack:'ext_data', group:'财经数据与市场', horizOnly:false,
 use:'突出一家公司当季营收/利润及同比增速（财报季高频版式）',
 avoid:'数字和同比必须来自同一份财报口径，不能混用 GAAP 与 Non-GAAP',
 params:'title, brow, company, period, metrics([{label, value, yoy, up, beat}])',
 help:{company:'公司名',period:'财季',metrics:'[{label, value, yoy, up?, beat?}]'},
 demo:{brow:'财报速览',title:'超预期增长，但增速正在换挡',company:'英伟达 NVIDIA',period:'FY2027 Q3',metrics:[
  {label:'总营收 Revenue',value:'$1158亿',yoy:'同比 +103%',up:true,beat:'超市场预期'},
  {label:'净利润 Net Income',value:'$642亿',yoy:'同比 +91%',up:true,beat:'创历史新高'}
 ]}
},(p,c,B)=>{
 const ms=p.metrics??[], ts=stepTimes(c,ms,c.t0,c.t1);
 return t=>{
  const w=Math.min(B.w,1180), x=B.cx-w/2, cardH=B.V?280:220, gap=24;
  const startY=B.cy-(ms.length*cardH+(ms.length-1)*gap)/2+16;
  let html=`<div style="position:absolute;left:${f1(x)}px;top:${f1(startY-56)}px;width:${f1(w)}px;display:flex;justify-content:space-between;align-items:center">
   <span style="font-size:28px;font-weight:700;color:#f4df9e">${esc(p.company??'')}</span>
   <span class="ke-mono" style="font-size:22px;color:#98a4b8">${esc(p.period??'')}</span></div>`;
  ms.forEach((m,i)=>{
   const u=prog(t,ts[i],.45), y=startY+i*(cardH+gap), up=m.up!==false;
   html+=`<div class="ke-card ${i===0?'hl':''}" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${cardH}px;padding:30px 40px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
    <div><div style="font-size:26px;color:#98a4b8;font-weight:600">${esc(m.label)}</div>
     <div class="ke-num" style="font-size:${B.V?92:112}px;color:#fff;margin-top:8px">${esc(m.value)}</div></div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:12px">
     <span class="ke-pill ${up?'green':'red'}" style="font-size:28px;padding:8px 20px">${esc(m.yoy)}</span>
     ${m.beat?`<span style="font-size:22px;color:#dfb45f">${esc(m.beat)}</span>`:''}
    </div></div>`;
  });
  return html;
 };
});

// 15. heatmap 热力格（横屏专属）
reg('heatmap',{
 name:'热力格矩阵', pack:'ext_data', group:'财经数据与市场', horizOnly:true, vertAlt:'vp-bars 或 vp-rank',
 use:'行列交叉看分布热度：哪个地区×哪个品类最赚钱、哪年哪季最活跃',
 avoid:'仅限横屏 16:9！竖屏手机上单元格太小看不清',
 params:'title, brow, cols([...]), rows([{label, values:[0..100]}])',
 help:{cols:'列名数组',rows:'[{label, values:[数值数组]}]'},
 demo:{brow:'区域分布',title:'各季度全球算力需求热度矩阵',cols:['Q1','Q2','Q3','Q4','Q1(估)'],rows:[
  {label:'北美',values:[62,74,85,96,98]},{label:'亚洲',values:[44,52,65,78,84]},{label:'欧洲',values:[28,34,40,48,55]},{label:'中东',values:[18,26,42,61,72]}
 ]}
},(p,c,B)=>{
 const cols=p.cols??[], rows=p.rows??[];
 const all=rows.flatMap(r=>r.values??[]), mx=Math.max(1,...all);
 return t=>{
  const u=prog(t,c.t0+.1,.65), lblW=180, gap=10, cw=(B.w-lblW-gap*cols.length)/Math.max(1,cols.length);
  const ch=Math.min(110,(B.h-80-gap*rows.length)/Math.max(1,rows.length));
  const sy=B.y0+56;
  let html='';
  cols.forEach((cl,ci)=>{
   html+=`<div style="position:absolute;left:${f1(B.x0+lblW+ci*(cw+gap))}px;top:${B.y0}px;width:${f1(cw)}px;text-align:center;font-size:24px;color:#dfb45f;font-weight:700">${esc(cl)}</div>`;
  });
  rows.forEach((r,ri)=>{
   const y=sy+ri*(ch+gap);
   html+=`<div style="position:absolute;left:${B.x0}px;top:${f1(y)}px;width:${lblW-16}px;height:${f1(ch)}px;display:flex;align-items:center;justify-content:flex-end;font-size:25px;font-weight:700;color:#e2e8f0">${esc(r.label)}</div>`;
   (r.values??[]).forEach((v,ci)=>{
    const k=C(Number(v)/mx), a=.14+k*.78, show=C((u*rows.length-ri+.6));
    html+=`<div style="position:absolute;left:${f1(B.x0+lblW+ci*(cw+gap))}px;top:${f1(y)}px;width:${f1(cw)}px;height:${f1(ch)}px;border-radius:10px;background:rgba(223,180,95,${f3(a*show)});border:1px solid rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:${k>.55?'#111':'#fff'}">${fmtVal(v)}</div>`;
   });
  });
  return html;
 };
});

// 16. tickertape 滚动行情带（横屏专属）
reg('tickertape',{
 name:'滚动行情带', pack:'ext_data', group:'财经数据与市场', horizOnly:true, vertAlt:'vp-number 或 v-data',
 use:'营造华尔街交易大厅行情气氛：上下行情带匀速滚动+中央聚焦主标的',
 avoid:'仅限横屏 16:9！别拿来塞假行情，数值须注明真实交易日口径',
 params:'title, brow, focus({symbol, name, price, delta, up}), tickers([{sym, val, delta, up}])',
 help:{focus:'中央聚焦标的',tickers:'滚动条标的数组'},
 demo:{brow:'市场直击',title:'科技股全线剧烈震荡',focus:{symbol:'NVDA',name:'英伟达 · 纳斯达克',price:'$139.10',delta:'-6.84%',up:false},tickers:[
  {sym:'AAPL',val:'228.4',delta:'+1.2%',up:true},{sym:'MSFT',val:'432.1',delta:'-0.8%',up:false},{sym:'GOOGL',val:'184.5',delta:'+2.1%',up:true},
  {sym:'AMZN',val:'212.0',delta:'+0.5%',up:true},{sym:'META',val:'596.3',delta:'-1.9%',up:false},{sym:'GOLD',val:'3898',delta:'-6.9%',up:false}
 ]}
},(p,c,B)=>{
 const tks=p.tickers??[], foc=p.focus??{};
 const strip=dir=>t=>{
  const shift=((t-c.t0)*160*dir)%900;
  const row=[...tks,...tks,...tks].map(x=>`<span style="display:inline-flex;align-items:center;gap:10px;margin-right:42px;font-size:24px"><b class="ke-mono" style="color:#fff">${esc(x.sym)}</b><span style="color:#cbd5e1">${esc(x.val)}</span><span style="color:${x.up?'#4fb87d':'#d9534f'};font-weight:700">${esc(x.delta)}</span></span>`).join('');
  return `<div style="white-space:nowrap;transform:translateX(${f1(shift-450)}px)">${row}</div>`;
 };
 return t=>{
  const u=prog(t,c.t0+.1,.45), up=foc.up!==false;
  return `<div style="position:absolute;left:0;right:0;top:${B.y0+10}px;height:56px;background:rgba(12,15,21,.9);border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);display:flex;align-items:center;overflow:hidden">${strip(-1)(t)}</div>
   <div class="ke-card hl" style="position:absolute;left:${B.cx-420}px;top:${B.cy-130}px;width:840px;height:290px;padding:34px 48px;display:flex;flex-direction:column;justify-content:center;align-items:center;opacity:${f3(u)};transform:scale(${f3(.94+.06*u)})">
    <div style="font-size:26px;color:#dfb45f;letter-spacing:.12em">${esc(foc.name??'')}</div>
    <div style="display:flex;align-items:baseline;gap:28px;margin-top:10px">
     <span class="ke-num" style="font-size:112px;color:#fff">${esc(foc.symbol??'')}</span>
     <span class="ke-num" style="font-size:112px;color:#f4df9e">${esc(foc.price??'')}</span>
    </div>
    <span class="ke-pill ${up?'green':'red'}" style="font-size:28px;margin-top:10px;padding:6px 22px">${esc(foc.delta??'')}</span>
   </div>
   <div style="position:absolute;left:0;right:0;bottom:140px;height:56px;background:rgba(12,15,21,.9);border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);display:flex;align-items:center;overflow:hidden">${strip(1)(t)}</div>`;
 };
});
})();

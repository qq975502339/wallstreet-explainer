// kit/ext_logic.js —— 第 3 期：商业逻辑 / 组织关系 / 强节奏时间推进（21 个：17 个横竖屏通用 + 4 个横屏专属）
// 思路借鉴 msaysay/ningdirector（MIT），按华尔街深石墨+暖金画风与横竖屏自适应架构独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,lerp,C,E,f1,f2,f3,PAL}=X;

// 1. iceberg 冰山（表面原因 vs 隐藏真相）
reg('iceberg',{
 name:'冰山结构', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'水面之上是大家看到的表面现象，水面之下才是真正起作用的隐藏变量',
 avoid:'上下各别超过 3 条，保持对比冲击力',
 params:'title, brow, top([表面]), bottom([水下真相])',
 help:{top:'水面上的表面现象数组',bottom:'水面下的真正原因数组'},
 demo:{brow:'隐藏变量',title:'大家都在盯芯片，真正卡脖子的是水下三座山',top:['显性成本：GPU 芯片报价'],bottom:['电网接入排队 5 年','百兆瓦级散热基建','长期不可撤销折旧压力']}
},(p,c,B)=>{
 const top=p.top??['表面现象'], bot=p.bottom??['水下真相'];
 return t=>{
  const u1=prog(t,c.t0+.1,.45), u2=prog(t,c.t0+.5,.55);
  const waterY=B.y0+B.h*.34;
  const svg=`<rect x="0" y="${f1(waterY)}" width="${B.W}" height="${f1(B.H-waterY)}" fill="rgba(30,68,120,.26)"/>`
   +`<line x1="${B.x0}" y1="${f1(waterY)}" x2="${B.x1}" y2="${f1(waterY)}" stroke="#4e88db" stroke-width="3" stroke-dasharray="10 6"/>`
   +`<polygon points="${f1(B.cx)},${f1(B.y0+16)} ${f1(B.cx+130)},${f1(waterY)} ${f1(B.cx-130)},${f1(waterY)}" fill="rgba(240,246,255,.88)" opacity="${f3(u1)}"/>`
   +`<polygon points="${f1(B.cx-130)},${f1(waterY)} ${f1(B.cx+130)},${f1(waterY)} ${f1(B.cx+240)},${f1(B.y1-40)} ${f1(B.cx)},${f1(B.y1)} ${f1(B.cx-240)},${f1(B.y1-40)}" fill="rgba(78,136,219,.35)" stroke="#dfb45f" stroke-width="2" opacity="${f3(u2)}"/>`;
  const mk=(arr,yStart,u,hl)=>arr.map((s,i)=>`<div class="ke-card ${hl?'hl':''}" style="padding:14px 24px;margin-bottom:14px;font-size:${B.V?25:28}px;font-weight:700;color:${hl?'#f4df9e':'#fff'};opacity:${f3(u)};transform:translateY(${f1((1-u)*18)}px)">${esc(s)}</div>`).join('');
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:${B.x0}px;top:${f1(waterY-40)}px;font-size:21px;color:#93c5fd;font-weight:700">▲ 表面可见</div>
   <div style="position:absolute;left:${B.x0}px;top:${f1(waterY+14)}px;font-size:21px;color:#dfb45f;font-weight:700">▼ 水下真相</div>
   <div style="position:absolute;left:${f1(B.cx-320)}px;top:${f1(B.y0+34)}px;width:640px;text-align:center">${mk(top,0,u1,false)}</div>
   <div style="position:absolute;left:${f1(B.cx-360)}px;top:${f1(waterY+70)}px;width:720px;text-align:center">${mk(bot,0,u2,true)}</div>`;
 };
});

// 2. cycle 飞轮循环圈
reg('cycle',{
 name:'飞轮循环圈', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'增长飞轮或恶性循环：3–5 个环节首尾相接，暖金光点沿圆周持续流转',
 avoid:'没有闭环反馈的普通步骤改用 flow 或 chain',
 params:'title, brow, center, negative, nodes([{label, sub}])',
 help:{center:'圆心总称',negative:'true 时用酒红表恶性循环',nodes:'3-5 个闭环环节'},
 demo:{brow:'增长飞轮',title:'为什么巨头越烧钱，护城河反而越深',center:'AI 飞轮',nodes:[
  {label:'更多算力',sub:'训练更强模型'},{label:'更好体验',sub:'吸引海量用户'},{label:'更多数据',sub:'反哺模型迭代'},{label:'更高收入',sub:'继续加码买卡'}
 ]}
},(p,c,B)=>{
 const nodes=p.nodes??[], ts=stepTimes(c,nodes,c.t0+.1,c.t1);
 const clr=p.negative?'#d9534f':'#dfb45f';
 return t=>{
  const R=B.V?290:245, cx=B.cx, cy=B.cy+10, n=Math.max(3,nodes.length);
  const dotAng=((t-c.t0)*1.3)%(Math.PI*2)-Math.PI/2;
  const dx=cx+Math.cos(dotAng)*R, dy=cy+Math.sin(dotAng)*R;
  let svg=`<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${R}" fill="none" stroke="${clr}" stroke-opacity=".35" stroke-width="5" stroke-dasharray="14 10"/>`
   +`<circle cx="${f1(dx)}" cy="${f1(dy)}" r="12" fill="${clr}"/>`;
  let html=`<div style="position:absolute;left:${f1(cx-120)}px;top:${f1(cy-40)}px;width:240px;text-align:center;font-size:32px;font-weight:800;color:${clr}">${esc(p.center??'闭环')}</div>`;
  nodes.forEach((nd,i)=>{
   const a=-Math.PI/2+i*(Math.PI*2/n), nx=cx+Math.cos(a)*R, ny=cy+Math.sin(a)*R, u=prog(t,ts[i],.4);
   const cw=B.V?250:280;
   html+=`<div class="ke-card hl" style="position:absolute;left:${f1(nx-cw/2)}px;top:${f1(ny-54)}px;width:${cw}px;padding:18px 16px;text-align:center;border-color:${clr}88;opacity:${f3(u)};transform:scale(${f3(.9+.1*u)})">
    <div style="font-size:26px;font-weight:700;color:#fff">${esc(nd.label)}</div>
    ${nd.sub?`<div style="font-size:19px;color:#98a4b8;margin-top:4px">${esc(nd.sub)}</div>`:''}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 3. balance 天平权衡
reg('balance',{
 name:'天平权衡', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'两样东西放到天平上掂量，横梁明显倒向更重、更有分量的一边',
 avoid:'需要多维度逐项对照时改用 compare',
 params:'title, brow, left({label, val}), right({label, val}), tilt(-1..1)',
 help:{left:'左侧砝码',right:'右侧砝码',tilt:'倾斜方向：负倒向左、正倒向右'},
 demo:{brow:'收益与代价',title:'把短期收益和长期账单放上天平',left:{label:'当下营收',val:'$180亿'},right:{label:'三年折旧账单',val:'$720亿'},tilt:0.85}
},(p,c,B)=>{
 const L=p.left??{}, R=p.right??{}, target=Number(p.tilt??.7);
 return t=>{
  const u=prog(t,c.t0+.15,.7), deg=target*14*u, rad=deg*Math.PI/180;
  const cx=B.cx, cy=B.cy+50, arm=B.V?310:420;
  const lx=cx-Math.cos(rad)*arm, ly=cy-Math.sin(rad)*arm;
  const rx=cx+Math.cos(rad)*arm, ry=cy+Math.sin(rad)*arm;
  const svg=`<polygon points="${f1(cx)},${f1(cy)} ${f1(cx-64)},${f1(cy+160)} ${f1(cx+64)},${f1(cy+160)}" fill="rgba(223,180,95,.25)" stroke="#dfb45f" stroke-width="3"/>`
   +`<line x1="${f1(lx)}" y1="${f1(ly)}" x2="${f1(rx)}" y2="${f1(ry)}" stroke="#dfb45f" stroke-width="8" stroke-linecap="round"/>`
   +`<circle cx="${f1(cx)}" cy="${f1(cy)}" r="14" fill="#dfb45f"/>`;
  const pan=(o,x,y,heavy)=>`<div class="ke-card ${heavy?'hl':''}" style="position:absolute;left:${f1(x-160)}px;top:${f1(y-135)}px;width:320px;padding:22px;text-align:center">
   <div style="font-size:24px;color:#cbd5e1">${esc(o.label??'')}</div>
   <div class="ke-num" style="font-size:64px;color:${heavy?'#f4df9e':'#fff'};margin-top:6px">${esc(o.val??'')}</div></div>`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${pan(L,lx,ly,target<0)}${pan(R,rx,ry,target>=0)}`;
 };
});

// 4. tugofwar 拔河博弈
reg('tugofwar',{
 name:'拔河博弈', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'多空双方、供需两方或政策与市场的此消彼长拉锯战',
 avoid:'三方以上混战别用拔河',
 params:'title, brow, left({name, power}), right({name, power}), bias(-1..1)',
 help:{left:'左侧阵营',right:'右侧阵营',bias:'旗子偏移：负偏左、正偏右'},
 demo:{brow:'多空拉锯',title:'降息预期和通胀反弹正在死死拔河',left:{name:'避险买盘',power:'推高金价'},right:{name:'高利率压制',power:'主导胜出'},bias:0.65}
},(p,c,B)=>{
 const L=p.left??{}, R=p.right??{}, bias=Number(p.bias??.6);
 return t=>{
  const u=prog(t,c.t0+.15,.75), wobble=Math.sin((t-c.t0)*5)*18*(1-u*.7);
  const pct=50+bias*30*u, flagX=B.x0+B.w*(pct/100)+wobble, cy=B.cy;
  return `<div style="position:absolute;left:${B.x0}px;top:${f1(cy-180)}px;width:${B.w}px;display:flex;justify-content:space-between;gap:20px">
    <div class="ke-card" style="padding:22px 28px;width:44%;border-left:5px solid #4fb87d"><div style="font-size:30px;font-weight:700;color:#8ce3b1">${esc(L.name)}</div><div style="font-size:22px;color:#cbd5e1;margin-top:6px">${esc(L.power??'')}</div></div>
    <div class="ke-card red" style="padding:22px 28px;width:44%;text-align:right;border-right:5px solid #d9534f"><div style="font-size:30px;font-weight:700;color:#ff9b98">${esc(R.name)}</div><div style="font-size:22px;color:#cbd5e1;margin-top:6px">${esc(R.power??'')}</div></div>
   </div>
   <div style="position:absolute;left:${B.x0}px;top:${f1(cy+40)}px;width:${B.w}px;height:26px;border-radius:999px;background:linear-gradient(90deg,#4fb87d 0%,#262c38 50%,#d9534f 100%);border:2px solid rgba(255,255,255,.2)"></div>
   <div style="position:absolute;left:${f1(B.cx-1)}px;top:${f1(cy+10)}px;width:2px;height:86px;background:rgba(255,255,255,.35)"></div>
   <div style="position:absolute;left:${f1(flagX-22)}px;top:${f1(cy-26)}px;width:44px;height:110px;display:flex;flex-direction:column;align-items:center">
    <div style="width:44px;height:44px;border-radius:10px;background:#dfb45f;color:#111;font-weight:900;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.6)">⚑</div>
    <div style="width:4px;height:66px;background:#dfb45f"></div></div>`;
 };
});

// 5. layerstack 产业链分层堆叠
reg('layerstack',{
 name:'产业链分层堆叠', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'技术栈、AI 产业链上下游：几层板子从底座到应用层逐层叠起并高亮焦点层',
 avoid:'超过 5 层会太扁；每层标题控制在 8 字以内',
 params:'title, brow, layers([{name, sub, hl}])',
 help:{layers:'从顶到底的层级数组 [{name, sub?, hl?}]'},
 demo:{brow:'产业链拆解',title:'AI 产业链四层里，利润最厚的是底层算力',layers:[
  {name:'应用层 · AI 软件与 Agent',sub:'竞争最卷，变现仍在探索'},
  {name:'模型层 · 基础大模型',sub:'巨头军备竞赛，烧钱最快'},
  {name:'云算力层 · 数据中心与电力',sub:'重资产投入，长期锁定'},
  {name:'硬件层 · GPU 芯片与晶圆代工',sub:'毛利率 70%+，收走最大头利润',hl:true}
 ]}
},(p,c,B)=>{
 const ls=p.layers??[], ts=stepTimes(c,ls,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1180), x=B.cx-w/2, gap=18, lh=Math.min(130,(B.h-40-gap*(ls.length-1))/Math.max(1,ls.length));
  const sy=B.cy-(ls.length*lh+(ls.length-1)*gap)/2;
  return ls.map((ly,i)=>{
   const u=prog(t,ts[ls.length-1-i],.42), y=sy+i*(lh+gap);
   return `<div class="ke-card ${ly.hl?'hl':''}" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(lh)}px;padding:0 34px;display:flex;align-items:center;justify-content:space-between;gap:16px;opacity:${f3(u)};transform:translateY(${f1((1-u)*28)}px)">
    <div style="display:flex;align-items:center;gap:18px"><span class="ke-mono" style="font-size:22px;color:#dfb45f">L${ls.length-i}</span><b style="font-size:${B.V?26:30}px;color:${ly.hl?'#f4df9e':'#fff'}">${esc(ly.name)}</b></div>
    <span style="font-size:${B.V?20:23}px;color:#98a4b8;text-align:right">${esc(ly.sub??'')}</span></div>`;
  }).join('');
 };
});

// 6. pyramid 金字塔
reg('pyramid',{
 name:'金字塔层级', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'突出少数人在塔尖、多数人在塔基的层级财富或市场结构',
 avoid:'超过 5 层塔尖字会放不下',
 params:'title, brow, levels([{label, val}])',
 help:{levels:'从塔尖到底座 [{label, val?}]'},
 demo:{brow:'结构分化',title:'行业利润高度集中在金字塔最顶层',levels:[
  {label:'头部 2 家巨头',val:'拿走 78% 利润'},{label:'腰部 10 家厂商',val:'分食 18% 利润'},{label:'长尾 200+ 玩家',val:'抢剩 4% 利润'}
 ]}
},(p,c,B)=>{
 const lv=p.levels??[], ts=stepTimes(c,lv,c.t0+.1,c.t1);
 return t=>{
  const n=Math.max(1,lv.length), maxW=B.V?820:1080, gap=14, lh=(B.h-40-gap*(n-1))/n, sy=B.y0+20;
  let svg='', html='';
  lv.forEach((l,i)=>{
   const u=prog(t,ts[i],.42), w0=maxW*(i/n), w1=maxW*((i+1)/n), y0=sy+i*(lh+gap), y1=y0+lh;
   const clr=i===0?'#dfb45f':PAL[i%PAL.length];
   svg+=`<polygon points="${f1(B.cx-w0/2)},${f1(y0)} ${f1(B.cx+w0/2)},${f1(y0)} ${f1(B.cx+w1/2)},${f1(y1)} ${f1(B.cx-w1/2)},${f1(y1)}" fill="${clr}" fill-opacity="${f3((i===0?.88:.26)*u)}" stroke="${clr}" stroke-width="2" opacity="${f3(u)}"/>`;
   html+=`<div style="position:absolute;left:0;right:0;top:${f1(y0)}px;height:${f1(lh)}px;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:${f3(u)}">
    <b style="font-size:${B.V?26:30}px;color:${i===0?'#111':'#fff'}">${esc(l.label)}</b>
    ${l.val?`<span style="font-size:22px;color:${i===0?'#222':'#f4df9e'};font-weight:700;margin-top:4px">${esc(l.val)}</span>`:''}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 7. venn 交集韦恩图
reg('venn',{
 name:'交集韦恩图', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'两件事的共同点、或者必须同时满足两个条件的稀缺交集',
 avoid:'三圆以上文字太挤，聚焦双圆最清楚',
 params:'title, brow, left, right, center',
 help:{left:'左圆概念',right:'右圆概念',center:'交集核心词'},
 demo:{brow:'稀缺交集',title:'同时拿稳这两张牌的公司，全球不到三家',left:'顶级自研芯片',right:'全球云分发网络',center:'印钞机'}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.5), u2=prog(t,c.t0+.45,.45);
  const R=B.V?240:260, sep=lerp(R*1.45,R*.62,u1), cx=B.cx, cy=B.cy+10;
  const svg=`<circle cx="${f1(cx-sep)}" cy="${f1(cy)}" r="${R}" fill="#4e88db" fill-opacity=".3" stroke="#4e88db" stroke-width="4"/>`
   +`<circle cx="${f1(cx+sep)}" cy="${f1(cy)}" r="${R}" fill="#dfb45f" fill-opacity=".3" stroke="#dfb45f" stroke-width="4"/>`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:${f1(cx-sep-R+24)}px;top:${f1(cy-24)}px;width:${R}px;text-align:center;font-size:${B.V?26:32}px;font-weight:700;color:#dbeafe">${esc(p.left??'条件 A')}</div>
   <div style="position:absolute;left:${f1(cx+sep-24)}px;top:${f1(cy-24)}px;width:${R}px;text-align:center;font-size:${B.V?26:32}px;font-weight:700;color:#fef3c7">${esc(p.right??'条件 B')}</div>
   <div style="position:absolute;left:${f1(cx-120)}px;top:${f1(cy-30)}px;width:240px;text-align:center;font-size:${B.V?32:40}px;font-weight:900;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.8);opacity:${f3(u2)}">${esc(p.center??'交集')}</div>`;
 };
});

// 8. ladder 阶梯递进
reg('ladder',{
 name:'阶梯递进', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'3–5 个阶段一级比一级高：从入门到垄断的升级路线',
 avoid:'没有递进关系的并列点改用 stats 或 vp-list',
 params:'title, brow, steps([{label, sub}])',
 help:{steps:'从低到高的台阶数组 [{label, sub?}]'},
 demo:{brow:'升级路径',title:'从卖软件到收过路费，四级跳完成定价权跃迁',steps:[
  {label:'1. 工具收费',sub:'按席位收月费'},{label:'2. 平台沉淀',sub:'绑定企业工作流'},{label:'3. 生态抽成',sub:'第三方插件分成'},{label:'4. 基础设施',sub:'全行业刚需税'}
 ]}
},(p,c,B)=>{
 const steps=p.steps??[], ts=stepTimes(c,steps,c.t0+.1,c.t1);
 return t=>{
  const n=Math.max(1,steps.length), sw=(B.w-20)/n, baseY=B.y1-20;
  return steps.map((s,i)=>{
   const u=prog(t,ts[i],.42), h=((i+1)/n)*(B.h-50), x=B.x0+i*sw, y=baseY-h;
   const last=i===n-1;
   return `<div class="ke-card ${last?'hl':''}" style="position:absolute;left:${f1(x+8)}px;top:${f1(y)}px;width:${f1(sw-16)}px;height:${f1(h)}px;padding:22px 18px;display:flex;flex-direction:column;justify-content:flex-start;opacity:${f3(u)};transform:translateY(${f1((1-u)*32)}px)">
    <div style="font-size:${B.V?24:28}px;font-weight:800;color:${last?'#f4df9e':'#fff'}">${esc(s.label)}</div>
    <div style="font-size:${B.V?19:21}px;color:#98a4b8;margin-top:8px">${esc(s.sub??'')}</div></div>`;
  }).join('');
 };
});

// 9. roadmap 路线图
reg('roadmap',{
 name:'路线图', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'未来规划或阶段里程碑：路径依次画出来，各站点按节奏点亮',
 avoid:'站点超过 5 个太挤',
 params:'title, brow, stops([{date, label, active}])',
 help:{stops:'[{date, label, active?, at?}]'},
 demo:{brow:'未来规划',title:'接下来两年，关键验证节点全在这里',stops:[
  {date:'2026 Q4',label:'首批集群投产'},{date:'2027 Q2',label:'下一代架构流片',active:true},{date:'2027 Q4',label:'海外电网并网'},{date:'2028 Q1',label:'折旧拐点兑现'}
 ]}
},(p,c,B)=>{
 const stops=p.stops??[], ts=stepTimes(c,stops,c.t0+.15,c.t1);
 return t=>{
  const n=Math.max(2,stops.length), uLine=prog(t,c.t0+.1,.65);
  let svg='', html='';
  if(B.V){
   const lx=B.x0+80, y0=B.y0+60, y1=B.y1-60;
   svg=`<line x1="${lx}" y1="${y0}" x2="${lx}" y2="${f1(lerp(y0,y1,uLine))}" stroke="#dfb45f" stroke-width="5"/>`;
   stops.forEach((s,i)=>{
    const y=lerp(y0,y1,i/(n-1)), u=prog(t,ts[i],.4);
    svg+=`<circle cx="${lx}" cy="${f1(y)}" r="${s.active?18:12}" fill="${s.active?'#dfb45f':'#1d222d'}" stroke="#dfb45f" stroke-width="4" opacity="${f3(u)}"/>`;
    html+=`<div class="ke-card ${s.active?'hl':''}" style="position:absolute;left:${lx+46}px;top:${f1(y-48)}px;width:${B.x1-lx-46}px;padding:18px 24px;opacity:${f3(u)}">
     <div class="ke-mono" style="font-size:20px;color:#dfb45f">${esc(s.date)}</div><div style="font-size:28px;font-weight:700;color:#fff;margin-top:4px">${esc(s.label)}</div></div>`;
   });
  }else{
   const x0=B.x0+100, x1=B.x1-100, cy=B.cy;
   svg=`<line x1="${x0}" y1="${cy}" x2="${f1(lerp(x0,x1,uLine))}" y2="${cy}" stroke="#dfb45f" stroke-width="5"/>`;
   stops.forEach((s,i)=>{
    const x=lerp(x0,x1,i/(n-1)), u=prog(t,ts[i],.4), up=i%2===0;
    svg+=`<circle cx="${f1(x)}" cy="${cy}" r="${s.active?18:12}" fill="${s.active?'#dfb45f':'#1d222d'}" stroke="#dfb45f" stroke-width="4" opacity="${f3(u)}"/>`;
    html+=`<div class="ke-card ${s.active?'hl':''}" style="position:absolute;left:${f1(x-165)}px;top:${f1(up?cy-190:cy+46)}px;width:330px;padding:18px 22px;text-align:center;opacity:${f3(u)}">
     <div class="ke-mono" style="font-size:20px;color:#dfb45f">${esc(s.date)}</div><div style="font-size:26px;font-weight:700;color:#fff;margin-top:6px">${esc(s.label)}</div></div>`;
   });
  }
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 10. emptyseat 高管空位
reg('emptyseat',{
 name:'高管空位', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'某个核心职位长期空缺、无人接班或被撤掉，虚线空框极具视觉强调',
 avoid:'只是普通换人时改用 roleflip',
 params:'title, brow, role, since, noteText',
 help:{role:'空缺职位名',since:'空缺时长',noteText:'影响说明'},
 demo:{brow:'权力真空',title:'离职整整八个月，这个位置至今没人接',role:'首席财务官 · CFO',since:'已空缺 240 天',noteText:'关键融资与审计签字全部由董事会临时代管'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5), w=Math.min(B.w,760), h=B.V?460:380;
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;border:3px dashed rgba(217,83,79,.75);border-radius:20px;background:rgba(217,83,79,.07);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:34px;text-align:center;opacity:${f3(u)};transform:scale(${f3(.95+.05*u)})">
   <div style="width:96px;height:96px;border-radius:50%;border:3px dashed rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;font-size:48px;color:#d9534f">?</div>
   <div style="font-size:${B.V?36:44}px;font-weight:800;color:#fff;margin-top:22px">${esc(p.role??'空缺职位')}</div>
   <span class="ke-pill red" style="margin-top:16px;font-size:24px">${esc(p.since??'职位悬空')}</span>
   ${p.noteText?`<div style="font-size:23px;color:#cbd5e1;margin-top:18px">${esc(p.noteText)}</div>`:''}</div>`;
 };
});

// 11. roleflip 头衔翻面
reg('roleflip',{
 name:'头衔翻面', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'同一个人职位发生戏剧性变动（如从 CEO 变顾问、从对手变盟友）',
 avoid:'涉及多人架构调整改用 orgradial 或 orgcrossed',
 params:'title, brow, name, fromRole, toRole, date',
 help:{name:'人名',fromRole:'旧头衔',toRole:'新头衔',date:'变动时间'},
 demo:{brow:'人事变动',title:'一夜之间，创始人从掌舵者退居二线',name:'核心高管',fromRole:'执行总裁 · CEO',toRole:'荣誉顾问 · Advisor',date:'2026 年 11 月'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.45,.55), flipped=u>=.5, w=Math.min(B.w,840), h=B.V?400:340;
  const rot=u*180;
  return `<div class="ke-card ${flipped?'hl':''}" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;padding:38px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;transform:perspective(1200px) rotateX(${f1(flipped?rot-180:rot)}deg)">
   <div style="font-size:24px;color:#98a4b8">${esc(p.name??'')} · ${esc(flipped?(p.date??'之后'):'此前')}</div>
   <div style="font-size:${B.V?44:56}px;font-weight:900;color:${flipped?'#f4df9e':'#cbd5e1'};margin-top:18px">${esc(flipped?p.toRole:p.fromRole)}</div>
   <span class="ke-pill ${flipped?'':'blue'}" style="margin-top:20px">${flipped?'新身份':'原身份'}</span></div>`;
 };
});

// 12. cutbubble 被打断的气泡
reg('cutbubble',{
 name:'被打断的发言', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'一方的话还没说完就被官方/现实/董事会强硬打断或否定',
 avoid:'只是礼貌讨论别用，留给强硬否决或反转',
 params:'title, brow, quote, speaker, interrupt',
 help:{quote:'原发言',speaker:'发言人',interrupt:'打断的结论词'},
 demo:{brow:'当场否决',title:'话音未落，董事会直接给出冰冷回应',speaker:'外部提议方',quote:'“如果条件合适，我们愿意重启回归谈判……”',interrupt:'无意恢复职务'}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.4), u2=prog(t,c.t0+.55,.35), w=Math.min(B.w,1020), x=B.cx-w/2;
  return `<div class="ke-card" style="position:absolute;left:${f1(x)}px;top:${f1(B.cy-170)}px;width:${f1(w)}px;padding:36px 42px;opacity:${f3(u1*(1-u2*.45))}">
    <div style="font-size:22px;color:#98a4b8;margin-bottom:10px">${esc(p.speaker??'')}</div>
    <div style="font-size:${B.V?32:38}px;color:#e2e8f0;text-decoration:${u2>.4?'line-through':'none'}">${esc(p.quote)}</div></div>
   <div style="position:absolute;left:${f1(B.cx-320)}px;top:${f1(B.cy+30)}px;width:640px;background:#b83333;color:#fff;padding:24px 32px;border-radius:14px;text-align:center;font-size:${B.V?40:48}px;font-weight:900;box-shadow:0 22px 60px rgba(0,0,0,.65);transform:rotate(-3deg) scale(${f3(1.25-.25*u2)});opacity:${f3(u2)}">${esc(p.interrupt??'直接否决')}</div>`;
 };
});

// 13. billmerge 法案合并
reg('billmerge',{
 name:'提案/法案合并', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'几项分散的提案、补贴或条款被打包合并进一份大法案/大协议',
 avoid:'输入项超过 4 条会太杂',
 params:'title, brow, inputs([条款]), output({title, value})',
 help:{inputs:'待合并的条款数组',output:'合并后的总法案 {title, value?}'},
 demo:{brow:'政策打包',title:'三笔分散预算被拧成了一揽子法案',inputs:['芯片制造补贴','电网改造拨款','本土研发抵税'],output:{title:'2026 产业复兴法案',value:'$2800亿'}}
},(p,c,B)=>{
 const ins=p.inputs??[], out=p.output??{};
 return t=>{
  const u1=prog(t,c.t0+.1,.45), u2=prog(t,c.t0+.5,.45);
  const gap=18;
  if(B.V){
   const cards=ins.map((s,i)=>`<div class="ke-card" style="padding:18px 24px;margin-bottom:14px;font-size:26px;font-weight:700;text-align:center;opacity:${f3(u1)}">${esc(s)}</div>`).join('');
   return `<div style="position:absolute;left:${B.x0+40}px;top:${B.y0+20}px;width:${B.w-80}px">${cards}</div>
    <div style="position:absolute;left:0;right:0;top:${f1(B.cy+30)}px;text-align:center;font-size:52px;color:#dfb45f;opacity:${f3(u2)}">↓</div>
    <div class="ke-card hl" style="position:absolute;left:${B.x0+40}px;top:${f1(B.cy+110)}px;width:${B.w-80}px;padding:34px;text-align:center;opacity:${f3(u2)}">
     <div style="font-size:34px;font-weight:800;color:#fff">${esc(out.title)}</div><div class="ke-num" style="font-size:84px;color:#f4df9e;margin-top:8px">${esc(out.value??'')}</div></div>`;
  }
  const lw=520, rw=580, lx=B.x0+40, rx=B.x1-rw-40, cardH=96, sy=B.cy-(ins.length*cardH+(ins.length-1)*gap)/2;
  let svg='', html='';
  ins.forEach((s,i)=>{
   const y=sy+i*(cardH+gap);
   svg+=`<path d="M${lx+lw},${f1(y+cardH/2)} C${B.cx},${f1(y+cardH/2)} ${B.cx},${f1(B.cy)} ${rx},${f1(B.cy)}" fill="none" stroke="#dfb45f" stroke-width="3.5" stroke-opacity="${f3(.75*u2)}"/>`;
   html+=`<div class="ke-card" style="position:absolute;left:${lx}px;top:${f1(y)}px;width:${lw}px;height:${cardH}px;display:flex;align-items:center;padding:0 26px;font-size:26px;font-weight:700;opacity:${f3(u1)}">${esc(s)}</div>`;
  });
  html+=`<div class="ke-card hl" style="position:absolute;left:${rx}px;top:${f1(B.cy-140)}px;width:${rw}px;height:280px;padding:32px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;opacity:${f3(u2)}">
   <div style="font-size:32px;font-weight:800;color:#fff">${esc(out.title)}</div><div class="ke-num" style="font-size:96px;color:#f4df9e;margin-top:12px">${esc(out.value??'')}</div></div>`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 14. flapyear 翻牌年份
reg('flapyear',{
 name:'翻牌年份', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'叙事时间大跨度回溯或快进（如“把时间拨回 2008 年”）',
 avoid:'年份只是顺口带过时别单独给一镜',
 params:'title, brow, from, to, caption',
 help:{from:'起始年份',to:'目标年份',caption:'年份下方说明'},
 demo:{brow:'时间回溯',title:'把时钟往回拨十八年，历史剧本惊人相似',from:2026,to:2008,caption:'全球金融危机前夜'}
},(p,c,B)=>{
 const a=Number(p.from??2026), b=Number(p.to??2008);
 return t=>{
  const u=prog(t,c.t0+.15,.75), cur=String(Math.round(lerp(a,b,u))).padStart(4,'0');
  const cw=B.V?180:230, ch=B.V?240:300, gap=18;
  const tiles=[...cur].map(d=>`<div class="ke-card hl" style="width:${cw}px;height:${ch}px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">
   <span class="ke-num" style="font-size:${B.V?170:220}px;color:#f4df9e">${d}</span>
   <div style="position:absolute;left:0;right:0;top:50%;height:3px;background:rgba(0,0,0,.65)"></div></div>`).join('');
  return `<div style="position:absolute;left:0;right:0;top:${f1(B.cy-ch/2-20)}px;display:flex;justify-content:center;gap:${gap}px">${tiles}</div>
   ${p.caption?`<div style="position:absolute;left:0;right:0;top:${f1(B.cy+ch/2+24)}px;text-align:center;font-size:32px;color:#cbd5e1;font-weight:600;opacity:${f3(u)}">${esc(p.caption)}</div>`:''}`;
 };
});

// 15. calendarflip 日历翻页
reg('calendarflip',{
 name:'日历翻页', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'“第二天”“三天后”这类紧锣密鼓的相邻日期推进',
 avoid:'跨度超过几个月请改用 flapyear 或 timeline',
 params:'title, brow, from({month, day, label}), to({month, day, label})',
 help:{from:'前一日 {month, day, label}',to:'后一日 {month, day, label}'},
 demo:{brow:'72 小时剧变',title:'仅仅过了三天，市场预期彻底反转',from:{month:'11月',day:'12',label:'辞职消息传出'},to:{month:'11月',day:'15',label:'董事会强硬表态'}}
},(p,c,B)=>{
 const A=p.from??{month:'11月',day:'12'}, Z=p.to??{month:'11月',day:'15'};
 return t=>{
  const u=prog(t,c.t0+.45,.45), after=u>=.5, cur=after?Z:A;
  const w=B.V?420:460, h=B.V?460:440;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${w}px;height:${h}px;overflow:hidden;text-align:center">
   <div style="height:106px;background:${after?'#b83333':'#2a3548'};display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800;color:#fff;letter-spacing:.12em">${esc(cur.month??'')}</div>
   <div class="ke-num" style="font-size:190px;color:#fff;margin-top:26px">${esc(cur.day??'')}</div>
   <div style="font-size:28px;color:#f4df9e;font-weight:700;margin-top:10px">${esc(cur.label??'')}</div></div>`;
 };
});

// 16. monthcells 月份消耗格
reg('monthcells',{
 name:'月份消耗格', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'“账上现金只够烧 6 个月”“一年里有 9 个月都在亏”的直观格数体感',
 avoid:'格数别超 24 格',
 params:'title, brow, total(默认12), active, label, danger',
 help:{total:'总月数',active:'高亮月数',label:'结论文字'},
 demo:{brow:'现金跑道',title:'按现在的烧钱速度，账上现金只够撑 7 个月',total:12,active:7,label:'剩余 7 个月现金跑道',danger:true}
},(p,c,B)=>{
 const tot=Math.min(24,Math.max(4,Number(p.total??12))), act=Math.min(tot,Number(p.active??6));
 return t=>{
  const u=prog(t,c.t0+.15,.65), lit=Math.round(act*u), clr=p.danger?'#d9534f':'#dfb45f';
  const cols=B.V?4:6, cw=B.V?190:220, ch=110, gap=18;
  const gw=cols*(cw+gap)-gap, rows=Math.ceil(tot/cols), gh=rows*(ch+gap)-gap;
  let cells='';
  for(let i=0;i<tot;i++){
   const on=i<lit;
   cells+=`<div class="ke-card" style="width:${cw}px;height:${ch}px;background:${on?clr+'33':'rgba(255,255,255,.04)'};border-color:${on?clr:'rgba(255,255,255,.1)'};display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:${on?'#fff':'#64748b'}">第 ${i+1} 月</div>`;
  }
  return `<div style="position:absolute;left:${f1(B.cx-gw/2)}px;top:${f1(B.cy-gh/2-30)}px;width:${gw}px;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${gap}px">${cells}</div>
   <div style="position:absolute;left:0;right:0;top:${f1(B.cy+gh/2+18)}px;text-align:center"><span class="ke-pill ${p.danger?'red':''}" style="font-size:28px;padding:10px 26px">${esc(p.label??`共 ${act} / ${tot} 个月`)}</span></div>`;
 };
});

// 17. burndown 倒数消耗格
reg('burndown',{
 name:'倒数消耗格', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:false,
 use:'“只剩最后 3 天”“额度一格一格划掉”的紧迫倒数节奏',
 avoid:'总格数超过 15 格就太碎了',
 params:'title, brow, total(默认10), spent, unit, leftText',
 help:{total:'总格数',spent:'已划掉格数',unit:'单位(天/亿)',leftText:'剩余强调字'},
 demo:{brow:'最后窗口',title:'十天宽限期划掉七天，留给谈判的时间所剩无几',total:10,spent:7,unit:'天',leftText:'仅剩 3 天'}
},(p,c,B)=>{
 const tot=Math.min(15,Math.max(3,Number(p.total??10))), sp=Math.min(tot,Number(p.spent??7));
 return t=>{
  const u=prog(t,c.t0+.15,.7), cut=Math.round(sp*u);
  const cols=Math.min(tot,5), cw=B.V?156:220, ch=120, gap=18, gw=cols*(cw+gap)-gap, rows=Math.ceil(tot/cols), gh=rows*(ch+gap)-gap;
  let cells='';
  for(let i=0;i<tot;i++){
   const gone=i<cut;
   cells+=`<div class="ke-card ${gone?'':'hl'}" style="width:${cw}px;height:${ch}px;position:relative;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;color:${gone?'#64748b':'#f4df9e'};opacity:${gone?.45:1}">${i+1}${esc(p.unit??'')}
    ${gone?'<div style="position:absolute;left:12%;right:12%;top:50%;height:5px;background:#d9534f;transform:rotate(-16deg)"></div>':''}</div>`;
  }
  return `<div style="position:absolute;left:${f1(B.cx-gw/2)}px;top:${f1(B.cy-gh/2-30)}px;width:${gw}px;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${gap}px">${cells}</div>
   <div style="position:absolute;left:0;right:0;top:${f1(B.cy+gh/2+24)}px;text-align:center;font-size:42px;font-weight:900;color:#ff9b98">${esc(p.leftText??`剩余 ${tot-sp}${p.unit??''}`)}</div>`;
 };
});

// 18. branch 分叉决策树（横屏专属）
reg('branch',{
 name:'分叉决策树', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:true, vertAlt:'vp-list 或 ladder',
 use:'一个起点横向分出 3 种可能路径或策略选择，高亮最可能的一条',
 avoid:'仅限横屏 16:9！分支别超 4 条',
 params:'title, brow, root, branches([{label, sub, pick}])',
 help:{root:'左侧起点',branches:'右侧分支 [{label, sub?, pick?}]'},
 demo:{brow:'三条出路',title:'摆在管理层面前的三条路，其实只有一条走得通',root:'算力账单到期',branches:[
  {label:'继续举债扩产',sub:'利息吞噬现金流'},{label:'涨价转嫁客户',sub:'大客户倒向自研芯片'},{label:'放缓资本开支保利润',sub:'最现实的折中路径',pick:true}
 ]}
},(p,c,B)=>{
 const brs=p.branches??[], ts=stepTimes(c,brs,c.t0+.2,c.t1);
 return t=>{
  const lx=B.x0+40, lw=360, rx=B.cx+100, rw=660, bh=126, gap=24, sy=B.cy-(brs.length*bh+(brs.length-1)*gap)/2;
  let svg='', html=`<div class="ke-card hl" style="position:absolute;left:${lx}px;top:${f1(B.cy-70)}px;width:${lw}px;height:140px;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;color:#f4df9e;text-align:center;padding:16px">${esc(p.root??'起点')}</div>`;
  brs.forEach((b,i)=>{
   const y=sy+i*(bh+gap), u=prog(t,ts[i],.42), clr=b.pick?'#dfb45f':'rgba(255,255,255,.32)';
   svg+=`<path d="M${lx+lw},${f1(B.cy)} C${B.cx-60},${f1(B.cy)} ${B.cx-20},${f1(y+bh/2)} ${rx},${f1(y+bh/2)}" fill="none" stroke="${clr}" stroke-width="${b.pick?5:2.5}" opacity="${f3(u)}"/>`;
   html+=`<div class="ke-card ${b.pick?'hl':''}" style="position:absolute;left:${rx}px;top:${f1(y)}px;width:${rw}px;height:${bh}px;padding:0 28px;display:flex;flex-direction:column;justify-content:center;opacity:${f3(u)}">
    <div style="font-size:28px;font-weight:700;color:${b.pick?'#f4df9e':'#fff'}">${esc(b.label)}</div>
    <div style="font-size:21px;color:#98a4b8;margin-top:4px">${esc(b.sub??'')}</div></div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 19. orgradial 辐射汇报架构（横屏专属）
reg('orgradial',{
 name:'辐射汇报架构', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:true, vertAlt:'cycle',
 use:'展示权力高度集中：多位高管/业务线跳过层级直接向中心一人汇报',
 avoid:'仅限横屏 16:9！外围节点建议 5–8 个',
 params:'title, brow, boss, reports([职位名])',
 help:{boss:'中心人物',reports:'直接汇报对象数组'},
 demo:{brow:'集权架构',title:'六十位核心高管直接向他一人汇报',boss:'CEO 本人',reports:['硬件研发','芯片设计','云生态','供应链','财务法务','全球销售']}
},(p,c,B)=>{
 const reps=p.reports??[], ts=stepTimes(c,reps,c.t0+.15,c.t1);
 return t=>{
  const cx=B.cx, cy=B.cy+10, rx=520, ry=240, n=Math.max(3,reps.length);
  let svg='', html=`<div class="ke-card hl" style="position:absolute;left:${f1(cx-140)}px;top:${f1(cy-64)}px;width:280px;height:128px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:900;color:#f4df9e;z-index:10">${esc(p.boss??'核心')}</div>`;
  reps.forEach((r,i)=>{
   const a=-Math.PI/2+i*(Math.PI*2/n), nx=cx+Math.cos(a)*rx, ny=cy+Math.sin(a)*ry, u=prog(t,ts[i],.4);
   svg+=`<line x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(lerp(cx,nx,u))}" y2="${f1(lerp(cy,ny,u))}" stroke="#dfb45f" stroke-opacity=".5" stroke-width="2.5"/>`;
   html+=`<div class="ke-card" style="position:absolute;left:${f1(nx-120)}px;top:${f1(ny-38)}px;width:240px;height:76px;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:#fff;opacity:${f3(u)}">${esc(r)}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 20. orgcrossed 划掉中间层树（横屏专属）
reg('orgcrossed',{
 name:'划掉中间层架构', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:true, vertAlt:'layerstack',
 use:'演“砍掉中间层”“扁平化裁员”：标准三级架构图直接用红叉划掉整排中层',
 avoid:'仅限横屏 16:9！',
 params:'title, brow, top, middle([中层]), bottom([一线]), noteTag',
 help:{top:'顶层',middle:'被划掉的中层数组',bottom:'一线团队数组'},
 demo:{brow:'扁平化裁员',title:'一刀砍掉中间管理层，一线直接对顶层负责',top:'决策层',middle:['大区总监','高级经理','协调专员'],bottom:['算法组','硬件组','交付组','客户组'],noteTag:'整层裁撤'}
},(p,c,B)=>{
 const mid=p.middle??['中层A','中层B','中层C'], bot=p.bottom??['一线1','一线2','一线3'];
 return t=>{
  const uCut=prog(t,c.t0+.45,.45), y1=B.y0+30, y2=B.cy-20, y3=B.y1-110;
  const row=(arr,y,dim)=>arr.map((s,i)=>{
   const w=260, gap=36, tot=arr.length*w+(arr.length-1)*gap, x=B.cx-tot/2+i*(w+gap);
   return `<div class="ke-card" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;height:86px;display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:700;color:${dim?'#94a3b8':'#fff'};opacity:${dim?(1-uCut*.55):1}">${esc(s)}</div>`;
  }).join('');
  return `<div class="ke-card hl" style="position:absolute;left:${B.cx-170}px;top:${y1}px;width:340px;height:90px;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;color:#f4df9e">${esc(p.top??'决策层')}</div>`
   +row(mid,y2,true)+row(bot,y3,false)
   +`<svg class="ke-svg" width="${B.W}" height="${B.H}"><line x1="${B.x0+220}" y1="${y2+43}" x2="${f1(lerp(B.x0+220,B.x1-220,uCut))}" y2="${y2+43}" stroke="#d9534f" stroke-width="10" stroke-linecap="round"/></svg>`
   +`<span class="ke-pill red" style="position:absolute;right:150px;top:${y2+18}px;font-size:24px;opacity:${f3(uCut)}">${esc(p.noteTag??'中层撤除')}</span>`;
 };
});

// 21. routegate 政策路径闸门（横屏专属）
reg('routegate',{
 name:'政策路径闸门', pack:'ext_logic', group:'商业逻辑与时间', horizOnly:true, vertAlt:'vp-chain',
 use:'一条顺畅的供应/资金/出口链路在某一步被政策红线或监管闸门硬生生截断',
 avoid:'仅限横屏 16:9！节点建议 3–4 个',
 params:'title, brow, nodes([节点]), gateIndex(截断在第几段后), gateLabel',
 help:{nodes:'链路节点数组',gateIndex:'闸门插在第几个节点后(从1起)',gateLabel:'闸门名称'},
 demo:{brow:'出口管制',title:'整条供应链跑到第三步，直接被管制闸门卡死',nodes:['芯片设计','晶圆代工','先进封装','终端交付'],gateIndex:2,gateLabel:'出口禁令红线'}
},(p,c,B)=>{
 const nodes=p.nodes??[], gi=Math.max(1,Math.min(nodes.length-1,Number(p.gateIndex??2)));
 return t=>{
  const u1=prog(t,c.t0+.1,.45), uG=prog(t,c.t0+.5,.4);
  const n=Math.max(2,nodes.length), nw=260, span=(B.w-nw)/(n-1), cy=B.cy;
  let svg='', html='';
  nodes.forEach((nd,i)=>{
   const x=B.x0+i*span, blocked=i>=gi;
   if(i>0){
    const px=B.x0+(i-1)*span+nw;
    svg+=`<line x1="${f1(px)}" y1="${cy}" x2="${f1(x)}" y2="${cy}" stroke="${i===gi?'#d9534f':(blocked?'rgba(255,255,255,.2)':'#4fb87d')}" stroke-width="6" stroke-dasharray="${blocked?'8 8':''}"/>`;
    if(i===gi){
     const gx=(px+x)/2;
     svg+=`<line x1="${f1(gx)}" y1="${cy-150}" x2="${f1(gx)}" y2="${f1(lerp(cy-150,cy+150,uG))}" stroke="#d9534f" stroke-width="10" stroke-linecap="round"/>`;
     html+=`<div class="ke-pill red" style="position:absolute;left:${f1(gx-130)}px;top:${cy-210}px;width:260px;justify-content:center;font-size:24px;opacity:${f3(uG)}">${esc(p.gateLabel??'政策卡断')}</div>`;
    }
   }
   html+=`<div class="ke-card ${blocked?'':'hl'}" style="position:absolute;left:${f1(x)}px;top:${f1(cy-56)}px;width:${nw}px;height:112px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:${blocked?'#94a3b8':'#fff'};opacity:${f3(u1*(blocked?.55:1))}">${esc(nd)}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});
})();

// kit/ext_tech.js —— 第 5 期：AI / 科技 / 硬件专题（12 个：8 个横竖屏通用 + 4 个横屏专属）
// 思路借鉴 msaysay/ningdirector（MIT），去掉赛博霓虹皮肤，统一为华尔街深石墨+暖金+钢蓝工程线稿风独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,lerp,C,E,f1,f2,f3,PAL}=X;
const PH='assets/kit/ph/';

// 1. tokensplit 大模型拆词元
reg('tokensplit',{
 name:'大模型拆词元', pack:'ext_tech', group:'AI与科技专题', horizOnly:false,
 use:'解释“大模型怎么读一句话”：原句平滑拆成词元块，下方映射成数字 Token ID',
 avoid:'词块控制在 4–8 块，太多屏幕排不下',
 params:'title, brow, sentence, tokens([{text, id}])',
 help:{sentence:'原句',tokens:'[{text, id}] 词元与编号'},
 demo:{brow:'AI 原理',title:'大模型眼里没有文字，只有一串付费数字',sentence:'算力就是新时代的石油',tokens:[
  {text:'算力',id:'48291'},{text:'就是',id:'10942'},{text:'新时代',id:'77410'},{text:'的',id:'00318'},{text:'石油',id:'61904'}
 ]}
},(p,c,B)=>{
 const toks=p.tokens??[];
 return t=>{
  const u1=prog(t,c.t0+.1,.4), u2=prog(t,c.t0+.45,.45);
  const w=Math.min(B.w,1280);
  const chips=toks.map((tk,i)=>{
   const clr=PAL[i%PAL.length];
   return `<div class="ke-card" style="padding:18px 26px;border-color:${clr};text-align:center;min-width:130px;opacity:${f3(u2)};transform:translateY(${f1((1-u2)*22)}px)">
    <div style="font-size:${B.V?32:38}px;font-weight:800;color:#fff">${esc(tk.text)}</div>
    <div class="ke-mono" style="font-size:20px;color:${clr};margin-top:8px">#${esc(tk.id)}</div></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${B.y0+36}px;width:${f1(w)}px;text-align:center">
   <div style="font-size:${B.V?40:52}px;font-weight:800;color:#e2e8f0;opacity:${f3(u1)}">“${esc(p.sentence??'')}”</div>
   <div style="font-size:44px;color:#dfb45f;margin:24px 0;opacity:${f3(u2)}">↓ Tokenizer 切词</div>
   <div style="display:flex;flex-wrap:wrap;gap:18px;justify-content:center">${chips}</div></div>`;
 };
});

// 2. wiresphere 极简线框球
reg('wiresphere',{
 name:'极简线框模型球', pack:'ext_tech', group:'AI与科技专题', horizOnly:false,
 use:'代表“全球网络”“百亿参数模型”的克制暗金经纬线框球，配中央大参数指标',
 avoid:'别拿来当花哨背景图，必须配明确的参数或全球含义',
 params:'title, brow, metric, label',
 help:{metric:'球心核心数/词',label:'下方说明'},
 demo:{brow:'模型规模',title:'参数规模三年扩张了整整两个数量级',metric:'1.8T',label:'万亿级混合专家参数网络'}
},(p,c,B)=>{
 return t=>{
  const rot=(t-c.t0)*24, R=B.V?250:260, cx=B.cx, cy=B.cy+10;
  let svg=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(223,180,95,.05)" stroke="rgba(223,180,95,.55)" stroke-width="2.5"/>`;
  for(let i=-2;i<=2;i++){
   const ry=Math.max(18,R*Math.cos(i*.45)), dy=R*Math.sin(i*.45);
   svg+=`<ellipse cx="${cx}" cy="${f1(cy+dy)}" rx="${f1(ry)}" ry="${f1(ry*.26)}" fill="none" stroke="rgba(223,180,95,.28)" stroke-width="1.6"/>`;
  }
  for(let k=0;k<6;k++){
   const a=((rot+k*30)%180)*Math.PI/180, rx=Math.max(6,Math.abs(Math.cos(a))*R);
   svg+=`<ellipse cx="${cx}" cy="${cy}" rx="${f1(rx)}" ry="${R}" fill="none" stroke="rgba(78,136,219,.35)" stroke-width="1.6"/>`;
  }
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:0;right:0;top:${f1(cy-82)}px;text-align:center">
    <div class="ke-num" style="font-size:${B.V?140:170}px;color:#fff;text-shadow:0 8px 34px rgba(0,0,0,.85)">${esc(p.metric??'1.8T')}</div>
    <div style="font-size:28px;color:#f4df9e;font-weight:700;margin-top:8px">${esc(p.label??'')}</div></div>`;
 };
});

// 3. neuralgrid 神经激活阵列
reg('neuralgrid',{
 name:'神经激活阵列', pack:'ext_tech', group:'AI与科技专题', horizOnly:false,
 use:'讲 MoE 混合专家或算力调度：“从 64 个模块里每次只唤醒最关键的几个”',
 avoid:'纯商业占比还是用 chipfill 更直白',
 params:'title, brow, cols(默认8), rows(默认4), active([索引]), caption',
 help:{cols:'列数',rows:'行数',active:'亮起的格子索引数组',caption:'底部结论'},
 demo:{brow:'MoE 稀疏架构',title:'每次回答问题，只唤醒 32 个专家里的 4 个',cols:8,rows:4,active:[3,10,19,26],caption:'推理算力成本直接打掉 80%'}
},(p,c,B)=>{
 const cols=Number(p.cols??8), rows=Number(p.rows??4), act=new Set(p.active??[2,9,18,25]);
 return t=>{
  const u=prog(t,c.t0+.15,.6), cw=B.V?92:118, ch=B.V?92:100, gap=16;
  const gw=cols*(cw+gap)-gap, gh=rows*(ch+gap)-gap;
  let cells='';
  for(let i=0;i<cols*rows;i++){
   const on=act.has(i)&&u>.35;
   cells+=`<div style="width:${cw}px;height:${ch}px;border-radius:10px;background:${on?'rgba(223,180,95,.88)':'rgba(255,255,255,.06)'};border:1px solid ${on?'#fff':'rgba(255,255,255,.12)'};box-shadow:${on?'0 0 24px rgba(223,180,95,.65)':'none'};display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;color:${on?'#111':'#475569'}" class="ke-mono">${on?'ON':String(i+1).padStart(2,'0')}</div>`;
  }
  return `<div style="position:absolute;left:${f1(B.cx-gw/2)}px;top:${f1(B.cy-gh/2-26)}px;width:${gw}px;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${gap}px">${cells}</div>
   ${p.caption?`<div style="position:absolute;left:0;right:0;top:${f1(B.cy+gh/2+24)}px;text-align:center;font-size:32px;color:#f4df9e;font-weight:700">${esc(p.caption)}</div>`:''}`;
 };
});

// 4. ghosttype 巨字衬底
reg('ghosttype',{
 name:'巨字衬底焦点卡', pack:'ext_tech', group:'AI与科技专题', horizOnly:false, noHead:true,
 use:'把一个巨型英文/中文关键词低透明铺在背后，前景压一张极简核心结论卡',
 avoid:'衬底词别超 10 个字母，保持极简构图',
 params:'ghost, brow, headline, sub',
 help:{ghost:'背景巨字',headline:'前景主句',sub:'副句'},
 demo:{ghost:'MOAT',brow:'护城河本质',headline:'硬件可以抄参数，但十年软件生态抄不走',sub:'CUDA 开发者工具链才是真正的利润锁定器'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5), w=Math.min(B.w,1120);
  return `<div class="ke-num" style="position:absolute;left:0;right:0;top:${f1(B.cy-(B.V?220:240))}px;text-align:center;font-size:${B.V?280:440}px;color:rgba(223,180,95,.1);letter-spacing:.08em;user-select:none">${esc(p.ghost??'CORE')}</div>
   <div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-140)}px;width:${f1(w)}px;padding:${B.V?38:48}px;text-align:center;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
    ${p.brow?`<div class="ke-mono" style="font-size:21px;color:#dfb45f;letter-spacing:.18em;margin-bottom:14px">${esc(p.brow)}</div>`:''}
    <div style="font-size:${B.V?42:54}px;font-weight:900;color:#fff;line-height:1.32">${esc(p.headline)}</div>
    ${p.sub?`<div style="font-size:25px;color:#cbd5e1;margin-top:16px">${esc(p.sub)}</div>`:''}</div>`;
 };
});

// 5. explodeview 硬件爆炸分层
reg('explodeview',{
 name:'硬件爆炸分层', pack:'ext_tech', group:'AI与科技专题', horizOnly:false,
 use:'把一颗芯片、一台手机或一款产品倒成斜视角，一层层竖向拉开并标注每层成本/作用',
 avoid:'超过 4 层高度放不下',
 params:'title, brow, layers([{name, cost, color}])',
 help:{layers:'从顶到底的拆分层 [{name, cost?, color?}]'},
 demo:{brow:'BOM 拆解',title:'拆开一颗顶级 AI 芯片，最贵的是封装与显存',layers:[
  {name:'HBM 高带宽显存堆叠',cost:'占比 44%',color:'#dfb45f'},
  {name:'CoWoS 先进封装中介层',cost:'占比 26%',color:'#4e88db'},
  {name:'3nm 逻辑计算裸片',cost:'占比 22%',color:'#4fb87d'},
  {name:'底层载板与散热盖',cost:'占比 8%',color:'#7d8aa0'}
 ]}
},(p,c,B)=>{
 const ls=p.layers??[];
 return t=>{
  const u=prog(t,c.t0+.15,.65), n=Math.max(2,ls.length), spread=lerp(36,B.V?135:118,u);
  const startY=B.cy-((n-1)*spread)/2;
  return ls.map((ly,i)=>{
   const y=startY+i*spread, clr=colorOf(ly.color,i), pw=B.V?380:460;
   const px=B.V?(B.x0+40):(B.cx-360);
   return `<div style="position:absolute;left:${f1(px)}px;top:${f1(y-44)}px;width:${pw}px;height:88px;background:linear-gradient(135deg,${clr}cc,${clr}55);border:2px solid ${clr};border-radius:14px;transform:perspective(900px) rotateX(56deg) rotateZ(-14deg);box-shadow:0 18px 34px rgba(0,0,0,.55);z-index:${20-i}"></div>
    <div style="position:absolute;left:${f1(px+pw+(B.V?16:64))}px;top:${f1(y-30)}px;opacity:${f3(u)};z-index:25">
     <div style="font-size:${B.V?24:28}px;font-weight:800;color:#fff">${esc(ly.name)}</div>
     ${ly.cost?`<div class="ke-mono" style="font-size:21px;color:${clr};margin-top:4px;font-weight:700">${esc(ly.cost)}</div>`:''}</div>`;
  }).join('');
 };
});

// 6. brandreveal 品牌标志揭示
reg('brandreveal',{
 name:'品牌标志揭示', pack:'ext_tech', group:'AI与科技专题', horizOnly:false, noHead:true,
 use:'片头或重点公司出场：品牌徽标先居中亮相，再优雅左移滑出品牌全称与一句定位',
 avoid:'不要塞多个无关 logo',
 params:'mark, name, sub, color',
 help:{mark:'单字/缩写徽标',name:'品牌全称',sub:'定位语'},
 demo:{mark:'NV',name:'NVIDIA CORP',sub:'从游戏显卡到全球算力基础设施霸主',color:'#4fb87d'}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.4), u2=prog(t,c.t0+.5,.45), clr=colorOf(p.color,0);
  const shift=B.V?0:lerp(0,-280,u2);
  return `<div style="position:absolute;left:0;right:0;top:${f1(B.cy-(B.V?180:80))}px;display:flex;flex-direction:${B.V?'column':'row'};align-items:center;justify-content:center;gap:36px">
   <div style="width:156px;height:156px;border-radius:28px;background:linear-gradient(135deg,${clr},${clr}88);display:flex;align-items:center;justify-content:center;font-family:Num,Impact,sans-serif;font-size:84px;color:#0b0e14;font-weight:900;box-shadow:0 22px 54px ${clr}44;transform:translateX(${f1(shift*0)}px) scale(${f3(.8+.2*u1)});opacity:${f3(u1)}">${esc(p.mark??'W')}</div>
   <div style="text-align:${B.V?'center':'left'};opacity:${f3(u2)};transform:translateX(${f1((1-u2)*32)}px)">
    <div class="ke-num" style="font-size:${B.V?76:104}px;color:#fff;letter-spacing:.05em">${esc(p.name??'BRAND')}</div>
    <div style="font-size:${B.V?26:30}px;color:#f4df9e;margin-top:8px;font-weight:600">${esc(p.sub??'')}</div></div></div>`;
 };
});

// 7. rewindframe 纪实倒带回放框
reg('rewindframe',{
 name:'纪实倒带回放', pack:'ext_tech', group:'AI与科技专题', horizOnly:false, noHead:true,
 use:'“等等，把画面倒回去看一眼”：克制扫描线 + REW 回放标识 + 回溯时间码',
 avoid:'不要加刺眼彩噪，保持干净纪录片回放质感',
 params:'img, dateLabel, caption',
 help:{img:'回放画面',dateLabel:'回溯到的年份/日期',caption:'提醒观众看什么'},
 demo:{img:PH+'stage.jpg',dateLabel:'◄◄ REW · 2024-03',caption:'两年前的同一场发布会，他当时是这么承诺的'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.4), scan=(t*90)%8;
  return `<div style="position:absolute;inset:0"><img src="${p.img??PH+'stage.jpg'}" class="ke-img" style="filter:saturate(.35) contrast(1.08) brightness(.75)"></div>
   <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0px,rgba(0,0,0,.22) 2px,transparent 2px,transparent 6px);background-position:0 ${f1(scan)}px"></div>
   <div style="position:absolute;left:${B.x0}px;top:${B.V?130:70}px;display:inline-flex;align-items:center;gap:14px;background:rgba(12,15,21,.88);border:2px solid #dfb45f;padding:10px 24px;border-radius:8px" class="ke-mono">
    <span style="font-size:28px;color:#dfb45f;font-weight:800">${esc(p.dateLabel??'◄◄ REW')}</span></div>
   ${p.caption?`<div class="ke-card hl" style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;bottom:${B.V?410:96}px;padding:24px 34px;font-size:${B.V?32:38}px;font-weight:800;color:#fff;opacity:${f3(u)}">${esc(p.caption)}</div>`:''}`;
 };
});

// 8. tilt3d 3D 空间倾斜展示板
reg('tilt3d',{
 name:'3D 空间倾斜板', pack:'ext_tech', group:'AI与科技专题', horizOnly:false,
 use:'展示产品界面、报告封面或关键截图：作为一块实体板在三维空间优雅推近并缓缓转正',
 avoid:'图片文字极小时请先放大裁切再展示',
 params:'title, brow, img, badge',
 help:{img:'展示图',badge:'角标'},
 demo:{brow:'界面纵览',title:'新一代控制面板把所有算力成本摊在了明面上',img:PH+'app.jpg',badge:'LIVE DASHBOARD'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.65), rx=lerp(18,4,u), ry=lerp(-22,-4,u), sc=lerp(.88,1,u);
  const w=B.V?B.w-40:1180, h=B.V?640:B.h-50;
  return `<div class="ke-win" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${f1(h)}px;transform:perspective(1500px) rotateX(${f2(rx)}deg) rotateY(${f2(ry)}deg) scale(${f3(sc)});box-shadow:0 36px 90px rgba(0,0,0,.7)">
   <img src="${p.img??PH+'app.jpg'}" class="ke-img">
   ${p.badge?`<span class="ke-pill" style="position:absolute;left:22px;top:22px;background:rgba(12,15,21,.92)">${esc(p.badge)}</span>`:''}</div>`;
 };
});

// 9. pipelineerr 流程断点报错（横屏专属）
reg('pipelineerr',{
 name:'流程断点报错', pack:'ext_tech', group:'AI与科技专题', horizOnly:true, vertAlt:'taskrun',
 use:'多节点流程顺畅运行到某一环突然变红报错并弹出醒目告警条',
 avoid:'仅限横屏 16:9！',
 params:'title, brow, nodes([节点]), failIndex(从0起), errorMsg',
 help:{nodes:'节点数组',failIndex:'报错节点索引',errorMsg:'下方报错条文字'},
 demo:{brow:'系统瓶颈',title:'整条推理管线跑得飞快，却卡死在显存带宽',nodes:['提示词输入','词元切分','权重加载','KV 缓存读取','结果输出'],failIndex:3,errorMsg:'BOTTLENECK: 显存带宽饱和，延迟飙升 4.8x'}
},(p,c,B)=>{
 const ns=p.nodes??[], fi=Math.min(ns.length-1,Number(p.failIndex??2));
 return t=>{
  const uErr=prog(t,c.t0+.45,.4), n=Math.max(2,ns.length), nw=240, span=(B.w-nw)/(n-1), cy=B.cy-40;
  let svg='', html='';
  ns.forEach((nd,i)=>{
   const x=B.x0+i*span, isErr=i===fi, after=i>fi;
   if(i>0)svg+=`<line x1="${f1(B.x0+(i-1)*span+nw)}" y1="${cy}" x2="${f1(x)}" y2="${cy}" stroke="${i<=fi?'#4fb87d':'rgba(255,255,255,.18)'}" stroke-width="5"/>`;
   html+=`<div class="ke-card ${isErr?'red':(after?'':'green')}" style="position:absolute;left:${f1(x)}px;top:${f1(cy-52)}px;width:${nw}px;height:104px;display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:700;color:${isErr?'#ff9b98':(after?'#64748b':'#fff')}">${esc(nd)}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}
   <div class="ke-card red ke-mono" style="position:absolute;left:${B.cx-520}px;top:${cy+116}px;width:1040px;padding:22px 32px;text-align:center;font-size:26px;font-weight:700;color:#ff9b98;opacity:${f3(uErr)}">▲ ${esc(p.errorMsg??'流程中断')}</div>`;
 };
});

// 10. cardfloor 生态立牌地面阵（横屏专属）
reg('cardfloor',{
 name:'生态立牌地面阵', pack:'ext_tech', group:'AI与科技专题', horizOnly:true, vertAlt:'v-brand',
 use:'透视网格舞台上立起 4–6 块生态/合作方立牌，演“全行业都在接入同一套生态”',
 avoid:'仅限横屏 16:9！建议 4–6 块牌',
 params:'title, brow, items([{name, sub, hl}])',
 help:{items:'[{name, sub?, hl?}]'},
 demo:{brow:'生态版图',title:'六大主流框架已经全部原生适配同一套底座',items:[
  {name:'PyTorch',sub:'训练主力',hl:true},{name:'vLLM',sub:'推理引擎'},{name:'TensorRT',sub:'底层加速'},{name:'Triton',sub:'算子编译'},{name:'Ray',sub:'集群调度'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.1,c.t1);
 return t=>{
  const n=Math.max(2,items.length), cw=Math.min(280,(B.w-(n-1)*24)/n), tot=n*cw+(n-1)*24, sx=B.cx-tot/2;
  const floor=`<div style="position:absolute;left:100px;right:100px;top:${B.cy+80}px;height:260px;background:repeating-linear-gradient(90deg,rgba(223,180,95,.12) 0 1px,transparent 1px 80px),repeating-linear-gradient(0deg,rgba(223,180,95,.12) 0 1px,transparent 1px 52px);transform:perspective(700px) rotateX(68deg);border-top:2px solid rgba(223,180,95,.35)"></div>`;
  const cards=items.map((it,i)=>{
   const u=prog(t,ts[i],.42), x=sx+i*(cw+24);
   return `<div class="ke-card ${it.hl?'hl':''}" style="position:absolute;left:${f1(x)}px;top:${f1(B.cy-110)}px;width:${f1(cw)}px;height:220px;padding:24px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;transform-origin:50% 100%;transform:perspective(1000px) rotateX(${f1((1-u)*75)}deg);opacity:${f3(u)}">
    <div style="font-size:32px;font-weight:900;color:${it.hl?'#f4df9e':'#fff'}">${esc(it.name)}</div>
    <div style="font-size:21px;color:#98a4b8;margin-top:10px">${esc(it.sub??'')}</div></div>`;
  }).join('');
  return floor+cards;
 };
});

// 11. cardwallfly 卡片墙纵深飞行（横屏专属）
reg('cardwallfly',{
 name:'卡片墙纵深飞行', pack:'ext_tech', group:'AI与科技专题', horizOnly:true, vertAlt:'vp-newspile',
 use:'演“生态规模庞大 / 案例成百上千”：多排卡片倾斜纵深铺开，镜头贴着向前滑过',
 avoid:'仅限横屏 16:9！',
 params:'title, brow, cards([名称]), centerBadge',
 help:{cards:'铺满墙的卡片名数组',centerBadge:'中央突出标语'},
 demo:{brow:'规模压制',title:'超过两百家软硬件厂商被绑在同一条船上',cards:['云平台 A','芯片厂 B','机柜厂 C','液冷厂 D','光模块 E','电厂 F','模型厂 G','应用厂 H','数据商 I','封装厂 J','存储厂 K','网络厂 L'],centerBadge:'200+ 生态伙伴'}
},(p,c,B)=>{
 const cs=p.cards??[];
 return t=>{
  const u=C((t-c.t0)/Math.max(1,c.t1-c.t0)), zShift=lerp(-40,60,u);
  const tiles=cs.map((s,i)=>`<div class="ke-card" style="height:120px;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;color:#cbd5e1">${esc(s)}</div>`).join('');
  return `<div style="position:absolute;left:120px;right:120px;top:${B.y0+30}px;display:grid;grid-template-columns:repeat(4,1fr);gap:22px;transform:perspective(1100px) rotateX(26deg) translateY(${f1(zShift)}px);opacity:.78">${tiles}</div>
   ${p.centerBadge?`<div class="ke-card hl" style="position:absolute;left:${B.cx-300}px;top:${B.cy-60}px;width:600px;padding:28px;text-align:center;font-size:48px;font-weight:900;color:#f4df9e;z-index:20">${esc(p.centerBadge)}</div>`:''}`;
 };
});

// 12. codediff 代码改动对比（横屏专属）
reg('codediff',{
 name:'代码改动对比', pack:'ext_tech', group:'AI与科技专题', horizOnly:true, vertAlt:'strikereplace',
 use:'讲开源更新、算法改写或协议变更：删掉的行红底划掉，新增的行绿底高亮',
 avoid:'仅限横屏 16:9！单屏别超 8 行代码',
 params:'title, brow, file, lines([{kind:"ctx"|"del"|"add", text}])',
 help:{file:'文件名',lines:'[{kind:"ctx"|"del"|"add", text}]'},
 demo:{brow:'核心改写',title:'仅仅改了三行调度逻辑，推理吞吐翻了一倍',file:'engine/scheduler.py',lines:[
  {kind:'ctx',text:'def schedule_batch(requests, max_tokens):'},
  {kind:'del',text:'-    return run_static_batch(requests, pad_to_max=True)'},
  {kind:'add',text:'+    return run_continuous_batch(requests, kv_paged=True)'},
  {kind:'add',text:'+    # 动态回收空闲显存块，吞吐实测 +112%'}
 ]}
},(p,c,B)=>{
 const lines=p.lines??[], ts=stepTimes(c,lines,c.t0+.1,c.t1);
 return t=>{
  const w=1460, x=B.cx-w/2, y=B.y0+24;
  const rows=lines.map((ln,i)=>{
   const u=prog(t,ts[i],.35);
   const bg=ln.kind==='del'?'rgba(217,83,79,.22)':(ln.kind==='add'?'rgba(79,184,125,.2)':'transparent');
   const clr=ln.kind==='del'?'#ff9b98':(ln.kind==='add'?'#8ce3b1':'#cbd5e1');
   return `<div style="padding:12px 24px;background:${bg};color:${clr};border-left:4px solid ${ln.kind==='ctx'?'transparent':clr};opacity:${f3(u)};margin-bottom:6px;border-radius:6px">${esc(ln.text)}</div>`;
  }).join('');
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;background:#0a0d13">
   <div class="ke-win-bar"><i class="ke-dot r"></i><i class="ke-dot y"></i><i class="ke-dot g"></i><div class="ke-url">${esc(p.file??'diff.py')}</div></div>
   <div class="ke-mono" style="padding:28px;font-size:26px;line-height:1.5">${rows}</div></div>`;
 };
});
})();

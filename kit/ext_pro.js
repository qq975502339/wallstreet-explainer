// kit/ext_pro.js —— 第 6 期：20 个高定创意图解（16 个横竖屏通用 + 4 个横屏专属）
// 灵感借鉴 49.gx.cn/atlas.html 公开小样思路，完全统一为华尔街深石墨+暖金+酒红画风独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,fmtVal,lerp,C,E,f1,f2,f3,PAL}=X;
const PH='assets/kit/ph/';

// 1. signallock 信号锁定（冷开场）
reg('signallock',{
 name:'信号锁定', pack:'ext_pro', group:'高定创意图解', horizOnly:false, noHead:true,
 use:'冷开场：节点沿中轴依次点亮，锁定目标的一刻中央红/金双环定住，悬念拉满',
 avoid:'只用在全片开头 2–3 秒或大悬念切入点，不要放在片中平铺段',
 params:'nodes([节点]), targetIndex, statusFrom, statusTo, headline',
 help:{nodes:'扫描节点数组',targetIndex:'锁定节点索引',statusFrom:'搜索态小字',statusTo:'锁定态小字',headline:'锁定后主词'},
 demo:{nodes:['东京','伦敦','纽约','硅谷','苏黎世'],targetIndex:2,statusFrom:'SEARCHING SIGNAL...',statusTo:'SIGNAL LOCKED · 纽约',headline:'异常资金流向已锁定'}
},(p,c,B)=>{
 const ns=p.nodes??['A','B','C','D','E'], ti=Math.min(ns.length-1,Number(p.targetIndex??Math.floor(ns.length/2)));
 return t=>{
  const u=prog(t,c.t0+.1,.65), locked=t>=c.t0+.85, uL=prog(t,c.t0+.85,.35);
  const x0=B.x0+40, x1=B.x1-40, cy=B.cy-20, n=Math.max(2,ns.length);
  let svg=`<line x1="${x0}" y1="${cy}" x2="${x1}" y2="${cy}" stroke="rgba(255,255,255,.18)" stroke-width="2"/>`;
  let html='';
  ns.forEach((nd,i)=>{
   const x=lerp(x0,x1,i/(n-1)), hit=i===ti&&locked, lit=u>=(i/n);
   if(hit){
    svg+=`<circle cx="${f1(x)}" cy="${cy}" r="${f1(34+16*uL)}" fill="none" stroke="#d9534f" stroke-width="4" opacity="${f3(uL)}"/>`
     +`<circle cx="${f1(x)}" cy="${cy}" r="18" fill="none" stroke="#dfb45f" stroke-width="3"/>`;
   }
   svg+=`<circle cx="${f1(x)}" cy="${cy}" r="${hit?9:6}" fill="${hit?'#d9534f':(lit?'#dfb45f':'#475569')}"/>`;
   html+=`<div class="ke-mono" style="position:absolute;left:${f1(x-65)}px;top:${cy+26}px;width:130px;text-align:center;font-size:${B.V?20:22}px;color:${hit?'#f4df9e':'#94a3b8'};font-weight:${hit?700:500}">${esc(nd)}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}
   <div class="ke-mono" style="position:absolute;left:0;right:0;top:${cy-150}px;text-align:center;font-size:24px;letter-spacing:.2em;color:${locked?'#ff8f8c':'#dfb45f'}">${esc(locked?(p.statusTo??'SIGNAL LOCKED'):(p.statusFrom??'SEARCHING...'))}</div>
   ${p.headline?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${cy+115}px;text-align:center;font-size:${B.V?42:56}px;font-weight:900;color:#fff;opacity:${f3(uL)}">${esc(p.headline)}</div>`:''}`;
 };
});

// 2. shutterstamp 卷帘盖章
reg('shutterstamp',{
 name:'卷帘盖章', pack:'ext_pro', group:'高定创意图解', horizOnly:false, noHead:true,
 use:'演“大门彻底关上 / 交易泡汤 / 窗口终结”：两扇深金属卷帘合拢瞬间啪地盖大章',
 avoid:'全片最多用一次，留给最有重量的“关门”时刻',
 params:'stamp, sub, danger',
 help:{stamp:'印章大字(2-5字)',sub:'下方短句',danger:'true 为酒红印章'},
 demo:{stamp:'窗口关闭',sub:'最后一道低利率融资通道正式终结',danger:true}
},(p,c,B)=>{
 return t=>{
  const uDoor=prog(t,c.t0+.05,.45), uStamp=prog(t,c.t0+.55,.3), clr=p.danger!==false?'#d9534f':'#dfb45f';
  const half=B.W/2, slide=half*(1-uDoor);
  return `<div style="position:absolute;left:${f1(-slide)}px;top:0;width:${half}px;height:${B.H}px;background:repeating-linear-gradient(180deg,#171b24 0 38px,#10131a 38px 42px);border-right:4px solid rgba(223,180,95,.45)"></div>
   <div style="position:absolute;right:${f1(-slide)}px;top:0;width:${half}px;height:${B.H}px;background:repeating-linear-gradient(180deg,#171b24 0 38px,#10131a 38px 42px);border-left:4px solid rgba(223,180,95,.45)"></div>
   <div style="position:absolute;left:50%;top:${f1(B.cy-20)}px;transform:translate(-50%,-50%) rotate(-7deg) scale(${f3(1.5-.5*uStamp)});opacity:${f3(uStamp)};border:8px solid ${clr};color:${clr};background:rgba(12,15,21,.9);padding:20px 54px;border-radius:14px;font-size:${B.V?76:108}px;font-weight:900;letter-spacing:.12em;white-space:nowrap;box-shadow:0 26px 70px rgba(0,0,0,.75)">${esc(p.stamp??'已终结')}</div>
   ${p.sub?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy+130)}px;text-align:center;font-size:${B.V?28:34}px;color:#e2e8f0;font-weight:700;opacity:${f3(uStamp)}">${esc(p.sub)}</div>`:''}`;
 };
});

// 3. centerdoor 中缝开门
reg('centerdoor',{
 name:'中缝开门', pack:'ext_pro', group:'高定创意图解', horizOnly:false, noHead:true,
 use:'演“两方夹缝里冒出的新物种 / 拉开表象看到真相”：左右大词推开，中央暗门展开条目',
 avoid:'门里别超过 4 行字',
 params:'leftWord, rightWord, brow, lines([行])',
 help:{leftWord:'左半大词',rightWord:'右半大词',lines:'中缝里亮出的条目数组'},
 demo:{leftWord:'传统',rightWord:'巨头',brow:'夹缝破局',lines:['不买昂贵闭源模型','直接用开源小模型微调','成本打掉 90% 照样跑通']}
},(p,c,B)=>{
 const ls=p.lines??[], ts=stepTimes(c,ls,c.t0+.45,c.t1);
 return t=>{
  const u=prog(t,c.t0+.1,.5), openW=(B.V?B.w-40:980)*u;
  const rows=ls.map((s,i)=>`<div style="font-size:${B.V?30:38}px;font-weight:800;color:${i===ls.length-1?'#f4df9e':'#fff'};margin:18px 0;opacity:${f3(prog(t,ts[i],.35))}">${esc(s)}</div>`).join('');
  return `<div style="position:absolute;left:${f1(B.cx-openW/2-240)}px;top:${f1(B.cy-44)}px;width:220px;text-align:right;font-size:${B.V?54:78}px;font-weight:900;color:rgba(255,255,255,.32)">${esc(p.leftWord??'旧')}</div>
   <div style="position:absolute;left:${f1(B.cx+openW/2+20)}px;top:${f1(B.cy-44)}px;width:220px;text-align:left;font-size:${B.V?54:78}px;font-weight:900;color:rgba(255,255,255,.32)">${esc(p.rightWord??'新')}</div>
   <div class="ke-card hl" style="position:absolute;left:${f1(B.cx-openW/2)}px;top:${f1(B.cy-210)}px;width:${f1(Math.max(4,openW))}px;height:420px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:30px;text-align:center">
    ${p.brow?`<div class="ke-mono" style="font-size:20px;color:#dfb45f;letter-spacing:.2em;margin-bottom:14px">${esc(p.brow)}</div>`:''}${rows}</div>`;
 };
});

// 4. radarlist 雷达观察清单
reg('radarlist',{
 name:'雷达观察清单', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'片尾“接下来盯什么”：暖金雷达匀速扫描，旁侧依次亮出 3–4 条关键观察哨指标',
 avoid:'观察项超过 4 条会太长',
 params:'title, brow, items([{no, text, sub}])',
 help:{items:'[{no, text, sub?}] 观察指标'},
 demo:{brow:'接下来盯什么',title:'未来两个季度，只看这三盏信号灯',items:[
  {no:'01',text:'四大云厂下季 CapEx 指引',sub:'看资本开支是否首次放缓'},
  {no:'02',text:'自研芯片实际部署占比',sub:'决定外部采购议价权'},
  {no:'03',text:'北美电网并网审批进度',sub:'直接卡住明年交付上限'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.15,c.t1);
 return t=>{
  const ang=((t-c.t0)*95)%360, rad=ang*Math.PI/180;
  const R=B.V?175:230, rcx=B.V?B.cx:(B.x1-R-60), rcy=B.V?(B.y0+R+10):B.cy;
  const sx=rcx+Math.cos(rad)*R, sy=rcy+Math.sin(rad)*R;
  const svg=`<circle cx="${f1(rcx)}" cy="${f1(rcy)}" r="${R}" fill="rgba(223,180,95,.05)" stroke="rgba(223,180,95,.45)" stroke-width="2.5"/>`
   +`<circle cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(R*.66)}" fill="none" stroke="rgba(223,180,95,.25)" stroke-width="1.5"/>`
   +`<circle cx="${f1(rcx)}" cy="${f1(rcy)}" r="${f1(R*.33)}" fill="none" stroke="rgba(223,180,95,.2)" stroke-width="1.5"/>`
   +`<line x1="${f1(rcx-R)}" y1="${f1(rcy)}" x2="${f1(rcx+R)}" y2="${f1(rcy)}" stroke="rgba(255,255,255,.12)"/>`
   +`<line x1="${f1(rcx)}" y1="${f1(rcy-R)}" x2="${f1(rcx)}" y2="${f1(rcy+R)}" stroke="rgba(255,255,255,.12)"/>`
   +`<line x1="${f1(rcx)}" y1="${f1(rcy)}" x2="${f1(sx)}" y2="${f1(sy)}" stroke="#dfb45f" stroke-width="4" stroke-linecap="round"/>`
   +`<circle cx="${f1(rcx+R*.45)}" cy="${f1(rcy-R*.32)}" r="7" fill="#d9534f"/>`
   +`<circle cx="${f1(rcx-R*.38)}" cy="${f1(rcy+R*.44)}" r="7" fill="#4fb87d"/>`;
  const listStyle=B.V
   ?`left:${B.x0}px;top:${f1(rcy+R+34)}px;width:${B.w}px`
   :`left:${B.x0}px;top:${B.y0+30}px;width:${f1(rcx-R-B.x0-56)}px`;
  const rows=items.map((it,i)=>{
   const u=prog(t,ts[i],.4);
   return `<div class="ke-card ${i===0?'hl':''}" style="padding:20px 26px;margin-bottom:18px;display:flex;gap:18px;align-items:center;opacity:${f3(u)};transform:translateX(${f1((1-u)*-24)}px)">
    <span class="ke-num" style="font-size:44px;color:#dfb45f">${esc(it.no??String(i+1).padStart(2,'0'))}</span>
    <div><div style="font-size:${B.V?26:28}px;font-weight:800;color:#fff">${esc(it.text)}</div>
     ${it.sub?`<div style="font-size:20px;color:#98a4b8;margin-top:4px">${esc(it.sub)}</div>`:''}</div></div>`;
  }).join('');
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg><div style="position:absolute;${listStyle}">${rows}</div>`;
 };
});

// 5. casefiles 案卷堆
reg('casefiles',{
 name:'调查案卷堆', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'几件悬而未决的监管调查、诉讼或隐患：卷宗卡一张张滑入，右侧盖当前状态章',
 avoid:'超过 4 份太挤；调查中绝不能写成已定罪结论',
 params:'title, brow, cases([{code, name, status, kind}])',
 help:{cases:'[{code, name, status, kind:"red"|"gold"|"green"}]'},
 demo:{brow:'悬而未决',title:'三份监管卷宗同时压顶，没有一份画上句号',cases:[
  {code:'CASE #01',name:'欧盟数字市场反垄断审查',status:'调查中',kind:'red'},
  {code:'CASE #02',name:'北美算力绑售协议质询',status:'待裁决',kind:'gold'},
  {code:'CASE #03',name:'出口许可证豁免复核',status:'待续期',kind:'gold'}
 ]}
},(p,c,B)=>{
 const cs=p.cases??[], ts=stepTimes(c,cs,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1160), x=B.cx-w/2;
  const rows=cs.map((cs1,i)=>{
   const u=prog(t,ts[i],.42), clr=cs1.kind==='red'?'#d9534f':(cs1.kind==='green'?'#4fb87d':'#dfb45f');
   return `<div class="ke-card" style="padding:26px 32px;margin-bottom:20px;border-left:6px solid ${clr};display:flex;align-items:center;justify-content:space-between;gap:20px;opacity:${f3(u)};transform:translateX(${f1((1-u)*-36)}px)">
    <div><div class="ke-mono" style="font-size:19px;color:#98a4b8">${esc(cs1.code??'FILE')}</div>
     <div style="font-size:${B.V?28:32}px;font-weight:800;color:#fff;margin-top:6px">${esc(cs1.name)}</div></div>
    <span style="border:3px solid ${clr};color:${clr};padding:6px 18px;border-radius:8px;font-size:24px;font-weight:900;transform:rotate(-5deg);white-space:nowrap">${esc(cs1.status)}</span></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+36}px;width:${f1(w)}px">${rows}</div>`;
 };
});

// 6. singlepoint 单点故障
reg('singlepoint',{
 name:'单点故障命门', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“整条产业链全押在这一个不可替代的节点上”：链条中唯独一颗放大变红空心环',
 avoid:'其实有多家替代备份时别夸大成单点故障',
 params:'title, brow, nodes([节点]), weakIndex, warnText',
 help:{nodes:'节点数组',weakIndex:'命门节点索引(从0起)',warnText:'告警短语'},
 demo:{brow:'脆弱命门',title:'全行业万亿产能，全挂在这一台设备上',nodes:['芯片设计','EDA 软件','极紫外光刻机','晶圆封装','云端交付'],weakIndex:2,warnText:'全球唯一供应商 · 无替代备份'}
},(p,c,B)=>{
 const ns=p.nodes??[], wi=Math.min(ns.length-1,Number(p.weakIndex??2));
 return t=>{
  const u=prog(t,c.t0+.25,.5), n=Math.max(3,ns.length);
  let svg='', html='';
  if(B.V){
   const cx=B.cx, y0=B.y0+60, y1=B.y1-140;
   svg=`<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y1}" stroke="rgba(255,255,255,.24)" stroke-width="4"/>`;
   ns.forEach((nd,i)=>{
    const y=lerp(y0,y1,i/(n-1)), w=i===wi;
    svg+=`<circle cx="${cx}" cy="${f1(y)}" r="${w?f1(22+14*u):10}" fill="${w?'#0f1115':'#dfb45f'}" stroke="${w?'#d9534f':'#dfb45f'}" stroke-width="${w?7:2}"/>`;
    html+=`<div style="position:absolute;left:${cx+54}px;top:${f1(y-22)}px;font-size:${w?32:26}px;font-weight:${w?900:600};color:${w?'#ff8f8c':'#cbd5e1'}">${esc(nd)}</div>`;
   });
  }else{
   const x0=B.x0+80, x1=B.x1-80, cy=B.cy-30;
   svg=`<line x1="${x0}" y1="${cy}" x2="${x1}" y2="${cy}" stroke="rgba(255,255,255,.24)" stroke-width="5"/>`;
   ns.forEach((nd,i)=>{
    const x=lerp(x0,x1,i/(n-1)), w=i===wi;
    svg+=`<circle cx="${f1(x)}" cy="${cy}" r="${w?f1(28+18*u):12}" fill="${w?'#0f1115':'#dfb45f'}" stroke="${w?'#d9534f':'#dfb45f'}" stroke-width="${w?8:2}"/>`;
    html+=`<div style="position:absolute;left:${f1(x-130)}px;top:${cy+(w?66:34)}px;width:260px;text-align:center;font-size:${w?30:24}px;font-weight:${w?900:600};color:${w?'#ff8f8c':'#cbd5e1'}">${esc(nd)}</div>`;
   });
  }
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}
   ${p.warnText?`<div style="position:absolute;left:0;right:0;bottom:${B.V?390:60}px;text-align:center"><span class="ke-pill red" style="font-size:26px;padding:10px 26px;opacity:${f3(u)}">▲ ${esc(p.warnText)}</span></div>`:''}`;
 };
});

// 7. verdictrows 结论行 ✓ vs ?
reg('verdictrows',{
 name:'结论行 (✓ vs ?)', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'把复杂局势拆成 3–4 行，一眼分清哪几件事已有定论（✓），哪几件仍是悬念（?）',
 avoid:'超过 4 行太密',
 params:'title, brow, rows([{text, state:"ok"|"no"|"q", note}])',
 help:{rows:'[{text, state:"ok"|"no"|"q", note?}]'},
 demo:{brow:'阶段盘点',title:'哪些已经实锤，哪些还是未知数',rows:[
  {text:'今年硬件订单已全部排满',state:'ok',note:'财报已确认'},
  {text:'短期毛利率继续维持高位',state:'ok',note:'指引已给出'},
  {text:'下游企业应用能否赚回电费',state:'q',note:'仍无答案'},
  {text:'三年后资本开支会否腰斩',state:'q',note:'最大分歧点'}
 ]}
},(p,c,B)=>{
 const rows=p.rows??[], ts=stepTimes(c,rows,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1180), x=B.cx-w/2;
  const html=rows.map((r,i)=>{
   const u=prog(t,ts[i],.4);
   const ic=r.state==='ok'?'✓':(r.state==='no'?'✕':'?');
   const clr=r.state==='ok'?'#4fb87d':(r.state==='no'?'#d9534f':'#dfb45f');
   return `<div class="ke-card" style="padding:22px 30px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:18px;opacity:${f3(u)};transform:translateY(${f1((1-u)*20)}px)">
    <div style="display:flex;align-items:center;gap:20px">
     <span style="flex:0 0 46px;height:46px;border-radius:12px;background:${clr}22;border:2px solid ${clr};color:${clr};display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900">${ic}</span>
     <span style="font-size:${B.V?27:31}px;font-weight:700;color:#fff">${esc(r.text)}</span>
    </div>
    ${r.note?`<span class="ke-mono" style="font-size:21px;color:${clr};white-space:nowrap">${esc(r.note)}</span>`:''}</div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+28}px;width:${f1(w)}px">${html}</div>`;
 };
});

// 8. promptinput 口令输入框
reg('promptinput',{
 name:'评论口令输入框', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'片尾互动引导：粗框评论输入栏逐字打出关键词，提示观众在评论区留言领取/讨论',
 avoid:'口令词别超过 6 个字',
 params:'title, brow, keyword, hint',
 help:{keyword:'打出的关键词',hint:'下方引导语'},
 demo:{brow:'评论区互动',title:'想看完整财报拆解表？',keyword:'算力账本',hint:'在评论区打出这四个字，我们下期接着拆'}
},(p,c,B)=>{
 const kw=String(p.keyword??'关键词');
 return t=>{
  const u=prog(t,c.t0+.15,.55), shown=kw.slice(0,Math.ceil(kw.length*u));
  const w=Math.min(B.w,880), blink=Math.floor(t*3)%2===0;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-90)}px;width:${f1(w)}px;padding:30px 42px;display:flex;align-items:center;justify-content:space-between;gap:20px">
    <div style="font-size:${B.V?54:68}px;font-weight:900;color:#f4df9e;letter-spacing:.08em">${esc(shown)}<i style="display:inline-block;width:5px;height:${B.V?52:64}px;background:#dfb45f;vertical-align:middle;margin-left:6px;opacity:${blink?1:.2}"></i></div>
    <span style="background:#dfb45f;color:#111;padding:14px 28px;border-radius:12px;font-size:26px;font-weight:900;white-space:nowrap">发送</span></div>
   ${p.hint?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy+86)}px;text-align:center;font-size:28px;color:#cbd5e1">${esc(p.hint)}</div>`:''}`;
 };
});

// 9. liquidtank 液面容器缩水
reg('liquidtank',{
 name:'液面容器缩水', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“现金池见底 / 库存缩水 / 市场份额蒸发”：刻度容器里的液面哗地降下去',
 avoid:'数值在上涨时别用（缩水感是往下掉）',
 params:'title, brow, fromPct(0..100), toPct(0..100), fromVal, toVal, label',
 help:{fromPct:'初始液位%',toPct:'最终液位%',fromVal:'原值',toVal:'现值'},
 demo:{brow:'现金流告急',title:'一年烧掉三分之二，安全垫快见底了',fromPct:88,toPct:28,fromVal:'$120亿',toVal:'$38亿',label:'自由现金储备'}
},(p,c,B)=>{
 const a=C((p.fromPct??85)/100), b=C((p.toPct??25)/100);
 return t=>{
  const u=prog(t,c.t0+.15,.75), lvl=lerp(a,b,u);
  const tw=B.V?360:420, th=B.V?520:460, tx=B.cx-(B.V?0:160)-tw/2, ty=B.cy-th/2;
  const lh=th*lvl, ly=ty+th-lh;
  const infoStyle=B.V
   ?`left:${B.x0}px;top:${f1(ty+th+26)}px;width:${B.w}px;text-align:center`
   :`left:${f1(tx+tw+70)}px;top:${f1(B.cy-110)}px;width:540px`;
  return `<div style="position:absolute;left:${f1(tx)}px;top:${f1(ty)}px;width:${tw}px;height:${th}px;border:4px solid rgba(255,255,255,.35);border-radius:16px;overflow:hidden;background:rgba(15,18,26,.85)">
    <div style="position:absolute;left:0;right:0;bottom:0;height:${f1(lh)}px;background:linear-gradient(180deg,rgba(217,83,79,.85),rgba(130,28,34,.92));border-top:4px solid #ff9b98"></div>
    <div class="ke-mono" style="position:absolute;right:14px;top:14px;font-size:20px;color:#94a3b8">100%</div>
    <div class="ke-mono" style="position:absolute;right:14px;top:50%;font-size:20px;color:#94a3b8">50%</div></div>
   <div style="position:absolute;${infoStyle}">
    <div style="font-size:24px;color:#98a4b8">${esc(p.label??'剩余水位')}（原 ${esc(p.fromVal??'')}）</div>
    <div class="ke-num" style="font-size:${B.V?104:136}px;color:#ff8f8c;margin-top:8px">${esc(p.toVal??Math.round(lvl*100)+'%')}</div>
    <span class="ke-pill red" style="margin-top:10px;font-size:24px">水位骤降至 ${Math.round(lvl*100)}%</span></div>`;
 };
});

// 10. longtail 长尾分布
reg('longtail',{
 name:'长尾分布', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“总量很大，但 90% 集中在头一两家，后面全是陪跑长尾”的幂律分布',
 avoid:'各家分布很平均时别用',
 params:'title, brow, bigVal, bigLabel, bars([数值])',
 help:{bigVal:'头部集中占比',bigLabel:'解释文字',bars:'从高到低 8-14 个数值'},
 demo:{brow:'赢家通吃',title:'全行业 200 家入局，前两名吃掉 84% 订单',bigVal:'84%',bigLabel:'前两名吃下绝对大头',bars:[96,74,24,16,12,9,7,6,5,4,3,3]}
},(p,c,B)=>{
 const bs=p.bars??[95,70,22,15,11,8,6,5,4,3], mx=Math.max(1,...bs);
 return t=>{
  const u=prog(t,c.t0+.15,.65);
  const chartX=B.V?B.x0:(B.x0+460), chartW=B.V?B.w:(B.w-460), chartY=B.V?(B.y0+280):(B.y0+40), chartH=B.V?540:(B.h-80);
  const bw=(chartW-(bs.length-1)*10)/bs.length;
  let svg=`<line x1="${f1(chartX)}" y1="${f1(chartY+chartH)}" x2="${f1(chartX+chartW)}" y2="${f1(chartY+chartH)}" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`;
  bs.forEach((v,i)=>{
   const h=(v/mx)*(chartH-20)*u, x=chartX+i*(bw+10), y=chartY+chartH-h;
   const fill=i<2?'#dfb45f':'rgba(148,163,184,.35)';
   svg+=`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(h)}" rx="5" fill="${fill}"/>`;
  });
  const numStyle=B.V
   ?`left:${B.x0}px;top:${B.y0+10}px;width:${B.w}px;text-align:center`
   :`left:${B.x0}px;top:${f1(B.cy-120)}px;width:420px`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;${numStyle}">
    <div class="ke-num" style="font-size:${B.V?136:172}px;color:#f4df9e">${esc(p.bigVal??'80%')}</div>
    <div style="font-size:${B.V?28:30}px;color:#cbd5e1;font-weight:700;margin-top:8px">${esc(p.bigLabel??'')}</div></div>`;
 };
});

// 11. decaycurve 衰减曲线
reg('decaycurve',{
 name:'优势衰减曲线', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“先发优势 / 补贴红利 / 人口红利随时间消退，到某一年耗尽”的趋势面积图',
 avoid:'没有研究或数据依据时别乱画未来年份',
 params:'title, brow, points([[年份, 数值]]), cutoffIndex, cutoffLabel',
 help:{points:'[[x标签, y值]]',cutoffIndex:'耗尽虚线索引',cutoffLabel:'虚线说明'},
 demo:{brow:'红利退坡',title:'硬件代差带来的超额毛利，预计三年内衰减殆尽',points:[['2024',95],['2025',82],['2026',61],['2027',38],['2028',18],['2029',9]],cutoffIndex:3,cutoffLabel:'2027 临界拐点'}
},(p,c,B)=>{
 const pts=p.points??[['Y1',90],['Y2',60],['Y3',30],['Y4',12]], ci=Math.min(pts.length-1,Number(p.cutoffIndex??2));
 const mx=Math.max(1,...pts.map(x=>Number(x[1]||0)));
 return t=>{
  const u=prog(t,c.t0+.15,.7), x0=B.x0+40, w=B.w-80, y0=B.y0+40, h=B.h-110;
  const coords=pts.map((pt,i)=>[x0+(i/Math.max(1,pts.length-1))*w, y0+h*(1-Number(pt[1])/mx)]);
  const lineD=coords.map((pt,i)=>(i?'L':'M')+`${f1(pt[0])},${f1(pt[1])}`).join(' ');
  const areaD=lineD+` L${f1(x0+w)},${f1(y0+h)} L${f1(x0)},${f1(y0+h)} Z`;
  const cx=coords[ci][0];
  let svg=`<defs><clipPath id="ke-dec"><rect x="${x0}" y="0" width="${f1(w*u)}" height="${B.H}"/></clipPath></defs>`
   +`<g clip-path="url(#ke-dec)"><path d="${areaD}" fill="rgba(217,83,79,.22)"/><path d="${lineD}" fill="none" stroke="#d9534f" stroke-width="6"/></g>`
   +`<line x1="${x0}" y1="${f1(y0+h)}" x2="${f1(x0+w)}" y2="${f1(y0+h)}" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`
   +`<line x1="${f1(cx)}" y1="${f1(y0)}" x2="${f1(cx)}" y2="${f1(y0+h)}" stroke="#dfb45f" stroke-width="3" stroke-dasharray="10 8" opacity="${f3(C((u-.4)/.4))}"/>`;
  pts.forEach((pt,i)=>{
   svg+=`<text x="${f1(coords[i][0])}" y="${f1(y0+h+42)}" text-anchor="middle" fill="#cbd5e1" font-size="24" font-weight="600">${esc(pt[0])}</text>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div class="ke-pill" style="position:absolute;left:${f1(Math.min(B.x1-260,cx-110))}px;top:${f1(y0)}px;background:rgba(15,18,25,.92);opacity:${f3(C((u-.4)/.4))}">${esc(p.cutoffLabel??'拐点')}</div>`;
 };
});

// 12. multibar 倍数冲击条
reg('multibar',{
 name:'倍数冲击条', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“是另一组的 N 倍”：巨型倍数从 1.0x 滚到目标值，旁配一极短一极长对比条',
 avoid:'倍数小于 1.5 倍看不出视觉悬殊，改用 bars',
 params:'title, brow, mult, baseLabel, baseVal, bigLabel, bigVal',
 help:{mult:'倍数如 18',baseLabel:'小项名',baseVal:'小项数',bigLabel:'大项名',bigVal:'大项数'},
 demo:{brow:'量级碾压',title:'单个季度的资本开支，已经是五年前全年的 18 倍',mult:18,baseLabel:'2021 全年',baseVal:'$400亿',bigLabel:'2026 年化',bigVal:'$7250亿'}
},(p,c,B)=>{
 const m=Math.max(1.5,Number(p.mult??10));
 return t=>{
  const u=prog(t,c.t0+.15,.7), cur=lerp(1,m,u);
  const shortW=Math.max(36,B.w*(1/Math.min(m,24))), longW=B.w*u;
  return `<div style="position:absolute;left:0;right:0;top:${B.y0+10}px;text-align:center">
    <span class="ke-num" style="font-size:${B.V?156:200}px;color:#f4df9e">${cur.toFixed(cur>=10?0:1)}×</span></div>
   <div style="position:absolute;left:${B.x0}px;top:${f1(B.cy+30)}px;width:${B.w}px">
    <div style="font-size:26px;color:#98a4b8;margin-bottom:10px">${esc(p.baseLabel??'基数')} · ${esc(p.baseVal??'')}</div>
    <div style="width:${f1(shortW)}px;height:48px;border-radius:8px;background:#64748b;margin-bottom:32px"></div>
    <div style="font-size:28px;color:#fff;font-weight:700;margin-bottom:10px">${esc(p.bigLabel??'现在')} · <b style="color:#f4df9e">${esc(p.bigVal??'')}</b></div>
    <div style="width:${f1(longW)}px;height:68px;border-radius:10px;background:linear-gradient(90deg,#dfb45f,#f4df9e);box-shadow:0 10px 30px rgba(223,180,95,.35)"></div></div>`;
 };
});

// 13. numberbricks 数字砖
reg('numberbricks',{
 name:'数字砖矩阵', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'一口气报出 3–5 个重磅大数字：像厚重砖块按网格依次砸入（奇数个时首块跨满整行）',
 avoid:'超过 5 块字会太小；每块说明别超过一行',
 params:'title, brow, items([{value, label, hl}])',
 help:{items:'3-5 个重磅数字 [{value, label, hl?}]'},
 demo:{brow:'五笔硬账',title:'三个数字，看完直接明白盘子有多大',items:[
  {value:'$7,250 亿',label:'四家巨头年度 AI 资本开支',hl:true},
  {value:'103%',label:'头部芯片商单季营收增速'},
  {value:'5 年',label:'北美大型数据中心电网排队时长'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.1,c.t1), odd=items.length%2===1;
 return t=>{
  const gap=20, cols=2, rows=Math.ceil((odd?items.length+1:items.length)/2);
  const bh=Math.min(B.V?300:260,(B.h-20-gap*(rows-1))/rows);
  const cards=items.map((it,i)=>{
   const u=prog(t,ts[i],.38), span=(odd&&i===0)?'grid-column:1 / -1;':'';
   return `<div class="ke-card ${it.hl?'hl':''}" style="${span}height:${f1(bh)}px;padding:24px 32px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;opacity:${f3(u)};transform:scale(${f3(.88+.12*u)})">
    <div class="ke-num" style="font-size:${(odd&&i===0)?(B.V?104:132):(B.V?82:102)}px;color:${it.hl?'#f4df9e':'#fff'}">${esc(it.value)}</div>
    <div style="font-size:${B.V?24:26}px;color:#cbd5e1;margin-top:10px;font-weight:600">${esc(it.label)}</div></div>`;
  }).join('');
  return `<div style="position:absolute;left:${B.x0}px;top:${B.y0+20}px;width:${B.w}px;display:grid;grid-template-columns:repeat(${cols},1fr);gap:${gap}px">${cards}</div>`;
 };
});

// 14. yeargrid 年份加格子
reg('yeargrid',{
 name:'年份加格子', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“从那一年到现在整整熬了 N 年”：超大起始年份旁一格格填满年格并计数',
 avoid:'跨度超过 30 年格子太小',
 params:'title, brow, fromYear, years, label',
 help:{fromYear:'起始年份',years:'历经年数',label:'下方说明'},
 demo:{brow:'十年长跑',title:'从立项到收割全行业利润，整整熬了十年',fromYear:2016,years:10,label:'连续 10 年重研发投入'}
},(p,c,B)=>{
 const fy=Number(p.fromYear??2016), yrs=Math.min(30,Math.max(2,Number(p.years??10)));
 return t=>{
  const u=prog(t,c.t0+.15,.7), lit=Math.max(1,Math.round(yrs*u));
  const cols=Math.min(5,yrs), cw=B.V?138:148, ch=86, gap=14, gw=cols*(cw+gap)-gap;
  let cells='';
  for(let i=0;i<yrs;i++){
   const on=i<lit;
   cells+=`<div class="ke-card ${on?'hl':''}" style="width:${cw}px;height:${ch}px;background:${on?'rgba(223,180,95,.25)':'rgba(255,255,255,.04)'};display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:${on?'#f4df9e':'#475569'}" class="ke-mono">${fy+i}</div>`;
  }
  const yrStyle=B.V?`left:${B.x0}px;top:${B.y0+20}px;width:${B.w}px;text-align:center`:`left:${B.x0+40}px;top:${f1(B.cy-120)}px;width:520px`;
  const gdStyle=B.V?`left:${f1(B.cx-gw/2)}px;top:${B.y0+280}px;width:${gw}px`:`left:${B.x1-gw-40}px;top:${f1(B.cy-100)}px;width:${gw}px`;
  return `<div style="position:absolute;${yrStyle}">
    <div class="ke-num" style="font-size:${B.V?140:180}px;color:#fff">${fy} → ${fy+lit}</div>
    <div style="font-size:30px;color:#f4df9e;font-weight:700;margin-top:8px">第 ${lit} 年 · ${esc(p.label??'')}</div></div>
   <div style="position:absolute;${gdStyle};display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${gap}px">${cells}</div>`;
 };
});

// 15. circuitfan 电路芯片扇出
reg('circuitfan',{
 name:'电路芯片扇出', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'芯片居中，暖金电路折线拐弯扇出到 4 个核心生态/应用焊盘（科技产业链极美版式）',
 avoid:'焊盘超过 6 个会交叉拥挤',
 params:'title, brow, core, pads([焊盘名])',
 help:{core:'中心芯片名',pads:'4 个外接生态焊盘名'},
 demo:{brow:'核心枢纽',title:'一颗核心芯片，撬动四大万亿级应用生态',core:'AI SOC',pads:['云端超算集群','自动驾驶算力','具身智能机器人','边缘终端推理']}
},(p,c,B)=>{
 const pads=p.pads??['A','B','C','D'], ts=stepTimes(c,pads,c.t0+.15,c.t1);
 return t=>{
  const cx=B.cx, cy=B.cy, cw=B.V?220:260, ch=B.V?180:200;
  const pos=B.V
   ?[[B.x0+170,B.y0+90],[B.x1-170,B.y0+90],[B.x0+170,B.y1-90],[B.x1-170,B.y1-90]]
   :[[B.x0+220,B.y0+110],[B.x1-220,B.y0+110],[B.x0+220,B.y1-110],[B.x1-220,B.y1-110]];
  let svg='', html=`<div class="ke-card hl" style="position:absolute;left:${f1(cx-cw/2)}px;top:${f1(cy-ch/2)}px;width:${cw}px;height:${ch}px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-width:3px;z-index:10">
   <div class="ke-num" style="font-size:${B.V?54:66}px;color:#f4df9e">${esc(p.core??'CORE')}</div></div>`;
  pads.slice(0,4).forEach((pd,i)=>{
   const [px,py]=pos[i], u=prog(t,ts[i],.45);
   const midX=lerp(cx,px,.5);
   svg+=`<polyline points="${f1(cx)},${f1(cy)} ${f1(midX)},${f1(cy)} ${f1(midX)},${f1(py)} ${f1(px)},${f1(py)}" fill="none" stroke="#dfb45f" stroke-width="3.5" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-u)}"/>`
    +`<circle cx="${f1(px)}" cy="${f1(py)}" r="8" fill="#dfb45f" opacity="${f3(u)}"/>`;
   const pw=B.V?320:360;
   html+=`<div class="ke-card" style="position:absolute;left:${f1(px-pw/2)}px;top:${f1(py-44)}px;width:${pw}px;height:88px;display:flex;align-items:center;justify-content:center;font-size:${B.V?24:28}px;font-weight:700;color:#fff;opacity:${f3(u)}">${esc(pd)}</div>`;
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 16. orbitorg 轨道星环组织图
reg('orbitorg',{
 name:'轨道星环组织图', pack:'ext_pro', group:'高定创意图解', horizOnly:false,
 use:'演“全公司/全生态几十号人都围着中心一个人转”，到点整体转红强调关键人风险',
 avoid:'有清晰树状层级时用 orgcrossed',
 params:'title, brow, center, caption, alert',
 help:{center:'核心人物名',caption:'底部结论',alert:'true 时到点变红警示'},
 demo:{brow:'关键人风险',title:'整张生态网都在围着他一个人公转',center:'核心创始人',caption:'一旦中心缺位，整条轨道立刻失稳',alert:true}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.55,.45), red=!!p.alert&&u>.4;
  const cx=B.cx, cy=B.cy-10, clr=red?'#d9534f':'#dfb45f';
  const rings=[B.V?150:180,B.V?255:310,B.V?360:440];
  let svg='';
  rings.forEach((rx,ri)=>{
   const ry=rx*.42;
   svg+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${f1(ry)}" fill="none" stroke="${clr}" stroke-opacity=".35" stroke-width="2" transform="rotate(-12 ${cx} ${cy})"/>`;
   const cnt=5+ri*3;
   for(let k=0;k<cnt;k++){
    const a=((t-c.t0)*(.55-ri*.12)+k*(Math.PI*2/cnt));
    const dx=Math.cos(a)*rx, dy=Math.sin(a)*ry;
    const ca=Math.cos(-12*Math.PI/180), sa=Math.sin(-12*Math.PI/180);
    svg+=`<circle cx="${f1(cx+dx*ca-dy*sa)}" cy="${f1(cy+dx*sa+dy*ca)}" r="6" fill="${clr}" fill-opacity=".85"/>`;
   }
  });
  svg+=`<circle cx="${cx}" cy="${cy}" r="36" fill="${red?'#0f1115':'#dfb45f'}" stroke="${clr}" stroke-width="6"/>`;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:0;right:0;top:${f1(cy+54)}px;text-align:center;font-size:32px;font-weight:900;color:${clr}">${esc(p.center??'核心')}</div>
   ${p.caption?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;bottom:${B.V?390:64}px;text-align:center;font-size:28px;color:#e2e8f0;font-weight:600">${esc(p.caption)}</div>`:''}`;
 };
});

// 17. funneldiag 分段漏斗诊断板（横屏专属）
reg('funneldiag',{
 name:'分段漏斗诊断板', pack:'ext_pro', group:'高定创意图解', horizOnly:true, vertAlt:'funnel',
 use:'横排 4–5 段业务环节，扫描框从左往右走，精准停在最弱的那一环放大标红',
 avoid:'仅限横屏 16:9！没有明显短板环节时别用',
 params:'title, brow, stages([{name, val, weak}])',
 help:{stages:'[{name, val, weak?}]'},
 demo:{brow:'链路体检',title:'全链条扫完一遍，卡死在第二环的留存率',stages:[
  {name:'品牌曝光',val:'82%'},{name:'首月留存',val:'14%',weak:true},{name:'活跃转化',val:'64%'},{name:'年度续费',val:'78%'}
 ]}
},(p,c,B)=>{
 const st=p.stages??[];
 const wi=Math.max(0,st.findIndex(x=>x.weak));
 return t=>{
  const u=prog(t,c.t0+.15,.75), n=Math.max(2,st.length), gap=24, cw=(B.w-gap*(n-1))/n, ch=320, sy=B.cy-ch/2;
  const scanX=lerp(B.x0,B.x0+wi*(cw+gap),u);
  const cards=st.map((s,i)=>{
   const hit=i===wi&&u>.85, x=B.x0+i*(cw+gap);
   return `<div class="ke-card ${hit?'red':''}" style="position:absolute;left:${f1(x)}px;top:${f1(sy)}px;width:${f1(cw)}px;height:${ch}px;padding:28px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;transform:scale(${hit?1.05:1})">
    <div style="font-size:26px;color:#cbd5e1;font-weight:700">${esc(s.name)}</div>
    <div class="ke-num" style="font-size:96px;color:${hit?'#ff8f8c':'#f4df9e'};margin-top:16px">${esc(s.val)}</div>
    ${hit?'<span class="ke-pill red" style="margin-top:16px">▲ 核心短板</span>':''}</div>`;
  }).join('');
  return cards+`<div style="position:absolute;left:${f1(scanX-6)}px;top:${f1(sy-10)}px;width:${f1(cw+12)}px;height:${ch+20}px;border:4px solid #dfb45f;border-radius:20px;pointer-events:none"></div>`;
 };
});

// 18. metroline 地铁线路图（横屏专属）
reg('metroline',{
 name:'战略地铁线路图', pack:'ext_pro', group:'高定创意图解', horizOnly:true, vertAlt:'roadmap',
 use:'演“面对同一变局，几家公司走了几条完全不同的战略线路，最终走向不同结局”',
 avoid:'仅限横屏 16:9！线路别超 3 条、每条别超 4 站',
 params:'title, brow, lines([{name, color, stops:[站名]}])',
 help:{lines:'[{name, color?, stops:[站名数组]}]'},
 demo:{brow:'战略分叉',title:'同一场 AI 浪潮，三家巨头走出三条截然不同的线',lines:[
  {name:'A 路线·卖水',color:'#dfb45f',stops:['做算力卡','建软件栈','收平台税']},
  {name:'B 路线·闭环',color:'#4e88db',stops:['自研芯片','绑定云服务','切入企业应用']},
  {name:'C 路线·开源',color:'#4fb87d',stops:['开源模型','拉低单价','吃掉生态流量']}
 ]}
},(p,c,B)=>{
 const lines=p.lines??[];
 return t=>{
  const u=prog(t,c.t0+.15,.75), n=Math.max(1,lines.length), rowH=B.h/Math.max(2,n);
  let svg='', html='';
  lines.forEach((ln,li)=>{
   const y=B.y0+rowH*(li+.5), clr=colorOf(ln.color,li), sts=ln.stops??[];
   const x0=B.x0+240, x1=B.x1-120;
   svg+=`<line x1="${x0}" y1="${f1(y)}" x2="${f1(lerp(x0,x1,u))}" y2="${f1(y)}" stroke="${clr}" stroke-width="8" stroke-linecap="round"/>`;
   html+=`<div style="position:absolute;left:${B.x0}px;top:${f1(y-22)}px;width:220px;font-size:26px;font-weight:800;color:${clr}">${esc(ln.name)}</div>`;
   sts.forEach((st,si)=>{
    const sx=lerp(x0,x1,si/Math.max(1,sts.length-1)), on=u>=(si/Math.max(1,sts.length));
    svg+=`<circle cx="${f1(sx)}" cy="${f1(y)}" r="13" fill="#0f1115" stroke="${clr}" stroke-width="5" opacity="${on?1:.2}"/>`;
    html+=`<div style="position:absolute;left:${f1(sx-110)}px;top:${f1(y+22)}px;width:220px;text-align:center;font-size:23px;font-weight:700;color:#fff;opacity:${on?1:.2}">${esc(st)}</div>`;
   });
  });
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 19. datepair 两份文件对日期（横屏专属）
reg('datepair',{
 name:'两份文件对日期', pack:'ext_pro', group:'高定创意图解', horizOnly:true, vertAlt:'pageflip',
 use:'“短短几天之内，官方口径从 A 变成了 B”：两个大日期各配文件卡 + 中间天数反差标',
 avoid:'仅限横屏 16:9！两份文件必须有真实先后日期',
 params:'title, brow, gapLabel, left({date, img, note}), right({date, img, note})',
 help:{gapLabel:'间隔标签如 仅隔 3 天',left:'前一份 {date, img, note}',right:'后一份 {date, img, note}'},
 demo:{brow:'光速打脸',title:'同一家公司，相隔五天的两份公告完全矛盾',gapLabel:'仅隔 5 天',left:{date:'11 月 12 日',img:PH+'news_a.jpg',note:'市场传出回归消息'},right:{date:'11 月 17 日',img:PH+'news_b.jpg',note:'董事会书面彻底否认'}}
},(p,c,B)=>{
 const L=p.left??{}, R=p.right??{};
 return t=>{
  const u1=prog(t,c.t0+.1,.4), u2=prog(t,c.t0+.45,.45);
  const cw=660, ch=B.h-80, y=B.y0+30;
  const card=(o,x,u,hl)=>`<div class="ke-card ${hl?'hl':''}" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${cw}px;height:${f1(ch)}px;overflow:hidden;opacity:${f3(u)}">
   <div style="padding:16px 24px;background:rgba(10,12,17,.92);display:flex;justify-content:space-between;align-items:center">
    <b class="ke-num" style="font-size:42px;color:${hl?'#f4df9e':'#fff'}">${esc(o.date??'')}</b></div>
   <div style="height:calc(100% - 134px);overflow:hidden"><img src="${o.img??PH+'news_a.jpg'}" class="ke-img"></div>
   <div style="padding:14px 24px;font-size:24px;color:#e2e8f0;font-weight:700">${esc(o.note??'')}</div></div>`;
  return card(L,B.x0+20,u1,false)
   +`<div class="ke-pill red" style="position:absolute;left:${B.cx-100}px;top:${B.cy-26}px;width:200px;justify-content:center;font-size:26px;padding:10px 18px;z-index:20;opacity:${f3(u2)}">${esc(p.gapLabel??'几天后')} →</div>`
   +card(R,B.x1-cw-20,u2,true);
 };
});

// 20. photocircle 照片手绘圈认（横屏专属）
reg('photocircle',{
 name:'照片手绘圈认', pack:'ext_pro', group:'高定创意图解', horizOnly:true, vertAlt:'freezelabels',
 use:'在真实合影、发布会或现场照片里，用手绘一笔红/金椭圆精准圈出“就是这个人/这个物件”',
 avoid:'仅限横屏 16:9！圈住的一定要是当前台词点名的主角',
 params:'title, brow, img, cx(0..1), cy(0..1), rx, ry, name, role',
 help:{img:'现场合影/实拍图',cx:'圈中心横比例',cy:'圈中心纵比例',name:'点名对象',role:'身份注脚'},
 demo:{brow:'现场点名',title:'合影角落里这位，才是整笔交易的真正操盘手',img:PH+'crowd.jpg',cx:.52,cy:.42,rx:115,ry:135,name:'关键操盘手',role:'前投行并购主管 · 幕后牵线人'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.2,.55), w=1320, h=B.h-30, x=B.cx-w/2, y=B.y0+15;
  const ex=x+(p.cx??.5)*w, ey=y+(p.cy??.42)*h, rx=p.rx??110, ry=p.ry??130;
  const svg=`<ellipse cx="${f1(ex)}" cy="${f1(ey)}" rx="${rx}" ry="${ry}" fill="none" stroke="#d9534f" stroke-width="7" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-u)}" transform="rotate(-6 ${f1(ex)} ${f1(ey)})"/>`;
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;height:${f1(h)}px"><img src="${p.img??PH+'crowd.jpg'}" class="ke-img"></div>
   <svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div class="ke-card hl" style="position:absolute;left:${f1(Math.min(x+w-380,ex+rx+24))}px;top:${f1(Math.max(y+20,ey-50))}px;padding:18px 26px;opacity:${f3(u)}">
    <div style="font-size:30px;font-weight:900;color:#f4df9e">${esc(p.name??'主角')}</div>
    <div style="font-size:21px;color:#cbd5e1;margin-top:4px">${esc(p.role??'')}</div></div>`;
 };
});
})();

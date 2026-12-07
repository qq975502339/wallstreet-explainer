// kit/ext_editorial.js —— 第 4 期：编辑部大字 / 反常识 / 华尔街化广播排版 / 口播与片尾（29 个：24 通用 + 5 横屏专属）
// 思路借鉴 msaysay/ningdirector（MIT），全部脱去霓虹/荧光绿皮肤，统一为华尔街深石墨+暖金+酒红画风独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,lerp,C,E,f1,f2,f3,PAL}=X;
const PH='assets/kit/ph/';

// 1. mythfact 误区翻面
reg('mythfact',{
 name:'误区翻面', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'先亮出“你以为……”，卡片翻面后变成“其实……”的反常识科普',
 avoid:'上下文字各控制在 20 字内，别抄整段字幕',
 params:'title, brow, myth, fact',
 help:{myth:'常见误区',fact:'真实结论'},
 demo:{brow:'反常识拆解',title:'关于黄金避险，大多数人背反了公式',myth:'你以为：一打仗避险资金就狂买，黄金必涨',fact:'其实：油价推高通胀逼着央行加息，压死无息黄金'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.45,.55), flipped=u>=.5, w=Math.min(B.w,1100), h=B.V?460:360;
  const rot=u*180;
  return `<div class="ke-card ${flipped?'hl':'red'}" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;padding:${B.V?36:48}px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;transform:perspective(1400px) rotateY(${f1(flipped?rot-180:rot)}deg)">
   <span class="ke-pill ${flipped?'':'red'}" style="font-size:24px;margin-bottom:22px">${flipped?'REALITY · 其实是':'MYTH · 你以为'}</span>
   <div style="font-size:${B.V?38:46}px;font-weight:800;line-height:1.4;color:${flipped?'#f4df9e':'#fff'}">${esc(flipped?p.fact:p.myth)}</div></div>`;
 };
});

// 2. strikereplace 划掉改写
reg('strikereplace',{
 name:'划掉改写', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'纠正一个常见错觉：把旧词用红线狠狠划掉，上方立起正确核心词',
 avoid:'词组太长超过 10 字效果会散',
 params:'title, brow, wrong, right, prefix',
 help:{wrong:'划掉的错词',right:'上方替换词',prefix:'前置引导词'},
 demo:{brow:'一字定调',title:'这场竞争的本质早就不一样了',prefix:'真正决定胜负的不是',wrong:'谁的模型更聪明',right:'谁能拿到便宜电力'}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.35), u2=prog(t,c.t0+.45,.45);
  return `<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy-170)}px;text-align:center">
   ${p.prefix?`<div style="font-size:${B.V?30:36}px;color:#98a4b8;margin-bottom:24px;opacity:${f3(u1)}">${esc(p.prefix)}</div>`:''}
   <div style="font-size:${B.V?58:84}px;font-weight:900;color:#f4df9e;margin-bottom:20px;opacity:${f3(u2)};transform:translateY(${f1((1-u2)*22)}px)">${esc(p.right)}</div>
   <div style="position:relative;display:inline-block;font-size:${B.V?48:68}px;font-weight:800;color:#94a3b8;opacity:${f3(u1*(1-u2*.35))}">${esc(p.wrong)}
    <div style="position:absolute;left:-4%;top:50%;height:9px;width:${f1(108*u2)}%;background:#d9534f;border-radius:4px;transform:rotate(-2deg)"></div></div></div>`;
 };
});

// 3. wordswap 换词强调
reg('wordswap',{
 name:'换词强调', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'“不是 A，不是 B，而是 C”：句式稳住，只让核心关键词顺次滚换',
 avoid:'候选词超过 4 个节奏会乱',
 params:'title, brow, prefix, words([词]), suffix',
 help:{prefix:'前半句',words:'轮换的词数组（最后一个高亮）',suffix:'后半句'},
 demo:{brow:'剥洋葱',title:'层层排除之后，只剩唯一答案',prefix:'卡住脖子的不是',words:['算法','资金','人才','电力与电网'],suffix:''}
},(p,c,B)=>{
 const ws=p.words??['A','B','C'], ts=stepTimes(c,ws,c.t0+.1,c.t1);
 return t=>{
  let cur=0; for(let i=0;i<ts.length;i++)if(t>=ts[i])cur=i;
  const last=cur===ws.length-1, u=prog(t,ts[cur],.3);
  return `<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy-120)}px;text-align:center">
   ${p.prefix?`<div style="font-size:${B.V?34:42}px;color:#cbd5e1;margin-bottom:24px">${esc(last?p.prefix.replace('不是','而是'):p.prefix)}</div>`:''}
   <div class="ke-card ${last?'hl':''}" style="display:inline-block;padding:26px 56px;min-width:${B.V?420:520}px;transform:translateY(${f1((1-u)*22)}px);opacity:${f3(u)}">
    <span style="font-size:${B.V?64:86}px;font-weight:900;color:${last?'#f4df9e':'#94a3b8'}">${esc(ws[cur])}</span></div>
   ${p.suffix?`<div style="font-size:${B.V?34:42}px;color:#cbd5e1;margin-top:24px">${esc(p.suffix)}</div>`:''}</div>`;
 };
});

// 4. defcard 术语词条卡
reg('defcard',{
 name:'术语词条卡', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'像词典一样把专业财经/科技黑话“翻译成人话”，配英文原词和一句白话',
 avoid:'释义别写超过 45 字的学术定义',
 params:'title, brow, term, en, plain, example',
 help:{term:'专业术语',en:'英文/音标',plain:'一句人话解释',example:'生活类比'},
 demo:{brow:'术语翻人话',title:'三秒听懂财报里高频出现的这个词',term:'资本开支',en:'CapEx · Capital Expenditure',plain:'公司掏真金白银买厂房、服务器和芯片的“重资产硬件账单”，不是日常工资。',example:'打个比方：开奶茶店买封口机算 CapEx，每天买牛奶算日常开销。'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.45), w=Math.min(B.w,1120), x=B.cx-w/2;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(x)}px;top:${f1(B.cy-210)}px;width:${f1(w)}px;padding:${B.V?38:48}px;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
   <div style="display:flex;align-items:baseline;gap:20px;flex-wrap:wrap;border-bottom:1px solid rgba(223,180,95,.3);padding-bottom:20px">
    <b style="font-size:${B.V?54:64}px;color:#f4df9e">${esc(p.term)}</b>
    <span class="ke-mono" style="font-size:24px;color:#98a4b8">${esc(p.en??'')}</span>
   </div>
   <div style="font-size:${B.V?30:34}px;line-height:1.58;color:#fff;margin-top:26px">${esc(p.plain)}</div>
   ${p.example?`<div style="margin-top:24px;padding:16px 22px;border-radius:10px;background:rgba(223,180,95,.1);border-left:4px solid #dfb45f;font-size:24px;color:#f4df9e">${esc(p.example)}</div>`:''}</div>`;
 };
});

// 5. typewriter 打字机结论
reg('typewriter',{
 name:'打字机结论', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'一句极简结论或核心提问像打字机一样逐字敲出，营造冷静纪实感',
 avoid:'超过 30 字会打太久拖慢节奏',
 params:'title, brow, text, tag',
 help:{text:'逐字敲出的核心句',tag:'顶部小标签'},
 demo:{brow:'核心判断',title:'',tag:'KEY TAKEAWAY',text:'当所有人都在卖铲子的时候，真正定价的是卖电的人。'}
},(p,c,B)=>{
 const txt=String(p.text??'');
 return t=>{
  const u=prog(t,c.t0+.1,Math.max(.6,(c.t1-c.t0)*.62)), shown=txt.slice(0,Math.ceil(txt.length*u));
  const w=Math.min(B.w,1200), blink=Math.floor((t-c.t0)*3)%2===0;
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-140)}px;width:${f1(w)}px;text-align:left">
   ${p.tag?`<div class="ke-mono" style="font-size:22px;color:#dfb45f;letter-spacing:.18em;margin-bottom:20px">▌ ${esc(p.tag)}</div>`:''}
   <div style="font-size:${B.V?48:64}px;font-weight:800;line-height:1.45;color:#fff">${esc(shown)}<span style="display:inline-block;width:6px;height:${B.V?46:60}px;background:#dfb45f;vertical-align:middle;margin-left:6px;opacity:${blink?1:.2}"></span></div></div>`;
 };
});

// 6. keywordcloud 关键词云点亮
reg('keywordcloud',{
 name:'关键词云点亮', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'全网热词或多种因素铺开，随后其余压暗只点亮最核心的那一个词',
 avoid:'词数控制在 6–10 个，太多像乱码',
 params:'title, brow, words([词]), focus',
 help:{words:'词群数组',focus:'最终高亮的那个词'},
 demo:{brow:'舆论聚焦',title:'市场吵了十个概念，最终全部指向同一个词',words:['算力','大模型','估值','并购','折旧','降息','资本开支','电网缺口'],focus:'电网缺口'}
},(p,c,B)=>{
 const ws=p.words??[], focus=p.focus??ws[ws.length-1];
 return t=>{
  const u1=prog(t,c.t0+.1,.4), u2=prog(t,c.t0+.55,.4);
  const w=Math.min(B.w,1280);
  const pills=ws.map((wd,i)=>{
   const hit=wd===focus, fs=hit?(B.V?48:58):(B.V?28:34);
   return `<span class="ke-card ${hit?'hl':''}" style="padding:${hit?'18px 36px':'14px 26px'};font-size:${fs}px;font-weight:${hit?900:600};color:${hit?'#f4df9e':'#cbd5e1'};opacity:${f3(u1*(hit?1:1-u2*.62))};transform:scale(${f3(hit?1+.08*u2:1)})">${esc(wd)}</span>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-180)}px;width:${f1(w)}px;display:flex;flex-wrap:wrap;gap:22px;justify-content:center;align-items:center">${pills}</div>`;
 };
});

// 7. countdown 思考倒计时环
reg('countdown',{
 name:'思考倒计时环', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'“给你三秒想一想”：暖金圆环匀速走空，中间大数字倒数把观众拉进思考',
 avoid:'倒数秒数别超 5 秒，太长观众划走了',
 params:'title, brow, seconds(默认3), question',
 help:{seconds:'倒计时秒数',question:'抛出的问题'},
 demo:{brow:'停三秒想想',title:'',seconds:3,question:'打仗了，黄金为什么不涨反跌？'}
},(p,c,B)=>{
 const sec=Math.max(1,Number(p.seconds??3));
 return t=>{
  const u=C((t-c.t0)/Math.max(.5,c.t1-c.t0)), rem=Math.max(1,Math.ceil(sec*(1-u)));
  const R=B.V?155:165, circ=2*Math.PI*R;
  return `<svg class="ke-svg" width="${B.W}" height="${B.H}">
   <circle cx="${B.cx}" cy="${B.cy-40}" r="${R}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="14"/>
   <circle cx="${B.cx}" cy="${B.cy-40}" r="${R}" fill="none" stroke="#dfb45f" stroke-width="14" stroke-linecap="round" stroke-dasharray="${f1(circ)}" stroke-dashoffset="${f1(circ*u)}" transform="rotate(-90 ${B.cx} ${B.cy-40})"/>
  </svg>
  <div class="ke-num" style="position:absolute;left:0;right:0;top:${f1(B.cy-122)}px;text-align:center;font-size:150px;color:#f4df9e">${rem}</div>
  ${p.question?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy+165)}px;text-align:center;font-size:${B.V?36:44}px;font-weight:800;color:#fff">${esc(p.question)}</div>`:''}`;
 };
});

// 8. scoreboard 比分牌
reg('scoreboard',{
 name:'比分牌', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'两方胜负、专利数、订单数或市场得分正面较量，数字带翻牌质感',
 avoid:'超过两方请用 ranking',
 params:'title, brow, left({name, score}), right({name, score}), tag',
 help:{left:'左侧 {name, score}',right:'右侧 {name, score}',tag:'下方点评'},
 demo:{brow:'正面交锋',title:'过去十二个月核心大单数量直接拉开代差',left:{name:'头部芯片厂',score:18},right:{name:'主要挑战者',score:4},tag:'生态锁定效应明显'}
},(p,c,B)=>{
 const L=p.left??{name:'A',score:0}, R=p.right??{name:'B',score:0};
 return t=>{
  const u=prog(t,c.t0+.15,.6), ls=Math.round(Number(L.score||0)*u), rs=Math.round(Number(R.score||0)*u);
  const cw=B.V?370:460, ch=B.V?310:330;
  const winL=Number(L.score||0)>=Number(R.score||0);
  const box=(o,sc,x,win)=>`<div class="ke-card ${win?'hl':''}" style="position:absolute;left:${f1(x)}px;top:${f1(B.cy-ch/2-20)}px;width:${cw}px;height:${ch}px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px">
   <div style="font-size:${B.V?28:32}px;color:#cbd5e1;font-weight:700">${esc(o.name)}</div>
   <div class="ke-num" style="font-size:${B.V?130:168}px;color:${win?'#f4df9e':'#fff'};margin-top:12px">${sc}</div></div>`;
  return box(L,ls,B.cx-cw-(B.V?40:70),winL)
   +`<div class="ke-num" style="position:absolute;left:${B.cx-36}px;top:${B.cy-70}px;width:72px;text-align:center;font-size:96px;color:#dfb45f">:</div>`
   +box(R,rs,B.cx+(B.V?40:70),!winL)
   +(p.tag?`<div style="position:absolute;left:0;right:0;top:${f1(B.cy+ch/2+24)}px;text-align:center"><span class="ke-pill" style="font-size:26px">${esc(p.tag)}</span></div>`:'');
 };
});

// 9. marquee 镂空滚动大字带
reg('marquee',{
 name:'镂空大字带', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'大段落转场或开场气氛：上下镂空英/中文大字相向滚动，中央压核心标题',
 avoid:'别用在需要细读数字的证据段',
 params:'bgText, title, brow',
 help:{bgText:'滚动背景词',title:'居中核心标题',brow:'眉题'},
 demo:{brow:'PART TWO',bgText:'CAPITAL EXPENDITURE · AI INFRASTRUCTURE · ',title:'七千亿账单的另一面'}
},(p,c,B)=>{
 const bg=String(p.bgText??'WALL STREET EXPLAINER · ').repeat(4);
 return t=>{
  const s1=((t-c.t0)*130)%700, u=prog(t,c.t0+.1,.45);
  const row=(y,dir)=>`<div style="position:absolute;left:0;right:0;top:${y}px;white-space:nowrap;font-family:Num,Impact,sans-serif;font-size:${B.V?120:155}px;color:transparent;-webkit-text-stroke:2px rgba(223,180,95,.22);transform:translateX(${f1(dir*s1-350)}px)">${esc(bg)}</div>`;
  return row(B.cy-250,-1)+row(B.cy+90,1)
   +`<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-(B.V?440:560))}px;top:${f1(B.cy-110)}px;width:${B.V?880:1120}px;padding:38px 44px;text-align:center;opacity:${f3(u)};transform:scale(${f3(.94+.06*u)})">
    ${p.brow?`<div class="ke-mono" style="font-size:22px;color:#dfb45f;letter-spacing:.2em;margin-bottom:12px">${esc(p.brow)}</div>`:''}
    <div style="font-size:${B.V?50:66}px;font-weight:900;color:#fff">${esc(p.title)}</div></div>`;
 };
});

// 10. splitwords 深浅对开二分法
reg('splitwords',{
 name:'深浅对开二分法', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'极简强烈二分法：画面一分为二（深石墨 vs 暖米白），各立一个核心大词',
 avoid:'两边词超过 6 个字就失去海报冲击力',
 params:'left({word, sub}), right({word, sub})',
 help:{left:'深色半区 {word, sub}',right:'亮色半区 {word, sub}'},
 demo:{left:{word:'故事很性感',sub:'发布会上的千亿蓝图'},right:{word:'账本很骨感',sub:'财报里的现金流折旧'}}
},(p,c,B)=>{
 const L=p.left??{}, R=p.right??{};
 return t=>{
  const u=prog(t,c.t0+.1,.45);
  if(B.V){
   const mid=B.cy;
   return `<div style="position:absolute;left:0;right:0;top:0;height:${f1(mid)}px;background:#12151c;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px;text-align:center;opacity:${f3(u)}">
     <div style="font-size:78px;font-weight:900;color:#f4df9e">${esc(L.word)}</div><div style="font-size:28px;color:#98a4b8;margin-top:16px">${esc(L.sub??'')}</div></div>
    <div style="position:absolute;left:0;right:0;top:${f1(mid)}px;bottom:346px;background:#ebe5d8;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px;text-align:center;opacity:${f3(u)}">
     <div style="font-size:78px;font-weight:900;color:#12151c">${esc(R.word)}</div><div style="font-size:28px;color:#4b5563;margin-top:16px">${esc(R.sub??'')}</div></div>`;
  }
  return `<div style="position:absolute;left:0;top:0;bottom:0;width:50%;background:#12151c;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px;text-align:center;opacity:${f3(u)}">
    <div style="font-size:96px;font-weight:900;color:#f4df9e">${esc(L.word)}</div><div style="font-size:30px;color:#98a4b8;margin-top:20px">${esc(L.sub??'')}</div></div>
   <div style="position:absolute;right:0;top:0;bottom:0;width:50%;background:#ebe5d8;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px;text-align:center;opacity:${f3(u)}">
    <div style="font-size:96px;font-weight:900;color:#12151c">${esc(R.word)}</div><div style="font-size:30px;color:#4b5563;margin-top:20px">${esc(R.sub??'')}</div></div>`;
 };
});

// 11. notequal 不等式大标题 A ≠ B
reg('notequal',{
 name:'不等式大标题', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'一秒打破直觉误区：“营收高 ≠ 赚钱”“算力大 ≠ 护城河”',
 avoid:'两边词请压到 2–6 个字',
 params:'title, brow, a, b, noteText',
 help:{a:'左侧/上方概念',b:'右侧/下方概念',noteText:'补充一句'},
 demo:{brow:'戳破迷思',title:'',a:'营收暴涨',b:'利润安全',noteText:'折旧周期拉长正在掩盖真实利润率'}
},(p,c,B)=>{
 return t=>{
  const u1=prog(t,c.t0+.1,.35), u2=prog(t,c.t0+.4,.35);
  return `<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy-(B.V?220:150))}px;display:flex;flex-direction:${B.V?'column':'row'};align-items:center;justify-content:center;gap:${B.V?26:48}px">
   <span style="font-size:${B.V?84:108}px;font-weight:900;color:#fff;opacity:${f3(u1)}">${esc(p.a)}</span>
   <span style="font-size:${B.V?112:144}px;font-weight:900;color:#d9534f;transform:scale(${f3(.7+.3*u2)});opacity:${f3(u2)}">≠</span>
   <span style="font-size:${B.V?84:108}px;font-weight:900;color:#f4df9e;opacity:${f3(u2)}">${esc(p.b)}</span></div>
   ${p.noteText?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy+(B.V?180:120))}px;text-align:center;font-size:28px;color:#98a4b8;opacity:${f3(u2)}">${esc(p.noteText)}</div>`:''}`;
 };
});

// 12. serifquestion 衬线安静提问
reg('serifquestion',{
 name:'衬线安静提问', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'全片节奏快了一阵后突然安静下来：用克制衬线体留白抛出一个发人深省的大问题',
 avoid:'全片最多用 1–2 次，留给最有重量的发问',
 params:'question, brow',
 help:{question:'留白大问题',brow:'眉题'},
 demo:{brow:'PAUSE & THINK',question:'如果三年后这笔投资还没回本，谁来替这些服务器买单？'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.6), w=Math.min(B.w,1180);
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-130)}px;width:${f1(w)}px;text-align:center;opacity:${f3(u)};transform:translateY(${f1((1-u)*16)}px)">
   ${p.brow?`<div class="ke-mono" style="font-size:20px;color:#dfb45f;letter-spacing:.3em;margin-bottom:26px">${esc(p.brow)}</div>`:''}
   <div style="font-family:'Songti SC','Noto Serif SC','SimSun',Georgia,serif;font-size:${B.V?50:66}px;font-weight:600;line-height:1.5;color:#f8f5ee">${esc(p.question)}</div></div>`;
 };
});

// 13. slabbanner 实色判词横幅
reg('slabbanner',{
 name:'实色判词横幅', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'一句极具分量的判决词：厚重暖金或酒红实色横幅横向刷出盖住焦点',
 avoid:'判词超过 12 字就显得拖沓',
 params:'title, brow, verdict, sub, danger',
 help:{verdict:'横幅判词',sub:'底部短注',danger:'true 时用酒红'},
 demo:{brow:'阶段判决',title:'',verdict:'这不是技术问题，是一笔算不过来的账',sub:'资本开支增速已连续 4 季跑赢云收入',danger:false}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.45), bg=p.danger?'#b83333':'#dfb45f', ink=p.danger?'#fff':'#111';
  return `<div style="position:absolute;left:0;right:0;top:${f1(B.cy-90)}px;background:${bg};padding:34px 60px;text-align:center;transform-origin:0% 50%;transform:scaleX(${f3(u)});box-shadow:0 24px 60px rgba(0,0,0,.55)">
    <div style="font-size:${B.V?44:62}px;font-weight:900;color:${ink};letter-spacing:.04em">${esc(p.verdict)}</div></div>
   ${p.sub?`<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy+100)}px;text-align:center;font-size:28px;color:#cbd5e1;opacity:${f3(u)}">${esc(p.sub)}</div>`:''}`;
 };
});

// 14. labelstack 大数字+标签堆
reg('labelstack',{
 name:'大数字+标签堆', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'“一夜之间好几家全这么干了”：左边大数字递增，右边一摞微斜标签卡啪啪砸下',
 avoid:'标签超过 6 张会挡住数字',
 params:'title, brow, count, unit, labels([标签])',
 help:{count:'计数总数',unit:'单位',labels:'砸下的标签数组'},
 demo:{brow:'集体转向',title:'短短半年，六家巨头全部跟进自研芯片',count:6,unit:'家巨头',labels:['谷歌 TPU','亚马逊 Trainium','微软 Maia','Meta MTIA','苹果芯片','字节自研']}
},(p,c,B)=>{
 const ls=p.labels??[], ts=stepTimes(c,ls,c.t0+.15,c.t1);
 return t=>{
  const nShown=ts.filter(x=>t>=x).length;
  const numX=B.V?B.cx-180:B.x0+80, numY=B.V?B.y0+20:B.cy-120;
  const stkX=B.V?B.cx-260:B.cx+40, stkY=B.V?B.y0+260:B.y0+40;
  const cards=ls.map((lb,i)=>{
   const u=prog(t,ts[i],.32), rot=(i%2===0?-2.5:2.5);
   return `<div class="ke-card ${i===ls.length-1?'hl':''}" style="padding:16px 32px;margin-bottom:14px;font-size:30px;font-weight:800;color:${i===ls.length-1?'#f4df9e':'#fff'};transform:rotate(${rot}deg) translateY(${f1((1-u)*-30)}px);opacity:${f3(u)};text-align:center">${esc(lb)}</div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(numX)}px;top:${f1(numY)}px;width:360px;text-align:center">
    <div class="ke-num" style="font-size:${B.V?150:210}px;color:#f4df9e">${nShown||p.count||ls.length}</div>
    <div style="font-size:34px;color:#cbd5e1;font-weight:700">${esc(p.unit??'项')}</div></div>
   <div style="position:absolute;left:${f1(stkX)}px;top:${f1(stkY)}px;width:${B.V?520:620}px">${cards}</div>`;
 };
});

// 15. forecastcard 编号预测卡
reg('forecastcard',{
 name:'编号预测卡', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'给出一条带超大描边序号的独立判断/预测卡（如“预测 01：……”）',
 avoid:'单卡结论控制在 25 字内',
 params:'title, brow, no, headline, detail, badge',
 help:{no:'序号如 01',headline:'主结论',detail:'补充一句',badge:'底标'},
 demo:{brow:'趋势研判',title:'',no:'01',headline:'算力硬件毛利率将在 2027 年见顶回落',detail:'当四大云厂商自研芯片占比突破 35%，单一供应商的超级定价权将开始松动。',badge:'核心判断 · FORECAST'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.45), w=Math.min(B.w,1240), h=B.V?520:420;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;padding:${B.V?38:52}px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;opacity:${f3(u)}">
   <div class="ke-num" style="position:absolute;right:32px;top:-10px;font-size:${B.V?220:300}px;color:transparent;-webkit-text-stroke:3px rgba(223,180,95,.26)">${esc(p.no??'01')}</div>
   ${p.badge?`<div style="margin-bottom:18px"><span class="ke-pill">${esc(p.badge)}</span></div>`:''}
   <div style="font-size:${B.V?42:54}px;font-weight:900;line-height:1.3;color:#fff;max-width:82%;position:relative">${esc(p.headline)}</div>
   ${p.detail?`<div style="font-size:${B.V?25:28}px;line-height:1.55;color:#cbd5e1;margin-top:20px;max-width:82%;position:relative">${esc(p.detail)}</div>`:''}</div>`;
 };
});

// 16. bititle 中英双语大标题
reg('bititle',{
 name:'中英双语大标题', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'高级编辑部片名页或章末定调页：大号英文衬底主标题 + 暖金圆环句号 + 中文精悍副题',
 avoid:'英文主标题别超 4 个词',
 params:'en1, en2, zh, brow',
 help:{en1:'英文第一行',en2:'英文第二行(暖金)',zh:'中文副题'},
 demo:{brow:'SPECIAL REPORT',en1:'THE HIDDEN',en2:'POWER BILL',zh:'七千亿算力背后的隐形电费账单'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5);
  return `<div style="position:absolute;left:${B.x0}px;right:${B.W-B.x1}px;top:${f1(B.cy-(B.V?200:180))}px;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
   ${p.brow?`<div class="ke-brow" style="margin-bottom:20px">${esc(p.brow)}</div>`:''}
   <div class="ke-num" style="font-size:${B.V?120:168}px;color:#fff;line-height:.95">${esc(p.en1??'WALL STREET')}</div>
   <div class="ke-num" style="font-size:${B.V?120:168}px;color:#dfb45f;line-height:.95">${esc(p.en2??'EXPLAINER')}<span style="display:inline-block;width:30px;height:30px;border-radius:50%;border:7px solid #dfb45f;margin-left:14px"></span></div>
   <div style="font-size:${B.V?38:48}px;font-weight:800;color:#e2e8f0;margin-top:26px">${esc(p.zh??'')}</div></div>`;
 };
});

// 17. priceboard 翻牌报价板
reg('priceboard',{
 name:'翻牌报价板', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'机场/交易所深色机械翻牌面板：报价、汇率或费率从旧价啪地翻成新价',
 avoid:'同时翻超过 2 个数字会分散焦点',
 params:'title, brow, item, from, to, tag',
 help:{item:'标的名',from:'旧价',to:'新价',tag:'角标结论'},
 demo:{brow:'报价重写',title:'长期锁电合同报价在一年内几乎翻倍',item:'20 年期核电直供均价',from:'$48 / MWh',to:'$92 / MWh',tag:'涨幅 +91%'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.45,.45), after=u>=.5, w=Math.min(B.w,1060), h=B.V?420:360;
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-h/2)}px;width:${f1(w)}px;height:${h}px;background:#0b0e14;padding:38px;display:flex;flex-direction:column;justify-content:center;align-items:center;position:relative">
   <div class="ke-mono" style="font-size:24px;color:#98a4b8;letter-spacing:.12em">${esc(p.item??'PRICE BOARD')}</div>
   <div style="position:relative;margin-top:22px;padding:14px 36px;background:#161b24;border-radius:12px;border:1px solid rgba(255,255,255,.12)">
    <div class="ke-num" style="font-size:${B.V?96:136}px;color:${after?'#f4df9e':'#94a3b8'}">${esc(after?p.to:p.from)}</div>
    <div style="position:absolute;left:0;right:0;top:50%;height:3px;background:rgba(0,0,0,.75)"></div>
   </div>
   ${p.tag?`<span class="ke-pill red" style="position:absolute;right:26px;top:24px;transform:rotate(4deg);font-size:24px;opacity:${f3(C((u-.5)*2))}">${esc(p.tag)}</span>`:''}</div>`;
 };
});

// 18. scramble 悬念乱码解数字
reg('scramble',{
 name:'悬念乱码解数', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'揭晓关键底牌数字前制造悬念：字符从随机数字一位位锁定成真实大数',
 avoid:'只在全片 1–2 处最关键的揭秘数字上用',
 params:'title, brow, value, label',
 help:{value:'最终解出的数字',label:'数字下方解释'},
 demo:{brow:'账本揭秘',title:'扣除所有一次性补贴后，真实单车毛利只剩这个数',value:'$1,420',label:'远低于市场原先预估的 $4,800'}
},(p,c,B)=>{
 const target=String(p.value??'$0');
 return t=>{
  const u=prog(t,c.t0+.1,.7), locked=Math.floor(u*target.length);
  const chars='0123456789';
  const out=[...target].map((ch,i)=>{
   if(i<locked||!/\d/.test(ch))return ch;
   return chars[Math.floor((t*27+i*7))%10];
  }).join('');
  return `<div style="position:absolute;left:0;right:0;top:${f1(B.cy-130)}px;text-align:center">
   <div class="ke-num" style="font-size:${B.V?150:220}px;color:#f4df9e;text-shadow:0 12px 44px rgba(223,180,95,.28)">${esc(out)}</div>
   ${p.label?`<div style="font-size:${B.V?30:36}px;color:#cbd5e1;margin-top:20px;font-weight:600;opacity:${f3(u)}">${esc(p.label)}</div>`:''}</div>`;
 };
});

// 19. placelist 多地名大字清单
reg('placelist',{
 name:'多地名大字清单', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'“从加州设计、到台湾代工、再到得州建厂”：几行超大号地名依次点亮配短注',
 avoid:'超过 5 个地名会太长',
 params:'title, brow, places([{name, role, color}])',
 help:{places:'[{name, role, color?}]'},
 demo:{brow:'全球接力',title:'一颗顶级芯片的诞生，横跨三大洲',places:[
  {name:'硅谷',role:'架构设计与算法定义',color:'#4e88db'},
  {name:'新竹',role:'先进制程晶圆代工',color:'#dfb45f'},
  {name:'阿姆斯特丹',role:'极紫外光刻机核心供应',color:'#4fb87d'},
  {name:'得克萨斯',role:'百兆瓦超算中心部署',color:'#d9534f'}
 ]}
},(p,c,B)=>{
 const ps=p.places??[], ts=stepTimes(c,ps,c.t0+.1,c.t1);
 return t=>{
  const rows=ps.map((pl,i)=>{
   const u=prog(t,ts[i],.4), clr=colorOf(pl.color,i);
   return `<div style="display:flex;align-items:baseline;gap:24px;margin-bottom:${B.V?34:24}px;opacity:${f3(u)};transform:translateX(${f1((1-u)*28)}px);flex-wrap:wrap">
    <span style="font-size:${B.V?64:82}px;font-weight:900;color:${clr};line-height:1">${esc(pl.name)}</span>
    <span style="font-size:${B.V?26:32}px;color:#e2e8f0;font-weight:600">${esc(pl.role??'')}</span></div>`;
  }).join('');
  return `<div style="position:absolute;left:${B.x0+(B.V?10:60)}px;right:${B.W-B.x1}px;top:${B.y0+28}px">${rows}</div>`;
 };
});

// 20. metaline 等宽口径角标卡
reg('metaline',{
 name:'等宽口径数据卡', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'极简财经终端感：顶部一行等宽小字写清数据口径/周期，中间压住单个核心结论或数字',
 avoid:'注意守规矩 16：口径说明可以放，网址署名统一进简介',
 params:'meta, value, caption, sub',
 help:{meta:'顶部等宽口径行',value:'核心数字/词',caption:'主解释'},
 demo:{meta:'METRIC: GLOBAL CAPEX · PERIOD: FY2026E · UNIT: USD',value:'$7,250 亿',caption:'四大云厂商年度资本开支合计',sub:'较 2023 年基数翻了超过三倍'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.45), w=Math.min(B.w,1280);
  return `<div class="ke-card hl" style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-210)}px;width:${f1(w)}px;padding:${B.V?36:48}px;opacity:${f3(u)}">
   <div class="ke-mono" style="font-size:20px;color:#dfb45f;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:14px;letter-spacing:.08em">${esc(p.meta??'DATA METRIC')}</div>
   <div class="ke-num" style="font-size:${B.V?116:168}px;color:#fff;margin-top:26px">${esc(p.value)}</div>
   <div style="font-size:${B.V?32:38}px;font-weight:700;color:#f4df9e;margin-top:12px">${esc(p.caption??'')}</div>
   ${p.sub?`<div style="font-size:24px;color:#98a4b8;margin-top:10px">${esc(p.sub)}</div>`:''}</div>`;
 };
});

// 21. commentpop 评论区观点弹出
reg('commentpop',{
 name:'评论区观点弹出', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'展示“评论区都在问什么”或市场各方代表性声音，一条条向上顶出',
 avoid:'别放真实素人可识别隐私头像，用泛化角色名',
 params:'title, brow, comments([{user, text, likes, hl}])',
 help:{comments:'[{user, text, likes?, hl?}]'},
 demo:{brow:'市场争议',title:'财报一出，投资人评论区彻底分成两派',comments:[
  {user:'多头基金经理',text:'只要订单排到明年年底，高估值就完全站得住脚。',likes:'2.1k'},
  {user:'空头分析师',text:'大客户自己都在造替代芯片，明年增速一旦掉头就是双杀。',likes:'3.4k',hl:true},
  {user:'散户观察员',text:'别猜顶了，先看下季度云厂商资本开支指引。',likes:'1.6k'}
 ]}
},(p,c,B)=>{
 const cs=p.comments??[], ts=stepTimes(c,cs,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1060), x=B.cx-w/2;
  const rows=cs.map((cm,i)=>{
   const u=prog(t,ts[i],.4);
   return `<div class="ke-card ${cm.hl?'hl':''}" style="padding:22px 28px;margin-bottom:18px;opacity:${f3(u)};transform:translateY(${f1((1-u)*28)}px)">
    <div style="display:flex;justify-content:space-between;margin-bottom:8px">
     <b style="font-size:22px;color:${cm.hl?'#f4df9e':'#8cb4f5'}">${esc(cm.user)}</b>
     ${cm.likes?`<span style="font-size:20px;color:#98a4b8">▲ ${esc(cm.likes)}</span>`:''}
    </div>
    <div style="font-size:${B.V?26:29}px;color:#fff;line-height:1.5">${esc(cm.text)}</div></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+24}px;width:${f1(w)}px">${rows}</div>`;
 };
});

// 22. arrowtag 箭头指向标签
reg('arrowtag',{
 name:'箭头指向标签', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false,
 use:'实拍或主体图上啪地贴出一枚醒目标签，带曲线箭头精准指明关键主角',
 avoid:'单镜只指 1 个主角，多点标注改用 freezelabels',
 params:'title, brow, img, label, x(0..1), y(0..1)',
 help:{img:'底图',label:'贴标文字',x:'指向点横比例',y:'指向点纵比例'},
 demo:{brow:'一眼看清',title:'真正值钱的不是外面的壳，是里面这块板',img:PH+'chip.jpg',label:'单颗售价 $3.5 万',x:.52,y:.56}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.2,.45), w=B.V?B.w:Math.min(B.w,1320), h=B.V?680:B.h-36, x=B.cx-w/2, y=B.cy-h/2;
  const tx=x+(p.x??.5)*w, ty=y+(p.y??.55)*h, lx=Math.max(x+140,tx-220), ly=Math.max(y+80,ty-170);
  const svg=`<path d="M${f1(lx+100)},${f1(ly+30)} Q${f1(lx+180)},${f1(ty-60)} ${f1(tx)},${f1(ty)}" fill="none" stroke="#dfb45f" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${f3(1-u)}"/>`
   +`<circle cx="${f1(tx)}" cy="${f1(ty)}" r="10" fill="#dfb45f" opacity="${f3(u)}"/>`;
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px"><img src="${p.img??PH+'chip.jpg'}" class="ke-img"></div>
   <svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>
   <div style="position:absolute;left:${f1(lx-120)}px;top:${f1(ly-28)}px;background:#dfb45f;color:#111;padding:12px 26px;border-radius:10px;font-size:28px;font-weight:900;transform:rotate(-3deg) scale(${f3(.85+.15*u)});opacity:${f3(u)};box-shadow:0 12px 30px rgba(0,0,0,.55)">${esc(p.label??'重点')}</div>`;
 };
});

// 23. followcta 关注点击引导
reg('followcta',{
 name:'关注点击引导', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'片尾 2 秒极简关注引导：鼠标移向关注按钮点击，按钮平滑切换为“已关注”',
 avoid:'不要放在片中打断核心内容',
 params:'account, tagline, btnText',
 help:{account:'账号名',tagline:'一句话定位',btnText:'按钮字'},
 demo:{account:'华尔街账本',tagline:'把复杂的商业和财经，算成一笔人话账',btnText:'关注账号'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.55), clicked=t>=c.t0+.85;
  const cx=B.cx, cy=B.cy, mx=lerp(cx+260,cx+60,u), my=lerp(cy+220,cy+72,u);
  return `<div class="ke-card hl" style="position:absolute;left:${f1(cx-(B.V?420:480))}px;top:${f1(cy-180)}px;width:${B.V?840:960}px;padding:46px;text-align:center">
    <div style="font-size:${B.V?44:54}px;font-weight:900;color:#fff">${esc(p.account??'账号名')}</div>
    <div style="font-size:26px;color:#98a4b8;margin-top:14px">${esc(p.tagline??'')}</div>
    <div style="margin-top:34px"><span style="display:inline-block;padding:16px 52px;border-radius:999px;font-size:28px;font-weight:800;background:${clicked?'#283040':'#dfb45f'};color:${clicked?'#f4df9e':'#111'};border:2px solid #dfb45f">${clicked?'✓ 已关注':esc(p.btnText??'+ 关注')}</span></div></div>
   <svg style="position:absolute;left:${f1(mx)}px;top:${f1(my)}px;width:46px;height:46px;z-index:20" viewBox="0 0 24 24"><path d="M4 2l16 10-7 2-3 8z" fill="#fff" stroke="#111" stroke-width="1.6"/></svg>`;
 };
});

// 24. outro 统一片尾落版
reg('outro',{
 name:'统一片尾落版', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:false, noHead:true,
 use:'标准片尾落版：账号名 + 一句话定位 + 下期预告/风险提示 + AI 辅助说明',
 avoid:'只放在全片最后一镜',
 params:'name, tagline, nextHint, disclaimer',
 help:{name:'栏目/账号名',tagline:'定位句',nextHint:'下期预告或互动提问',disclaimer:'免责与AI说明'},
 demo:{name:'WALLSTREET EXPLAINER',tagline:'真新闻 · 真数据 · 算清每一笔商业账',nextHint:'评论区聊聊：你觉得这轮算力投资能回本吗？',disclaimer:'内容仅作商业与财经解读，不构成任何投资建议 · 含部分 AI 辅助视觉演绎'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5), w=Math.min(B.w,1160);
  return `<div style="position:absolute;left:${f1(B.cx-w/2)}px;top:${f1(B.cy-210)}px;width:${f1(w)}px;text-align:center;opacity:${f3(u)};transform:translateY(${f1((1-u)*18)}px)">
   <div class="ke-num" style="font-size:${B.V?64:88}px;color:#f4df9e;letter-spacing:.08em">${esc(p.name??'WALLSTREET EXPLAINER')}</div>
   <div style="font-size:${B.V?28:34}px;color:#fff;font-weight:700;margin-top:16px">${esc(p.tagline??'')}</div>
   ${p.nextHint?`<div class="ke-card" style="display:inline-block;margin-top:36px;padding:18px 34px;font-size:25px;color:#e2e8f0">${esc(p.nextHint)}</div>`:''}
   ${p.disclaimer?`<div style="font-size:19px;color:#64748b;margin-top:40px">${esc(p.disclaimer)}</div>`:''}</div>`;
 };
});

// 25. broadcastframe 纪实常驻外框（横屏专属）
reg('broadcastframe',{
 name:'纪实节目外框', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:true, vertAlt:'vp-photo', noHead:true,
 use:'华尔街深度专题纪录片外框：四角细标 + 左上栏目名 + 顶部进度刻度 + 右上计时 + 中央实拍画面',
 avoid:'仅限横屏 16:9！',
 params:'showName, chapter, img, headline',
 help:{showName:'栏目名',chapter:'章节编号',img:'主画面',headline:'下方字幕标题'},
 demo:{showName:'深度拆解 · SPECIAL',chapter:'CH.02',img:PH+'city.jpg',headline:'当华尔街开始重估算力折旧周期'}
},(p,c,B)=>{
 return t=>{
  const u=C((t-c.t0)/Math.max(1,c.t1-c.t0)), sec=Math.floor(t), mm=String(Math.floor(sec/60)).padStart(2,'0'), ss=String(sec%60).padStart(2,'0');
  return `<div style="position:absolute;inset:36px;border:1px solid rgba(223,180,95,.38);border-radius:8px;overflow:hidden">
   <img src="${p.img??PH+'city.jpg'}" class="ke-img" style="filter:brightness(.72)">
   <div style="position:absolute;left:0;right:0;top:0;height:56px;background:rgba(10,12,17,.84);border-bottom:1px solid rgba(223,180,95,.35);display:flex;align-items:center;justify-content:space-between;padding:0 26px">
    <span class="ke-mono" style="font-size:20px;color:#dfb45f;font-weight:700">${esc(p.showName??'SPECIAL REPORT')} · ${esc(p.chapter??'CH.01')}</span>
    <div style="width:460px;height:6px;background:rgba(255,255,255,.15);border-radius:3px;overflow:hidden"><div style="width:${f1(u*100)}%;height:100%;background:#dfb45f"></div></div>
    <span class="ke-mono" style="font-size:20px;color:#e2e8f0">TC 00:${mm}:${ss}</span>
   </div>
   ${p.headline?`<div style="position:absolute;left:48px;bottom:84px;background:rgba(10,12,17,.88);border-left:5px solid #dfb45f;padding:18px 30px;font-size:40px;font-weight:800;color:#fff">${esc(p.headline)}</div>`:''}</div>`;
 };
});

// 26. sidebullets 侧边要点滑入（横屏专属）
reg('sidebullets',{
 name:'侧边要点滑入', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:true, vertAlt:'v-host-cards 或 vp-list',
 use:'左侧展示人物/实拍主图，右侧依次滑入 3–4 条精炼要点卡片',
 avoid:'仅限横屏 16:9！竖屏请用 v-host-cards 或 vp-list',
 params:'title, brow, img, bullets([{head, sub}])',
 help:{img:'左侧主图',bullets:'右侧滑入要点数组'},
 demo:{brow:'三大信号',title:'这三个细节已经提前剧透了财报走向',img:PH+'stage.jpg',bullets:[
  {head:'库存周转天数突然拉长',sub:'下游提货节奏明显放缓'},
  {head:'资本开支指引转向谨慎',sub:'不再给出全年翻倍承诺'},
  {head:'高管减持窗口密集触发',sub:'高位套现创三年新高'}
 ]}
},(p,c,B)=>{
 const bs=p.bullets??[], ts=stepTimes(c,bs,c.t0+.15,c.t1);
 return t=>{
  const lw=760, rx=B.x0+lw+44, rw=B.x1-rx;
  const cards=bs.map((b,i)=>{
   const u=prog(t,ts[i],.42);
   return `<div class="ke-card ${i===0?'hl':''}" style="padding:24px 28px;margin-bottom:20px;opacity:${f3(u)};transform:translateX(${f1((1-u)*34)}px)">
    <div style="font-size:28px;font-weight:800;color:#f4df9e">${i+1}. ${esc(b.head)}</div>
    ${b.sub?`<div style="font-size:22px;color:#cbd5e1;margin-top:6px">${esc(b.sub)}</div>`:''}</div>`;
  }).join('');
  return `<div class="ke-win" style="position:absolute;left:${B.x0}px;top:${B.y0+16}px;width:${lw}px;height:${B.h-32}px"><img src="${p.img??PH+'stage.jpg'}" class="ke-img"></div>
   <div style="position:absolute;left:${rx}px;top:${B.y0+16}px;width:${f1(rw)}px">${cards}</div>`;
 };
});

// 27. danmaku 克制版舆情弹幕（横屏专属）
reg('danmaku',{
 name:'克制版舆情弹幕', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:true, vertAlt:'commentpop',
 use:'演“全网热议/众说纷纭”：多条半透明灰金短评横向飘过，中央突出定格最扎心的一条',
 avoid:'仅限横屏 16:9！保持克制灰金色，绝不用五颜六色花哨字体',
 params:'title, brow, lines([短评]), highlight',
 help:{lines:'飘过的舆情短评数组',highlight:'居中高亮主评'},
 demo:{brow:'全网沸腾',title:'',lines:['又要涨价了吗？','算力真的用得完吗？','电费比芯片还贵了','财报看着不错但股价跌了','大客户都在自研替代','泡沫还是革命？'],highlight:'“故事讲了三年，今年终于要看真现金流了”'}
},(p,c,B)=>{
 const ls=p.lines??[];
 return t=>{
  const u=prog(t,c.t0+.35,.45);
  const flies=ls.map((s,i)=>{
   const y=B.y0+24+(i%5)*118, spd=220+(i%3)*70, x=1920-((t-c.t0)*spd+i*360)%2600;
   return `<div style="position:absolute;left:${f1(x)}px;top:${y}px;white-space:nowrap;font-size:30px;color:rgba(203,213,225,.42);font-weight:600">${esc(s)}</div>`;
  }).join('');
  return flies+`<div class="ke-card hl" style="position:absolute;left:${B.cx-520}px;top:${B.cy-90}px;width:1040px;padding:34px 44px;text-align:center;font-size:40px;font-weight:900;color:#f4df9e;opacity:${f3(u)};transform:scale(${f3(.92+.08*u)});z-index:20">${esc(p.highlight??'')}</div>`;
 };
});

// 28. speakerframe 16:9 纪实取景框（横屏专属）
reg('speakerframe',{
 name:'纪实取景框', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:true, vertAlt:'v-host', noHead:true,
 use:'给采访、发布会现场或口播画面套上 16:9 电影摄影机取景角标、REC 红点与时间码，增强现场纪实感',
 avoid:'仅限横屏 16:9！',
 params:'img, speaker, role, location',
 help:{img:'人物/现场图',speaker:'姓名',role:'身份',location:'地点标签'},
 demo:{img:PH+'crowd.jpg',speaker:'发布会现场实录',role:'FY2027 财报媒体问答',location:'SANTA CLARA · LIVE'}
},(p,c,B)=>{
 return t=>{
  const sec=Math.floor(t), blink=Math.floor(t*2)%2===0;
  return `<div style="position:absolute;inset:0"><img src="${p.img??PH+'crowd.jpg'}" class="ke-img" style="filter:brightness(.82)"></div>
   <div style="position:absolute;inset:48px;border:1px solid rgba(255,255,255,.22)">
    <div style="position:absolute;left:24px;top:20px;display:flex;align-items:center;gap:10px;font-size:22px;font-weight:700" class="ke-mono">
     <i style="width:14px;height:14px;border-radius:50%;background:#d9534f;opacity:${blink?1:.25}"></i>REC · ${esc(p.location??'CAM A')}</div>
    <div class="ke-mono" style="position:absolute;right:24px;top:20px;font-size:22px;color:#e2e8f0">ISO 800 · 30FPS · 00:00:${String(sec).padStart(2,'0')}</div>
    <div style="position:absolute;left:32px;bottom:76px;background:rgba(12,15,21,.88);border-left:5px solid #dfb45f;padding:16px 28px">
     <div style="font-size:36px;font-weight:800;color:#fff">${esc(p.speaker??'')}</div>
     <div style="font-size:22px;color:#f4df9e;margin-top:4px">${esc(p.role??'')}</div></div></div>`;
 };
});

// 29. sourcesroll 片尾来源滚动页（横屏专属）
reg('sourcesroll',{
 name:'片尾来源清单页', pack:'ext_editorial', group:'编辑部大字与口播', horizOnly:true, vertAlt:'outro',
 use:'片尾 3 秒把全片用到的财报、研报、数据出处整洁排成两栏清单（专业纪录片收尾）',
 avoid:'仅限横屏 16:9！只放核实过的真实出处，不要留占位文字',
 params:'title, brow, items([{name, detail}])',
 help:{items:'[{name, detail}] 来源清单'},
 demo:{brow:'REFERENCES & CREDITS',title:'本期核心数据与素材出处',items:[
  {name:'SEC EDGAR 10-K / 10-Q',detail:'四大云厂商 2025–2026 财年正式财报'},
  {name:'Yahoo Finance',detail:'COMEX 黄金期货日收盘历史序列'},
  {name:'Reuters / Financial Times',detail:'北美电网接入周期与核电长协报道'},
  {name:'Wikimedia Commons',detail:'实景照片（CC BY-SA 4.0 许可）'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.1,c.t1);
 return t=>{
  const cols=2, gap=24, cw=(B.w-gap)/2;
  return `<div style="position:absolute;left:${B.x0}px;top:${B.y0+20}px;width:${B.w}px;display:grid;grid-template-columns:repeat(${cols},${f1(cw)}px);gap:${gap}px">`
   +items.map((it,i)=>{
    const u=prog(t,ts[i],.38);
    return `<div class="ke-card" style="padding:24px 28px;opacity:${f3(u)};transform:translateY(${f1((1-u)*16)}px)">
     <div style="font-size:26px;font-weight:800;color:#f4df9e">${esc(it.name)}</div>
     <div style="font-size:21px;color:#cbd5e1;margin-top:8px">${esc(it.detail??'')}</div></div>`;
   }).join('')+`</div>`;
 };
});
})();

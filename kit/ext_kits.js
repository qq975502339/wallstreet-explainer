// kit/ext_kits.js —— 成套版式扩展包（12 个：封面三件套 3 + 竖屏二代挂件 4 + 横屏栏目长片 5）
// 交互结构与版式比例借鉴 xiaolin-talk-kit (coverkit / talk2 / wide, MIT)，全部按 wallstreet-explainer 的 Playwright + 原生 JS 底座与华尔街暗金视觉独立实现。
(()=>{
const X=window.KIT_EXT;
const {reg,esc,prog,clamp,colorOf,fmtVal,stepTimes,f1,f2,f3,lerp}=X;

// 辅助：把颜色转为亮度 0..1，决定强调色上的字用深色还是白色
function lumOf(hex){
 const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());
 if(!m)return .5;
 const n=parseInt(m[1],16);
 return (.299*(n>>16)+.587*((n>>8)&255)+.114*(n&255))/255;
}
function demoImg(src,fallback){return src||fallback||'/kit/assets/ph/stage.jpg';}

// ════════════ 1. 封面三件套（3 个：cover_a / cover_b / cover_c） ════════════

function coverRender(layout,p,c,B){
 const W=B.W,H=B.H,wide=W>H,U=Math.min(W,H)/1080;
 const bg=p.bg||'#0a0c10',hot=p.hot||'#e5b85c',fg=p.fg||'#f4f2ec',onHot=lumOf(hot)>.55?'#14120e':'#ffffff';
 const l1=p.l1||'黄金暴涨真相',l2=p.l2||'央行在买什么',tag=p.tag||'深度拆解',brand=p.brand||'华尔街深观察';
 const chips=(p.chips||[['3100+','美元/盎司'],['1080吨','央行净买']]).slice(0,3);
 const pos=`${f1((p.faceX??.5)*100)}% ${f1((p.faceY??.32)*100)}%`;
 const img=demoImg(p.img,'assets/kit/ph/stage.jpg');
 const n=Math.max(l1.length,l2.length,4);
 const fs=Math.min(wide?144:162,((wide?W*.48:W-128*U)/n)*.96);
 const tagHTML=tag?`<div class="kk-cov-tag" style="left:${f1(64*U)}px;top:${f1(64*U)}px;background:${hot};color:${onHot};font-size:${f1(38*U)}px;padding:${f1(8*U)}px ${f1(22*U)}px">${esc(tag)}</div>`:'';
 const chipsHTML=chips.length?`<div class="kk-cov-chips" style="gap:${f1(18*U)}px;margin-top:${f1(32*U)}px">`+chips.map(([a,b])=>`<div class="kk-cov-chip" style="padding:${f1(10*U)}px ${f1(22*U)}px"><div class="kk-cov-cv" style="font-size:${f1(46*U)}px">${esc(a)}</div><div class="kk-cov-cl" style="font-size:${f1(23*U)}px">${esc(b)}</div></div>`).join('')+`</div>`:'';
 const brandHTML=brand?`<div class="kk-cov-brand" style="left:${f1(64*U)}px;bottom:${f1(54*U)}px;gap:${f1(14*U)}px;font-size:${f1(30*U)}px"><span style="width:${f1(14*U)}px;height:${f1(14*U)}px;background:${hot}"></span><span>${esc(brand)}</span></div>`:'';

 return t=>{
  const u=prog(t,c.t0,.35);
  if(layout==='A'){
   const ih=wide?H:H*.62;
   return `<div class="kk-cov" style="background:${bg};opacity:${f3(u)}">
    <div style="position:absolute;left:${wide?f1(W*.42):0}px;top:0;width:${wide?f1(W*.58):W}px;height:${f1(ih)}px;overflow:hidden">
     <img src="${esc(img)}" style="width:100%;height:100%;object-fit:cover;object-position:${pos}">
     <div style="position:absolute;inset:0;background:${wide?`linear-gradient(90deg,${bg} 0%,transparent 48%)`:`linear-gradient(180deg,transparent 42%,${bg} 100%)`}"></div>
    </div>${tagHTML}
    <div style="position:absolute;left:${f1(64*U)}px;right:${f1(64*U)}px;top:${wide?f1(H*.26):f1(ih-140*U)}px">
     <div class="kk-cov-big" style="font-size:${f1(fs)}px;color:${fg}">${esc(l1)}</div>
     <div class="kk-cov-big" style="font-size:${f1(fs)}px;color:${hot}">${esc(l2)}</div>
     ${chipsHTML}
    </div>${brandHTML}</div>`;
  }
  if(layout==='B'){
   return `<div class="kk-cov" style="background:#000;opacity:${f3(u)}">
    <img src="${esc(img)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${pos}">
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,transparent 28%,transparent 48%,rgba(0,0,0,.9) 100%)"></div>${tagHTML}
    <div style="position:absolute;left:0;right:0;bottom:${f1((wide?110:220)*U)}px;text-align:center">
     <div class="kk-cov-big" style="font-size:${f1(fs*1.04)}px;color:#fff;-webkit-text-stroke:${f1(16*U)}px #000;paint-order:stroke fill">${esc(l1)}</div>
     <div class="kk-cov-big" style="font-size:${f1(fs*1.04)}px;color:${hot};-webkit-text-stroke:${f1(16*U)}px #000;paint-order:stroke fill;transform:rotate(-2deg);margin-top:${f1(8*U)}px">${esc(l2)}</div>
    </div>${brandHTML}</div>`;
  }
  const th=wide?H:Math.max(H*.42,(tag?240:160)*U+fs*2.5);
  return `<div class="kk-cov" style="background:${bg};opacity:${f3(u)}">
   <div style="position:absolute;left:${wide?f1(W*.46):0}px;top:${wide?0:f1(th-40*U)}px;width:${wide?f1(W*.54):W}px;height:${wide?H:f1(H-th+40*U)}px;overflow:hidden">
    <img src="${esc(img)}" style="width:100%;height:100%;object-fit:cover;object-position:${pos}">
   </div>
   <div style="position:absolute;left:0;top:0;width:${wide?f1(W*.52):W}px;height:${f1(th)}px;background:${hot};clip-path:${wide?'polygon(0 0,100% 0,86% 100%,0 100%)':'polygon(0 0,100% 0,100% 86%,0 100%)'}"></div>
   <div style="position:absolute;left:${f1(64*U)}px;top:${wide?f1(H*.24):f1(140*U)}px">
    ${tag?`<div style="display:inline-block;background:${onHot};color:${hot};font-weight:900;font-size:${f1(36*U)}px;padding:${f1(6*U)}px ${f1(20*U)}px;margin-bottom:${f1(20*U)}px">${esc(tag)}</div>`:''}
    <div class="kk-cov-big" style="font-size:${f1(fs)}px;color:${onHot}">${esc(l1)}</div>
    <div class="kk-cov-big" style="font-size:${f1(fs)}px;color:${onHot};text-decoration:underline;text-decoration-thickness:${f1(11*U)}px;text-underline-offset:${f1(14*U)}px">${esc(l2)}</div>
   </div>
   <div style="position:absolute;left:${f1(64*U)}px;bottom:${f1(120*U)}px">${chipsHTML}</div>${brandHTML}</div>`;
 };
}

reg('cover_a',{
 name:'封面 A · 大字压底',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'配合 scripts/cover.mjs 一键导出抖音/视频号/B站三尺寸封面；大字压底、主图渐变融暗、附 2–3 枚核对数字小卡',
 avoid:'标题每行不要超过 8–10 字；人像图务必传 faceX/faceY 防止文字压脸',
 params:'img, tag, l1, l2, chips, brand, bg, hot, faceX, faceY',
 demo:{img:'assets/kit/ph/stage.jpg',tag:'深度拆解',l1:'黄金暴涨真相',l2:'央行在买什么',chips:[['3100+','美元/盎司'],['1080吨','央行净买']],brand:'华尔街深观察'}
},(p,c,B)=>coverRender('A',p,c,B));

reg('cover_b',{
 name:'封面 B · 满图描边大字',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'主图极有视觉冲击力（特写人像、新闻现场）时用，满图暗角配粗描边倾斜大字，信息流辨识度极高',
 avoid:'不要在复杂杂乱背景上不加暗角硬放细字；最多两行标题',
 params:'img, tag, l1, l2, brand, hot, faceX, faceY',
 demo:{img:'assets/kit/ph/chip.jpg',tag:'2026 必看',l1:'英伟达护城河',l2:'还能守多久',brand:'华尔街深观察'}
},(p,c,B)=>coverRender('B',p,c,B));

reg('cover_c',{
 name:'封面 C · 撞色斜切分屏',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'观点犀利、对比强烈的话题封面：半幅强暖金/主题色斜切色块 + 反色大字，另半幅高清人像/素材',
 avoid:'不要用低对比度灰背景配亮色字；斜切块里字数宜短（4–7 字/行）',
 params:'img, tag, l1, l2, chips, brand, hot, faceX, faceY',
 demo:{img:'assets/kit/ph/city.jpg',tag:'硬核数据',l1:'美元信用重构',l2:'三条暗线拆解',chips:[['23%','央行净购金占比']],brand:'华尔街深观察'}
},(p,c,B)=>coverRender('C',p,c,B));

// ════════════ 2. 竖屏二代挂件（4 个：vband / vchest / vheadside / vbandstat） ════════════

reg('vband',{
 name:'竖屏素材带 + 圆头像 + 进度牌',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'爆款财经竖屏最高频版式：中间 1080×842 放横屏素材，上下自动垫同源放大虚化底，右上大圆头像，底部挂贯穿进度牌',
 avoid:'不要把重要图表压到 1620px 以下的平台黑边区；单张素材停留建议 2–4 秒',
 params:'img, avatar, caption, items, active, tag, bandTop, bandH',
 demo:{img:'assets/kit/ph/city.jpg',avatar:'assets/kit/ph/face_a.jpg',tag:'第二章 · 定价权',caption:'这背后其实是三条暗线',items:['避险情绪','去美元化','定价权转移'],active:1}
},(p,c,B)=>{
 const V=B.V,img=demoImg(p.img,'assets/kit/ph/city.jpg'),av=demoImg(p.avatar,'assets/kit/ph/face_a.jpg');
 const items=p.items||['避险情绪','去美元化','定价权'],act=p.active??1;
 const bTop=V?(p.bandTop??454):180,bH=V?(p.bandH??842):620;
 return t=>{
  const u=prog(t,c.t0,.3),z=lerp(1,1.045,clamp((t-c.t0)/Math.max(1.5,c.d)));
  return `<div class="kk-vband" style="opacity:${f3(u)}">
   <div class="kk-vband-blur" style="height:${V?1620:B.H}px"><img src="${esc(img)}"></div>
   <div class="kk-vband-win" style="top:${bTop}px;height:${bH}px">
    <img src="${esc(img)}" style="transform:scale(${f3(z)})">
   </div>
   ${p.tag?`<div class="kk-chtag" style="top:${V?290:70}px"><div class="kk-chtag-body">${esc(p.tag)}</div></div>`:''}
   <div class="kk-vbubble" style="${V?'right:86px;top:244px;width:280px;height:280px':'right:80px;top:64px;width:230px;height:230px'}">
    <img src="${esc(av)}">
   </div>
   ${p.caption?`<div class="kk-sub71" style="top:${V?1332:bTop+bH+36}px;font-size:${V?60:48}px">${esc(p.caption)}</div>`:''}
   <div class="kk-prog" style="top:${V?1444:bTop+bH+120}px;left:${V?60:260}px;right:${V?60:260}px">
    ${items.map((x,i)=>`<div class="kk-prog-item${i===act?' on':''}">${esc(x)}</div>`).join('')}
   </div>
  </div>`;
 };
});

reg('vchest',{
 name:'全屏胸口卡片 + 章节旗 + 频道标',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'真人全屏口播拆解“3 种玩法 / 4 个步骤”时用：左上挂章节旗，胸口排一排状态卡片（讲到哪张亮金），底边压频道角标',
 avoid:'胸口卡片不要超过 4 张；严格压在胸口以下、字幕以上，绝不遮脸',
 params:'bgImg, badge, chapter, cards(title,sub,tag,tone,on), channel, caption',
 demo:{bgImg:'assets/kit/ph/stage.jpg',badge:'第二章',chapter:'央行购金三条路',cards:[{title:'买 ETF',sub:'纸黄金',tone:'dark',on:false},{title:'运实物',sub:'金条回国',tag:'重点',tone:'gold',on:true},{title:'货币互换',sub:'本币结算',tone:'dark',on:false}],channel:'华尔街深观察',caption:'先把金条直接运回国内金库'}
},(p,c,B)=>{
 const V=B.V,bgImg=demoImg(p.bgImg,'assets/kit/ph/stage.jpg');
 const cards=p.cards||[{title:'玩法一',tone:'dark',on:false},{title:'玩法二',tag:'重点',tone:'gold',on:true},{title:'玩法三',tone:'dark',on:false}];
 const ats=stepTimes(c,cards,c.t0,c.t1,.18);
 return t=>{
  const u=prog(t,c.t0,.3);
  return `<div class="kk-vchest" style="opacity:${f3(u)}">
   <div class="kk-vchest-bg" style="height:${V?1620:B.H}px"><img src="${esc(bgImg)}"><div class="kk-vchest-shade"></div></div>
   ${p.chapter?`<div class="kk-chtag" style="top:${V?290:76}px">${p.badge?`<div class="kk-chtag-badge">${esc(p.badge)}</div>`:''}<div class="kk-chtag-body">${esc(p.chapter)}</div></div>`:''}
   <div class="kk-chest-row" style="top:${V?1030:620}px;left:${V?56:160}px;right:${V?56:160}px">
    ${cards.map((cd,i)=>{
     const pu=prog(t,ats[i],.28),on=cd.on!==false,tone=cd.tone||(on?'gold':'dark');
     return `<div class="kk-card2 tone-${tone}${on?'':' off'}" style="opacity:${f3(pu*(on?1:.5))};transform:translateY(${f1((1-pu)*36)}px) scale(${f3(.88+.12*pu)})">
      ${cd.tag?`<div class="kk-card2-tag">${esc(cd.tag)}</div>`:''}
      <div class="kk-card2-t">${esc(cd.title)}</div>
      ${cd.sub?`<div class="kk-card2-s">${esc(cd.sub)}</div>`:''}
     </div>`;
    }).join('')}
   </div>
   ${p.caption?`<div class="kk-sub71" style="top:${V?1332:860}px;font-size:${V?60:48}px">${esc(p.caption)}</div>`:''}
   ${p.channel?`<div class="kk-chan" style="top:${V?1586:968}px"><span>${esc(p.channel)}</span></div>`:''}
  </div>`;
 };
});

reg('vheadside',{
 name:'头侧双人对比贴纸',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'全屏口播对比两家公司/两位主角/两种路线时，左右头侧各贴一枚头像+粗描边名称，讲到谁谁亮、另一侧自动灰暗退后',
 avoid:'不要放在人脸正前方；每侧标签控制在 2–5 字',
 params:'bgImg, left(name,tag,img), right(name,tag,img), focus(left|right|both), caption',
 demo:{bgImg:'assets/kit/ph/stage.jpg',left:{tag:'压利率',name:'美联储',img:'assets/kit/ph/face_b.jpg'},right:{tag:'买实物',name:'新兴央行',img:'assets/kit/ph/face_c.jpg'},focus:'left',caption:'美联储高利率也没挡住买盘'}
},(p,c,B)=>{
 const V=B.V,bgImg=demoImg(p.bgImg,'assets/kit/ph/stage.jpg');
 const L=p.left||{tag:'甲方',name:'传统巨头',img:'assets/kit/ph/face_b.jpg'};
 const R=p.right||{tag:'乙方',name:'新入局者',img:'assets/kit/ph/face_c.jpg'};
 const foc=p.focus||'left';
 return t=>{
  const u=prog(t,c.t0,.32);
  const sideCard=(item,side,lit)=>`
   <div class="kk-hs ${side}${lit?'':' dim'}" style="top:${V?250:150}px;${side}:${V?44:120}px;opacity:${f3(u*(lit?1:.48))};transform:scale(${f3((.75+.25*u)*(lit?1:.88))}) rotate(${side==='left'?-3:3}deg)">
    ${item.tag?`<div class="kk-hs-tag">${esc(item.tag)}</div>`:''}
    <div class="kk-hs-img"><img src="${esc(demoImg(item.img,'assets/kit/ph/face_b.jpg'))}"></div>
    <div class="kk-hs-name">${esc(item.name)}</div>
   </div>`;
  return `<div class="kk-vchest">
   <div class="kk-vchest-bg" style="height:${V?1620:B.H}px"><img src="${esc(bgImg)}"><div class="kk-vchest-shade"></div></div>
   ${sideCard(L,'left',foc==='left'||foc==='both')}
   ${sideCard(R,'right',foc==='right'||foc==='both')}
   ${p.caption?`<div class="kk-sub71" style="top:${V?1332:880}px;font-size:${V?60:48}px">${esc(p.caption)}</div>`:''}
  </div>`;
 };
});

reg('vbandstat',{
 name:'素材带大数字 + 竖排概念标题',pack:'kits',group:'封面与栏目套组',noHead:true,noNote:true,
 use:'在素材带上盖半透暗幕弹出核心巨型数字（或右侧采访原话大引号），左上配竖排概念大标题，一帧给足概念+数据+画面',
 avoid:'不要同时塞满数字和长段落引语，二选一保持呼吸感',
 params:'img, avatar, sideTitle, sideEn, value, unit, label, quote, caption',
 demo:{img:'assets/kit/ph/servers.jpg',avatar:'assets/kit/ph/face_a.jpg',sideTitle:'美元信用重构',sideEn:'MONETARY SHIFT',value:'23',unit:'%',label:'央行年度净购金占全球总需求',caption:'连续三年突破一千吨大关'}
},(p,c,B)=>{
 const V=B.V,img=demoImg(p.img,'assets/kit/ph/servers.jpg'),av=demoImg(p.avatar,'assets/kit/ph/face_a.jpg');
 const bTop=V?454:180,bH=V?842:640;
 return t=>{
  const u=prog(t,c.t0,.35),sp=prog(t,c.t0,.5);
  return `<div class="kk-vband" style="opacity:${f3(u)}">
   <div class="kk-vband-blur" style="height:${V?1620:B.H}px"><img src="${esc(img)}"></div>
   <div class="kk-vband-win" style="top:${bTop}px;height:${bH}px">
    <img src="${esc(img)}">
    <div class="kk-bstat-mask">
     ${p.quote
       ? `<div class="kk-bquote"><div class="kk-bquote-mark">”</div>${(Array.isArray(p.quote)?p.quote:[p.quote]).map(line=>`<div>${esc(line)}</div>`).join('')}</div>`
       : `<div class="kk-bstat-lbl">${esc(p.label||'核心占比')}</div>
          <div class="kk-bstat-val" style="transform:scale(${f3(lerp(1.32,1,sp))})">${esc(p.value??'23')}<span>${esc(p.unit??'%')}</span></div>`
     }
    </div>
   </div>
   ${p.sideTitle?`<div class="kk-sidetitle" style="left:${V?48:72}px;top:${V?88:72}px">
     <div class="kk-st-zh" style="clip-path:inset(0 0 ${f1((1-sp)*100)}% 0)">${esc(p.sideTitle)}</div>
     ${p.sideEn?`<div class="kk-st-en">${esc(p.sideEn)}</div>`:''}
   </div>`:''}
   <div class="kk-vbubble" style="${V?'right:86px;top:244px;width:260px;height:260px':'right:72px;top:60px;width:210px;height:210px'}">
    <img src="${esc(av)}">
   </div>
   ${p.caption?`<div class="kk-sub71" style="top:${V?1332:bTop+bH+48}px;font-size:${V?60:48}px">${esc(p.caption)}</div>`:''}
  </div>`;
 };
});

// ════════════ 3. 横屏栏目长片套组（5 个：wideside / widecard / widebanner / wideframe / widedata） ════════════

function wideChrome(p,bodyHTML){
 const chs=p.chapters||['前言','全球博弈','产业王牌','历史镜鉴','结语'];
 const cur=clamp(p.chapterIdx??1,0,chs.length-1);
 const channel=p.channel||'华尔街深观察';
 return `<div class="kk-wide">
  <div class="kk-wide-top">${chs.map((c,i)=>`<div class="kk-wch${i===cur?' on':''}">${esc(c)}</div>`).join('')}</div>
  <div class="kk-wide-mid">
   ${bodyHTML}
   ${p.caption?`<div class="kk-wsub">${esc(p.caption)}</div>`:''}
  </div>
  <div class="kk-wide-bot"><span class="kk-wline"></span><span class="kk-wchan">${esc(channel)}</span><span class="kk-wline r"></span></div>
 </div>`;
}

reg('wideside',{
 name:'长片 · 顶栏导航 + 人让位右素材窗',pack:'kits',group:'封面与栏目套组',horizOnly:true,vertAlt:'vband',noHead:true,noNote:true,
 use:'8–14 分钟横屏深度长片核心版式：顶部常驻章节导航条（当前章亮金）+ 底部频道条 + 左侧主持人自动让位 + 右侧金边大素材窗 + 悬浮黑板大词',
 avoid:'横屏长片专用，竖屏请改用 vband；章节总数控制在 4–6 章，标题字数尽量对仗',
 params:'chapters, chapterIdx, channel, hostImg, mediaImg, popWord, caption',
 demo:{chapters:['前言','全球博弈','产业王牌','历史镜鉴','结语'],chapterIdx:1,channel:'华尔街深观察',hostImg:'assets/kit/ph/face_a.jpg',mediaImg:'assets/kit/ph/city.jpg',popWord:'定价权',caption:'真正决定利润分配的是整条供应链'}
},(p,c,B)=>{
 const hImg=demoImg(p.hostImg,'assets/kit/ph/face_a.jpg'),mImg=demoImg(p.mediaImg,'assets/kit/ph/city.jpg');
 return t=>{
  const u=prog(t,c.t0,.35),z=lerp(1,1.04,clamp((t-c.t0)/Math.max(1.5,c.d)));
  const body=`
   <div class="kk-wside-host"><img src="${esc(hImg)}"></div>
   <div class="kk-wside-win" style="opacity:${f3(u)};transform:scale(${f3(.94+.06*u)})">
    <img src="${esc(mImg)}" style="transform:scale(${f3(z)})">
   </div>
   ${p.popWord?`<div class="kk-wpop" style="opacity:${f3(u)};transform:scale(${f3(lerp(1.35,1,u))}) rotate(-3deg)">${esc(p.popWord)}</div>`:''}`;
  return wideChrome(p,body);
 };
});

reg('widecard',{
 name:'长片 · 左素材窗 + 右主持人名片卡',pack:'kits',group:'封面与栏目套组',horizOnly:true,vertAlt:'vchest',noHead:true,noNote:true,
 use:'深度长片切入数据/案例时，左侧放 1200px 大素材窗，右侧挂“主持人上半身 + 金线斜体姓名/身份条”名片卡',
 avoid:'横屏长片专用；名片身份条最多两行简短头衔，不要写长简历',
 params:'chapters, chapterIdx, channel, mediaImg, hostImg, name, role, caption',
 demo:{chapters:['前言','全球博弈','产业王牌','历史镜鉴','结语'],chapterIdx:2,channel:'华尔街深观察',mediaImg:'assets/kit/ph/servers.jpg',hostImg:'assets/kit/ph/face_a.jpg',name:'陈明远',role:'宏观财经\n深度研究员',caption:'从矿山到精炼的每一步都有隐性壁垒'}
},(p,c,B)=>{
 const hImg=demoImg(p.hostImg,'assets/kit/ph/face_a.jpg'),mImg=demoImg(p.mediaImg,'assets/kit/ph/servers.jpg');
 return t=>{
  const u=prog(t,c.t0,.35);
  const body=`
   <div class="kk-wcard-left" style="opacity:${f3(u)}"><img src="${esc(mImg)}"></div>
   <div class="kk-wcard-right" style="opacity:${f3(u)};transform:translateX(${f1((1-u)*40)}px)">
    <div class="kk-wcard-pic"><img src="${esc(hImg)}"></div>
    <div class="kk-wcard-info">
     <div class="kk-wcard-name">${esc(p.name||'主讲人')}</div>
     <div class="kk-wcard-role">${esc(p.role||'宏观财经\n深度观察').replace(/\n/g,'<br>')}</div>
    </div>
   </div>`;
  return wideChrome(p,body);
 };
});

reg('widebanner',{
 name:'长片 · 满屏素材 + 暗红竖幅 + 圆头像',pack:'kits',group:'封面与栏目套组',horizOnly:true,vertAlt:'vbandstat',noHead:true,noNote:true,
 use:'一章里切进命名小节（如「生产与计价的错配」）时，满屏铺素材、左侧滑出暗红金边竖幅、右上挂金边大圆头像',
 avoid:'横屏长片专用；竖幅文字 6–12 字最耐看，不要写满整段话',
 params:'chapters, chapterIdx, channel, mediaImg, hostImg, bannerText, caption',
 demo:{chapters:['前言','全球博弈','产业王牌','历史镜鉴','结语'],chapterIdx:2,channel:'华尔街深观察',mediaImg:'assets/kit/ph/chip.jpg',hostImg:'assets/kit/ph/face_a.jpg',bannerText:'生产与计价的错配',caption:'产能在这里，定价权却在万里之外'}
},(p,c,B)=>{
 const hImg=demoImg(p.hostImg,'assets/kit/ph/face_a.jpg'),mImg=demoImg(p.mediaImg,'assets/kit/ph/chip.jpg');
 return t=>{
  const u=prog(t,c.t0,.4);
  const body=`
   <div class="kk-wfull"><img src="${esc(mImg)}"></div>
   <div class="kk-wbanner" style="transform:translateX(${f1((u-1)*240)}px);opacity:${f3(u)}">
    <div class="kk-wbanner-txt">${esc(p.bannerText||'生产与计价的错配')}</div>
   </div>
   <div class="kk-wcircle" style="opacity:${f3(u)}"><img src="${esc(hImg)}"></div>`;
  return wideChrome(p,body);
 };
});

reg('wideframe',{
 name:'长片 · 暗红绒布双金线画框',pack:'kits',group:'封面与栏目套组',horizOnly:true,vertAlt:'vband',noHead:true,noNote:true,
 use:'长片里讲历史典故、打比方或回顾档案照片时，把素材放进暗红绒布底 + 双金线画框中，左下配小方头像，仪式感极强',
 avoid:'不要整集都用画框，只留给“讲故事 / 历史类比”段落，和科技数据面板拉开反差',
 params:'chapters, chapterIdx, channel, mediaImg, hostImg, topicTag, caption',
 demo:{chapters:['前言','全球博弈','产业王牌','历史镜鉴','结语'],chapterIdx:3,channel:'华尔街深观察',mediaImg:'assets/kit/ph/crowd.jpg',hostImg:'assets/kit/ph/face_a.jpg',topicTag:'1971 · 布雷顿森林',caption:'历史上每一次货币锚松动都伴随剧烈重估'}
},(p,c,B)=>{
 const hImg=demoImg(p.hostImg,'assets/kit/ph/face_a.jpg'),mImg=demoImg(p.mediaImg,'assets/kit/ph/crowd.jpg');
 return t=>{
  const u=prog(t,c.t0,.38);
  const body=`
   <div class="kk-wframe-bg" style="opacity:${f3(u)}">
    <div class="kk-wframe-border">
     <div class="kk-wframe-in"><img src="${esc(mImg)}"><div class="kk-wframe-vig"></div></div>
    </div>
    ${p.topicTag?`<div class="kk-wtopic">${esc(p.topicTag)}</div>`:''}
    <div class="kk-wavatar"><img src="${esc(hImg)}"></div>
   </div>`;
  return wideChrome(p,body);
 };
});

reg('widedata',{
 name:'长片 · 10格图标量化数据面板',pack:'kits',group:'封面与栏目套组',horizOnly:true,vertAlt:'grid',noHead:true,noNote:true,
 use:'连讲一组百分比或份额数据时（如 60% 电动车、80% 光伏），玻璃卡片上大数字滚上去，下方 10 格图标同步点亮，一目了然',
 avoid:'只适合百分比或 0–10 刻度占比；多方横向对比可传入 rows 自动切换对比条模式',
 params:'chapters, chapterIdx, channel, title, indexLabel, label, value, unit, icon, rows, note',
 demo:{chapters:['前言','全球博弈','产业王牌','历史镜鉴','结语'],chapterIdx:2,channel:'华尔街深观察',title:'全球新能源产能份额',indexLabel:'01',label:'光伏组件全球制造占比',value:80,unit:'%',icon:'◆',caption:'核心制造环节的集中度远超市场预期'}
},(p,c,B)=>{
 const rows=p.rows;
 return t=>{
  const u=prog(t,c.t0,.45),sp=prog(t,c.t0,.85);
  let card='';
  if(rows&&rows.length){
   const mx=Math.max(...rows.map(r=>r.value||1),1);
   card=`<div class="kk-wdata-card rows">
    <div class="kk-wdata-h">${esc(p.title||'关键指标对比')}</div>
    ${p.note?`<div class="kk-wdata-n">${esc(p.note)}</div>`:''}
    <div class="kk-wcbars">${rows.map((r,i)=>{
     const rp=prog(t,c.t0+.15+i*.18,.65),w=clamp((r.value/mx)*100*rp,0,100);
     return `<div class="kk-wcrow"><div class="kk-wcn">${esc(r.name)}</div><div class="kk-wct"><div class="kk-wcf" style="width:${f1(w)}%;background:${r.color||'linear-gradient(90deg,#b8943f,#f7e3a1)'}"></div></div><div class="kk-wcv">${fmtVal(Math.round(r.value*rp))}</div></div>`;
    }).join('')}</div>
   </div>`;
  }else{
   const val=(p.value??80)*sp,lit=Math.round(((p.unit==='%'?(p.value??80)/10:10))*sp);
   card=`<div class="kk-wdata-card">
    <div class="kk-wdata-top"><span>${esc(p.indexLabel||'01')}</span> | ${esc(p.label||'占比份额')}</div>
    <div class="kk-wdata-val">${Math.round(val)}<span>${esc(p.unit??'%')}</span></div>
    <div class="kk-wdata-icons">${Array.from({length:10}).map((_,i)=>`<div class="kk-wicon${i<lit?' on':''}">${esc(p.icon||'■')}</div>`).join('')}</div>
   </div>`;
  }
  const body=`<div class="kk-wdata-bg" style="opacity:${f3(u)}">
   ${p.title&&!rows?`<div class="kk-wdata-title">${esc(p.title)}<span> ·</span></div>`:''}
   ${card}
  </div>`;
  return wideChrome(p,body);
 };
});
})();

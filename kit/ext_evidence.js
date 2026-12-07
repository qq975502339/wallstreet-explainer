// kit/ext_evidence.js —— 第 2 期：扒财报 / 网页 / 设备 / 实拍证据（22 个：16 个横竖屏通用 + 6 个横屏专属）
// 思路借鉴 msaysay/ningdirector（MIT），按华尔街深石墨+暖金画风与横竖屏自适应架构独立重写。
(()=>{
const X=window.KIT_EXT; if(!X)throw Error('请先载入 ext_core.js');
const {reg,esc,prog,stepTimes,colorOf,lerp,C,E,f1,f2,f3}=X;
const PH='assets/kit/ph/';

// 1. redact 揭开涂黑
reg('redact',{
 name:'揭开涂黑', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'“公告没写明的那部分”“原话其实是”：黑色涂抹条平滑滑走露出真相文字',
 avoid:'不要伪造文件原文；单页涂黑揭示别超过 3 处',
 params:'title, brow, docTitle, lines([{text, secret}])',
 help:{docTitle:'文件抬头',lines:'[{text, secret?}]'},
 demo:{brow:'隐藏条款',title:'财报附注里被忽略的关键一句',docTitle:'FORM 10-K · NOTE 14',lines:[
  {text:'公司 2026 财年云基础设施资本开支继续扩大；'},
  {text:'其中超过 62% 的采购订单绑定了三年不可撤销算力协议。',secret:true},
  {text:'若下游需求放缓，折旧压力将直接计入次年营业成本。',secret:true}
 ]}
},(p,c,B)=>{
 const lines=p.lines??[], ts=stepTimes(c,lines,c.t0+.25,c.t1);
 return t=>{
  const w=Math.min(B.w,1160), x=B.cx-w/2, h=B.V?680:480, y=B.cy-h/2;
  const body=lines.map((ln,i)=>{
   const u=prog(t,ts[i],.5);
   if(!ln.secret)return `<div style="margin-bottom:24px;color:#2c3442">${esc(ln.text)}</div>`;
   return `<div style="position:relative;margin-bottom:24px;display:inline-block;padding:4px 8px;border-radius:6px;background:rgba(223,180,95,.24);color:#111;font-weight:700">${esc(ln.text)}
    <span style="position:absolute;inset:0;background:#11141a;border-radius:4px;transform-origin:100% 50%;transform:scaleX(${f3(1-u)})"></span></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;min-height:${h}px;background:#f5f2ea;color:#1b2029;border-radius:14px;padding:${B.V?36:48}px;box-shadow:0 28px 80px rgba(0,0,0,.62)">
   <div class="ke-mono" style="font-size:20px;color:#8a6b28;border-bottom:2px solid #ded7c7;padding-bottom:14px;margin-bottom:26px;font-weight:700">${esc(p.docTitle??'CONFIDENTIAL DOCUMENT')}</div>
   <div style="font-size:${B.V?30:34}px;line-height:1.65">${body}</div></div>`;
 };
});

// 2. pagescroll 长网页滚动
reg('pagescroll',{
 name:'长网页滚动', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'把一份长财报、长报道或网页从上往下过一遍，滑到重点处稳稳停住',
 avoid:'图片分辨率太低滚起来会糊；滚太快观众看不清',
 params:'title, brow, url, img, fromY(0..1), toY(0..1), badge',
 help:{url:'地址栏文字',img:'长网页截图',toY:'最终停住的滚动比例 0..1'},
 demo:{brow:'原始网页',title:'把整份公告往下拉，关键写在底部',url:'https://sec.gov/Archives/edgar/10k-2026',img:PH+'news_a.jpg',fromY:0,toY:.55,badge:'关键段落'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,Math.max(.8,(c.t1-c.t0)*.65));
  const pos=lerp(p.fromY??0,p.toY??.55,u);
  const w=B.V?B.w:Math.min(B.w,1320), h=B.V?B.h-80:B.h-30, x=B.cx-w/2, y=B.y0+15;
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px">
   <div class="ke-win-bar"><i class="ke-dot r"></i><i class="ke-dot y"></i><i class="ke-dot g"></i><div class="ke-url">${esc(p.url??'https://news.example.com')}</div></div>
   <div style="position:relative;width:100%;height:calc(100% - 44px);overflow:hidden;background:#fff">
    <img src="${p.img??PH+'news_a.jpg'}" style="width:100%;height:175%;object-fit:cover;transform:translateY(${f2(-pos*42)}%)">
    ${p.badge?`<div class="ke-pill" style="position:absolute;right:24px;bottom:24px;background:rgba(15,18,25,.9);opacity:${f3(C((u-.7)/.3))}">${esc(p.badge)}</div>`:''}
   </div></div>`;
 };
});

// 3. pagetour 页面巡游
reg('pagetour',{
 name:'页面巡游', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'一张长页面上有 2–3 个要点：镜头依次停靠并用金框精准标出',
 avoid:'超过 3 个停靠点会晕镜，拆成两镜讲',
 params:'title, brow, img, stops([{x, y, w, h, label, at}])',
 help:{img:'页面图',stops:'[{x,y,w,h,label,at?}] 0..1 归一化框'},
 demo:{brow:'逐段核查',title:'同一份财报里藏着两处互相矛盾的口径',img:PH+'news_b.jpg',stops:[
  {x:.12,y:.22,w:.42,h:.16,label:'① 营收创下新高'},{x:.38,y:.56,w:.48,h:.18,label:'② 应收账款同步暴增'}
 ]}
},(p,c,B)=>{
 const stops=p.stops??[{x:.2,y:.3,w:.4,h:.2,label:'重点'}], ts=stepTimes(c,stops,c.t0+.15,c.t1);
 return t=>{
  let cur=0; for(let i=0;i<ts.length;i++)if(t>=ts[i])cur=i;
  const st=stops[cur], u=prog(t,ts[cur],.45);
  const w=B.V?B.w:Math.min(B.w,1320), h=B.h-30, x=B.cx-w/2, y=B.y0+15;
  const bx=st.x*w, by=st.y*(h-44), bw=st.w*w, bh=st.h*(h-44);
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px">
   <div class="ke-win-bar"><i class="ke-dot r"></i><i class="ke-dot y"></i><i class="ke-dot g"></i><div class="ke-url">${esc(p.url??'文档巡游 · 停靠点 '+(cur+1)+'/'+stops.length)}</div></div>
   <div style="position:relative;width:100%;height:calc(100% - 44px);overflow:hidden">
    <img src="${p.img??PH+'news_b.jpg'}" class="ke-img" style="filter:brightness(.72)">
    <div style="position:absolute;left:${f1(bx)}px;top:${f1(by)}px;width:${f1(bw)}px;height:${f1(bh)}px;border:4px solid #dfb45f;border-radius:10px;background:rgba(223,180,95,.16);box-shadow:0 0 0 9999px rgba(8,10,15,.42);opacity:${f3(u)}">
     <div style="position:absolute;left:0;top:-48px;background:#dfb45f;color:#111;font-weight:700;font-size:22px;padding:4px 14px;border-radius:8px;white-space:nowrap">${esc(st.label??'')}</div>
    </div></div></div>`;
 };
});

// 4. magnifier 放大镜
reg('magnifier',{
 name:'放大镜', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'页面保持不动，一枚圆形放大镜滑到角落小字或注脚上放大看清',
 avoid:'原图小字本身已糊成马赛克时放大也没用，请重截高清图',
 params:'title, brow, img, cx(0..1), cy(0..1), label',
 help:{img:'底图',cx:'焦点横比例 0..1',cy:'焦点纵比例 0..1',label:'说明标签'},
 demo:{brow:'细节放大',title:'魔鬼藏在页脚这行小字里',img:PH+'news_c.jpg',cx:.58,cy:.48,label:'附注：不含一次性补贴'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.65);
  const w=B.V?B.w:Math.min(B.w,1280), h=B.h-36, x=B.cx-w/2, y=B.y0+18;
  const lx=lerp(.25,p.cx??.55,u)*w, ly=lerp(.3,p.cy??.48,u)*h, r=B.V?135:155;
  const src=p.img??PH+'news_c.jpg';
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px">
   <img src="${src}" class="ke-img" style="filter:brightness(.65)">
   <div style="position:absolute;left:${f1(lx-r)}px;top:${f1(ly-r)}px;width:${r*2}px;height:${r*2}px;border-radius:50%;border:6px solid #dfb45f;overflow:hidden;box-shadow:0 20px 56px rgba(0,0,0,.75);background:#111">
    <img src="${src}" style="position:absolute;width:${f1(w*1.9)}px;height:${f1(h*1.9)}px;left:${f1(r-lx*1.9)}px;top:${f1(r-ly*1.9)}px;object-fit:cover">
   </div>
   ${p.label?`<div class="ke-pill" style="position:absolute;left:${f1(Math.min(w-320,Math.max(20,lx-120)))}px;top:${f1(Math.min(h-64,ly+r+16))}px;background:rgba(15,18,25,.94);opacity:${f3(u)}">${esc(p.label)}</div>`:''}</div>`;
 };
});

// 5. pageflip 文件翻页
reg('pageflip',{
 name:'文件翻页', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'从第一份材料像翻纸一样翻到下一份，演“翻开下一页更离谱”',
 avoid:'超过 4 页节奏会拖沓',
 params:'title, brow, pages([{head, img, caption}])',
 help:{pages:'[{head, img?, caption?}]'},
 demo:{brow:'连续材料',title:'翻开第二份文件，说法彻底变了',pages:[
  {head:'2024 年声明 · 第 1 页',img:PH+'news_a.jpg',caption:'当时承诺绝不涨价'},
  {head:'2026 年修订 · 第 2 页',img:PH+'news_b.jpg',caption:'两年后悄悄上调 35%'}
 ]}
},(p,c,B)=>{
 const pages=p.pages??[], ts=stepTimes(c,pages,c.t0+.1,c.t1);
 return t=>{
  let cur=0; for(let i=0;i<ts.length;i++)if(t>=ts[i])cur=i;
  const pg=pages[cur]??{}, u=prog(t,ts[cur],.45);
  const w=B.V?B.w-40:980, h=B.h-50, x=B.cx-w/2, y=B.y0+25, rot=(1-u)*-22;
  return `<div style="position:absolute;left:${f1(x+14)}px;top:${f1(y+14)}px;width:${f1(w)}px;height:${f1(h)}px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1)"></div>
   <div class="ke-card hl" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;overflow:hidden;transform-origin:0% 50%;transform:perspective(1400px) rotateY(${f2(rot)}deg);opacity:${f3(.3+.7*u)}">
    <div style="padding:18px 26px;background:rgba(12,15,21,.9);border-bottom:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center">
     <b style="font-size:24px;color:#f4df9e">${esc(pg.head??'')}</b><span class="ke-mono" style="color:#98a4b8">PAGE ${cur+1}/${pages.length}</span>
    </div>
    <div style="height:calc(100% - 120px);overflow:hidden"><img src="${pg.img??PH+'news_a.jpg'}" class="ke-img"></div>
    <div style="padding:14px 26px;font-size:24px;color:#fff;font-weight:600;background:rgba(12,15,21,.92)">${esc(pg.caption??'')}</div></div>`;
 };
});

// 6. searchtype 搜索打字
reg('searchtype',{
 name:'搜索打字', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'演“我顺手去搜了一下”：搜索框逐字打出关键词，下方结果条依次升起',
 avoid:'结果条超过 4 条看不完；必须填真实查到的结果标题',
 params:'title, brow, query, results([{title, source, snippet}])',
 help:{query:'搜索词',results:'[{title, source?, snippet?}]'},
 demo:{brow:'顺藤摸瓜',title:'搜了一下这个词，前三条全在报警',query:'AI 数据中心 电力缺口 2026',results:[
  {title:'北美电网接入排队时长突破 5 年',source:'Reuters · 2026-09',snippet:'新建大型数据中心被迫自建燃气轮机供电'},
  {title:'四大云厂商电力资本开支同比暴涨 88%',source:'Bloomberg · 2026-10',snippet:'电费与变电站成为算力扩张最大瓶颈'},
  {title:'核电重启协议创下近二十年最高单价',source:'FT · 2026-11',snippet:'科技公司锁定 20 年长期购电合同'}
 ]}
},(p,c,B)=>{
 const q=String(p.query??''), res=p.results??[], ts=stepTimes(c,res,c.t0+.55,c.t1);
 return t=>{
  const uq=prog(t,c.t0+.05,.5), typed=q.slice(0,Math.ceil(q.length*uq));
  const w=Math.min(B.w,1160), x=B.cx-w/2, y=B.y0+16;
  const rows=res.map((r,i)=>{
   const u=prog(t,ts[i],.4);
   return `<div class="ke-card" style="padding:20px 26px;margin-top:16px;opacity:${f3(u)};transform:translateY(${f1((1-u)*20)}px)">
    <div style="font-size:18px;color:#dfb45f;margin-bottom:6px">${esc(r.source??'')}</div>
    <div style="font-size:${B.V?26:28}px;font-weight:700;color:#fff">${esc(r.title)}</div>
    ${r.snippet?`<div style="font-size:21px;color:#98a4b8;margin-top:6px">${esc(r.snippet)}</div>`:''}</div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px">
   <div class="ke-card hl" style="padding:20px 28px;display:flex;align-items:center;gap:16px">
    <span style="font-size:28px;color:#dfb45f">⌕</span>
    <span style="font-size:${B.V?28:32}px;color:#fff;font-weight:600">${esc(typed)}<i style="display:inline-block;width:3px;height:30px;background:#dfb45f;vertical-align:middle;margin-left:4px"></i></span>
   </div>${rows}</div>`;
 };
});

// 7. docextract 文件提要
reg('docextract',{
 name:'文件提要', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'从厚重的公告、合同、财报里抽出 2–3 个最要命的关键字段并排看',
 avoid:'字段超过 4 个会像表格，改用 v-table 或 compare',
 params:'title, brow, img, fields([{key, val, hl}])',
 help:{img:'原文件图',fields:'[{key, val, hl?}]'},
 demo:{brow:'条款拆解',title:'120 页合同，真正致命的就这三条',img:PH+'news_d.jpg',fields:[
  {key:'最低采购承诺',val:'$180 亿 / 3 年',hl:true},{key:'违约赔偿条款',val:'全额支付未履约差额'},{key:'优先供货权',val:'不保证交付时点'}
 ]}
},(p,c,B)=>{
 const fs=p.fields??[], ts=stepTimes(c,fs,c.t0+.2,c.t1);
 return t=>{
  const imgBox=B.V
   ?`left:${B.x0}px;top:${B.y0}px;width:${B.w}px;height:340px`
   :`left:${B.x0}px;top:${B.y0+16}px;width:620px;height:${B.h-32}px`;
  const listBox=B.V
   ?`left:${B.x0}px;top:${B.y0+370}px;width:${B.w}px`
   :`left:${B.x0+660}px;top:${B.y0+16}px;width:${B.w-660}px`;
  const cards=fs.map((f,i)=>{
   const u=prog(t,ts[i],.42);
   return `<div class="ke-card ${f.hl?'hl':''}" style="padding:24px 28px;margin-bottom:18px;opacity:${f3(u)};transform:translateX(${f1((1-u)*24)}px)">
    <div style="font-size:21px;color:#dfb45f;font-weight:600">${esc(f.key)}</div>
    <div style="font-size:${B.V?30:34}px;font-weight:700;color:#fff;margin-top:6px">${esc(f.val)}</div></div>`;
  }).join('');
  return `<div class="ke-win" style="position:absolute;${imgBox}"><img src="${p.img??PH+'news_d.jpg'}" class="ke-img"></div>
   <div style="position:absolute;${listBox}">${cards}</div>`;
 };
});

// 8. socialpost 社交/论坛原帖卡
reg('socialpost',{
 name:'社交原帖卡', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'引用 X(Twitter)、微博、内网论坛或高管公开帖子的原话与互动热度',
 avoid:'必须逐字核实原帖与发布时间，严禁编造假社交帖',
 params:'title, brow, author, handle, date, text, stats({likes, reposts, replies})',
 help:{author:'作者名',handle:'账号',date:'日期',text:'正文',stats:'互动数'},
 demo:{brow:'当事人发声',title:'这条深夜帖子发出后，盘后直接跳水',author:'行业高管',handle:'@exec_official',date:'2026-11-17 23:14',text:'外界传言并不属实。公司当前现金流充裕，没有计划在未来两个季度启动任何外部股权融资。',stats:{likes:'4.2万',reposts:'8,600',replies:'3,120'}}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.45), w=Math.min(B.w,1060), x=B.cx-w/2, st=p.stats??{};
  return `<div class="ke-card hl" style="position:absolute;left:${f1(x)}px;top:${f1(B.cy-210)}px;width:${f1(w)}px;padding:${B.V?34:44}px;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
   <div style="display:flex;align-items:center;gap:18px;margin-bottom:24px">
    <div style="width:66px;height:66px;border-radius:50%;background:linear-gradient(135deg,#dfb45f,#7a5c1e);display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:#111">${esc((p.author??'A').slice(0,1))}</div>
    <div><div style="font-size:28px;font-weight:700;color:#fff">${esc(p.author)}</div>
     <div class="ke-mono" style="font-size:20px;color:#98a4b8">${esc(p.handle??'')} · ${esc(p.date??'')}</div></div>
   </div>
   <div style="font-size:${B.V?32:36}px;line-height:1.58;color:#f1f5f9">${esc(p.text)}</div>
   <div style="display:flex;gap:34px;margin-top:28px;padding-top:20px;border-top:1px solid rgba(255,255,255,.1);font-size:22px;color:#98a4b8">
    ${st.replies?`<span>评论 <b style="color:#fff">${esc(st.replies)}</b></span>`:''}
    ${st.reposts?`<span>转发 <b style="color:#fff">${esc(st.reposts)}</b></span>`:''}
    ${st.likes?`<span>点赞 <b style="color:#dfb45f">${esc(st.likes)}</b></span>`:''}
   </div></div>`;
 };
});

// 9. filmstrip 胶片时间条
reg('filmstrip',{
 name:'胶片时间条', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'一连串实拍历史画面像胶片带一样匀速滑过，演“这几年一路走来”',
 avoid:'严禁重复放同一张图凑长度；每张图需有明确年份/标注',
 params:'title, brow, frames([{img, caption}])',
 help:{frames:'[{img, caption}]'},
 demo:{brow:'历史回放',title:'四年四场发布会，主角一直在变',frames:[
  {img:PH+'stage.jpg',caption:'2023 · 概念发布'},{img:PH+'chip.jpg',caption:'2024 · 芯片量产'},{img:PH+'servers.jpg',caption:'2025 · 集群上线'},{img:PH+'city.jpg',caption:'2026 · 全球扩张'}
 ]}
},(p,c,B)=>{
 const fs=p.frames??[];
 return t=>{
  const u=C((t-c.t0)/Math.max(1,c.t1-c.t0)), cw=B.V?440:520, ch=B.V?320:360, gap=28;
  const shift=lerp(40,-Math.max(0,fs.length*(cw+gap)-B.w+80),u);
  const cards=fs.map(f=>`<div style="flex:0 0 ${cw}px;background:#11141c;border:2px solid rgba(223,180,95,.35);border-radius:12px;overflow:hidden">
   <div style="height:${ch}px;overflow:hidden"><img src="${f.img??PH+'stage.jpg'}" class="ke-img"></div>
   <div style="padding:14px 18px;font-size:24px;font-weight:700;color:#f4df9e;text-align:center">${esc(f.caption??'')}</div></div>`).join('');
  return `<div style="position:absolute;left:0;right:0;top:${f1(B.cy-(ch+86)/2)}px;padding:24px 0;background:rgba(10,12,17,.85);border-top:6px dashed rgba(223,180,95,.32);border-bottom:6px dashed rgba(223,180,95,.32);overflow:hidden">
   <div style="display:flex;gap:${gap}px;transform:translateX(${f1(shift)}px);padding:0 60px">${cards}</div></div>`;
 };
});

// 10. beforeafter 前后对比滑块
reg('beforeafter',{
 name:'前后对比滑块', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'同一个事物改造/换代前后的直观对比，一条暖金竖线划过切换画面',
 avoid:'两张图构图视角差距太大时划起来会怪',
 params:'title, brow, beforeImg, afterImg, beforeLabel, afterLabel',
 help:{beforeImg:'之前图',afterImg:'之后图',beforeLabel:'前标签',afterLabel:'后标签'},
 demo:{brow:'升级对比',title:'同样一座机房，两年后密度翻了三倍',beforeImg:PH+'site.jpg',afterImg:PH+'servers.jpg',beforeLabel:'2024 旧机柜',afterLabel:'2026 液冷集群'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.25,Math.max(.7,(c.t1-c.t0)*.58)), pct=lerp(18,82,u);
  const w=B.V?B.w:Math.min(B.w,1360), h=B.V?640:B.h-40, x=B.cx-w/2, y=B.cy-h/2;
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px">
   <img src="${p.afterImg??PH+'servers.jpg'}" class="ke-img" style="position:absolute;inset:0">
   <div style="position:absolute;inset:0;clip-path:inset(0 ${f2(100-pct)}% 0 0)"><img src="${p.beforeImg??PH+'site.jpg'}" class="ke-img" style="filter:saturate(.4)"></div>
   <div style="position:absolute;top:0;bottom:0;left:${f2(pct)}%;width:4px;background:#dfb45f;box-shadow:0 0 18px rgba(223,180,95,.8)">
    <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:48px;height:48px;border-radius:50%;background:#dfb45f;color:#111;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px">⇄</div>
   </div>
   <span class="ke-pill" style="position:absolute;left:20px;top:20px;background:rgba(12,15,21,.88)">${esc(p.beforeLabel??'之前')}</span>
   <span class="ke-pill green" style="position:absolute;right:20px;top:20px;background:rgba(12,26,20,.9)">${esc(p.afterLabel??'之后')}</span></div>`;
 };
});

// 11. freezelabels 实拍定格引线标注
reg('freezelabels',{
 name:'定格引线标注', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'实拍画面定住，从关键部件/人物拉出折线标上“这是谁、那是什么”',
 avoid:'标注超过 4 个画面会像说明书',
 params:'title, brow, img, pins([{x, y, tx, ty, label}])',
 help:{img:'定格图',pins:'[{x,y,tx,ty,label}] 0..1 归一化坐标'},
 demo:{brow:'现场拆解',title:'一张发布会照片，藏着三个关键细节',img:PH+'chip.jpg',pins:[
  {x:.35,y:.45,tx:.12,ty:.22,label:'定制封装基板'},{x:.64,y:.52,tx:.76,ty:.28,label:'高速互联接口'},{x:.52,y:.7,tx:.68,ty:.82,label:'液冷散热模组'}
 ]}
},(p,c,B)=>{
 const pins=p.pins??[], ts=stepTimes(c,pins,c.t0+.15,c.t1);
 return t=>{
  const w=B.V?B.w:Math.min(B.w,1360), h=B.V?680:B.h-36, x=B.cx-w/2, y=B.cy-h/2;
  let svg='', html='';
  pins.forEach((pn,i)=>{
   const u=prog(t,ts[i],.4), px=x+pn.x*w, py=y+pn.y*h, tx=x+pn.tx*w, ty=y+pn.ty*h;
   svg+=`<line x1="${f1(px)}" y1="${f1(py)}" x2="${f1(lerp(px,tx,u))}" y2="${f1(lerp(py,ty,u))}" stroke="#dfb45f" stroke-width="3"/>`
    +`<circle cx="${f1(px)}" cy="${f1(py)}" r="9" fill="#dfb45f" stroke="#111" stroke-width="3" opacity="${f3(u)}"/>`;
   html+=`<div style="position:absolute;left:${f1(tx)}px;top:${f1(ty)}px;transform:translate(-50%,-50%);background:rgba(14,17,24,.92);border:2px solid #dfb45f;color:#fff;padding:8px 18px;border-radius:10px;font-size:23px;font-weight:700;white-space:nowrap;opacity:${f3(u)}">${esc(pn.label)}</div>`;
  });
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px"><img src="${p.img??PH+'chip.jpg'}" class="ke-img" style="filter:brightness(.78)"></div>
   <svg class="ke-svg" width="${B.W}" height="${B.H}">${svg}</svg>${html}`;
 };
});

// 12. textmask 字里看画面
reg('textmask',{
 name:'字里看画面', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false, noHead:true,
 use:'开场或大章节：巨型标题字的笔画镂空透出底层真实实拍画面',
 avoid:'文字超过 6 个字笔画会太细看不清里面的图',
 params:'text, brow, img',
 help:{text:'2-6 字巨型标题',img:'笔画里透出的图'},
 demo:{brow:'CHAPTER 01',text:'算力狂潮',img:PH+'servers.jpg'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.6), sc=lerp(1.12,1.0,u), fs=B.V?200:310;
  return `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:${B.V?280:60}px">
   ${p.brow?`<div class="ke-brow" style="margin-bottom:24px;opacity:${f3(u)}">${esc(p.brow)}</div>`:''}
   <div style="font-family:Shu,'Alimama ShuHeiTi','Microsoft YaHei',sans-serif;font-size:${fs}px;font-weight:900;line-height:1.05;letter-spacing:.06em;background-image:url(${p.img??PH+'servers.jpg'});background-size:cover;background-position:${f1(50+u*6)}% 50%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px rgba(223,180,95,.55);transform:scale(${f3(sc)});opacity:${f3(u)};text-align:center">${esc(p.text??'核心主题')}</div></div>`;
 };
});

// 13. cursorclick 光标点击演示
reg('cursorclick',{
 name:'光标点击演示', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'在软件或网页截图上演示“点这里”：光标滑到目标处点击并泛起暖金涟漪',
 avoid:'目标区域太小时先放大裁切原图',
 params:'title, brow, img, x(0..1), y(0..1), label',
 help:{img:'界面图',x:'点击横比例',y:'点击纵比例',label:'按钮说明'},
 demo:{brow:'功能演示',title:'只需点开这个隐藏开关，费用就会翻倍',img:PH+'app.jpg',x:.62,y:.44,label:'自动续费默认勾选'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.15,.55), uClick=prog(t,c.t0+.7,.4);
  const w=B.V?B.w:Math.min(B.w,1280), h=B.V?680:B.h-36, x=B.cx-w/2, y=B.cy-h/2;
  const cx=lerp(.18,p.x??.6,u)*w, cy=lerp(.75,p.y??.45,u)*h;
  const ripR=16+uClick*70, ripOp=(1-uClick)*.85;
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px">
   <img src="${p.img??PH+'app.jpg'}" class="ke-img">
   ${uClick>0?`<div style="position:absolute;left:${f1(cx-ripR)}px;top:${f1(cy-ripR)}px;width:${f1(ripR*2)}px;height:${f1(ripR*2)}px;border-radius:50%;border:4px solid #dfb45f;opacity:${f3(ripOp)}"></div>`:''}
   <svg style="position:absolute;left:${f1(cx)}px;top:${f1(cy)}px;width:44px;height:44px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.7))" viewBox="0 0 24 24"><path d="M4 2l16 10-7 2-3 8z" fill="#fff" stroke="#111" stroke-width="1.6"/></svg>
   ${p.label?`<div class="ke-pill" style="position:absolute;left:${f1(Math.max(20,cx-110))}px;top:${f1(Math.max(20,cy-62))}px;background:rgba(15,18,25,.92);opacity:${f3(uClick)}">${esc(p.label)}</div>`:''}</div>`;
 };
});

// 14. chatthread AI/客服对话流
reg('chatthread',{
 name:'对话流展示', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'展示和 AI 的一问一答、高管与分析师 Q&A 或聊天记录',
 avoid:'单屏超过 4 条消息看不完，请精简核心问答',
 params:'title, brow, messages([{role, name, text}])',
 help:{messages:'[{role:"user"|"ai", name?, text, at?}]'},
 demo:{brow:'电话会问答',title:'分析师一针见血，管理层避重就轻',messages:[
  {role:'user',name:'高盛分析师',text:'资本开支暴涨 80%，客户实际回本周期到底要几年？'},
  {role:'ai',name:'公司 CFO',text:'我们看到长期需求非常强劲，短期折旧处于可控区间。'},
  {role:'user',name:'市场解读',text:'翻译一下：短期还没算回本，先把故事讲下去。'}
 ]}
},(p,c,B)=>{
 const ms=p.messages??[], ts=stepTimes(c,ms,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1120), x=B.cx-w/2;
  const rows=ms.map((m,i)=>{
   const u=prog(t,ts[i],.42), isR=m.role==='user';
   return `<div style="display:flex;justify-content:${isR?'flex-end':'flex-start'};margin-bottom:22px;opacity:${f3(u)};transform:translateY(${f1((1-u)*22)}px)">
    <div class="ke-card ${isR?'hl':''}" style="max-width:78%;padding:22px 28px;border-radius:18px">
     <div style="font-size:19px;color:${isR?'#dfb45f':'#8cb4f5'};font-weight:700;margin-bottom:6px">${esc(m.name??(isR?'提问':'回复'))}</div>
     <div style="font-size:${B.V?26:29}px;line-height:1.5;color:#fff">${esc(m.text)}</div></div></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+24}px;width:${f1(w)}px">${rows}</div>`;
 };
});

// 15. notifications 突发通知堆叠
reg('notifications',{
 name:'突发通知堆叠', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'“消息一下子涌进来”：多条快讯/预警通知自上而下啪啪叠入',
 avoid:'超过 5 条太长；只放有来源的真实突发快讯',
 params:'title, brow, items([{app, time, text, urgent}])',
 help:{items:'[{app, time?, text, urgent?, at?}]'},
 demo:{brow:'突发连环爆',title:'短短一小时，三条利空接连弹出',items:[
  {app:'财经快讯',time:'14:02',text:'突发：监管机构正式启动反垄断调查',urgent:true},
  {app:'行情预警',time:'14:15',text:'股价盘中直线跳水，跌幅扩大至 9.4%',urgent:true},
  {app:'投行速评',time:'14:48',text:'两家券商紧急下调年度盈利预期'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.1,c.t1);
 return t=>{
  const w=Math.min(B.w,1020), x=B.cx-w/2;
  const rows=items.map((it,i)=>{
   const u=prog(t,ts[i],.38);
   return `<div class="ke-card ${it.urgent?'red':''}" style="padding:22px 28px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:16px;opacity:${f3(u)};transform:translateY(${f1((1-u)*-26)}px)">
    <div><div style="font-size:20px;color:${it.urgent?'#ff9b98':'#dfb45f'};font-weight:700">${esc(it.app??'通知')}</div>
     <div style="font-size:${B.V?27:30}px;color:#fff;font-weight:600;margin-top:6px">${esc(it.text)}</div></div>
    <span class="ke-mono" style="font-size:20px;color:#98a4b8;white-space:nowrap">${esc(it.time??'刚刚')}</span></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+30}px;width:${f1(w)}px">${rows}</div>`;
 };
});

// 16. taskrun 自动化任务状态
reg('taskrun',{
 name:'自动化任务进度', pack:'ext_evidence', group:'证据与网页设备', horizOnly:false,
 use:'展示流程一步步跑完：等待 → 执行中 → 完成打勾（或某步标失败）',
 avoid:'步骤超过 6 步会放不下',
 params:'title, brow, tasks([{name, note, fail}])',
 help:{tasks:'[{name, note?, fail?, at?}]'},
 demo:{brow:'执行链路',title:'四步流程跑下来，卡在了最后一步',tasks:[
  {name:'拉取官方财报数据',note:'0.8s'},{name:'核对 12 项核心指标',note:'1.4s'},{name:'交叉验证供应链订单',note:'2.1s'},{name:'现金流覆盖率校验',note:'未通过',fail:true}
 ]}
},(p,c,B)=>{
 const tasks=p.tasks??[], ts=stepTimes(c,tasks,c.t0+.15,c.t1);
 return t=>{
  const w=Math.min(B.w,1060), x=B.cx-w/2;
  const rows=tasks.map((tk,i)=>{
   const done=t>=ts[i]+.28, active=t>=ts[i]&&!done;
   const icon=done?(tk.fail?'✕':'✓'):(active?'◌':'·');
   const clr=done?(tk.fail?'#d9534f':'#4fb87d'):(active?'#dfb45f':'#64748b');
   return `<div class="ke-card ${done&&tk.fail?'red':(done?'green':'')}" style="padding:22px 28px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:18px">
     <span style="width:42px;height:42px;border-radius:50%;background:${clr}22;border:2px solid ${clr};color:${clr};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px">${icon}</span>
     <span style="font-size:${B.V?26:30}px;font-weight:700;color:#fff">${esc(tk.name)}</span>
    </div>
    <span class="ke-mono" style="font-size:21px;color:${clr}">${esc(done?(tk.note??'完成'):(active?'运行中...':'等待'))}</span></div>`;
  }).join('');
  return `<div style="position:absolute;left:${f1(x)}px;top:${B.y0+28}px;width:${f1(w)}px">${rows}</div>`;
 };
});

// 17. tabswitch 切换标签页（横屏专属）
reg('tabswitch',{
 name:'浏览器切标签页', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'pageflip 或 vp-newspile',
 use:'“我查了好几个网站”：同一个浏览器里在不同标签页之间依次切换对照',
 avoid:'仅限横屏 16:9！标签别超过 4 个',
 params:'title, brow, tabs([{label, url, img, caption}])',
 help:{tabs:'[{label, url?, img, caption?, at?}]'},
 demo:{brow:'多源查证',title:'连查三家权威网站，口径完全一致',tabs:[
  {label:'SEC 财报库',url:'sec.gov/edgar',img:PH+'news_a.jpg',caption:'官方年报披露营收口径'},
  {label:'路透社报道',url:'reuters.com/tech',img:PH+'news_b.jpg',caption:'供应链独立信源交叉印证'},
  {label:'交易所行情',url:'nasdaq.com/nvda',img:PH+'news_c.jpg',caption:'盘后成交量骤增 3 倍'}
 ]}
},(p,c,B)=>{
 const tabs=p.tabs??[], ts=stepTimes(c,tabs,c.t0+.1,c.t1);
 return t=>{
  let cur=0; for(let i=0;i<ts.length;i++)if(t>=ts[i])cur=i;
  const tb=tabs[cur]??{};
  const w=1420, h=B.h-24, x=B.cx-w/2, y=B.y0+12;
  const th=tabs.map((x,i)=>`<div style="padding:10px 24px;border-radius:10px 10px 0 0;font-size:21px;font-weight:700;background:${i===cur?'#242a38':'transparent'};color:${i===cur?'#f4df9e':'#8a95a8'};border-top:${i===cur?'3px solid #dfb45f':'3px solid transparent'}">${esc(x.label)}</div>`).join('');
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;height:${f1(h)}px">
   <div style="height:48px;background:#0d1016;display:flex;align-items:flex-end;padding:0 16px;gap:8px;border-bottom:1px solid rgba(255,255,255,.1)">${th}</div>
   <div class="ke-win-bar" style="height:40px"><div class="ke-url">${esc(tb.url??'')}</div></div>
   <div style="position:relative;height:calc(100% - 88px);overflow:hidden">
    <img src="${tb.img??PH+'news_a.jpg'}" class="ke-img">
    ${tb.caption?`<div style="position:absolute;left:24px;bottom:24px;background:rgba(12,15,21,.92);border-left:4px solid #dfb45f;padding:12px 22px;font-size:26px;font-weight:700;color:#fff;border-radius:8px">${esc(tb.caption)}</div>`:''}
   </div></div>`;
 };
});

// 18. paperduel 双文件左右对撞（横屏专属）
reg('paperduel',{
 name:'双文件对撞', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'vp-versus 或 pageflip',
 use:'两份公告、两份合同或双方声明左右并排亮出对撞，并盖上核查印章',
 avoid:'仅限横屏 16:9！竖屏并排放两张纸字小到看不见',
 params:'title, brow, left({head, img, stamp}), right({head, img, stamp})',
 help:{left:'左侧文件',right:'右侧文件'},
 demo:{brow:'正面打脸',title:'左手发声明否认，右手协议已经签字',left:{head:'公开澄清声明',img:PH+'news_a.jpg',stamp:'已证伪'},right:{head:'监管备案文件',img:PH+'news_b.jpg',stamp:'实锤'}}
},(p,c,B)=>{
 const L=p.left??{}, R=p.right??{};
 return t=>{
  const u1=prog(t,c.t0+.1,.45), u2=prog(t,c.t0+.35,.45), uS=prog(t,c.t0+.7,.3);
  const w=720, h=B.h-40, y=B.y0+20;
  const card=(o,x,u,clr)=>`<div class="ke-card" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;height:${f1(h)}px;overflow:hidden;opacity:${f3(u)};transform:translateY(${f1((1-u)*28)}px)">
   <div style="padding:16px 24px;font-size:26px;font-weight:700;color:${clr};background:rgba(10,12,17,.9)">${esc(o.head??'')}</div>
   <div style="position:relative;height:calc(100% - 62px)"><img src="${o.img??PH+'news_a.jpg'}" class="ke-img">
    ${o.stamp?`<div style="position:absolute;right:26px;bottom:26px;border:4px solid ${clr};color:${clr};background:rgba(12,15,21,.85);padding:6px 20px;font-size:36px;font-weight:900;border-radius:8px;transform:rotate(-8deg) scale(${f3(1.4-.4*uS)});opacity:${f3(uS)}">${esc(o.stamp)}</div>`:''}
   </div></div>`;
  return card(L,B.cx-w-44,u1,'#d9534f')+`<div style="position:absolute;left:${B.cx-32}px;top:${B.cy-32}px;width:64px;height:64px;border-radius:50%;background:#dfb45f;color:#111;font-weight:900;font-size:26px;display:flex;align-items:center;justify-content:center;z-index:20">VS</div>`+card(R,B.cx+44,u2,'#4fb87d');
 };
});

// 19. covercarousel 封面横排轮播（横屏专属）
reg('covercarousel',{
 name:'封面横排轮播', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'vp-photo 或 v-collage',
 use:'几本书、几款产品、几期财报横排展开，当前聚焦的一张居中放大',
 avoid:'仅限横屏 16:9！建议 3–5 张图',
 params:'title, brow, items([{img, title, sub}])',
 help:{items:'[{img, title, sub?}]'},
 demo:{brow:'产品矩阵',title:'从消费级到数据中心，三代旗舰排开',items:[
  {img:PH+'chip.jpg',title:'H100 时代',sub:'训练起步'},{img:PH+'servers.jpg',title:'B200 机柜',sub:'算力主力'},{img:PH+'site.jpg',title:'下一代集群',sub:'百兆瓦级'}
 ]}
},(p,c,B)=>{
 const items=p.items??[], ts=stepTimes(c,items,c.t0+.1,c.t1);
 return t=>{
  let cur=0; for(let i=0;i<ts.length;i++)if(t>=ts[i])cur=i;
  return items.map((it,i)=>{
   const d=i-cur, active=d===0, w=active?560:420, h=active?470:360;
   const cx=B.cx+d*470, cy=B.cy+10;
   return `<div class="ke-card ${active?'hl':''}" style="position:absolute;left:${f1(cx-w/2)}px;top:${f1(cy-h/2)}px;width:${w}px;height:${h}px;overflow:hidden;opacity:${active?1:.45};z-index:${active?15:5}">
    <div style="height:calc(100% - 96px);overflow:hidden"><img src="${it.img??PH+'chip.jpg'}" class="ke-img"></div>
    <div style="padding:14px 22px;text-align:center"><div style="font-size:28px;font-weight:700;color:#fff">${esc(it.title)}</div><div style="font-size:20px;color:#dfb45f">${esc(it.sub??'')}</div></div></div>`;
  }).join('');
 };
});

// 20. laptopframe 笔记本展示框（横屏专属）
reg('laptopframe',{
 name:'笔记本展示框', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'v-phone 或 vp-photo',
 use:'在极简深灰笔记本屏幕里展示网站、SaaS 软件或交易终端全貌',
 avoid:'仅限横屏 16:9！竖屏请改用 v-phone',
 params:'title, brow, img, label',
 help:{img:'屏幕截图',label:'右下角角标'},
 demo:{brow:'产品实测',title:'打开后台界面，所有成本一目了然',img:PH+'app.jpg',label:'实测界面 · 2026'}
},(p,c,B)=>{
 return t=>{
  const u=prog(t,c.t0+.1,.5), w=1100, h=610, x=B.cx-w/2, y=B.y0+16;
  return `<div style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;opacity:${f3(u)};transform:scale(${f3(.95+.05*u)})">
   <div style="width:${w}px;height:${h-34}px;background:#10131a;border:14px solid #2b313f;border-radius:20px 20px 6px 6px;overflow:hidden;position:relative;box-shadow:0 30px 70px rgba(0,0,0,.65)">
    <img src="${p.img??PH+'app.jpg'}" class="ke-img">
    ${p.label?`<span class="ke-pill" style="position:absolute;right:20px;bottom:20px;background:rgba(12,15,21,.9)">${esc(p.label)}</span>`:''}
   </div>
   <div style="width:${w+140}px;height:24px;margin-left:-70px;background:linear-gradient(180deg,#475063,#262b36);border-radius:0 0 18px 18px"></div></div>`;
 };
});

// 21. stepcallouts 操作步骤标注（横屏专属）
reg('stepcallouts',{
 name:'操作步骤标注', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'vp-list',
 use:'左侧界面截图钉上 ①②③ 编号，右侧同步依次点亮每一步说明',
 avoid:'仅限横屏 16:9！步骤别超 4 步',
 params:'title, brow, img, steps([{x, y, text}])',
 help:{img:'界面图',steps:'[{x, y, text, at?}]'},
 demo:{brow:'三步看懂',title:'普通投资者查财报只看这三个位置',img:PH+'news_a.jpg',steps:[
  {x:.25,y:.28,text:'先看经营现金流是否大于净利润'},{x:.62,y:.52,text:'再看资本开支占营收比例'},{x:.45,y:.74,text:'最后查附注里的长期采购承诺'}
 ]}
},(p,c,B)=>{
 const steps=p.steps??[], ts=stepTimes(c,steps,c.t0+.15,c.t1);
 return t=>{
  const iw=920, ih=B.h-36, ix=B.x0, iy=B.y0+18, rx=ix+iw+44, rw=B.x1-rx;
  let pins='', list='';
  steps.forEach((s,i)=>{
   const u=prog(t,ts[i],.4);
   pins+=`<div style="position:absolute;left:${f1(s.x*iw-22)}px;top:${f1(s.y*ih-22)}px;width:44px;height:44px;border-radius:50%;background:#dfb45f;color:#111;font-weight:900;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.6);opacity:${f3(u)}">${i+1}</div>`;
   list+=`<div class="ke-card ${t>=ts[i]?'hl':''}" style="padding:22px 24px;margin-bottom:18px;display:flex;gap:16px;align-items:center;opacity:${f3(.3+.7*u)}">
    <span style="flex:0 0 38px;height:38px;border-radius:50%;background:#dfb45f;color:#111;font-weight:900;font-size:20px;display:flex;align-items:center;justify-content:center">${i+1}</span>
    <span style="font-size:25px;color:#fff;font-weight:600">${esc(s.text)}</span></div>`;
  });
  return `<div class="ke-win" style="position:absolute;left:${ix}px;top:${iy}px;width:${iw}px;height:${f1(ih)}px"><img src="${p.img??PH+'news_a.jpg'}" class="ke-img">${pins}</div>
   <div style="position:absolute;left:${rx}px;top:${iy}px;width:${f1(rw)}px">${list}</div>`;
 };
});

// 22. terminal 终端命令（横屏专属）
reg('terminal',{
 name:'终端命令输出', pack:'ext_evidence', group:'证据与网页设备', horizOnly:true, vertAlt:'typewriter',
 use:'演示 AI 编程命令、开源工具执行与实测输出日志',
 avoid:'仅限横屏 16:9！单屏别超过 8 行输出',
 params:'title, brow, cmd, lines([{text, color}])',
 help:{cmd:'执行的命令行',lines:'[{text, color?}] 输出行'},
 demo:{brow:'开源实测',title:'一行命令跑完数据核验与成本测算',cmd:'python verify_filing.py --ticker NVDA --year 2026',lines:[
  {text:'[OK] 拉取 SEC 10-K 原始财报 ... 200 OK',color:'#4fb87d'},
  {text:'[OK] 资本开支核对一致：$725.0B',color:'#4fb87d'},
  {text:'[WARN] 折旧年限由 4 年延长至 6 年，利润虚增约 9%',color:'#dfb45f'}
 ]}
},(p,c,B)=>{
 const lines=p.lines??[], ts=stepTimes(c,lines,c.t0+.45,c.t1);
 return t=>{
  const w=1420, h=B.h-40, x=B.cx-w/2, y=B.y0+20;
  const cmd=String(p.cmd??''), typed=cmd.slice(0,Math.ceil(cmd.length*prog(t,c.t0+.05,.45)));
  const out=lines.map((ln,i)=>`<div style="margin-top:16px;color:${ln.color??'#cbd5e1'};opacity:${f3(prog(t,ts[i],.3))}">${esc(ln.text)}</div>`).join('');
  return `<div class="ke-win" style="position:absolute;left:${f1(x)}px;top:${f1(y)}px;width:${w}px;height:${f1(h)}px;background:#0a0d13">
   <div class="ke-win-bar"><i class="ke-dot r"></i><i class="ke-dot y"></i><i class="ke-dot g"></i><div class="ke-url">zsh — wallstreet-explainer</div></div>
   <div class="ke-mono" style="padding:34px 40px;font-size:27px;line-height:1.6">
    <div><span style="color:#4fb87d">$</span> <span style="color:#fff">${esc(typed)}</span></div>${out}</div></div>`;
 };
});
})();

(()=>{
  'use strict';
  const X=KIT.X,{check,esc,arr,box,panel,extend}=X,{E,IO,C,lerp,f1}=KIT;
  // 文档用浏览器真实排版后的 Range 测量；文字始终存在，荧光笔等独立叠加。
  async function paper(mock,w,marks){
    const paras=[mock.title,...arr(mock.body)].map(v=>String(v??''));
    const text=paras.join('\n');
    const html=`<div style="width:${w}px;padding:54px 90px;font:500 36px/1.78 var(--k-ui);overflow-wrap:anywhere;white-space:pre-wrap"><div style="font-size:24px;color:#9f352e;border-bottom:2px solid #ccc">${esc(mock.source)}　${esc(mock.date)}</div>${paras.map((s,i)=>`<div class="wx-para" style="margin-top:24px;${i?'':'font:700 54px/1.42 var(--k-ui)'}">${esc(s)}</div>`).join('')}</div>`;
    const el=document.createElement('div');
    el.style.cssText='visibility:hidden;position:absolute;top:0;left:0;--k-ui:Mi,MiSans,"Microsoft YaHei",sans-serif';
    el.innerHTML=html;
    document.body.appendChild(el);
    try{
      void el.offsetWidth;await document.fonts.ready;
      const base=el.getBoundingClientRect(),parts=[...el.querySelectorAll('.wx-para')];
      for(const m of marks){
        const term=m.text??m.q;
        check(term,'mock 标注需要 text');
        let index=-1;
        for(let i=0;i<(m.occurrence??1);i++){
          index=text.indexOf(term,index+1);
          check(index>=0,`文档中找不到「${term}」`);
        }
        m.boxes=[];
        let start=0;
        parts.forEach((node,i)=>{
          const a=Math.max(0,index-start),b=Math.min(paras[i].length,index+term.length-start);
          if(b>a){
            const range=document.createRange();
            range.setStart(node.firstChild,a);range.setEnd(node.firstChild,b);
            for(const r of range.getClientRects())if(r.width>0)m.boxes.push([r.x-base.x,r.y-base.y,r.width,r.height]);
          }
          start+=paras[i].length+1;
        });
      }
      return {html,height:el.offsetHeight};
    }finally{el.remove()}
  }
  async function prepare(p,c){
    check(!!p.img!==!!p.mock,`${c.tag}：只选 img 或 mock`);
    const w=1500,bar=p.browser?60:0,h=738-bar;
    const marks=arr(p.marks).map(m=>({...m}));
    for(const m of marks)check(Number.isInteger(m.occurrence??1)&&(m.occurrence??1)>0,'occurrence 从 1 开始');
    if(!marks.length&&p.hl)marks.push({r:p.hl});
    if(!marks.length&&p.mock?.mark)marks.push({text:p.mock.mark});
    if(!marks.length)c.warn('没有标注出处中的重点');
    let html,height,scale=1;
    if(p.mock)({html,height}=await paper(p.mock,w,marks));
    else{
      const im=await KIT.loadImg(p.img);
      const iw=im.naturalWidth;
      let meta={};
      if(p.meta||marks.some(m=>m.q)){
        const r=await fetch(p.meta??p.img+'.boxes.json');
        check(r.ok,'关键词需要 snap_news 导出的 .boxes.json 或 meta 文件');
        const data=await r.json();
        meta=p.newsId?data[p.newsId]:data;
        check(meta,'newsId 没有对应截图');
      }
      scale=w/(p.cssW??meta.cssW??(p.meta&&p.newsId?1600:iw===3200?1600:iw));
      if((p.coords??meta.coords)==='image')scale=w/iw;
      height=im.naturalHeight*w/iw;
      html=`<img src="${esc(p.img)}" style="display:block;width:${w}px;height:${height}px">`;
      for(const m of marks){
        const hits=meta.hits?.filter(v=>v.k===m.q);
        const r=m.r??hits?.[(m.occurrence??1)-1]?.rects??meta[m.q];
        check(Array.isArray(r)&&r.length,`未找到标注 ${m.q??'r'}`);
        m.boxes=(Array.isArray(r[0])?r:[r]).map(row=>row.map(x=>x*scale));
      }
    }
    const zoom=c.at(p.zoom)??c.t0+c.d*.3;
    for(const m of marks){
      m.kind??='hl';
      m.t=c.at(m.at)??c.at(p.hlAt)??zoom+.6;
      m.end=c.at(m.out)??c.t1;m.d??=.5;
      check(['box','under','hl','spot','none'].includes(m.kind)&&m.d>0&&m.end>m.t,'标注类型或时长无效');
      check(m.boxes.length&&m.boxes.every(([x,y,a,b])=>[x,y,a,b].every(Number.isFinite)&&a>0&&b>0&&x>=-1&&y>=-1&&x+a<=w+1&&y+b<=height+1),'标注框越界，请检查 cssW / coords');
      m.bounds=KIT.unionBox(m.boxes.map(([x,y,a,b])=>[x,y,x+a,y+b]));
      if(Math.min(m.end,c.t1)-m.t-m.d<1)c.warn('标注完整显示不足 1 秒，请提前 at 或延后 until');
    }
    marks.sort((a,b)=>a.t-b.t);
    const scroll=arr(p.scroll).map(v=>({at:c.at(v.at)??c.t0,to:v.y*scale,d:v.d??.6}));
    if(!scroll.length)for(const m of marks){
      const target=(m.bounds[1]+m.bounds[3])/2-h*.44;
      scroll.push({at:Math.max(c.t0,m.t-.68),to:target,d:.62});
    }
    for(const s of scroll){
      check(s.d>0&&Number.isFinite(s.to),'滚动需要 y 和正时长');
      s.to=Math.max(0,Math.min(height-h,s.to));
    }
    scroll.sort((a,b)=>a.at-b.at);
    p._doc={w,h,bar,html,height,marks,zoom,scroll};
  }
  function draw(m,t){
    const a=1-C((t-m.end)/.25),k=C((t-m.t)/m.d);
    if(!a||!k||['none','spot'].includes(m.kind))return '';
    const total=m.boxes.reduce((s,r)=>s+r[2],0);
    let remaining=total*k;
    return m.boxes.map(([x,y,w,h])=>{
      const u=C(remaining/w);remaining-=w;
      if(!u)return '';
      const color=esc(m.color??(m.kind==='hl'?'#ffdb51':'#d93830'));
      const css=m.kind==='box'?`top:${y-5}px;height:${h+10}px;width:${w+8}px;border:4px solid ${color};border-radius:6px;opacity:${a*E(u)}`:
        `top:${m.kind==='under'?y+h:y}px;height:${m.kind==='under'?6:h}px;width:${u*(w+8)}px;opacity:${a};background:${color};mix-blend-mode:multiply`;
      return `<div class="wx-article-mark" style="left:${x-4}px;${css}"></div>`;
    }).join('');
  }
  extend('article',{marks:'[{q/text/r,kind,spot,at,d,out,occurrence}]',scroll:'[{at,y,d}]',coords:'css / image',browser:'可选浏览器栏',url:'网址',meta:'坐标清单',newsId:'news.json 键'},
    p=>p.marks||p.scroll||p.browser||p.meta||p.coords,
    (p,c)=>{
      const {w,h,bar,html,marks,zoom,scroll}=p._doc;
      const offset=t=>scroll.reduce((y,s)=>lerp(y,s.to,IO((t-s.at)/s.d)),0);
      for(const m of marks){
        const dy=offset(m.t+m.d);
        if(m.bounds[1]<dy||m.bounds[3]>dy+h)c.warn('标注在滚动视口外，检查 scroll 或拆分标注');
      }
      return panel(p,c,t=>{
        const sy=offset(t);
        const live=marks.filter(m=>t>=m.t-.15&&t<m.end&&(m.spot||m.kind==='spot'));
        let mask='';
        if(live.length){
          const [x,y,r,b]=KIT.unionBox(live.map(m=>m.bounds));
          mask=`<div class="wx-article-mark" style="left:${x-14}px;top:${y-12}px;width:${r-x+28}px;height:${b-y+24}px;box-shadow:0 0 0 12000px #0b122696;opacity:${E((t-live[0].t+.15)/.25)}"></div>`;
        }
        const inner=`<div class="wx-body" style="left:0;top:${-sy}px;width:${w}px">${html}${mask}${marks.map(m=>draw(m,t)).join('')}</div>`;
        const browser=bar?`<div class="wx-browser">●　●　●　　 ${esc(p.url)}</div>`:'';
        let x=w/2,y=h/2,z=1;
        for(const [i,m] of marks.entries()){
          const k=IO((t-(i?m.t-.65:zoom))/.65);
          const [l,u,r,b]=m.bounds;
          x=lerp(x,(l+r)/2,k);y=lerp(y,(u+b)/2-sy,k);
          z=lerp(z,Math.max(1,Math.min(p.zoomS??1.38,1480/(r-l+50),690/(b-u+28))),k);
        }
        const dx=Math.min(w*(z-1)/2,Math.max(-w*(z-1)/2,(w/2-x)*z));
        const dy=Math.min(h*(z-1)/2,Math.max(-h*(z-1)/2,(h/2-y-bar/2)*z));
        return '<div class="k-full" style="clip-path:inset(38px 60px 182px)">'+box(960+dx,468+dy,w,h+bar,browser+`<div style="position:relative;height:${h}px;overflow:hidden">${inner}</div>`,'wx-doc',`transform:translate(-50%,-50%) scale(${f1(z)})`)+ '</div>';
      });
    },prepare);
})();

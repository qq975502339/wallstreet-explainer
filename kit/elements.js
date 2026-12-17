(()=>{
  'use strict';
  const X=KIT.X,{esc,check,img,arr}=X,{C,IO,E,f1,f3}=KIT;
  const pos=(x,y,w,h)=>`left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;`;
  const box=(x,y,w,h,html,cls='',css='')=>`<div class="wx-box ${cls}" style="${pos(x,y,w,h)}${css}">${html}</div>`;
  const label=(x,y,w,h,s,size,css='')=>box(x,y,w,h,esc(s),'wx-text',`font-size:${size}px;${css}`);
  const line=(d,k,color,sw=7)=>`<path d="${d}" fill="none" stroke="${esc(color)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="${f3(C(k))} 2"/>`;
  const svg=body=>`<svg class="k-full" width="1920" height="1080" style="overflow:visible">${body}</svg>`;
  function element(o,c){
    X.style(o);
    const kind=o.kind??'prop',x=o.x??960,y=o.y??460,w=o.w??300,h=o.h??104;
    const at=c.at(o.at)??c.t0,end=c.at(o.out),d=o.d??.45,color=o.color??'#e95047';
    check(d>0&&w>0&&h>0&&[x,y].every(Number.isFinite),`${c.tag}：元素位置或尺寸无效`);
    if(at>=c.t1)c.warn('元素出场晚于镜头结束');
    if(['prop','coinflow','icon','logo','flag','photo','people','stack'].includes(kind)){
      if(kind==='people'||kind==='stack'){
        const n=o.n??5,iw=o.w??86;
        check(Number.isInteger(n)&&n>0&&n<=100,'n 应为 1–100');
        const group=Array.from({length:n},(_,i)=>X.moving({...o,w:iw,x:kind==='people'?x+(i-(n-1)/2)*iw:x,y:kind==='stack'?y-i*iw*.68:y},at+i*(o.dt??.08),c));
        return t=>group.map(f=>f(t)).join('');
      }
      const draw=X.moving({...kind==='coinflow'?{copies:5,dt:.22,w:74,fadeEnd:true,linear:true}:{},...o},at,c);
      return t=>draw(t);
    }
    if(kind==='arrow')check(X.point(o.from)&&X.point(o.to),'arrow 要 from 和 to');
    else check(['scribble','stamp','tag','concept','card','entity','bubble','comment','slider'].includes(kind),`未知元素 ${kind}`);
    if(kind==='slider')check([o.min,o.max,o.a,o.b].every(Number.isFinite)&&o.min<o.max&&Math.min(o.a,o.b)>=o.min&&Math.max(o.a,o.b)<=o.max,'slider 范围错误');
    return t=>{
      if(t<at)return '';
      const k=E((t-at)/d),a=C((t-at)/.16)*(end==null?1:1-C((t-end)/.24));
      if(!a)return '';
      if(kind==='arrow'){
        const [u,v]=o.from,[r,s]=o.to,cy=(v+s)/2-(o.arc??0),cx=(u+r)/2;
        const angle=Math.atan2(s-cy,r-cx)*180/Math.PI;
        return svg(`<g opacity="${a}">${line(`M${u} ${v}Q${cx} ${cy} ${r} ${s}`,k,color)}<path transform="translate(${r} ${s}) rotate(${angle})" d="M-24 -13 L0 0 L-24 13" fill="none" stroke="${esc(color)}" stroke-width="7" opacity="${C((k-.85)/.15)}"/></g>`);
      }
      if(kind==='scribble'){
        const path={under:`M0 ${h} Q${w/2} ${h-9} ${w} ${h}`,strike:`M0 ${h*.56} L${w} ${h*.43}`,box:`M0 0H${w}V${h}H0Z`,
          circle:`M${w*.76} ${h*.04} C${-w*.14} ${-h*.22} ${-w*.22} ${h} ${w*.45} ${h} S${w*1.25} ${-h*.1} ${w*.56} 0`}[o.shape??'circle'];
        check(path,'未知圈注形状');
        return svg(`<g transform="translate(${x-w/2} ${y-h/2})" opacity="${a}">${line(path,k,color)}</g>`);
      }
      let content=esc(o.text);
      if(kind==='slider'){
        const v=KIT.lerp(o.a,o.b,IO((t-at)/d));
        content+=` ${v.toFixed(o.dec??1)}${esc(o.unit)}<div class="wx-track"><div style="width:${100*(v-o.min)/(o.max-o.min)}%"></div></div>`;
      }
      const rot=o.rotate??(kind==='stamp'?-9:0);
      return box(x,y,w,h,content,`wx-token wx-${kind}`,`font-size:${o.size??38}px;opacity:${a};--ink:${esc(color)};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${kind==='stamp'?1+.9*(1-k):.9+.1*k})`);
    };
  }
  // 事实只读入一次。只允许取指定字段，不把文案当表达式执行。
  async function resolveFacts(list){
    const hasRef=(v,prefix)=>typeof v==='string'?v.startsWith(prefix):
      v&&(Array.isArray(v)||Object.getPrototypeOf(v)===Object.prototype)&&Object.values(v).some(x=>hasRef(x,prefix));
    const needsFacts=s=>s.factIds!=null||hasRef(s,'$fact:');
    const needsVisual=s=>hasRef(s,'$visual:');
    const read=async(name,option='')=>{
      const r=await fetch(name+'.json');
      check(r.ok,'缺少 '+name+'.json，先运行 scripts/plan.mjs <片目录> '+option);
      return r.json();
    };
    const db=list.some(needsFacts)?await read('facts'):null;
    const visual=list.some(needsVisual)?await read('visual','--visual'):null;
    if(visual)check(visual['道具画风']==='sticker25d','道具只支持 sticker25d');
    if(!db&&!visual)return list;
    return list.map(shot=>{
      if(!needsFacts(shot)&&!needsVisual(shot))return shot;
      const refs=arr(shot.factIds);
      for(const id of refs){
        const fact=db[id];
        check(fact?.source&&fact?.date&&fact?.status==='verified',`事实 ${id} 未核实或缺少来源`);
      }
      function bind(v){
        if(typeof v==='string'){
          if(v.startsWith('$visual:')){
            const key=v.slice(8),value=visual?.[key];
            check(typeof value==='string'&&value.trim()&&Object.hasOwn(visual,key),'无效视觉引用 '+v);
            if(key==='主道具')check(/\.(png|jpe?g|webp|svg)$/i.test(value),'主道具需要填写图片路径');
            return value;
          }
          const m=/^\$fact:([\w-]+)\.(value|text|source|unit|date)$/.exec(v);
          if(v.startsWith('$fact:'))check(m,'事实引用格式错误 '+v);
          if(m){check(refs.includes(m[1])&&db[m[1]][m[2]]!=null,`无效事实引用 ${v}`);return db[m[1]][m[2]]}
        }
        if(Array.isArray(v))return v.map(bind);
        if(v&&Object.getPrototypeOf(v)===Object.prototype)return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,bind(x)]));
        return v;
      }
      return bind(shot);
    });
  }
  function decorate(base,p,c){
    X.style(p);
    const layers=arr(p.elements).map(o=>element(o,c));
    if(!layers.length)return base;
    return t=>base(t)+`<div class="k-full wx-overlay" style="z-index:55">${layers.map(f=>f(t)).join('')}</div>`;
  }
  function reviewFrames(p,{t0,t1,T,tag}){
    const frames=arr(p.keyframes).map(o=>{
      const t=T(o.at);
      check(t!=null&&t>=t0&&t<t1,`${tag}：审片时刻超出镜头`);
      return {t,label:o.label??p.says};
    });
    p._review=frames.length?frames:[{t:Math.max(t0,t1-.3),label:p.says}];
  }
  const panel=(p,c,draw)=>t=>{
    const cam={x:960,y:540,s:1};
    return c.bg(t,cam,cam,{tone:p.tone})+`<div class="k-full wx-scene${p.host==='pip'?' wx-pip':''}" style="z-index:20">${draw(t)}</div>`;
  };
  const focus=(p,c,items)=>{
    const keys=arr(p.focus).map(f=>({t:c.at(f.at),id:f.id??f.i})).sort((a,b)=>a.t-b.t);
    for(const f of keys)check(f.t!=null&&(f.id==='all'||items.some((n,i)=>(n.id??i)===f.id)),`${c.tag}：focus 找不到 ${f.id}`);
    return t=>keys.findLast(f=>t>=f.t)?.id??'all';
  };
  Object.assign(X,{pos,box,label,svg,line,panel,decorate,reviewFrames,resolveFacts,focus});
})();

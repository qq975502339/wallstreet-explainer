(()=>{
  'use strict';
  const K=KIT,{C,E,IO,lerp}=K;
  const {esc,arr,check,box,label,svg,line,img,focus,panel}=K.X;
  const title=p=>p.title?label(960,119,1640,72,p.title,54,'font-family:var(--k-han)'):'';
  const source=p=>p.source?label(960,842,1530,40,p.source,23,'justify-content:flex-start;opacity:.72'):'';
  const canFit=(s,w,max)=>Math.max(22,Math.min(max,w/Math.max(1,K.vw(String(s)))));
  const register=(id,help,make,need=[])=>K.scene(id,{says:help.title,help:{...help,source:'来源、日期与口径'},defaults:{tone:'navy'},need,minDur:2,
    beats:p=>arr(p.focus).length+arr(p.fields).length+arr(p.cols).length+(p.grid||p.root?1:0),make});
  register('tree',{title:'层级拆解',root:'{id,label,children,op,icon,value,at}',focus:'[{at,id}]，all 还原全图'},(p,c)=>{
    const nodes=[],ids=new Set();
    let leaf=0,depth=0;
    function visit(o,parent,level){
      check(level<=2&&o?.label,`${c.tag}：树最多三层，各节点需要 label`);
      const id=o.id??`n${nodes.length}`;
      check(!ids.has(id),`${c.tag}：重复节点 ${id}`);ids.add(id);
      const n={...o,id,parent,level};
      nodes.push(n); depth=Math.max(depth,level);
      const kids=arr(o.children).map(v=>visit(v,n,level+1));
      n.slot=kids.length?(kids[0].slot+kids.at(-1).slot)/2:leaf++;
      return n;
    }
    visit(p.root,null,0);
    check(leaf<=6,'tree 超过 6 个叶子，请分镜拆解');
    const gap=Math.min(405,1680/leaf),w=Math.min(gap-30,350),h=132;
    const step=244,top=480-depth*step/2;
    const byDepth=[0,0,0];
    for(const n of nodes){
      n.x=960+(n.slot-(leaf-1)/2)*gap;n.y=top+n.level*step;
      const birth=(n.parent?.t??c.t0)+(n.parent?.id!=null ? .36:0);
      n.t=c.at(n.at)??birth+byDepth[n.level]++*.085;
      check(!n.parent||n.parent.t<=n.t,'tree 子节点不能早于父节点');
      if(n.t+.3>c.t1)c.warn(`${n.label} 来不及展开`);
      n.size=canFit(n.label,w-(n.icon?104:36),44);
      if(n.size*K.vw(n.label)>w-(n.icon?90:12))c.warn(`${n.label} 太长，请缩写`);
    }
    const active=focus(p,c,nodes);
    const cams=[{t:c.t0,cam:{x:960,y:540,s:1}}];
    for(const f of arr(p.focus)){
      const n=nodes.find(v=>v.id===f.id);
      cams.push({t:c.at(f.at),cam:n?{x:lerp(960,n.x,.24),y:lerp(540,n.y,.22),s:1.09}:{x:960,y:540,s:1},d:.55});
    }
    const cam=K.camSeq(cams.sort((a,b)=>a.t-b.t),0);
    return panel(p,c,t=>{
      const on=active(t);
      let edges='',cards='';
      for(const n of nodes){
        const a=E((t-n.t)/.3),pa=n.parent,hot=on===n.id;
        if(pa&&t>=n.t-.16){
          const m=(n.y+pa.y)/2,x=(n.x+pa.x)/2;
          edges+=line(`M${pa.x} ${pa.y+h/2} C${pa.x} ${m} ${n.x} ${m} ${n.x} ${n.y-h/2}`,E((t-n.t+.16)/.33),hot?'#ffe3a2':'#a09a83',4);
          if(n.op)edges+=`<g opacity="${a}"><circle cx="${x}" cy="${m}" r="25" stroke="#efd595" fill="#1e2a3d"/><text x="${x}" y="${m+11}" font-size="33" fill="#ffedae" text-anchor="middle">${esc(n.op)}</text></g>`;
        }
        if(a<=0)continue;
        cards+=box(n.x,n.y+(1-a)*18,w,h,`${n.icon?`<img src="${esc(n.icon)}">`:''}<div>${esc(n.label)}${n.value!=null?`<small>${esc(n.value)}</small>`:''}</div>`,`wx-node${hot?' wx-hot':''}`,`font-size:${n.size}px;opacity:${a*(hot||on==='all'?1:.48)}`);
      }
      return S25.L(cam(t),cam(t-1/30),1,svg(edges)+cards,{mb:false})+title(p)+source(p);
    });
  },['root']);
  register('pictogram',{title:'象形统计',img:'透明贴纸',grid:'{n,per,hi,hiAt,hiD,alt,random,seed}',cols:'[{label,value,img,at}]',unit:'每个图标代表的数量',suffix:'单位',focus:'[{at,i}]'},(p,c)=>{
    check(!!p.grid!==!!p.cols,'pictogram 要且仅要 grid 或 cols');
    const g=p.grid;
    if(g){
      const {n=100,hi,per=Math.min(n,10),hiD=.9}=g;
      check([n,hi,per].every(Number.isInteger)&&n>0&&n<=400&&hi>=0&&hi<=n&&per>=1&&per<=n&&hiD>=0&&p.img,'网格数量、图标或高亮数错误');
      if(g.percent!=null)check(Math.abs(hi/n*100-g.percent)<.051,'百分比与数量不一致');
      const start=c.at(g.hiAt)??c.t0+c.d*.43;
      const rows=Math.ceil(n/per),pitch=Math.min(1480/per,556/rows,126),w=pitch*.87;
      const order=Array.from({length:n},(_,i)=>i);
      if(g.random)order.sort((a,b)=>K.hashf(a+(g.seed??17))-K.hashf(b+(g.seed??17)));
      const rank=[];order.forEach((v,i)=>rank[v]=i);
      if(hi&&start+hiD+.2>c.t1)c.warn('高亮尚未完成就切镜');
      return panel(p,c,t=>{
        let h='';
        for(let i=0;i<n;i++){
          const x=960+((i%per)-(per-1)/2)*pitch,y=462+(Math.floor(i/per)-(rows-1)/2)*pitch;
          const a=E((t-c.t0-Math.min(.48,Math.max(0,start-c.t0-.25))*i/n)/.25);
          const k=rank[i]<hi?IO((t-start-hiD*rank[i]/hi)/.2):0;
          h+=box(x,y+14*(1-a),w,w,img(p.img,w/2,w/2,w,w,`opacity:${g.alt?1-k:1}`)+(k&&g.alt?img(g.alt,w/2,w/2,w,w,`opacity:${k}`):''),'wx-grid-item',
            `opacity:${a*(rank[i]>=hi&&hi?1-.62*IO((t-start)/.5):1)};${k?`filter:drop-shadow(0 0 ${10*k}px #ff694a);background:rgba(233,109,66,${k*.26});border-radius:20%`:''}`);
        }
        return title(p)+h+(t>=start+hiD+.2?label(960,785,1000,70,`${hi} / ${n}   ·   ${+(100*hi/n).toFixed(1)}%`,52,'color:#ffe1a2'):'')+source(p);
      });
    }
    const cols=p.cols,unit=p.unit??1;
    check(Array.isArray(cols)&&cols.length>0&&cols.length<=6&&Number.isFinite(unit)&&unit>0,'象形柱需要 1–6 列与正单位');
    const active=focus(p,c,cols),gap=Math.min(520,1600/cols.length);
    const max=Math.max(...cols.map(o=>Math.ceil(o.value/unit)));
    check(max<=30,'图标太多，请调大 unit');
    const per=Math.max(1,Math.ceil(max/6)),w=Math.min(73,(gap-32)/per);
    const items=cols.map((o,i)=>{
      check((o.img||p.img)&&o.label&&Number.isFinite(o.value)&&o.value>=0,'象形柱缺少图片、标签或有效数值');
      return {...o,t:c.at(o.at)??c.t0+i*.25};
    });
    return panel(p,c,t=>{
      const on=active(t);
      return title(p)+label(960,196,1200,42,`每个图标代表 ${unit} ${p.suffix??''}`,27,'opacity:.7')+items.map((o,i)=>{
        const count=o.value/unit,x=960+(i-(cols.length-1)/2)*gap;
        let h='';
        for(let j=0;j<Math.ceil(count);j++){
          const k=E((t-o.t-j/count*.82)/.26),frac=Math.min(1,count-j);
          h+=img(o.img??p.img,x+(j%per-(per-1)/2)*w,696-w*Math.floor(j/per)-(1-k)*74,w,w,`opacity:${k};clip-path:inset(${(1-frac)*100}% 0 0 0)`);
        }
        if(t>=o.t)h+=label(x,780,gap-12,56,o.label,34);
        if(t>=o.t+1.08)h+=label(x,692-Math.ceil(count/per)*w,gap-10,56,`${o.value}${p.suffix??''}`,40,'color:#ffe1a2');
        return `<div class="k-full" style="opacity:${on==='all'||on===(o.id??i)?1:.35}">${h}</div>`;
      }).join('')+source(p);
    });
  });
  // 四则运算，操作数为常数或前面已声明的字段 ID。无 eval。
  function calculate(expr,values){
    check(typeof expr==='string'&&expr.length<=300,'公式长度无效');
    const tokens=expr.replace(/[×÷−]/g,o=>({'×':'*','÷':'/','−':'-'})[o]).match(/[a-zA-Z_]\w*|\d+(?:\.\d+)?|[^\s]/g)??[];
    let i=0;
    function atom(){
      const x=tokens[i++];
      if(x==='-')return -atom();
      if(x==='('){const v=sum();check(tokens[i++]===')','公式缺少右括号');return v}
      const v=values.has(x)?values.get(x):Number(x);
      check(Number.isFinite(v),`公式操作数无效 ${x}`);return v;
    }
    function product(){
      let n=atom();
      while(['*','/'].includes(tokens[i])){const op=tokens[i++],v=atom();n=op==='*'?n*v:n/v}
      return n;
    }
    function sum(){
      let n=product();
      while(['+','-'].includes(tokens[i])){const op=tokens[i++],v=product();n=op==='+'?n+v:n-v}
      return n;
    }
    const result=sum();
    check(i===tokens.length&&Number.isFinite(result),'公式错误或除数为零');return result;
  }
  K.X.calculate=calculate;
  register('calculator',{title:'多步算账',fields:'[{id,label,value,unit,at}]',results:'[{id,label,expr,value,unit,dec,at}]',changes:'[{at,values:{id:新值}}]'},(p,c)=>{
    const inputs=p.fields,outputs=p.results;
    check(inputs?.length&&outputs?.length&&inputs.length+outputs.length<=9,'算账需要输入和结果，合计最多 9 行，超出请拆镜');
    const all=[...inputs,...outputs],ids=new Set(),rh=Math.min(93,586/all.length);
    const rows=all.map((o,i)=>{
      check(o.label&&/^[a-zA-Z_]\w*$/.test(o.id??'')&&!ids.has(o.id),'算账行需要标签和唯一英文 id');
      ids.add(o.id);
      const t=c.at(o.at)??c.t0+.12+i*c.d*.63/all.length;
      check(Number.isInteger(o.dec??0)&&(o.dec??0)>=0&&(o.dec??0)<=8,'小数位应为 0–8');
      return {...o,t};
    });
    const versions=[],vals=new Map(inputs.map(o=>[o.id,o.value]));
    function snapshot(t,update){
      const v=new Map(vals);
      for(const n of vals.values())check(Number.isFinite(n),'输入必须是数字');
      for(const r of outputs){
        const n=calculate(r.expr,v);
        if(!update&&r.value!=null)check(+n.toFixed(r.dec??0)===r.value,`${r.label} 与公式计算结果不一致`);
        v.set(r.id,n);
      }
      versions.push({t,v});
    }
    snapshot(c.t0,false);
    for(const change of arr(p.changes)){
      const t=c.at(change.at);
      check(t>versions.at(-1).t&&t<c.t1,'changes 时间必须递增且在镜头内');
      for(const [k,v] of Object.entries(change.values)){check(vals.has(k),`未知输入 ${k}`);vals.set(k,v)}
      snapshot(t,true);
    }
    return panel(p,c,t=>{
      const index=versions.findLastIndex(v=>t>=v.t),cur=versions[Math.max(index,0)],prev=versions[Math.max(index-1,0)];
      let h=label(860,65,1520,70,p.title??'算一笔账',50,'font-family:var(--k-han);justify-content:flex-start');
      rows.forEach((o,i)=>{
        if(t<o.t)return;
        const y=134+rh*i+rh/2,total=i===rows.length-1,q=E((t-o.t)/.34);
        const v=lerp(prev.v.get(o.id),cur.v.get(o.id),IO((t-cur.t)/.45));
        const num=(o.expr?q*v:v).toLocaleString('en-US',{minimumFractionDigits:o.dec??0,maximumFractionDigits:o.dec??0})+(o.unit??'');
        h+=box(860,y,1570,rh-3,'',total?'wx-total':'wx-rule',`opacity:${q}`)+label(355,y,480,rh,o.label,canFit(o.label,460,total?40:32),`justify-content:flex-start;opacity:${q};${total?'color:#ffe2a0':''}`)+
          label(852,y,518,rh,o.formula??o.expr??'',canFit(o.formula??o.expr??'',510,26),`opacity:${.72*q};${total?'color:#fff':''}`)+label(1352,y,472,rh,num,canFit(num,460,total?53:38),`justify-content:flex-end;opacity:${q};${total?'color:#ffe2a0':''}`);
      });
      const height=180+rh*rows.length;
      return box(960,455,1720,height,h,'wx-paper')+source(p);
    });
  },['fields','results']);
})();

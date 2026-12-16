(()=>{
  'use strict';
  const K=KIT,X=K.X,{arr,esc,check,img,box,label,svg,panel,focus}=X,{C,E,IO,lerp,f1,col}=K;
  // 增量能力用开关选择。未启用时沿用原有 make / prep / check。
  function extend(name,help,enabled,make,prep){
    const d=K.SCENES[name],old={...d};
    d.help={...d.help,...help};d.code=[...arr(old.code),make,prep,old.make,old.check,old.prep];
    d.prep=(p,c)=>enabled(p)?prep?.(p,c):old.prep?.(p,c);
    d.check=(p,c)=>enabled(p)?undefined:old.check?.(p,c);
    d.make=(p,c)=>enabled(p)?make(p,c):old.make(p,c);
  }
  X.extend=extend;
  const palette=['#276aaa','#bc463d','#168578','#966416','#824d9f','#955158'];
  function plot(p,c){
    const series=p.series??[{values:p.values,label:p.legend??'',color:p.color,rider:p.rider}];
    check(Array.isArray(series)&&series.length&&series.length<=6,'折线图应有 1–6 条线');
    const n=series[0]?.values?.length;
    const xs=p.x??Array.from({length:n},(_,i)=>i+1);
    check(n>=2&&xs.length===n&&series.every(s=>s.values.length===n&&s.values.every(Number.isFinite)),'横轴和每组数值必须等长，至少两点且全为数字');
    check(!p.total&&p.kind!=='bar','多线/分段模式不同时使用 total 或 bar');
    const raw=series.flatMap(s=>s.values);
    const min=Math.min(...raw),max=Math.max(...raw);
    const target=(max-min||1)/4,base=10**Math.floor(Math.log10(target));
    const step=p.ystep??base*[1,2,2.5,5,10].find(v=>v*base>=target);
    const lo=p.min??Math.floor(min/step)*step,hi=p.max??Math.max(lo+step,Math.ceil(max/step)*step);
    check([lo,hi,step].every(Number.isFinite)&&step>0&&hi>lo&&(hi-lo)/step<=15&&lo<=min&&hi>=max,'纵轴范围或刻度无效');
    const X=i=>308+i/(n-1)*1260,Y=v=>727-(v-lo)/(hi-lo)*451;
    const idx=i=>check(Number.isInteger(i)&&i>=0&&i<n,`无效数据点 ${i}`);
    const dark=p.scene==='line',ink=dark?'#f5efdc':'#1e2a36';
    const text=(x,y,s,sz=25,align='middle',fill=ink)=>`<text x="${x}" y="${y}" font-size="${sz}" text-anchor="${align}" fill="${fill}">${esc(s)}</text>`;
    const bands=arr(p.bands).map(b=>{idx(b.a);idx(b.b);check(b.a<b.b,'区间起点必须早于终点');return {...b,t:c.at(b.at)??c.t0}});
    const pins=arr(p.mark??p.marks).map(m=>{idx(m.i);check(series[m.series??0],'标记系列不存在');return {...m,t:c.at(m.at)??c.t0}});
    const data=series.map((s,j)=>{
      const start=c.at(s.at??p.draw?.at)??c.t0+.2;
      const keys=arr(s.reveal??p.reveal).map(r=>({at:c.at(r.at),i:r.i,d:r.d??.75}));
      if(!keys.length)keys.push({at:start,i:n-1,d:s.d??((c.at(p.draw?.until)??start+1.6)-start)});
      keys.forEach((r,i)=>{
        idx(r.i);check(r.d>0&&r.at!=null&&(!i||(r.i>keys[i-1].i&&r.at>=keys[i-1].at)),'reveal 要按时刻和点序递增');
        if(r.at+r.d>c.t1)c.warn(`第 ${j+1} 条线来不及画完`);
      });
      const forecast=s.forecastFrom??p.forecastFrom;
      if(forecast!=null)idx(forecast);
      return {...s,keys,forecast,color:s.color?col(s.color):dark?['#ffdb86','#7ec0fe','#f28e89','#87e7c8','#caabff','#ebdcac'][j]:palette[j]};
    });
    let axes='';
    for(let i=0;i<=Math.floor((hi-lo)/step+1e-7);i++){
      const v=lo+step*i,y=Y(v);
      axes+=`<path d="M308 ${y}H1568" stroke="${ink}" opacity=".17" stroke-dasharray="6 6"/>`+text(285,y+9,+v.toPrecision(8),25,'end');
    }
    xs.forEach((s,i)=>{if(i===n-1||(!(i%Math.ceil(n/8))&&i<n-1-(n-1)/12))axes+=text(X(i),771,s)});
    const act=focus(p,c,data);
    return panel(p,c,t=>{
      const on=act(t);
      let body=axes,top='',icons='';
      for(const b of bands)if(t>=b.t)body+=`<rect x="${X(b.a)}" y="264" width="${X(b.b)-X(b.a)}" height="463" fill="#cc9041" opacity=".15"/>`+text(X((b.a+b.b)/2),253,b.label);
      data.forEach((s,j)=>{
        const {values:v,color,forecast}=s;
        let k=0;
        for(const r of s.keys)k=lerp(k,r.i,E((t-r.at)/r.d));
        const dim=on!=='all'&&on!==(s.id??j);
        const y=i=>Y(lerp(v[Math.floor(i)],v[Math.ceil(i)],i%1));
        const path=(a,b)=>{
          let d=`M${X(a)} ${y(a)}`;
          for(let i=a+1;i<b;i++)d+=`L${X(i)} ${y(i)}`;
          return d+`L${X(b)} ${y(b)}`;
        };
        const split=forecast==null?k:Math.min(k,Math.max(0,forecast-1));
        const sx=320+j*(1320/data.length);
        body+=`<g opacity="${dim ? .28:1}"><path d="M${sx} 207h39" stroke="${color}" stroke-width="7"/>`+text(sx+51,216,s.label??'',26,'start',color);
        if(p.kind==='area'&&!j)body+=`<path d="${path(0,k)}L${X(k)} 727H308Z" fill="${color}" opacity=".07"/>`;
        body+=`<path d="${path(0,split)}" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round"/>`;
        if(split<k)body+=`<path d="${path(split,k)}" stroke="${color}" fill="none" stroke-width="6" stroke-dasharray="15 10"/>`+text(X(k),y(k)+37,'预测',23,'end',color);
        body+=`<circle cx="${X(k)}" cy="${y(k)}" r="9" fill="${color}"/></g>`;
        if(s.rider&&!dim&&t>=s.keys[0].at)icons+=img(s.rider,X(k),y(k)-50,90);
        for(const m of pins)if((m.series??0)===j&&t>=m.t&&k>=m.i)top+=text(X(m.i),Y(v[m.i])+(m.below?48:-25),m.text??m.value,29,'middle',color);
      });
      return (dark?'':box(960,469,1650,786,'','wx-paper'))+label(960,141,1500,70,p.title,48,`font-family:var(--k-han);color:${ink}`)+
        `<div class="wx-chart">${svg(body+top+text(204,217,p.unit??'',23,'start')+text(210,828,p.source??'',22,'start'))}</div>`+icons;
    });
  }
  const plotHelp={series:'[{id,label,values,color,rider,at}]',x:'横轴',bands:'[{a,b,label,at}]',reveal:'[{at,i,d}]',forecastFrom:'首个预测点序号',focus:'[{at,i}]',rider:'线头贴纸',source:'来源',max:'纵轴上限',min:'纵轴下限',ystep:'刻度',legend:'系列名'};
  for(const name of ['chart','line']){
    const d=K.SCENES[name],required=d.need[0];
    d.need=[];d.help[required]??='数据';
    const oldCheck=d.check;
    d.check=(p,c)=>{check(p[required]!=null,`${name} 缺少 ${required}`);oldCheck?.(p,c)};
    extend(name,plotHelp,p=>!!(p.series||p.reveal||p.bands||p.rider||p.forecastFrom!=null||p.ystep||p.scene==='chart'&&p.source&&!p.total&&p.kind!=='bar'), (p,c)=>{
      if(name==='line'&&!p.series){
        const pts=p.data?.points??p.data;
        check(Array.isArray(pts)&&!p.level&&!p.focus?.from,'日线增强模式需要 data，不与旧版 level / 日期 focus 混用');
        const rows=pts.filter(q=>!p.from||q[0]>=p.from);
        p={...p,x:rows.map(r=>r[0]),values:rows.map(r=>r[1]),mark:arr(p.marks).map(m=>({...m,i:m.i??(m.date==='last'?rows.length-1:m.date==='max'?rows.findIndex(r=>r[1]===Math.max(...rows.map(q=>q[1]))):rows.findIndex(r=>r[0]===m.date))}))};
      }
      return plot(p,c);
    });
  }
  extend('share',{pie:'实心饼图',img:'正俯视圆形实物',legend:'右侧图例',source:'来源',stagger:'逐块出现间隔'},p=>!!(p.pie||p.img||p.legend||p.source||p.stagger||p.parts.some(v=>v.at!=null)),(p,c)=>{
    const parts=p.parts;
    check(parts.length>0&&parts.length<=7&&parts.every(o=>Number.isFinite(o.value)&&o.value>=0),'share 需要 1–7 个非负数');
    const sum=parts.reduce((n,v)=>n+v.value,0);check(sum>0,'占比合计为零');
    let a=-Math.PI/2;
    const arcs=parts.map((s,i)=>{
      const angle=s.value/sum*Math.PI*2,start=a;a+=angle;
      return {...s,start,angle,t:c.at(s.at)??c.t0+i*(p.stagger??.18),color:s.color?col(s.color):[...palette,'#956887','#538179'][i]};
    });
    const act=focus(p,c,parts),solid=p.pie||p.img;
    return panel(p,c,t=>{
      let shapes='',legend='';
      const active=act(t);
      arcs.forEach((s,i)=>{
        const k=E((t-s.t)/.49);
        if(!k)return;
        const on=active===(s.id??i),m=s.start+s.angle/2;
        const xy=(r,a)=>`${r*Math.cos(a)} ${r*Math.sin(a)}`;
        const b=s.start+Math.min(6.28317,s.angle*k);
        const path=`M0 0 L${xy(296,s.start)} A296 296 0 ${b-s.start>Math.PI?1:0} 1 ${xy(296,b)} Z`,id=`slice-${c.i}-${i}`;
        const pic=p.img?`<clipPath id="${id}"><path d="${path}"/></clipPath><image x="-296" y="-296" width="592" height="592" href="${esc(p.img)}" clip-path="url(#${id})"/>`:'';
        shapes+=`<g transform="translate(${on?26*Math.cos(m):0} ${on?26*Math.sin(m):0})" opacity="${on||active==='all'?1:.45}">${pic}<path d="${path}" fill="${s.color}" fill-opacity="${p.img ? .28:1}" stroke="#fff" stroke-width="3"/></g>`;
        const y=494+(i-(arcs.length-1)/2)*82;
        legend+=box(1305,y,676,71,'','',`background:${on?'#f1dcac':'transparent'};border-radius:10px;opacity:${k}`)+box(1015,y,30,30,'','',`background:${s.color}`)+label(1230,y,340,62,s.label,34,'justify-content:flex-start;color:#172538')+label(1525,y,180,62,`${+(s.value/sum*100).toFixed(1)}%`,36,'color:#172538');
      });
      if(!solid)shapes+='<circle r="163" fill="#f8f6f0"/>';
      return box(960,465,1660,786,'','wx-paper')+label(960,138,1500,74,p.title,50,'font-family:var(--k-han);color:#172538')+
        svg(`<g transform="translate(565 498)">${shapes}</g>`)+(!solid&&p.center?label(565,497,320,64,p.center.value,60,'color:#182837')+label(565,565,290,48,p.center.label,28,'color:#182837'):'')+legend+label(1260,818,780,38,p.source,23,'color:#51616b');
    });
  });
})();
(()=>{
  'use strict';
  const X=KIT.X,{extend,arr,check,img,esc,focus,panel,box,label}=X,{C,E,IO,lerp,f1}=KIT;
  extend('cards3d',{mode:'entity / logo / concept / tiles',focus:'[{at,i}]',pop:'[{at,n}]',cols:'列数'},p=>p.mode||p.focus||p.pop,(p,c)=>{
    const {cards,mode='concept'}=p;
    check(['tiles','entity','logo','concept','default'].includes(mode)&&cards.length&&cards.length<=100,'卡片模式或张数无效');
    const tiles=mode==='tiles',cols=p.cols??Math.min(cards.length,tiles?10:4);
    check(Number.isInteger(cols)&&cols>0&&cols<=12,'cols 需要 1–12');
    const rows=Math.ceil(cards.length/cols),w=Math.min(495,1660/cols,735/rows*(tiles?1:.84)),h=w*(tiles?1:1.19);
    const active=focus(p,c,cards),steps=arr(p.pop).map(o=>({...o,t:c.at(o.at)}));
    for(const [i,s] of steps.entries())check(s.t!=null&&(!i||s.t>=steps[i-1].t)&&Number.isInteger(s.n)&&s.n>=0&&s.n<=cards.length,'pop 需要有序时刻和有效卡片数量');
    const keyAt=c.at(p.keyAt);
    return panel(p,c,t=>{
      const current=active(t),n=steps.length?(steps.findLast(s=>s.t<=t)?.n??0):cards.length;
      return cards.map((o,i)=>{
        const u=c.at(o.at)??c.t0+.32*i/cards.length,a=E((t-u)/.25),hot=current===(o.id??i)||keyAt!=null&&t>=keyAt&&i===p.key;
        const x=960+(i%cols-(cols-1)/2)*w,y=475+(Math.floor(i/cols)-(rows-1)/2)*h;
        const src=o.logo??o.flag??o.icon??o.img;
        if(tiles)check(src,'tiles 每张需要图片');
        const iw=tiles?w*.78:w*.38;
        const media=src?img(src,w*.45,tiles?h*.45:h*.23,iw,iw,'',o.logo?'logo':'sticker'):'';
        const header=tiles?'':label(w*.45,h*.5,w*.82,h*.2,o.title,Math.min(w*.134,w*.8/(KIT.vw(o.title)||1)),'font-family:var(--k-han)');
        const strip=tiles?'':label(w*.45,h*.72,w*.8,h*.19,o.value??o.strip??o.sub,Math.min(w*.103,w*.76/(KIT.vw(o.value??o.strip??o.sub)||1)),'background:#ffffff20;border-radius:10px');
        return box(x,y,w*.9,h*.9,media+header+strip,`wx-node ${hot?'wx-hot':''}`,`opacity:${a*(current==='all'||hot?1:.46)};${i>=n?'filter:grayscale(1) brightness(.42);':''}transform:translate(-50%,-50%) scale(${hot?1.075:.98})`);
      }).join('');
    });
  });
  // 经纬度视窗必须和底图投影一致，地图与航线一起裁剪。
  const map=KIT.SCENES.map,base=map.make;
  map.code=[...arr(map.code),base];
  Object.assign(map.help,{mode:'dots / image / regions',view:'[西,南,东,北]',img:'等距圆柱底图',bounds:'图片经纬度边界',regions:'Natural Earth I 路径 JSON',hi:'[{id,at,color}]',source:'来源',title:'标题'});
  map.prep=async p=>{
    if(p.mode==='regions'){
      check(p.regions,'区域模式需要经核对的 regions 路径数据');
      const r=await fetch(p.regions);check(r.ok,'区域数据加载失败');
      p._geo=await r.json();
    }
  };
  map.make=(p,c)=>{
    if(!p.view&&(!p.mode||p.mode==='dots'))return base(p,c);
    const G=p._geo,b=p.bounds??[-180,-58,180,84],V=p.view??b;
    check(['dots','image','regions'].includes(p.mode??'dots'),'地图模式错误');
    for(const v of [b,V])check(v.length===4&&v.every(Number.isFinite)&&v[0]<v[2]&&v[1]<v[3]&&v[0]>=-180&&v[2]<=180&&v[1]>=-90&&v[3]<=90,'经纬度范围无效');
    function project(lon,lat){
      if(!G)return [lon,-lat];
      const l=lon*Math.PI/180,a=lat*Math.PI/180,u=a*a,v=u*u;
      return [G.ox+G.S*l*(.8707-.131979*u+v*(-.013791+v*(.003971*u-.001529*v))),
        G.oy-G.S*a*(1.007226+u*(.015085+v*(-.044475+.028874*u-.005916*v)))];
    }
    const points=[];
    for(let j=0;j<=48;j++)for(const lon of [V[0],V[2]])points.push(project(lon,lerp(V[1],V[3],j/48)));
    const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]);
    const k=Math.min(1530/(Math.max(...xs)-Math.min(...xs)),656/(Math.max(...ys)-Math.min(...ys)));
    const ox=960-k*(Math.min(...xs)+Math.max(...xs))/2,oy=490-k*(Math.min(...ys)+Math.max(...ys))/2;
    const nodes=p.nodes.map(n=>{
      if(n.lon==null){check(Number.isFinite(n.x)&&Number.isFinite(n.y),'地图需要经纬度或坐标');return n}
      check(Number.isFinite(n.lon)&&Number.isFinite(n.lat)&&Math.abs(n.lon)<=180&&Math.abs(n.lat)<=90,'无效经纬度');
      const [x,y]=project(n.lon,n.lat);return {...n,x:ox+x*k,y:oy+y*k};
    });
    const hi=arr(p.hi).map(v=>{check(G?.c[v.id],`地图区域不存在 ${v.id}`);return {...v,t:c.at(v.at)??c.t0}});
    const land=G?Object.values(G.c).map(d=>`<path d="${esc(d)}"/>`).join(''):'';
    const src=p.mode==='image'?p.img:KIT.MAP.img;
    check(G||src,'缺少地图图片');
    const background=t=>G?X.svg(`<g transform="translate(${ox} ${oy}) scale(${k})" fill="#556b82" stroke="#203047" stroke-width="${1/k}">${land}${hi.filter(v=>t>=v.t).map(v=>`<path d="${esc(G.c[v.id])}" fill="${KIT.col(v.color??'gold')}"/>`).join('')}</g>`):
       `<img style="position:absolute;left:${ox+b[0]*k}px;top:${oy-b[3]*k}px;width:${(b[2]-b[0])*k}px;height:${(b[3]-b[1])*k}px" src="${esc(src)}">`;
    const draw=base({...p,view:V,nodes,under:{draw:background},cam0:{x:960,y:540,s:1},intro:'none',drift:0,atDo:p.atDo??'show'}, {...c,bg:()=>''});
    return panel(p,c,t=>`<div class="wx-mapclip" style="clip-path:inset(160px 85px 250px)">${draw(t)}</div>`+
      label(960,105,1500,72,p.title,48,'font-family:var(--k-han)')+label(960,858,1550,42,p.source,23,'opacity:.78;justify-content:flex-start'));
  };
})();

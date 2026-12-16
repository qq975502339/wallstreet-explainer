(()=>{
  'use strict';
  // 1920×1080 世界坐标。动画只依赖时间 t，跳帧、倒放和分块渲染一致。
  const {C,IO,E,lerp,qpt,f1,f3}=KIT;
  const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const arr=v=>v==null?[]:Array.isArray(v)?v:[v];
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  function style(o){
    if(['prop','coinflow','stack','people'].includes(o.kind))check(o.style==null||o.style==='sticker25d','道具只支持 sticker25d');
    for(const key of ['look','propLook','prop_look'])check(o[key]==null||o[key]==='sticker25d','道具只支持 sticker25d');
  }
  function img(src,x,y,w,h=w,extra='',kind='sticker'){
    check(typeof src==='string'&&src.length,'缺少图片路径');
    return `<img class="wx-img wx-${kind}" src="${esc(src)}" style="left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;${extra}">`;
  }
  function route(o){
    const a=o.from??[o.x??960,o.y??470],b=o.to??a;
    check(point(a)&&point(b),'from / to 需要 [x,y]');
    if(o.path){
      const pts=o.path;
      check(Array.isArray(pts)&&pts.length>=2&&pts.every(point),'path 至少需要两个坐标');
      const dist=[0];
      for(let i=1;i<pts.length;i++)dist.push(dist.at(-1)+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
      return u=>{
        const d=dist.at(-1)*C(u),i=Math.max(1,dist.findIndex(x=>x>=d));
        return pts[i-1].map((v,j)=>lerp(v,pts[i][j],(d-dist[i-1])/(dist[i]-dist[i-1]||1)));
      };
    }
    return u=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)-4*(o.arc??0)*u*(1-u)];
  }
  function moving(o,start,c,getPoint=route(o)){
    style({...o,kind:o.kind??'prop'});
    const src=o.img??o.src, w=o.w??140,d=o.d??1.2,dt=o.dt??.2,n=o.copies??1,gap=o.gap??0;
    const swap=c.at(o.swapAt),end=c.at(o.out);
    check(src&&w>0&&d>0&&gap>=0&&dt>=0&&Number.isInteger(n)&&n>0&&n<=100,'道具需要 img、正的 w/d，copies 为 1–100');
    check(!o.alt||swap!=null,'alt 需要 swapAt');
    check(!o.loop||!o.stay,'loop 与 stay 不能同时使用');
    if(start>=c.t1||swap>=c.t1)c.warn('道具动作超出当前镜头');
    return (t,opacity=1)=>{
      let h='';
      for(let i=0;i<n;i++){
        const age=t-start-i*dt;
        if(age<0)continue;
        const local=o.loop?age%(d+gap):age;
        if(o.loop&&local>=d)continue;
        const u=local/d,k=o.linear?C(u):IO(u);
        const fade=o.loop?C((1-u)*8):o.fadeEnd&&!o.stay?1-C((local-d)/.28):1;
        const a=opacity*C(local/.16)*fade*(end==null?1:1-C((t-end)/.24));
        if(a<=0)continue;
        const [x,y]=getPoint(k),[px,py]=getPoint(Math.max(0,k-.005)),[nx,ny]=getPoint(Math.min(1,k+.005));
        let angle=Math.atan2(ny-py,nx-px)*180/Math.PI;
        const flip=o.flip??(!!o.orient&&nx<px);
        if(flip)angle+=angle>0?-180:180;
        const shake=o.anim==='shake'?Math.sin(age*56)*9*(1-C(age/.45)):0;
        const sc=(o.anim==='pop' ? .55+.45*E(local/.27):1)*lerp(1,o.scaleTo??1,k);
        const rot=(o.rotate??0)+shake+angle*(o.orient===true?1:o.orient||0);
        h+=img(swap!=null&&t>=swap&&o.alt?o.alt:src,x,y,w,o.h??w,`opacity:${f3(a)};transform:translate(-50%,-50%) rotate(${f1(rot)}deg) scale(${flip?-sc:sc},${sc});`,o.kind==='logo'?'logo':'sticker');
      }
      return h;
    };
  }
  function linkProp(l,c){
    const spec=l.vehicle??l.dot;
    if(!spec)return null;
    const o={fadeEnd:true,w:l.vehicle?124:54,orient:!!l.vehicle,linear:true,...(typeof spec==='string'?{img:spec}:spec)};
    const at=c.at(o.at);
    let active,edge,render;
    return (t,e,start)=>{
      edge=e;
      const a=at??start;
      if(a!==active){
        active=a;
        render=moving(o,a,c,u=>qpt(edge,u));
      }
      return render(t,e.o);
    };
  }
  KIT.X={esc,arr,check,point,style,img,route,moving,linkProp};
})();

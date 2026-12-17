window.ready=(async()=>{
  const F=await FB.init({fonts:KIT.FONTS}), K=await KIT.use(F);
  const pic=x=>'assets/stickers/'+x+'.png';
  const cup='$visual:主道具',green=pic('cup_green'),store=pic('coffeehouse'),coin=pic('coin'),sack=pic('sack');
  const orders=[{label:'到店',value:12},{label:'外卖',value:8,img:green}];
  const source='虚构门店 · 教学演算',x=['第一周','第二周','第三周','第四周'];
  const shots=[
    {scene:'cards3d',says:'同一杯咖啡的两种卖法',mode:'entity',
      cards:[{title:'门店',icon:store,value:'直接收款'},{title:'平台',icon:green,value:'扣费再结算'}],
      elements:[{kind:'bubble',text:'少了多少钱？',x:960,y:120,w:380},
        {kind:'coinflow',img:coin,from:[1210,802],to:[710,802],arc:42,d:1.6,loop:true}],
      plan:{asset:'示例贴纸',prop:'金币',action:'从平台流向门店',fallback:'保留文字与箭头'}},
    {scene:'tree',says:'拆分订单渠道',plan:{mainProp:true,action:'同一杯咖啡分成到店与外卖两路'},title:'20 杯咖啡去了哪里？',
      root:{label:'全部订单',children:[{label:'到店',icon:cup,children:[{label:'12 杯'}]},
        {id:'delivery',label:'外卖',icon:green,children:[{label:'8 杯'}]}]},
      focus:[{id:'delivery',at:'@b1:线上'}],source},
    {scene:'pictogram',says:'八杯来自外卖',title:'20 杯中有 8 杯外卖',img:cup,
      grid:{n:20,per:10,hi:8,hiAt:'@b2:绿色',alt:green,random:true,seed:31,percent:40},source},
    {scene:'pictogram',says:'比较杯数',title:'两种渠道的销量',img:cup,cols:orders,unit:2,suffix:'杯',source},
    {scene:'share',says:'比较渠道占比',title:'订单结构',parts:orders,pie:true,stagger:.45,
      focus:[{i:1,at:'@b4:外卖'}],source},
    {scene:'equation',says:'单杯材料差额',brow:'到店 · 每杯 / 元',verify:true,
      terms:[{label:'售价',value:20,icon:cup},{op:'−'},{label:'原料',value:8,icon:sack,at:'@b5:减去'},
        {op:'='},{label:'材料扣除后',value:12,at:'@b5:还剩下'}],foot:'未扣除人工、房租等费用'},
    {scene:'calculator',says:'平台多收一元的影响',title:'外卖八单，还剩多少？',
      fields:[{id:'margin',label:'每杯扣除材料后',value:12,unit:'元'},{id:'fee',label:'每单服务费',value:2,unit:'元'},
        {id:'count',label:'外卖订单',value:8,unit:'单'}],
      results:[{id:'balance',label:'合计剩余',expr:'(margin-fee)*count',formula:'(12 − 服务费) × 8',value:80,unit:'元'}],
      changes:[{at:'@b6:再多收',values:{fee:3}}],source,
      keyframes:[{at:'@b6:如果',label:'每单扣两元'},{at:'@b6:END',label:'每单扣三元'}]},
    {scene:'network',says:'平台结算路径',nodes:[{id:'a',name:'顾客',icon:pic('barista')},
      {id:'b',name:'平台',icon:green},{id:'c',name:'门店',icon:store}],
      links:[{from:'a',to:'b',text:'支付',dot:{img:coin,at:'@b7',d:1.4}},
        {from:'b',to:'c',text:'结算',dot:{img:coin,at:'@b7:再把',d:1.4}}]},
    {scene:'compare',says:'两种订单差额',brow:'一杯咖啡 · 元',left:{title:'到店',logo:cup},right:{title:'平台',logo:green},
      rows:[{label:'标价',left:'20',right:'20'},{label:'服务费',left:'0',right:'2'},{label:'扣完材料后',left:'12',right:'10',win:'left'}],
      focus:[{at:'@b8:差额',id:'right'}]},
    {scene:'chart',says:'渠道单量追平',title:'每周订单数',x,
      series:[{label:'到店',values:[12,12,11,11]},{label:'外卖',values:[8,9,10,11],rider:green}],
      reveal:[{at:'@b9',i:2,d:1.4},{at:'@b9:第四周',i:3,d:.8}],bands:[{a:2,b:3,label:'追平'}],source},
    {scene:'line',says:'区分观察值和预测',title:'外卖订单数',x:[...x,'第五周'],
      series:[{label:'外卖',values:[8,9,10,11,12],color:'#f4cf71'}],forecastFrom:4,
      reveal:[{i:3,at:'@b10',d:1},{i:4,at:'@b10:可能',d:.8}],source},
    {scene:'flow',says:'原料到交付',nodes:[{id:'s',title:'原料',icon:sack,pos:[0,0]},
      {id:'c',title:'门店',icon:store,pos:[1,0]},{id:'u',title:'消费者',pos:[2,0]}],
      links:[{from:'s',to:'c'},{from:'c',to:'u',dot:{img:cup,at:'@b11:再到',d:1.4}}]},
    {scene:'map',says:'咖啡运输路线示意',keyframes:[{at:'@b12:装船+1.3',label:'运输中'}],title:'跨洋运输',view:[-65,-40,15,65],
      nodes:[{id:'start',lon:-46.3,lat:-23.9,label:'桑托斯'},{id:'end',lon:4.5,lat:51.9,label:'鹿特丹'}],
      links:[{from:'start',to:'end',vehicle:{img:pic('ship'),d:2.6,at:'@b12:装船',orient:.3}}],source:'示意路线 · 非实际航迹'},
    {scene:'timeline',says:'按事件拆分经营阶段',alternate:true,atDo:'show',
      nodes:[{id:'a',year:'01',title:'试营业'},{id:'b',year:'02',title:'接入外卖',at:'@b13:接入'},
        {id:'c',year:'03',title:'费用调整',at:'@b13:服务费'}]},
    {scene:'article',says:'标明示例计算口径',browser:true,url:'教学演算 · 虚构条件',
      mock:{source:'示例账单',title:'咖啡店的假设条件',body:['每单收费两元，每单一杯，共计八杯。','其他成本暂未计入，本示例仅比较渠道差额。']},
      marks:[{q:'每单收费两元',at:'@b14:每单',out:'@b14:其他',spot:true},
        {q:'其他成本暂未计入',kind:'under',at:'@b14:其他'}]}
  ];
  await K.film(shots.map((s,i)=>({...s,propLook:'sticker25d',until:i+1<shots.length?'@b'+(i+1):undefined})));
  return K.go();
})();

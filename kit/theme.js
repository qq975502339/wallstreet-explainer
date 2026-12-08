// kit/theme.js —— 8 套原创骨架参数库 + 整片一键换肤引擎（零外链、零框架依赖、支持混搭微调）
// 用法：
//   KIT.theme('S03');                                    // 整片切换为「浅米纸面手账」
//   KIT.theme('S03', { hot: '#2563eb', cap: 'bar' });    // 基于 S03 做风格混搭微调
//   KIT.theme('S01');                                    // 恢复默认华尔街暗金风
(()=>{
const THEMES={
 S01:{id:'S01',name:'华尔街暗金',tagline:'极简石墨双层暗格 + 暖金大数字，冷静克制的华尔街财经基准风',fit:['财经','宏观','美股财报','金融深度'],mode:'dark',bg:'#24272d',bg2:'#090a0c',panel:'rgba(21,25,33,0.88)',panel2:'rgba(32,37,48,0.92)',fg:'#f4f2ec',muted:'#98a4b8',hot:'#dfb45f',hot2:'#f6dc8e',tex:'grid',radius:16,border:1,cap:'bar',shape:'bar',fontPack:'wallstreet'},
 S02:{id:'S02',name:'爆款财经红黑',tagline:'深黑微扫描线 + 高反差红金撞色，强观点与冲突感拉满',fit:['热点商业','竖屏口播','危机复盘','强观点吐槽'],mode:'dark',bg:'#1f1214',bg2:'#090607',panel:'rgba(28,15,17,0.90)',panel2:'rgba(44,21,25,0.94)',fg:'#ffffff',muted:'#c9a8ad',hot:'#e63946',hot2:'#ffd166',tex:'scan',radius:8,border:2,cap:'stroke',shape:'underline',fontPack:'xiaolin-talk'},
 S03:{id:'S03',name:'浅米纸面手账',tagline:'温暖纸纹浅米底 + 墨黑正字 + 砖红荧光笔刷，耐看不累眼',fit:['读书拆解','心理科普','消费故事','教育成长'],mode:'light',bg:'#f6f1e7',bg2:'#e8dfd0',panel:'rgba(255,252,245,0.92)',panel2:'rgba(245,238,225,0.96)',fg:'#1e1b18',muted:'#6e6254',hot:'#c84b31',hot2:'#2d4263',tex:'paper',radius:14,border:1.5,cap:'box',shape:'brush',fontPack:'ziqi-wide'},
 S04:{id:'S04',name:'商业白底杂志',tagline:'清爽浅灰白底 + 现代钴蓝强调 + 卡片大圆角，咨询研报高级感',fit:['商业咨询','行业研报','职场方法论','品牌拆解'],mode:'light',bg:'#f4f6fa',bg2:'#e3e8f0',panel:'rgba(255,255,255,0.96)',panel2:'rgba(241,245,249,0.98)',fg:'#0f172a',muted:'#475569',hot:'#2563eb',hot2:'#0284c7',tex:'none',radius:20,border:1,cap:'bar',shape:'bar',fontPack:'tech-clean'},
 S05:{id:'S05',name:'电影暖黑胶片',tagline:'暖棕暗房渐变 + 细腻胶片颗粒 + 克制琥珀白字，纪录片级质感',fit:['历史纪实','人物传记','深度访谈','经典商战史'],mode:'dark',bg:'#272019',bg2:'#0d0a08',panel:'rgba(33,27,21,0.88)',panel2:'rgba(48,39,30,0.92)',fg:'#f6efe4',muted:'#b8ab99',hot:'#e09f3e',hot2:'#fff3b0',tex:'grain',radius:6,border:1,cap:'plain',shape:'circle',fontPack:'ziqi-wide'},
 S06:{id:'S06',name:'赛博科技终端',tagline:'极黑科技点阵 + 荧光酸绿与冰蓝双霓虹，AI 与硬核数码专属',fit:['AI 科技','芯片算力','编程开发','硬核数码'],mode:'dark',bg:'#0e1726',bg2:'#05080d',panel:'rgba(13,22,36,0.90)',panel2:'rgba(19,33,52,0.94)',fg:'#eaf4ff',muted:'#88a4c4',hot:'#d6ff3d',hot2:'#38bdf8',tex:'dots',radius:4,border:1.5,cap:'pop',shape:'bracket',fontPack:'tech-clean'},
 S07:{id:'S07',name:'短视频高亮弹字',tagline:'纯黑高对比底 + 明黄黑字色块弹跳字幕，3 秒抓停信息流',fit:['抖音 60s 短片','小红书干货','避坑盘点','快节奏种草'],mode:'dark',bg:'#1b1c20',bg2:'#0a0a0c',panel:'rgba(26,27,32,0.92)',panel2:'rgba(39,41,48,0.96)',fg:'#ffffff',muted:'#b4b8c4',hot:'#ffd84a',hot2:'#ff6b35',tex:'none',radius:12,border:2,cap:'box',shape:'bar',fontPack:'business-fast'},
 S08:{id:'S08',name:'深度栏目蓝金',tagline:'深海藏青底 + 典雅宋金边框线条，10 分钟深度专栏标配',fit:['横屏长片','国际宏观博弈','产业大格局','老板专栏'],mode:'dark',bg:'#162944',bg2:'#070f1c',panel:'rgba(15,29,49,0.88)',panel2:'rgba(24,45,74,0.92)',fg:'#f5f7fb',muted:'#9cb2cf',hot:'#e9c46a',hot2:'#f7e3a1',tex:'grid',radius:12,border:1.5,cap:'stroke',shape:'underline',fontPack:'ziqi-wide'},
};

function parseHex(h){
 const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim());
 if(!m)return [128,128,128];
 const n=parseInt(m[1],16);
 return [(n>>16)&255,(n>>8)&255,n&255];
}
function lum(h){const [r,g,b]=parseHex(h);return (.299*r+.587*g+.114*b)/255;}
function mixHex(a,b,k){
 const x=parseHex(a),y=parseHex(b);
 return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*k).toString(16).padStart(2,'0')).join('');
}
function rgba(h,al){const [r,g,b]=parseHex(h);return `rgba(${r},${g},${b},${al})`;}

let _cur={...THEMES.S01};

function applyTheme(idOrCfg='S01',overrides=null,el=null){
 const stage=el||(typeof document!=='undefined'?document.querySelector('#stage'):null);
 let base;
 if(typeof idOrCfg==='string'){
  const key=(idOrCfg==='default'?'S01':idOrCfg.toUpperCase());
  base=THEMES[key];
  if(!base)throw new Error(`未知皮肤骨架「${idOrCfg}」，可选：${Object.keys(THEMES).join(' / ')}`);
 }else if(idOrCfg&&typeof idOrCfg==='object'){
  const key=(idOrCfg.id&&THEMES[idOrCfg.id.toUpperCase()])?idOrCfg.id.toUpperCase():'S01';
  base={...THEMES[key],...idOrCfg};
 }else{
  base=THEMES.S01;
 }
 const cfg=overrides?{...base,...overrides}:{...base};
 const isCustom=!!(overrides&&Object.keys(overrides).length)||(typeof idOrCfg==='object');
 _cur=cfg;
 if(!stage)return cfg;

 // 恢复默认 S01 且无微调时清干净属性，确保原版华尔街样式 100% 零改动
 if(cfg.id==='S01'&&!isCustom){
  stage.removeAttribute('data-theme');
  stage.removeAttribute('data-theme-custom');
  stage.removeAttribute('data-mode');
  stage.removeAttribute('data-tex');
  stage.removeAttribute('data-cap');
  stage.removeAttribute('data-shape');
  return cfg;
 }

 const mode=cfg.mode||(lum(cfg.bg)>0.52?'light':'dark');
 const onHot=lum(cfg.hot)>0.56?'#141414':'#ffffff';
 const bgMid=mixHex(cfg.bg,cfg.bg2,0.55);
 const hotLo=mixHex(cfg.hot,mode==='light'?'#000000':'#000000',0.28);
 const line=mode==='light'?'rgba(15,23,42,0.14)':'rgba(255,255,255,0.15)';
 const texInk=cfg.tex==='dots'?rgba(cfg.hot,0.20):(mode==='light'?'rgba(30,27,24,0.08)':'rgba(220,228,240,0.12)');
 const texSub=mode==='light'?'rgba(30,27,24,0.03)':'rgba(220,228,240,0.04)';

 stage.setAttribute('data-theme',cfg.id||'CUSTOM');
 stage.setAttribute('data-theme-custom',isCustom?'1':'0');
 stage.setAttribute('data-mode',mode);
 stage.setAttribute('data-tex',cfg.tex||'grid');
 stage.setAttribute('data-cap',cfg.cap||'bar');
 stage.setAttribute('data-shape',cfg.shape||'bar');

 const vars={
  '--kt-bg':cfg.bg,'--kt-bg-mid':bgMid,'--kt-bg2':cfg.bg2,
  '--kt-panel':cfg.panel,'--kt-panel2':cfg.panel2,
  '--kt-fg':cfg.fg,'--kt-muted':cfg.muted,
  '--kt-hot':cfg.hot,'--kt-hot2':cfg.hot2,'--kt-hot-lo':hotLo,
  '--kt-hot-soft':rgba(cfg.hot,0.28),'--kt-on-hot':onHot,
  '--kt-line':line,'--kt-tex-ink':texInk,'--kt-tex-sub':texSub,
  '--kt-radius':`${cfg.radius??14}px`,'--kt-border':`${cfg.border??1}px`,
 };
 for(const [k,v] of Object.entries(vars))stage.style.setProperty(k,v);
 return cfg;
}

const API={THEMES,apply:applyTheme,current:()=>({..._cur}),list:()=>Object.values(THEMES)};
if(typeof window!=='undefined'){
 window.KIT_THEME=API;
 if(window.KIT){
  window.KIT.theme=applyTheme;
  window.KIT.THEMES=THEMES;
  window.KIT.currentTheme=API.current;
 }
}
})();

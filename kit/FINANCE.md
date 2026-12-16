# 横屏财经镜头与贴纸

所有示例沿用 K.film、原有口播时间线和 1920 × 1080 舞台。镜头用 until 指向下一句，动作的 at、out、swapAt 用全片秒数或口播锚点，时长 d 用秒。横屏新片和 --sync 都加载扩展。竖屏用原有组件。

## 先看示例

从项目根目录运行，需要原有的 Node、Playwright 和浏览器，渲染视频还需 FFmpeg。demo3 自带 7 张示例贴纸，包含 15 个镜头，数字为虚构的演算条件。新片使用与主题匹配的素材。

```sh
node scripts/new_film.mjs coffee --demo3
node scripts/render.mjs --dir coffee --check
node scripts/render.mjs --dir coffee --sheet
node scripts/render.mjs --dir coffee --keyframes --h 720
```

老片运行 `node scripts/new_film.mjs 片目录 --sync`，保留入口、镜头表、文案、用户素材和手写计划。需要事实表时从 starter 复制 facts.md 和 director.md。修改完库要重新同步，修改示例镜头需另建空目录。

## 如何选镜头

| 需要讲清的关系 | 选用与边界 |
|---|---|
| 公司结构、成本拆解 | tree 用 root 和 children，可写 label、id、icon、value、op、at。最多三层、六个叶子。focus 用节点 id，all 回全图 |
| 总量中有多少 | pictogram 的 img 配 grid。n 是总数，per 是每行个数，hi 是高亮数，percent 如 40 会与 hi/n 校验。alt 换图，hiAt 和 hiD 控制时间，random 加 seed 保证复现 |
| 各渠道差多少 | pictogram 的 cols 填 label、value 和可选 img，unit 指定每枚图标代表的数，suffix 写单位。余数显示部分图标，每组最多 30 枚 |
| 改变假设再算一次 | calculator 的 fields 是数字输入，results 按顺序用 expr 计算，可引用前面的结果。支持括号和四则运算。value 校验初值，dec 为小数位，changes 按时间改变输入并重算。formula 只管显示，避免把会变的输入写死。合计最多九行 |
| 小算式 | equation 用 terms，icon 放在数字下，strike 指定划掉时刻，replace 填 at 和 value。verify 只校验纯数字等式，单位放 label。替换前后都须成立 |
| 多条趋势、预测 | chart 和 line 的 series 填 label、values、color、rider。x 横轴等长。reveal 用 at、i、d 分段，bands 用 a、b、label，forecastFrom 为首个预测点。i 从 0 起，chart 用 mark，line 用 marks。旧版累计柱图、日期局部特写保留原写法 |
| 份额 | share 用 pie 切实心饼，或 img 传正俯视圆形物件。parts 的 value 是权重，按合计归一，at 或 stagger 控制出现，focus 按 i 聚焦 |
| 多方关系、供应链 | network、flow 在 nodes 中用 icon 或 logo。节点 move 填一组 at、x、y、d。links 的 dot 让贴纸沿线流动，vehicle 带着线向前画。用图标节点时用 name 或 title 做短标签 |
| 地理路线 | map 默认沿用点阵图。view 和 bounds 按西侧经度、南侧纬度、东侧经度、北侧纬度排列（西经和南纬取负值）。mode 为 image 时给等距圆柱底图 img 和 bounds。regions 模式需自备核实过的 Natural Earth I 投影 JSON，包含 S、ox、oy、c，c 按地区编码存 SVG 路径，hi 填 id、at、color。不要用未经核实的边界 |
| 多个实体 | cards3d 用 mode 选择 entity、logo、concept 或 tiles，cards 填 title、value、icon、logo、flag 或 img。pop 用 at、n 逐批点亮，focus 用 i |
| 两方差异 | compare 的 left 和 right 可加 logo、pic 或 icons 对象（img、n），focus 用 left、right 或 all 作 id |
| 事件节点 | timeline 设置 alternate 交错排布，单个节点可写 side 为 down。atDo 设 show 可保持全景 |
| 文件证据 | article 单框镜头照旧。多处证据使用 marks，详见下文 |

[完整镜头表](demo3/film.js) 包含以上场景的实际用法。不要让贴纸挡住数字、来源、口播圆窗和字幕。要讲哪项就让哪项动，原因说不清时省掉动作。

## 通用元素与素材

唯一道具画风为 `sticker25d`，用于商业、消费和互联网。选一个能贯穿全片的物件，例如商业结算用货箱与硬币，消费用同款商品，互联网用订单、会员或数据包。每种物件只准备必要状态。镜头可显式写 propLook。参数校验无法判断用户提供的图片是否符合画风，仍要目检轮廓、光源、透明边缘和文字。

```js
elements: [
  {kind:'prop', img:'assets/img/order.png', from:[460,470], to:[1340,470],
   arc:110, at:'@b1', d:1.4, anim:'pop', stay:true},
  {kind:'scribble', shape:'circle', x:1340, y:470, w:220, h:180, at:'@b1+1.4'}
]
```

- prop 和 coinflow 用 img。可用 path 指定两点以上的折线，orient 沿路径转向，rotate 为角度，scaleTo 表示结束缩放，alt 配 swapAt 切图。copies、dt 控制数量和间隔，loop 与 stay 互斥，gap 是循环间隔，fadeEnd 表示到达后淡出。
- photo、logo、flag、icon 用真实图片或图标。people、stack 用 n 重复排列。arrow 用 from 和 to，scribble 可画 circle、box、under、strike。
- tag、stamp、concept、card、entity、bubble、comment 用 text。slider 另填 min、max、a、b、unit。位置 x、y 表示中心，w、h 表示宽高。
- 生成单张贴纸可用 `python scripts/gen_prop.py raw order "a single receipt with a check mark"`，默认调千问 Token Plan `qwen-image-3.0-pro`（Key 在项目根目录 `.env` 的 `TOKEN_PLAN_API_KEY`；白底生成后自动抠成透明 PNG），加 `--provider codex` 才用本机 Codex 生图额度。用 `python scripts/prop_prep.py raw/order.png --out coffee/assets/img` 整理透明边界与尺寸，需 Pillow，输出清单 props.json。
- 查标志用 `python scripts/commons_logo.py coffee/assets/logos "品牌=File:文件名.svg"`。查照片用 `python scripts/commons_photo.py search "关键词"`，核实后用 `get "File:文件名.jpg" coffee/assets/img/photo.jpg` 下载。保留 CREDITS.txt 或照片旁的 JSON，核对主体、署名与许可。禁止用生成图冒充实证。

## 原文标注

`node scripts/snap_news.mjs jobs.json` 接收任务数组。每项给 id、url、find 关键词数组，full 为 true 时截图整页。输出 docs 下的 PNG、同名 .png.boxes.json 与 news.json。关键词在同一文本节点内可以折行，跨 HTML 标签请拆成多个词。截图被拦截或内容失真时改用核实过的文字并标明摘录。

```js
{scene:'article', img:'docs/report.png', browser:true, url:'原文出处',
 marks:[{q:'营业收入',occurrence:2,kind:'hl',spot:true,at:'@b1',out:'@b2'},
        {q:'同比下降',kind:'under',at:'@b2'}]}
```

occurrence 从 1 起。kind 支持 hl、under、box、spot、none。手动 r 用 [x,y,宽,高] 或多行框数组。截图默认采用元数据 cssW 指定的 CSS 像素宽度，手工量原图时用 coords 为 image。meta 指向 news.json 时另给 newsId。默认跟随每个标注滚动，手动 scroll 使用 at、y 和 d。自排文字 mock 用 title、body、source、date，关键词由浏览器实测。注意核对滚动后落点和停留时间。

## 选题视觉设计表、跨镜头复用与智能转场

1. 先填写片目录 `visual.md`（模板 `starter/visual.md`），规划选题、视觉主张、主隐喻、主道具（`sticker25d`）、辅助道具、贯穿元素、背景方案、实拍与证据、配色画风、禁用项；运行 `node scripts/plan.mjs <片目录> --visual` 校验并导出 `visual.json`。`--check` 会在缺表或未填完时提醒。
2. 跨镜头复用：在要保留的镜头写 `keep:'cost'`，切去主持人或别的镜头后，写 `{scene:'…', resume:'cost', until:'@b…', says:'…'}` 接回来（不重复写场景参数）；动画时钟在切走期间暂停，回来继续原状态，不重新进场。
3. 智能转场：横屏镜头不写 `enter` 时，按前后镜头类型自动分配（如上一镜讲完、当前为 `number`/`chart` 等可倒桌面场景时用 `flat`；`person`→`person` 交替 `push`/`push-right`；避开连续同种非 `cut`）。显式 `enter` 优先；`K.film(list,{autoEnter:false})` 可关闭。`--check` 的接法列带 `*` 为自动选择。

## 事实、导演表与交付检查

1. 在片目录 facts.md 的 JSON 块中写入 ID 对象。例如 `{"F01":{"text":"演算输入","value":20,"unit":"杯","date":"示例期","source":"示例账单第 1 行","status":"draft"}}`。核实后改为 verified。程序校验字段和引用，无法验证来源真伪。
2. 运行 `node scripts/plan.mjs coffee` 导出 facts.json。镜头用 `factIds:['F01']` 声明，用 `'$fact:F01.value'` 引用。支持 text、value、unit、source、date。人物 profile 仍使用原 facts。更改事实后重新导出、检查、审片。
3. 镜头 plan 可写 asset、prop、action、fallback。运行 --check 后用 `node scripts/plan.mjs coffee --director` 生成 out/director.md 对照表，手写 director.md 保持原样。
4. 每镜可填 `keyframes:[{at:'@b1+1',label:'金额入账'}]`。默认取结束前 0.3 秒。--keyframes 导出 PNG 和 out/keyframes.json，检查缺图、扩展元素越界、文字过宽、字幕和圆窗重叠。提示需结合画面复查，不能覆盖所有镜头和运动过程。
5. 长片执行 `node scripts/render.mjs --dir coffee --video --h 720 --resume --chunk 45 --retries 2`。需 ffprobe，可用 FFPROBE 指定路径。中断后重跑同一命令。按秒固定分块，复用前检查输入哈希和解码帧数，最终检查合并帧数。输入更改保守地使全片缓存失效。仅强制刷新指定秒区间可加 `--invalidate 30:40`。素材保存在片目录内，输出目录、.git、node_modules 不参与哈希，外部资源或渲染环境变化请完整重渲。
6. 在相同分辨率下用 `python scripts/audit_video.py coffee/out/visual_720.mp4` 核对整片帧率、总帧数和指定帧差异。需 OpenCV 和 NumPy，结果在同名 .audit.json，异常返回非零。最后仍要检查实际口播同步与转场。

逻辑回归运行 `node tests/film.mjs` 和 `node tests/chunks.mjs`。前者使用模拟 DOM，真实排版另看 --sheet 和 --keyframes。

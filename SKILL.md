---
name: wallstreet-explainer
description: 华尔街式的财经/科技解读短片（1–3 分钟，16:9 横屏和 9:16 竖屏两种画幅，风格学自小Lin说；用户说竖屏、9:16、小红书、抖音、手机看，就走竖屏版 kit/VERTICAL.md：29 个 v- 场景照着填），两种模式按有没有真人视频自动选：用户给了口播视频（真人或数字人，一个机位）就走真人口播模式——她是片子的"地面"，证据挂到她身后的墙上、关键词她身后换成织物舞台和巨字、讲证据时缩进圆窗或竖窗再长回全屏；没给就走无人动效包装模式——当事人实拍抠像站在巨字前面；用户只给一张人物图片时，可以用千问 TTS 配音 + Vidu S3 离线数字人按出镜镜头逐段生成口播。两种模式共用：真实的人、新闻原文和官方画面作证据，图形（照片圆盘、金色大数字、柱子、图表、金价线、因果链）只演钱和关系，细斜纹深蓝织物底，克制的 2.5D，每一镜接住上一镜。模板档（镜头表 + render.mjs --check 自检）和手写档。工具：桌面端 yt-dlp 找片下片、新闻截图和荧光笔、逐帧抠像、口播逐字对齐、配音时间线（edge 或千问 Token Plan）、千问/Codex 生图、数字人按出镜镜头生成、逐帧渲染、合成音效、混音。用户说"wallstreet-explainer""wallstreet-presenter""像《AI到底有多烧钱》那样""做一条财经/科技解读""真人口播财经""小Lin说那种""我有口播视频，帮我包装成财经解读""把一笔账讲清楚""我上传一张图生成数字人讲解"时使用。
---

# 华尔街式财经解读（wallstreet-explainer）

**讲一笔账：真的人、真的新闻、真的画面作证据，图形把数字和关系演出来；每一镜都接住上一镜的东西往下走。**

## 先选画幅：横屏还是竖屏

| 用户要的 | 走哪套 | 读什么 |
|---|---|---|
| 竖屏、9:16、小红书、抖音、视频号、"手机上看" | **竖屏版**（1080×1920）：29 个 `v-` 开头的场景，一句话对一个场景，照着填 | **只读 `kit/VERTICAL.md` 就能做**；事实核查、配音、混音照下面的流程 |
| 横屏、16:9、B 站、没说 | 横屏版（1920×1080）：下面全部内容 | 接着往下读 |

竖屏版是给"照着填就能出片"设计的：不用设计画面、不用写动效，`render.mjs --check` 会用大白话指出填错的地方。有没有口播都能做（有口播多 6 个她出镜的场景）。
建工程：`node scripts/new_film.mjs <片子目录> --vertical`；想先看 23 个不带口播的场景各长什么样：`--demo-v`。
竖屏例子：`examples/gold-rates-vertical/`（《打仗黄金反而跌》28.8 秒，横屏口播裁进竖屏，12 镜用了 9 种场景）。

**竖屏新片默认用精装组件 vpro（v2.6）**：二十个 `vp-` 组件加四种会动的道具，一个强调色管全片，有真人口播和没有人出镜两种模式用同一份镜头表。怎么用看 `kit/VERTICAL.md` 最前面那一节，样片 `examples/nvda-vertical/`（《英伟达拒绝老黄回归》，用户点头的第九版，带同一条片的无人版；样片是质量的底，不是模板）；换题目的验证 `examples/gold-rates-vertical/film_vpro.js`。
**开工第一步是并排对照**：把参考片和自己上一版的同类镜头放大并排，写出差距再动手。那条片连交四版被打回，都是凭印象在改缓动；并排一看，差的是五样：亮度（口播别压黑）、颜色（从口播画面里取，不默认金色）、大小（做大、敢出框）、道具真假（真东西的抠图或生图，不用代码画）、落定后动不动（不动）。
下面"真人口播模式"里的 `host` `swap` `pip` 这些是横屏的做法，竖屏不用。

## 先选模式：用户有没有给真人视频

| 用户给了 | 走哪个模式 | 先读 |
|---|---|---|
| 一条口播视频（真人或数字人，一个机位、不切） | **真人口播模式**：她是片子的"地面"，观众每离开她一会儿就回到她身边 | `references/presenter.md`，再读下面"真人口播模式" |
| 只有题目、文案、或者什么都没有 | **无人动效包装模式**：没有主持人，当事人实拍抠像来演"人站在巨字前面"，配音用临时语音或豆包 | 直接看下面"这份 skill 是什么"往后 |

拿不准就问一句"有没有口播视频"。两种模式画风、规则、场景、手法库、工具全一样，下面"这份 skill 是什么"往后的内容两种都适用。

## 真人口播模式

- 证据和图形不是盖掉她，而是挂进她的房间、或者把她带进图形的世界。
- 多出来的东西：
  - `references/presenter.md`：**先读这份**。真人怎么融进来：七种样子、之间怎么走、墙上挂东西放哪、景别、声音、量出来的数（四条小Lin说）。
  - `kit/host.js`：口播层。`scene:'host'`（房间全屏 / `items` 挂墙 / `swap` 身后换世界 / `zoom` 景别跳），任何场景加 `host:'pip'`（角上圆窗）或 `host:'window'`（竖窗 + 图形板），`enter:'grow'` / `'drop'` 回到房间。
  - [横屏财经镜头](kit/FINANCE.md) 覆盖层级拆解、象形统计、动态算账与通用元素。商业、消费、互联网道具统一使用 `sticker25d`。
  - `kit/scenes_plus.js`：`line`（真实日线走势）、`chain`（因果链：打仗 → 油价 → 通胀 → 利率）。
  - `scripts/host_timeline.py`（口播逐字对齐成时间线，口播就是配音）、`scripts/sfx_synth.py`（合成风声、低音撞击、轻响）；`mix.py` 认得口播原声。
  - `scripts/gen_host.py`：只给一张人物图片时，默认由 Vidu S3 离线 API 按出镜镜头逐段生成数字人，抽帧写进 `assets/clips/host/`，其余流程和真人口播一样。
  - 例子：`examples/gold-rates/`（《打仗了，黄金为什么反而跌》，28 秒）。
- 无人模式里"当事人抠像站在巨字前面"那一套：有了主持人，这些动作优先给她（`host` 的 `swap`）；当事人回到实拍、圆盘、原文里。`person` 场景照样能用。

### 真人口播片怎么做

```
node scripts/new_film.mjs <片子目录>
（口播按原片帧率抽帧到 assets/clips/host/，不要抽成 30fps——24fps 的口播抽成 30 会每 5 帧重复一帧，人一动就卡；counts.json 登记 "host": 帧数；ffmpeg -i 口播.mp4 -vf scale=1920:1080 assets/clips/host/%04d.jpg）
python scripts/matte.py <片子目录>/assets/clips/host <片子目录>/assets/cut/host      # 逐帧抠她（挂墙、换世界要用），然后 matte_clean.py
（写 script.json：lines 写她实际说的话，一句一个 id，字幕就用这份）
python scripts/host_timeline.py <口播.mp4> <片子目录>/script.json <片子目录>/timeline.json [--tail 1.0]
（写 film.js：FB.init → KIT.use → await KIT_HOST.use(K,{faceY:她脸中心在原片里的 y}) → K.film([...])）
node scripts/render.mjs --dir <片子目录> --check / --sheet / --video --h 720
python scripts/sfx_synth.py library/sfx/synth     # 一次就行
（写 sfx.json：配乐 + 音效卡在换样子的地方，见 references/presenter.md 的"声音"）
python scripts/mix.py <片子目录> --check
```

流程和原版一样每站停下来给用户看，区别在：
- **站 1 文案**：文案就是她的口播。拿到口播先转写（`host_timeline.py` 会打印识别结果），和用户核对她说的字（数字人常有读错、识别也会听错）；事实照样要查清、留链接。
- **站 2 导演表**：每一镜多一列"她在哪"：房间 / 挂墙 / 换世界 / 竖窗 / 圆窗 / 不在。先按 `presenter.md` 的"判断用这几句"排她的位置，再填画面。
- **站 4 时间线**：不用临时配音，`host_timeline.py` 从口播里逐字对齐；片子的 t 就是口播的 t。

### 只有一张图：数字人出镜（没有口播视频）

用户上传一张人物图片、没有现成口播视频时，走同一套真人口播模式，只是把"口播视频"换成"图片 + 配音"逐段生成：

```
node scripts/new_film.mjs <片子目录> [--vertical]
（把用户上传的图片放进 <片子目录>/assets/host/portrait.png）
（script.json 顶层写 "tts":"qwen", "voice":"longanlingxin"；Key 放项目根目录 .env 的 TOKEN_PLAN_API_KEY）
python scripts/temp_voice.py <片子目录>/script.json       # 千问 TTS 出每句 wav + timeline.json（没有 timeline.host，混音用这些 wav）
（写 film.js：她出镜的镜头照常写 scene:'host' / host:'pip'|'window'（竖屏 v-host / 带 host 的 vpro 组件））
node scripts/render.mjs --dir <片子目录> --host-shots      # 导出 out/host_shots.json，只列她出镜的镜头
python scripts/gen_host.py <片子目录> --image <片子目录>/assets/host/portrait.png   # 可先加 --dry-run 看镜头和时长
node scripts/render.mjs --dir <片子目录> --check / --sheet / --video --h 720
python scripts/mix.py <片子目录> --check                   # 声音还是 temp_voice 的配音轨
```

- **逐镜生成**：只处理 `host_shots.json` 里的出镜镜头，每镜使用同一张形象图和对应时段的配音。Vidu S3 云端不设本地时长上限，按音频实际时长提交。只在明确指定 `--provider minimax` 时要求单镜 <15 秒。不要因服务报错自动切换供应商。输入更新后重新导出 `--host-shots`。云端任务中断或明确失败后，排查原因并重跑原命令，避免用 `--redo` 重做全部付费镜头。
- **表演与画幅**：默认云端使用高表达力表演时间轴。按 [出镜流程](references/presenter.md) 和 [动作指南](references/vidu-s3/s3-avatar-prompt-writing/references/prompt-writing.md) 读取首帧与实际口播，给每个出镜镜头写 `prompt` 数组，每段写清眼神、表情、一个主动作及收势，呼应反问、转折和数据重音。云端使用简短动作指令，不直接粘贴七段式长文。漏写时脚本根据台词和逐字时间自动补全。`--dry-run` 检查每镜动作，避免反复点头、手势出框。使用已安装的官方开源版 `--vidu-local` 时，先读 [官方提示词](references/vidu-s3/s3-avatar-prompt-writing/SKILL.md) 和 [详细指南](references/vidu-s3/s3-avatar-prompt-writing/references/prompt-writing.md)，按每镜首帧、语气和动作设计英文提示词序列，写入这一镜的 `prompt`。详见 [出镜流程](references/presenter.md)。横竖屏从 `index.html` 判断，选择与目标画幅一致的图片，竖屏输出 1080×1920。
- **帧号对齐**：生成片段抽成 `assets/clips/host/NNNN.jpg`，按 `timeline.json` 的 fps 写全局帧号（没出镜的时段用相邻帧顶住），更新 `counts.json`；已生成的镜头按图片/音频/提示词哈希复用，中断后重跑会续查 `task_id`。
- 挂墙照片、身后换世界（`swap`）、竖屏 `behind` 需要她的逐帧抠像：生成帧之后再跑 `matte.py` + `matte_clean.py`（或先用不依赖抠像的 `scene:'host'` / `pip` / `window`）。
- 火山引擎 Agent Plan 负责配音和道具生图。项目根目录 `.env.agent-plan.local` 配置 `ARK_AGENT_PLAN_API_KEY`，不要把密钥写入脚本、命令行或提交记录。新片默认 `"tts": "doubao"`、道具 `--provider seedream`，统一 `sticker25d` 画风。旧片的 `qwen` 参数会转到火山。详见 [火山引擎配置](references/agent-plan.md)。
- 项目根目录 `.env` 内的 `VIDU_API_KEY` 用于 Vidu 云端离线生成。只检查镜头用 `--dry-run`，验证本地视频与配音是否匹配用 `--offline --dry-run`，通过后用 `--offline` 抽帧。不要跳过未完成任务或缓存不匹配的提示。备用 MiniMax 使用 `AUTODL_API_KEY`，详情见 `.env.example`。

## 这份 skill 是什么

- **是**：一套设计思路（每一镜放什么、为什么、凭什么接下一镜）、一套动效原理（从三条同类参考片逐帧量出来：为什么它不像 PPT、不像 AI，手法清单和量化目标）、一套风格语言（舞台、巨字、抠像、圆盘、数字、图表、原文高亮的具体做法，外加一份开头钩子菜单），以及一套工具。
- **两档做法，画风是同一个：**
  - **模板档（默认，先用这个）**：`kit/` 里 33 个场景（大数字、照片圆盘、新闻桌面、原文刷黄、人站在巨字前面、柱子、图表、地图……）。一条片 = 一张镜头表：每一镜选一个场景，填这一镜的字、数、图和“念到哪个字”。镜头怎么走、东西怎么出现、前后层、运动模糊、字号颜色，都由模板管。这样设计，是想让弱一些的模型也能稳定出片；这一点还没实测过。
  - **手写档（强模型，或者模板对不上的时候）**：底座 `film_base.js` + 手法库 `moves.js` + 2.5D 小工具 `stage25d.js`，逐镜手写。只有一镜对不上时，在镜头表里写 `scene:'custom'`，手写那一镜就行。
- **模板是词汇，不是镜头顺序**。每条片的画面都要从它自己的文案和素材里现想：每一镜先写 `says`（这一镜让观众多懂了什么），再找意思对得上的场景；只是差不多就换一个，或者手写。`examples/` 里的两条片记录的是片子怎么想出来、在哪里摔过跤，不要照搬它们的镜头。
- **画风的基准是成片，不是模板**：《AI到底有多烧钱》的每秒一帧（`examples/ai-burn-money/frames_1fps.jpg`）和 28 秒的《谷歌给苹果的两百亿》（`examples/google-apple-20b/`，真素材手写）。模板的默认样子就是照它们做的；做出来的片子要能和它们并排放而不突兀。
- **手写档能复用的有两样，都是为了质量稳定**：底座（`scripts/film_base.js`，每条片都一样的那层）和手法库（`scripts/moves.js`，磨过、逐帧查过的动作）。手法是词汇，不是镜头：先想这一镜要说什么，再找意思最对得上的手法；只是差不多就手写。不要为了用上手法去改画面，也不要为了出片去凑手法（选法见 `references/motion.md` 的手法库）。
- **慢推、数字滚动、实拍上压字，参考片都在用**。廉价的不是这些手法，是做法。判断用三句话：删掉它观众少懂了什么？是镜头在动、东西在换状态，还是元素自己在演入场？这一层是真的、具体的吗？

动手前先读 `references/thinking.md`、`references/motion.md` 和 `references/rules.md`；做模板档再读 `kit/README.md`。其他几份按需要读。

## 五条硬规矩（完整的在 `references/rules.md`，带编号、能检查）

1. **真东西是主角**：当事人实拍、新闻原文截图、官方发布会/财报/广告画面。图形只用来演钱和关系。示例片里的占位图（`kit/assets/ph/`）在正式片里一张都不能留。
2. **底只有一张细斜纹深蓝织物**。不要满屏 3D 物体，不要紫、青这类整屏底色，不要大团彩色光，不要浮尘。品牌色只在当事人身后出现；酒红底一条片最多一段（算总账那段）。
3. **每一镜写 `says`**，一镜一个主角；东西朴素地出现，镜头去找它。
4. **时刻挂在字上**（`'@b05:英伟达'`），不写死秒数；开头 0.5 秒内开口，第一帧就有东西。
5. **交片前**：`render.mjs --check` 没有错误；`--sheet` 自己看过；720p 抽帧和 `frames_1fps.jpg` 并排比过；关键动作看过连续帧。

## 流程：每一站停下来给用户看

审美由用户把关。不要一口气出成片；每站给出具体的东西，等他点头再往下走。

| 站 | 做什么 | 给用户看什么 |
|---|---|---|
| 0 选题 | 题目要同时满足“现在热”和“看完能带走点什么”；事实先查清、留链接 | 两三个题目，每个附一句钩子 |
| 1 文案 | 口语、第一人称，句句往下接；数字写成读法；插原声的地方先写铺垫句（`references/audio.md`） | 全文。点头之前不做正式配音 |
| 2 导演表 | 见下面“导演表”一节。模板档在“手法”一列写场景名；每一镜的素材从哪来也写上 | 要点：开头怎么抓人、每处怎么接、要不要加铺垫句、哪几处用当事人抠像 |
| 3 素材 | 官方高清片 → 新闻原文 → 当事人原声 → 当事人抠像用的整段实拍（没有切点、有对得上台词的动作）。先拼联系表看过，再定入点，逐帧查切点；单段只截要用的几秒（`references/sourcing.md`） | 3–4 张关键样帧（真素材 + 版式），方向对了再做整片 |
| 4 配音和时间线 | 先用 `scripts/temp_voice.py` 出临时语音，或用 `scripts/timeline_stub.mjs` 按字数估出时间线，画面全部挂在字上；换正式配音后重新对齐 | — |
| 5 开头 | 先挑 3 个机制不同的钩子，各做 5–8 秒粗剪给用户选（`references/opening.md`）；选中的再做成从 0 秒到第一个换段处的小样（15–20 秒，带声音） | 3 个钩子粗剪 → 选中后的开头小样 |
| 6 全片 720p | 横屏模板片增加 --keyframes 检查，长片可加 --resume 断点续跑，用 audit_video.py 对照编码前后关键帧。 按导演表铺完。模板档：镜头表 → `--check` → `--sheet` → 720p；手写档：每写两三镜截静帧看，关键动作看连续帧（`strip.py`），再跑 `render.mjs --moves`。交片前跑 `motion_check.py`，720p 抽帧和 `frames_1fps.jpg` 并排比 | 720p 全片、抽帧图，再点出两三处请他重点看 |
| 7 成片 | 改到满意；换正式配音，`mix.py` 混音；出 1080p，只渲一次 | 1080p |

每次交付都要做到：
- 用 `ffprobe` 验证文件能打开。
- 自己逐镜看过静帧和联系表，关键动作看过连续帧。
- 放进一个固定的审阅文件夹，用编号加中文名命名，旧版本加 `旧_` 前缀。
- 说清楚这版改了什么、哪些量过、哪些要用户自己听或看。
- 写清这条片实际用了哪一档、哪些脚本；版权素材标出来。

## 选题视觉设计表

横屏片动笔写导演表前，先填片目录的 `visual.md`（模板在 `starter/visual.md`）：选题、视觉主张、主隐喻、主道具（`sticker25d`，全片贯穿）、辅助道具、贯穿元素、背景方案、实拍与证据、配色画风、禁用项。填完运行 `node scripts/plan.mjs <片目录> --visual` 校验并导出 `visual.json`；`--check` 会在缺表、未填完或写错画风时提醒。示例见 `kit/demo3/visual.md`。

## 导演表

手写导演表保存在片目录的 director.md。先按叙事需要选择画面。横屏财经镜头的写法、素材步骤和审片命令见 [FINANCE.md](kit/FINANCE.md)，可运行示例见 kit/demo3/。

| 镜 | 时间 | 文案 | 屏上发生什么 | 观众多懂了什么 | 承担 | 读懂时刻与停留 | 承接 | 手法 | 事实 ID | 主素材或出处 | 主题道具 | 动作 | 替代方案 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

- **事实 ID** 对应 facts.md 中核实过的记录。先核对原文、单位、日期及口径，再用 plan.mjs 导出。演算假设明确标成示例，预测部分明确标成预测。
- **主素材与道具** 优先真实证据。商业、消费、互联网题材需要说明资金、商品或用户流向时，用同一套 sticker25d 2.5D 贴纸。生成的道具全片只用这一种画风。品牌标志、实拍和原文截图保留原貌。
- **动作与替代方案** 写明口播里哪个词触发哪个动作。缺图就换成已核对的文字、数字或箭头，缺证据就删掉相应论断。仅为装饰的元素可以省掉。按实际画面填，不相关的字段留空。
- **观众多懂了什么**：一句具体的话，和上一镜的不一样。写不出来，这一镜就该删或者重想。模板档里，这一列就是这一镜的 `says`。
- **承担**：这一镜靠什么让人看懂。人物 / 实证（真素材、原文）/ 构造（圆盘、图表）/ 文字（大字、结论）/ 混合。
- **承接**：上一镜留下的哪样东西被这一镜接住，接法写成 `续 / 切 / 带过 / 推近 / 展开 / 换章` 加上那样东西。第一镜写 `—`。
- **手法**：模板档写场景名（`kit/README.md` 查）；手写档写 `moves.js` 里的手法名和它在这里说什么；都对不上写“手写”。先填前面几列，最后才填这一列。
- 在“屏上”一列里顺手写清**镜头怎么走**：每次移动的落点是谁（推到谁、摇去找谁、什么时候拉回看全），以及哪几镜用当事人抠像。
- 每一镜的素材从哪来（哪段实拍、哪篇原文、哪张照片）也记下来，交片时就是出处清单。
- 文案一字不改；一镜可以覆盖好几句话；时刻挂在词上（“说到‘七千’的那一刻”）。

写完做一次“读表”检查：遮住文案和“多懂了什么”两列，只读“屏上”一列，看还讲不讲得通。再查有没有连续好几处硬切、有没有停不够的镜头。示例见 `examples/ai-burn-money/director.md`。

### 跨镜头场景复用与智能转场

- **跨镜头场景复用**：给要保留的场景写 `keep:'id'`，中途切去主持人（或别的镜头）后再用 `resume:'id'` 接回来。`resume` 镜头只写 `scene`（可省）、`resume`、`until`、`says`，不重复写场景参数；动画时钟在切走期间暂停，回来从暂停处继续，不重新进场。被保留场景里的动作锚点仍按它自己的原台词计时。数字人口型和抠像始终按全片时间取帧。接回镜头继承原画面的事实 ID，新增引用会合并。
- **智能转场**：不写 `enter` 时，横屏镜头按前后类型自动选（如上一镜讲完、当前是 `number`/`chart` 等可倒桌面的场景时用 `flat`；`person`→`person` 交替用 `push`/`push-right`；连续同种非 cut 会避开）。显式写 `enter` 以写的为准；需要完全关闭自动分配时用 `K.film(list,{autoEnter:false})`。`--check` 输出的接法带 `*` 表示自动选择。

## 模板档：一条片怎么做

```
node scripts/new_film.mjs <片子目录>                  # 建片子：lib/、assets/kit/、fonts/、script.json、film.js 起点
（写 script.json：每句 {id, text}；原声插段 bite、片名位置 title 的写法见 scripts/temp_voice.py 开头）
node scripts/timeline_stub.mjs <片子目录>/script.json  # 还没配音：按字数估时间线（之后换真配音重新对齐）
（写 film.js：await K.film([ {scene, until, says, enter, …场景参数}, … ])）
node scripts/render.mjs --dir <片子目录> --check        # 几秒：镜头表错误 + 提醒，改到没有错误
node scripts/render.mjs --dir <片子目录> --sheet        # 每镜开头/中间/末尾三帧拼成 out/sheet.png，自己先看
node scripts/render.mjs --dir <片子目录> --video --h 720
```

- 场景怎么选、每个场景的参数和例子：`kit/README.md`（“这句话在说什么 → 场景”的表在最前面）。
- 能跑的完整例子：`kit/demo/film.js`（前 22 个场景各用一次）、`kit/demo2/film.js`（后 11 个）。`new_film.mjs <目录> --demo` / `--demo2` 建出来就能渲。示例片用的是占位图，看写法，不看画面内容。
- `--check` 的提醒都要处理：要么改，要么能说出为什么不改。看不了图的模型，就靠 `--check` 的文字和 `rules.md` 的条目把关。
- 一镜对不上任何场景：`scene:'custom'` 手写这一镜（`render(c)` 里用 `stage25d.js` 的工具），也要写 `says`。

## 手写档：片子怎么搭（骨架，不是拿来抄的）

- 最小的样子：`examples/google-apple-20b/film_index.html`，一个页面，只暴露 `window.ready` 和 `window.seek(t)`，`render.mjs` 直接渲。
- 完整的底座：也用 `new_film.mjs` 建片子目录。`index.html` 已经引好底座、手法库、2.5D 小工具和模板库，字体在 `lib/kit.css` 里声明；把 `film.js` 里的镜头表换成手写的镜头：`FB.init` 以后用 `shot()` 一镜一镜登记，最后 `return F.go()`。实拍帧放在 `assets/clips/<名>/`，抠像放在 `assets/cut/<名>/`。字体和素材都要在片子目录里：`render.mjs` 的服务器根目录就是片子目录，`../` 引用会 404。
- 底座（`film_base.js`）暴露 `window.ready` 和 `window.seek(t)`。`seek` 找到 t 所在的镜头（`shot(t0, t1, fn)`），调用 `fn(t)` 返回这一帧的 HTML，并等图片解码和字体加载完。同一个 t 永远画出同一帧，不依赖 CSS 动画和播放时钟。
- 时刻一律写成 `cue(句id, '词')`，从时间线里取，不写死秒数。换了配音，全片自动顺延。
- 实拍抽成帧序列，按 t 取帧，不用 `<video>`。帧数要登记，漏了会取到不存在的帧，出现黑屏或空框。
- 一镜 = 一个机位函数 + 几层画面：机位用 `camPath(t, 起点, 移动表)`，每层用 `L(机位, 上一帧机位, z, html)` 包起来，远的层 z 小，运动模糊自动算。
- 镜头之间要承接时，把上一镜的函数在它最后一刻的画面拿来做下一镜的开场（推过镜头、缩小挪走、撑开、横推出去）。这样上一镜的末态和下一镜的首态天然一致。手法库里的转场（`pushSwap`、`pushThrough`、`blurToBase`、`frameFill`）就是这样接的：`from` 传上一镜的函数。
- 手法在真片子里怎么用：`examples/ai-burn-money/film_lib.js`，第六版用底座和手法库重拼，和原版逐帧一致（素材不随仓库给，只用来读）。看它怎么在手写的画面里用手法、怎么写 why，不要照抄它的镜头。
- 720p 看效果，1080p 只在定稿后渲一次。

## 读哪份

| 在做什么 | 读 |
|---|---|
| 竖屏版（9:16）：一屏长什么样、29 个场景怎么选怎么填、一条片怎么排 | `kit/VERTICAL.md` |
| 真人怎么融进来：七种样子、怎么走、挂墙、景别、声音 | `references/presenter.md`（先读） |
| 必须守的规则（编号、能检查）、“这句话 → 场景”决策表 | `references/rules.md` |
| 模板档：场景、参数、镜头表写法、时刻、接法、颜色 | `kit/README.md`（图在 `kit/gallery/`） |
| 想一镜该放什么、为什么、凭什么接下一镜 | `references/thinking.md` |
| 动起来：为什么不像 PPT/AI、手法清单、手法 → 模板写法、手法库怎么选、量化目标、相机和抠像的代码手感 | `references/motion.md` |
| 画面长什么样：舞台、巨字、抠像、圆盘、数字、图表、片名、字幕、实拍画框 | `references/style.md` |
| 两镜之间怎么接、运镜和动作的手感、走法 → 模板写法 | `references/grammar.md` |
| 开头 | `references/opening.md` |
| 找片、下片、挑入点、抠人、新闻原文、原声 | `references/sourcing.md` |
| 文案、配音、原声剪口、音效、混音 | `references/audio.md` |
| 交付前自检 | `references/review.md` |
| 实践中踩过的坑 | `references/lessons.md` |
| 成片是怎么想出来的 | `examples/gold-rates/`（真人口播 28 秒）、`examples/ai-burn-money/`（77 秒，六个版本）、`examples/google-apple-20b/`（28 秒，真素材手写） |

## 工具（scripts/）

| 脚本 | 干什么 |
|---|---|
| `new_film.mjs` | 建片子：`<目录>` 新片，`--demo` / `--demo2` 示例片，`--sync` 只把 `lib/` 和 `assets/kit/` 更新到最新版 |
| `timeline_stub.mjs` | 没有配音时按字数估时间线（和 `temp_voice.py` 同格式，带 `stub:true`） |
| `footage.py` | `search` 搜片 / `get` 下载（可只下一段、只下音频）/ `sheet` 带时间码的联系表 / `scenes` 镜头切点 / `extract` 抽 30fps 帧序列 / `wave` 看原声剪口的响度。yt-dlp 优先用桌面端 `C:\Users\DELL\Desktop\yt-dlp\yt-dlp.exe`（自动读同目录的 `yt-dlp.conf` 和 cookies），可用 `YTDLP_BIN` 覆盖 |
| `snap_news.mjs` | 新闻和报告原文截图：拦广告、去浮层、等字体加载完再量关键词的框（荧光笔用，坐标写进 `docs/news.json`） |
| `matte.py` | 实拍逐帧抠人（GPU 上 ISNet 约 0.25 秒/帧），提示藏着的切点，只存人物外框那一块。没有显卡：`examples/google-apple-20b/matte_full.py`（CPU，同一个模型） |
| `matte_clean.py` | 抠像后处理：去细线零碎、整列抹掉贴着的椅背、写出每帧头肩中心（放人时跟住他） |
| `matte_despill.py` | 抠像去色边：原片背景色（比如会场蓝幕）渗进软边，换底后一圈蓝光。软边换色、收边、压溢色，写到新目录，先 `--check` 看单帧 |
| `stage25d.js` | 页面里用的小工具：分层相机 `camPath`/`L`、关键帧机位 `camKeys`、3D 桌面 `desk3d`、方向运动模糊、景深、抠像跟人 `cutP`、巨字 `mega`、眉题、实拍退成底、按十亿取整。只是工具函数，不是镜头 |
| `film_base.js` | 底座：读时间线、`cue(句,'词')` 取时刻、实拍取帧、`shot()` 登记镜头、按时刻找镜头、字幕、预加载。镜头有空档、实拍没登记、找不到字时直接报错。模板档也搭在它上面 |
| `moves.js` | 手法库：横推换人、人身后换背景、巨字随话翻、卡片冒出来、画框推满屏、甩进来、倒成桌面、钉住换实拍、证据小卡、虚化当底、推过镜头、累加滚数。只管动作，画面由片子传。手写档直接调用，调用要写 `why`；模板档的接法也是用它做的 |
| `temp_voice.py` | `script.json` → 临时配音和 `timeline.json`（每个字的时刻、原声插段、片名位置）。默认 `tts:'doubao'` 使用火山 Agent Plan 的豆包语音合成 2.0，优先使用原生时间戳。显式设置 `tts:'edge'` 可使用 edge-tts。有正式配音时自动换上，`--asr` 重新对齐 |
| `render.mjs` | 逐帧渲染：`--check` 查镜头表（模板档，几秒，不渲染）、`--host-shots` 导出她出镜的镜头 `out/host_shots.json`、`--sheet` 每镜三帧拼图、`--stills` 看帧、`--video --range` 渲一段、`--h 1080` 出成片（渲完自动报“第几秒画面是空的”）；`--moves [--prev 上一条/out/moves.json]` 查手法用量 |
| `strip.py` | 连续帧拼图：一个动作 8 张，查静帧看不出来的穿帮；也用来拆参考片的动作 |
| `sheet.py` | `--stills` 渲出来的单帧拼成联系表：`python sheet.py <单帧目录> <输出.jpg> <列数> <每格宽> t1,t2,…`；和参考片并排对照用 |
| `cut_img.py` | 把一张图里的人或东西抠成透明 PNG（本机 isnet 模型，不联网）：`python cut_img.py <图> <输出.png> [最长边]`；`vp-person` 的人像、`props` 的道具都用它 |
| `gen_prop.py` | 生成一张 sticker25d 透明道具：默认用千问 Token Plan `qwen-image-3.0-pro`（Key 读 `.env` 的 `TOKEN_PLAN_API_KEY`；白底生图后自动抠成透明 PNG），`--provider codex` 可退回本机 Codex CLI 生图。`python gen_prop.py <输出目录> <名字> "<东西的描述>" ["<这条片的颜色，英文>"] [--dry-run]` |
| `gen_host.py` | 按出镜镜头生成数字人并更新帧、`counts.json` 和 `meta.json`。默认 Vidu S3 云端离线版，`--vidu-local <仓库目录>` 使用官方开源 CLI，`--provider minimax` 使用 AutoDL。 |
| `pick_accent.py` | 从她的一帧或主图里挑强调色：`python pick_accent.py <图>`，给 `KIT_VPRO.theme({accent})` 用 |
| `motion_check.py` | 镜头运动自检：画面完全不动的时间、定住次数、镜头在动的时间、前后层、推拉比，和参考片的区间比 |
| `mix.py` | 配音、原声、音效、配乐（配乐给人声让路）→ -14 LUFS；`--check` 量各段响度。时间线里有 `host` 就把口播原声整条当人声 |
| `host_timeline.py` | 真人口播 → `timeline.json`：faster-whisper 逐词识别，逐字对齐到 script.json 的正文（同音字识别错不影响时刻），`--tail` 片尾多留几秒 |
| `sfx_synth.py` | 合成四样音效：软风声、上扬风声、低沉撞击、轻响（没有版权问题） |
| `kit/host.js` `kit/scenes_plus.js` | 口播层（host、pip、window、grow、drop）和新场景（line、chain），`new_film.mjs` 会拷进片子的 `lib/` |

依赖：ffmpeg、yt-dlp、Python（edge-tts、numpy、opencv-python、Pillow；可选 faster-whisper；抠人要 onnxruntime-gpu 和 rembg 下载的模型）、Node 和 Playwright。安装方法见 README。

字体不随仓库给，要自己下（清单见 README）：Bebas Neue、阿里妈妈数黑体、MiSans、Montserrat，文件名以 `kit/kit.css` 里的 `@font-face` 为准。下好放进一个文件夹，在 `scripts/local.json` 里写 `fonts_dir`；`new_film.mjs` 建的片子里，`fonts/` 是指向这个文件夹的联接，联接建不了就拷过去。Playwright、ffmpeg 不在默认位置时，也写在 `local.json`（`playwright_from`、`ffmpeg`）。这个文件只放本机配置，不进仓库。

## 配音：先用临时语音

- 先用 `temp_voice.py` 出临时配音，排出时间线，画面照它做。默认 edge-tts（`zh-CN-YunxiNeural`）；要千问 Token Plan 的 `qwen-audio-3.0-tts-plus` 龙安灵心音色，在 `script.json` 顶层写 `"tts": "qwen"`（或 `"voice": "longanlingxin"` 自动识别），并在项目根目录 `.env` 写 `TOKEN_PLAN_API_KEY=sk-sp-...`（模板见 `.env.example`）。龙安灵心优先使用流式字级时间戳，缺失时用 faster-whisper 对齐。`timeline.json` 中标为 `timing: "estimated"` 的句子按有声区间估时，交片前核对重音与停顿。
- 文案和画面都定了，再换正式配音（任何 TTS、克隆音色或真人录音都可以）：每句存成 `voice/<id>.final.wav`，跑 `temp_voice.py script.json --asr`。
- 配音一律：切掉首尾静音、保持原速、句间停顿只由 `gap` 决定。不要事后用 atempo 加速，切掉静音以后再加速会很急促。
- 项目根目录 `.env`（不进仓库）统一放密钥：`TOKEN_PLAN_API_KEY` 给千问 TTS/生图，`VIDU_*` 给 Vidu S3，`AUTODL_*` 给 MiniMax；模板见 `.env.example`。已经存在的系统环境变量优先。

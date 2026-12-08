# 第三方来源与许可说明

## 1 howoneai/xiaolin-explainer-packaging（MIT）

本项目下列内容改写/翻译自该仓库（https://github.com/howoneai/xiaolin-explainer-packaging ，MIT License，Copyright (c) 2026 howoneai）：

- `references/treatment.md`、`references/visual-checklist.md`、`references/research.md`、`references/layout-mapping.md`、`references/facts_template.md`（方法论文档，经本项目口径重写）
- `scripts/commons_photo.py`、`scripts/commons_logo.py`（移植）
- `kit/scenes.js` / `kit/scenes_plus.js` 中部分版式的布局数学（翻译为 vanilla JS，非原引擎代码）

按 MIT 保留版权与许可声明（全文见下）。**未合入**：对方 Remotion 引擎、主题底图、演示照片与道具、分镜 API、"来源上屏"做法（与规矩 16 冲突）、优设标题黑字体（再分发授权不明）、world110.json 当标准地图的用法（涉中国疆域须用有审图号地图）。

## 2 renzheng0415/zenskill-xiaolinshuo-video（无 LICENSE 文件）

该仓库**没有显式许可证**（仅 NOTICE 声明其部分文档源自 howoneai MIT）。因此本项目**只借鉴其规则思路与事实数据**（句型→镜头决策、节奏量值、参考片时间码观察、机位/手势语法），以自有表述重写于 `references/shot-grammar.md`、`references/reference-evidence.md`、`references/visual-checklist.md`、`references/layout-mapping.md`；**不逐字复制其原文表达**。其 NOTICE 中 howoneai MIT 部分按上节保留。

## 3 HeyChengC/bighead-collage（MIT + OFL）

`vendor/bighead-collage/` 为整份 vendoring（横屏改造），MIT 许可证与字体 OFL 许可证随附于该目录（LICENSE、scripts/fonts/OFL-*.txt）。参考图/素材权利按上游 README 与各自来源。

## 4 NBrangerF/xiao-lin-shuo-skill（MIT）

本项目 `references/scripting.md` 与 `references/brief_template.md` 借鉴并按本项目口径重写了该仓库（https://github.com/NBrangerF/xiao-lin-shuo-skill ，MIT License，Copyright (c) 2026）的解释型写稿方法论（问题压缩三件套、7 类财经机制库、5 类母题骨架、短/中长片结构与 8 维审稿维度）。**未合入**：其 Python 词频/语料脚本、固定口头禅示例、语料索引与剧集拆解全文。

## 5 Asaceoo/deep-research-plus-skills（MIT，仅限编排层）

本项目 `references/research.md`、`references/facts_template.md` 与 `scripts/facts_check.py` 借鉴并独立重写了该仓库编排层（https://github.com/Asaceoo/deep-research-plus-skills ，MIT License，Copyright (c) 2026 asaceoo）的证据防错机制（反方证据、承重结论开页留痕、单源/当事方自述标注、补搜上限、链接/日期/死链与 AI 腔检查）。**未合入**：其 5-YAML 调研报告流水线、发版/打包工具，以及其 `sub-skills/` 目录下未随附 MIT 许可的第三方子技能。

## 6 msaysay/ningdirector（MIT，思路与流程借鉴）

本项目下列新增工具与交互机制借鉴并按本项目架构独立重写自该仓库（https://github.com/msaysay/ningdirector ，MIT License，作者陈宁/宁少）及其公开交互词典（https://49.gx.cn/atlas.html ）的工作流思路：

- `scripts/roughcut.py`（口播毛片重录 NG / 口误 / 冷场检测粗剪并联动 A3 接缝覆盖门禁）
- `scripts/subtitle_wrap.py`、`scripts/film_base.js`（字幕语义断句与去多余标点）、`kit/kit.js`（画面大字防复读字幕提醒）
- `scripts/face_guard.py`（OpenCV 人脸框与 `faceY` 自动检测、挂墙安全区与压脸告警）
- `scripts/match_shots.py`（17+ 类台词信号规则预匹配与导演表初稿）
- `scripts/build_atlas.py` 与 `kit/gallery/atlas.html`（离线交互式选景词典、“别用在”避坑红线、快速开工单与提示词购物车）
- `scripts/render.mjs` `--cache`（按镜头指纹缓存的增量分段渲染）
- `kit/ext.css`、`kit/ext_core.js`、`kit/ext_data.js`、`kit/ext_evidence.js`、`kit/ext_logic.js`、`kit/ext_editorial.js`、`kit/ext_tech.js`、`kit/ext_pro.js`、`kit/ext_kits.js` 及 `kit/kit.js` 通用 `fx` 层（132 个按华尔街深石墨+暖金画风完全独立重写、支持横竖屏自适应的扩展场景 + 封面三件套 / 竖屏二代挂件 / 横屏栏目长片套组 + 6 种通用镜头画面效果）
- `scripts/cover.mjs`（一图三版 × 抖音/视频号/横版多平台自适应封面批量生成器）
- `scripts/host_grade.py`、`scripts/host_audio.py`、`scripts/host_polish.py`（人脸锚定自动调光、边缘保真轻磨皮、底噪自测降噪修音至 -14 LUFS、无版权钢琴铺底合成与时长锁定精修）
- `scripts/fonts.py` 与 `kit/fonts/library.json`（免费可商用中英数字体目录、一键下载安装、自动配通 `local.json` 与样张生成）
- `references/presenter.md`（开拍前拍摄指导单）与 `references/scripting.md`（横屏长片量化节奏标尺、一图贯穿全片法、0–5s/40%/80% 留人钩子与情绪曲线挑乐）
- `kit/themes.json`、`kit/theme.js`、`kit/theme.css` 与 `scripts/render_theme_gallery.mjs`（100% 原创 8 套全赛道骨架皮肤参数库 + CSS 变量整片一键换肤与混搭微调引擎，交互思路借鉴 `skin.tsx` MIT 参数化概念）
- `kit/skeletons.json`、`kit/skeleton.js` 与 `scripts/teardown_skeleton.py`（导演宪法骨架库 + `KIT.skeleton()` 自动换肤与 `--check` 禁区组件校验 + 大 V 视频 1–3 条对标逆推抽帧量化与 `candidate → promote` 入库门禁；流程架构借鉴 `49.gx.cn/atlas.html` 思路，全部独立实现）

**未合入**：对方 Remotion/React 引擎、霓虹/荧光绿多风格皮肤与纯炫技噱头、“数据来源上屏”做法（与规矩 16 冲突）、商业展示页与会员系统。

## 7 字体

kit 外部字体目录（scripts/local.json fonts_dir）：Bebas Neue / Montserrat（OFL）、MiSans（小米免费商用许可）、Alimama ShuHeiTi（阿里免费商用许可）——各自许可文本随字体来源；vendor/bighead 字体为 OFL（随附）。

## 8 本项目自有

kit 引擎其余部分、scripts 其余工具、references 其余文档为本项目自有创作。

---

MIT License

Copyright (c) 2026 howoneai

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

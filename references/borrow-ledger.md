# 借鉴台账（borrow ledger）

> 每块能力：来源 / 提交 / 防什么 / 怎么验收 / 怎么回滚。蒙的时候查这张表；坏的时候 `git revert --no-edit <sha>` 只回滚那一块。
> 原则：一次一个痛点、一阶段一 commit、测试绿才提交、只新增少修改。

## 已在仓库的批次

| 提交 | 来源 | 内容 | 防什么 | 验收 | 回滚 |
|---|---|---|---|---|---|
| `3fd970a` | OpenMontage fork + 实测 | 事实查核体系；Vidu S2 / AutoDL H3 数字人；TokenPlan 配音/生图 | 数字无出处；主持人/第一人称无法生成 | facts_check；presenter_test 实片 | revert |
| `fc6cf21` | bighead-collage | 大头贴故事引擎 vendoring | 人物经历/创业/公司历史段无故事画面 | story 静帧/插片 | revert |
| `cedc642` | 审计+会话 | 缺陷1–10 修复；画廊39张；故事段管线（resync/sfxmerge/清旧帧/预检/resume/ai-label/facts_check/whisper缓存/sync接清单） | 字体丢失/旧帧/换配音漂移/付费盲提交/假通过 | tests/test_repairs.py；复现用例 | revert |
| `1502913` | 用户/审计修订 | verify 匹配率门槛、facts_check 诚实化、host_timeline 低匹配拒出、sfxmerge 替换、保比例抽帧、--check-fonts、check_clip/scene_diff | 检查器假通过/崩溃 | tests | revert |
| `8ad7ce0` | 用户 | 静态组件预览画廊 | 选场景看不到样张 | gallery/00_sheet | revert |
| `229bea5` | 用户 | 素材单次使用禁循环 | 重复画面/循环穿帮 | review 人查 | revert |
| `b96283b` | xiaolin v1.4/v1.5 + 审计收尾 | 道具通用层+四插槽+照片垫底+20画风+画法规矩；审计修复合批 | 每期像PPT模板；穿帮/侵权/假通过 | propdemo 五镜；tests | revert |
| `bcc635e`+`fc9baa2`（B 层） | zenskill 思路+数据（自有重写）；howoneai MIT 文档 lineage | shot-grammar（12 句型+§1B 全 42 场景触发）/ reference-evidence / visual-checklist / layout-mapping / research 补 / treatment 补 / NOTICE / 本台账 | 分镜靠感觉、节奏无尺子、规则无判例、审片无清单、许可声明缺失 | 文档审读；42/42 机器核；tests 全绿 | revert |
| `d76378d`（A 核心） | zenskill scripts（独立重写） | A1 aroll 体检 / A3 marks+check_cuts 覆盖门禁 / A4 检查包 / A5 章节预览+封面+分享 / A6 draft 按 B 表 / A7 流式 freeze-black-silence；verify --beat-json | 全片错半拍 / 穿帮裸奔 / 漏检 / 交付手工 | 19 测试绿；dup/fix/voice/marks/audit exit1/章节预览实测 | revert |
| `a7033d9`（A2+A7 件） | zenskill fetch_footage（移植）+ 自建 | A2 八源检索+ND/NC/Editorial 排除+credits 登记+audit 缺许可 fail；selftest；music_candidates；SKILL/review 挂钩 | 侵权/漏署名/新环境踩坑/音乐盲选 | wikimedia 实搜带许可；缺许可 audit exit1；selftest 20 过 | revert |
| 上游写稿+查证防错+长片适配 | xiao-lin-shuo-skill（MIT）+ deep-research-plus 编排层（MIT）+ 自有重写 | `references/scripting.md`（短/中长片三档、问题压缩、7 机制库、5 母题、初稿改写、8 维审稿）；`brief_template.md`；`research.md`/`facts_template.md`（反方 `C01`/开页留痕/单源与自述口径/补搜封顶 2 轮）；`facts_check.py`（https/日期/死链/AI 腔/长片提醒）；`kit/kit.js`+`rules.md`（>4 分钟动态配额） | 稿件堆事实无机制链 / 确认偏误 / 裸域名与死链 / AI 腔套话 / 中长片配额误报 | `tests/test_facts_and_quotas.py` + `pytest` + `selftest.py` 全绿 | revert |
| 口播粗剪+字幕语义断句+人脸防遮+规则预匹配+选景网页+增量渲染 | msaysay/ningdirector（MIT）+ 49.gx.cn/atlas.html 思路（自有重写） | `scripts/roughcut.py`（NG/废词/冷场粗剪并写 A3 cuts）；`scripts/subtitle_wrap.py`+`film_base.js`（语义断句）+`kit.js`（防大字复读字幕）；`scripts/face_guard.py`（OpenCV/MediaPipe 自动测 `faceY`+压脸检查）；`scripts/match_shots.py`（17+信号预匹配导演表初稿）；`scripts/build_atlas.py`→`kit/gallery/atlas.html`（离线选景词典+别用在红线+开工单+购物车）；`scripts/render.mjs --cache`（按镜头缓存增量渲染） | 口播毛片靠手工粗剪 / 字幕乱断行与大字复读 / 挂墙压脸 / 长片漏镜 / 翻文档选模板低效 / 改一镜重渲全片 | `tests/test_absorbed_features.py` + `pytest` 全绿 | revert |
| 120 个华尔街化扩展组件 + 通用 `fx` 效果层 | msaysay/ningdirector（MIT）+ 49.gx.cn/atlas.html 小样思路（统一华尔街深石墨+暖金画风自有重写） | `kit/ext.css` + `ext_core.js` + 6 期主题包（`ext_data` 16 / `ext_evidence` 22 / `ext_logic` 21 / `ext_editorial` 29 / `ext_tech` 12 / `ext_pro` 20 = 120 个：95 横竖屏通用 + 25 横屏专属）+ `kit.js` 6 种通用 `fx` 参数 + `render_ext_gallery.mjs` 215 张实渲图 + `atlas.html`（横 161 / 竖 129） | 财经高阶图表/扒证据/商业逻辑/编辑部大字/AI科技/高定创意图解缺口；避免混入冲突皮肤 | `tests/test_ext_components.py` + `pytest` 全绿 | revert |
| 封面三件套+竖屏二代/横屏长片套组+原片精修+商用字体库+拍摄/长片写稿升级 | xiaolin-talk-kit & teardown（msaysay/ningdirector 体系，MIT 思路自有重写） | `kit/ext_kits.js`（12 套成套版式：`cover_a..c` / `vband` / `vchest` / `vheadside` / `vbandstat` / `wideside` / `widecard` / `widebanner` / `wideframe` / `widedata`）+ `scripts/cover.mjs`（三构图×三平台批量封面）；`scripts/host_grade.py`+`host_audio.py`+`host_polish.py`（人脸锚定调光+轻磨皮+自动降噪修音至 -14 LUFS+无版权钢琴铺底）；`scripts/fonts.py`+`kit/fonts/library.json`（免费商用字体一键装与样张）；`references/presenter.md` 拍摄清单 + `scripting.md` 长片节奏/40%80%留人法 + `match_shots.py --wide-show`；`atlas.html`（横 173 / 竖 136） | 缺封面生成 / 竖屏爆款挂件与横屏栏目包装 / 真人原片光线底噪未预处理 / 本机缺商用字体 / 8–14 分钟长片缺量化节奏标尺 | `tests/test_new_kits_and_tools.py` + `pytest` + `selftest.py` 字体项全绿 | revert |
| 8 套原创骨架参数库 + 整片一键换肤引擎 | 100% 原创配方（参数维度参考 `skin.tsx` MIT 思路，零依赖原生 CSS 变量实现） | `kit/themes.json`（S01–S08 全赛道 8 套皮肤）+ `kit/theme.js` + `kit/theme.css`（`KIT.theme('S03', overrides?)` 一键整片换肤与混搭微调，默认 S01 零侵入）+ `scripts/render_theme_gallery.mjs`（8 张实渲样张）+ `atlas.html`「06 皮肤骨架库（8）」选项卡 | 单一暗金风格限制多赛道商业化 / 浅色模式卡片文字对比度翻转易穿帮 | `tests/test_themes.py` + `pytest` 全绿 | revert |
| 导演宪法骨架库 + 大 V 视频逆推脚本 + 图鉴三联动 | 架构思路借鉴 `49.gx.cn/atlas.html`（全部独立重写，仅预置本仓 4 套实测正式骨架 `K01`–`K04`） | `kit/skeletons.json` + `kit/skeleton.js`（`KIT.skeleton()` 自动联动换肤 + `kit.js --check` 禁区组件校验）+ `scripts/teardown_skeleton.py`（1–3 条对标视频 yt-dlp/本地拆帧联系表 + 切镜/气口/人脸占比/吸色量化 + 可选 `--vision` + `candidate → promote` 晋升门禁）+ `atlas.html`「00 骨架参数库 + 三问选骨架 + 白名单过滤」 | 凭空编造未验证风格 / 跨风格误用禁区组件串味 / 拆解新大 V 依赖手工量数 | `tests/test_skeletons_and_teardown.py` + `pytest` 全绿 | revert |
| 卖货/探店双独立模块 + 4 项公共提效底座 | 模板/运镜/色调数据拷贝自 ClipForge（用户将另行与原作者沟通许可）；全部组件/合规/分镜/变体/发布/视觉记忆代码均由本仓原生独立实现 | `modules/commerce/`（375 卖货模板 + 6 GIF 组件 + `ad_check.py` + `match_commerce.py` + `ab_variants.py` + `shop_qr.py` + 4 评委口语审稿）+ `modules/store_visit/`（16 探店模板 + 6 GIF 组件 + `visit_check.py` + `match_store_visit.py` + 探店审稿）+ `new_film.mjs --module` 按需挂载 + `atlas.html` 独立 07/08 标签 + `local_media_pool.py` / `publish_pack.py` / `visual_memory.py` / `video_pipeline.py cut-continuity` | 主仓财经管线被带货/探店污染；价格/参数缺代码级防乱码组件；缺广告法与探店合规扫雷；缺本地实拍自动配镜与一键发布打包 | `tests/test_module_commerce.py` + `test_module_store_visit.py` + `test_shared_upgrades.py` + Playwright 验收 | revert |

## 被回滚 / 未接的备选池（不在仓库，按需重放）

| 项 | 来源 | 防什么 | 状态 |
|---|---|---|---|
| C1 帧率对齐 / C2 进度条 / C3 笔触六键 / C5 细痕（重复帧/掉帧/咔哒） | zenskill 手法（自有实现） | 卡/无进度/信息平铺/一瞬坏 | **已接**：`022a563`(C1+C5) / `bf6b715`(C2+C3) |
| C4 拍点床 / C6 封面嵌帧 / C7 聊天版保大小 / C8 ChatCut / C10 淡入 | zenskill engine | 各类 | 未接（用户判定不需要；C9/selftest、C10/PROGRESS 已随 A7 接） |
| 环2（SyncNet 判弱+修口型/face-embedding 验收/ffmpeg 内置检测/FunClip/LLM 分镜/平台规范） | 调研方向 | AI 验收/黑帧冻帧 | 人脸框与压脸告警已由 `face_guard.py` 接入；其余待调研 |
| 最后一层（J/L-cut/匹配剪辑/音色表/素材索引/时间码批注/光敏/完播回流） | 通用工程 | 更顺更省 | 语义断句与增量渲染已接；其余未接，自建而非借鉴 |

## 不借清单（冲突或已覆盖）

24fps（咱们30）；-16 LUFS（咱们-14）；默认不加 AI 标（咱们规矩40/44必标）；Remotion 引擎（咱们 Playwright）；来源上屏（规矩16）；zenskill 图表组件（42场景已覆盖）；参考片换算数字写法（G2 原样）；粉紫配色/白斜卡设计/商标墙/新闻政要梗图素材/金属立体字书法字（许可或家族冲突）。

## 许可

见 `NOTICE.md`：howoneai MIT（保留声明）；zenskill 无 LICENSE→只借思路与数据、自有重写；bighead MIT+OFL 随附；xiao-lin-shuo-skill MIT（方法论自有重写）；deep-research-plus 编排层 MIT（防错机制自有重写，不含其 sub-skills）；字体各自许可。

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成本地零依赖交互式选景词典与开工单网页：kit/gallery/atlas.html。

用法：
  python scripts/build_atlas.py [--out kit/gallery/atlas.html]

特性：
  - 纯静态单文件，零外链 CDN，双击即可离线在浏览器打开；
  - 集成：快速开工单向导 + 横屏 40 场景画廊（复用 kit/gallery/*.jpg 真样张）+ 竖屏 20 个 vpro 组件 + 20 种道具画风（读自 kit/prop_styles.json）；
  - 每个场景显式标出「适合什么时候用」和「千万别用在哪（避坑红线）」；
  - 底部常驻「提示词购物车」，点选完一键复制结构化开工指令发给 AI。

交互灵感借鉴 49.gx.cn/atlas.html 与 msaysay/ningdirector（MIT）开工单模板，视觉与数据完全按本项目架构独立实现。
"""
import argparse
import html
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# 横屏场景元数据（完整覆盖 kit/gallery 39 张图 + host 口播层）
HORIZ_SCENES = [
    # 数和钱
    {'id': 'number', 'name': '大数字', 'group': '数和钱', 'img': 'number.jpg',
     'use': '全镜只有一个决定性的核心数（金额、估值、市值）；累加时可开 roll',
     'avoid': '不要拿来硬塞三四个数字；没有累加含义时不要开 roll 滚数', 'params': 'value, brow, sub, roll'},
    {'id': 'equation', 'name': '算一笔账', 'group': '数和钱', 'img': 'equation.jpg',
     'use': '几个数经过加减乘除得出结果（摊到每天、几家相加、成本拆算）',
     'avoid': '不要把毫无计算关系的数字硬凑成公式；算式口径须进事实账本', 'params': 'terms, brow'},
    {'id': 'change', 'name': '翻倍/变化', 'group': '数和钱', 'img': 'change.jpg',
     'use': '同一个指标从 A 变到 B（涨了几倍、腰斩、暴跌九成）',
     'avoid': '前后两个数口径不一致时别用；倍数若是推算必须标“约”', 'params': 'from, to, mult'},
    {'id': 'stats', 'name': '多指标排开', 'group': '数和钱', 'img': 'stats.jpg',
     'use': '两到四个同源同口径的数字并列认一认（营收、利润、现金流）',
     'avoid': '超过 4 个指标太密看不清；不同单位/来源的数别硬摆一起', 'params': 'items(label, value, at)'},
    {'id': 'bars', 'name': '柱状对比', 'group': '数和钱', 'img': 'bars.jpg',
     'use': '两三个数直观比高低，突出“差了一大截”的视觉压迫感',
     'avoid': '超过 5 根柱子改用 ranking；两个几乎一样高的数别用柱子硬比', 'params': 'bars, gap, floor'},
    {'id': 'versus', 'name': '悬殊面积对比', 'group': '数和钱', 'img': 'versus.jpg',
     'use': '两样本该相配的东西差得离谱（如千亿估值 vs 几亿收入），用圆面积冲击',
     'avoid': '差距不到 2 倍看不出反差，普通逐项对比改用 compare', 'params': 'items(tag.value)'},
    {'id': 'chart', 'name': '多期柱/累计图', 'group': '数和钱', 'img': 'chart.jpg',
     'use': '一串数字按年/按季变化或按年累计增长',
     'avoid': '只有 2 个时间点别画整张图表，改用 change；数据须逐点有出处', 'params': 'x, values, draw, total'},
    {'id': 'line', 'name': '真实走势日线', 'group': '数和钱', 'img': 'line.jpg',
     'use': '股价、金价、利率等真实日收盘走势，支持关键点标注与历史低位虚线',
     'avoid': '严禁手编假点画假曲线！拿不到真实序列就改用 number 或 bars', 'params': 'data.points, draw, marks, level, focus'},
    {'id': 'share', 'name': '占比份额', 'group': '数和钱', 'img': 'share.jpg',
     'use': '展示整体里某一部分占了多大份额（市场占比、成本构成）',
     'avoid': '分块超过 5 块会碎成一片，小项合并为“其他”', 'params': 'parts, focus'},
    {'id': 'ranking', 'name': '多方排行榜', 'group': '数和钱', 'img': 'ranking.jpg',
     'use': '五家以上排队比名次，主角那一条用强调色拎出来',
     'avoid': '只有两三家别用排行榜，改用 bars；排名年份口径要统一', 'params': 'rows, climb, focus'},
    {'id': 'compare', 'name': '甲乙逐项对比', 'group': '数和钱', 'img': 'compare.jpg',
     'use': '两方在 2–4 个维度上正面交锋（参数、模式、前后方案）',
     'avoid': '行数超过 4 行观众根本读不完；两侧尽量配真 Logo/实拍别只写字', 'params': 'left, right, rows, win'},
    {'id': 'calc', 'name': '假设测算卡', 'group': '数和钱', 'img': 'calc.jpg',
     'use': '“如果你当时投入 X，现在会变成 Y”类情景测算',
     'avoid': '输入参数没出处别瞎拍脑袋，假设条件要透明', 'params': 'inputs, result'},
    {'id': 'stack', 'name': '钞票/体量堆叠', 'group': '数和钱', 'img': 'stack.jpg',
     'use': '把抽象巨款具象化成一叠叠实物/钞票的视觉体量',
     'avoid': '单张代表的单位与总数算不拢时别用', 'params': 'n, unit, total'},
    {'id': 'grid', 'name': '百格点阵', 'group': '数和钱', 'img': 'grid.jpg',
     'use': '“每 100 个人里有 15 个”这类直观比例感受（裁员、中签、渗透率）',
     'avoid': '总数数不清或比例极端微小（<1%）时改用 number', 'params': 'total, active, label'},

    # 关系和结构
    {'id': 'discs', 'name': '照片圆盘阵', 'group': '关系和结构', 'img': 'discs.jpg',
     'use': '几家公司/几个人物并列登场，念到谁亮谁，演收购或出局',
     'avoid': '圆盘超过 6 个会挤成一团；同一家公司全片必须保持同一品牌色', 'params': 'items(photo, color, at)'},
    {'id': 'network', 'name': '资金/股权关系网', 'group': '关系和结构', 'img': 'network.jpg',
     'use': '钱怎么流、谁投资了谁、股权转了一圈回到谁手里',
     'avoid': '超过 6 个节点容易变蜘蛛网；边上的金额和持股比例必须查财报', 'params': 'nodes, links, steps'},
    {'id': 'flow', 'name': '步骤流程图', 'group': '关系和结构', 'img': 'flow.jpg',
     'use': '一件事分几步走、产业链上下游、几个条件成不成立（打勾/打叉）',
     'avoid': '单纯因果递进用 chain 更利落；每一步尽量给具体名词别写长句子', 'params': 'nodes(pos), links, steps'},
    {'id': 'chain', 'name': '因果传导链', 'group': '关系和结构', 'img': 'chain.jpg',
     'use': '3–4 环“打仗 → 油价 → 通胀 → 利率”一环扣一环传导，极适合竖窗板',
     'avoid': '超过 4 环一屏太挤；每环标题控制在 2–6 字，不抄整句字幕', 'params': 'items(at, title, value, img)'},
    {'id': 'tree', 'name': '结构拆解树', 'group': '关系和结构', 'img': 'tree.jpg',
     'use': '把一个大公司/大业务/大成本树状拆成几个子块',
     'avoid': '超过三层太复杂看不清；拆解逻辑须来自正式财报/文件', 'params': 'root, children'},
    {'id': 'timeline', 'name': '历史时间线', 'group': '关系和结构', 'img': 'timeline.jpg',
     'use': '3–6 个有明确年份/日期的关键历史节点先后推进',
     'avoid': '没有先后因果的时间流水账别用；节点日期必须逐条核验', 'params': 'nodes(year, title, at)'},
    {'id': 'map', 'name': '地图与航线', 'group': '关系和结构', 'img': 'map.jpg',
     'use': '国家/城市分工、产地与航线、跨国资金流向',
     'avoid': '涉中国疆域必须使用有审图号的标准地图；无关地理的别硬套地图', 'params': 'nodes(lon, lat), links, steps'},
    {'id': 'cards3d', 'name': '3D 卡片挑出', 'group': '关系和结构', 'img': 'cards3d.jpg',
     'use': '在一堆同类选项/公司/产品中，镜头推近拎出最关键的那一张',
     'avoid': '只有两张卡别用 3D 排阵，改用 frames 或 compare', 'params': 'cards, key, keyAt'},
    {'id': 'board', 'name': '自由世界白板', 'group': '关系和结构', 'img': '00_sheet.jpg',
     'use': '上面都对不上，但需要把圆盘、卡片、数字、连线放在同一个空间里讲',
     'avoid': '不要在一张板里塞满十几个互不相关的元素；记得给镜头移动落点', 'params': 'nodes, links, steps, layout'},

    # 人物
    {'id': 'person', 'name': '人物立于巨字前', 'group': '人物', 'img': 'person.jpg',
     'use': '无人模式灵魂镜头：当事人高清抠像站前景，身后巨字随台词翻动',
     'avoid': '抠像边缘毛糙/有蓝边先跑 matte_despill.py；不要用低清模糊图硬抠', 'params': 'img, words, color, flip, cards'},
    {'id': 'profile', 'name': '人物档案卡', 'group': '人物', 'img': 'profile.jpg',
     'use': '关键人物首次出场：交代姓名、头衔与 2–3 条核实过的履历事实',
     'avoid': '事实别超 3 条；人名和头衔须按发布日核实最新任职状态', 'params': 'name, title, photo, facts'},
    {'id': 'quote', 'name': '当事人原话卡', 'group': '人物', 'img': 'quote.jpg',
     'use': '引用关键人物的一句真实原话（无可用原声视频时），高亮核心词',
     'avoid': '严禁编造或改写“大概意思”当原话！必须逐字核对出处', 'params': 'text, who, hl'},
    {'id': 'host', 'name': '真人口播层 (host.js)', 'group': '人物', 'img': 'host.jpg',
     'use': '真人口播全屏景别跳（zoom）、身后挂墙（items）、换织物世界（swap）、圆窗/竖窗',
     'avoid': '口播帧率必须按原片抽帧；挂墙卡片别压人脸（先用 face_guard.py 检查）', 'params': 'zoom, items, swap, host:pip|window'},

    # 真画面和证据
    {'id': 'footage', 'name': '全屏真实实拍', 'group': '真画面与证据', 'img': 'footage.jpg',
     'use': '官方发布会、工厂车间、人物现场等真实高清画面，带极缓推近',
     'avoid': '全片同一段实拍只能用一次、严禁循环播放；出处必须进 CREDITS', 'params': 'img|clip, push, focus, badge'},
    {'id': 'montage', 'name': '快切串烧+前景钉物', 'group': '真画面与证据', 'img': 'montage.jpg',
     'use': '用 4–8 段实拍快速建立“这件事无处不在”的体感，前景可钉核心词',
     'avoid': '单段素材太碎（<0.5s）会眼花；严禁重复拿同一条片裁切凑数', 'params': 'items, pin'},
    {'id': 'frames', 'name': '多画框并列', 'group': '真画面与证据', 'img': 'frames.jpg',
     'use': '2–3 样有真实画面的事物并排对照（如芯片 vs 数据中心）',
     'avoid': '超过 3 个画框单格太小看不清细节', 'params': 'items(label, at), pin, fill'},
    {'id': 'article', 'name': '原文截图刷黄', 'group': '真画面与证据', 'img': 'article.jpg',
     'use': '观众可能不信的数据或表态：上真实新闻/财报截图，荧光笔逐字刷黄',
     'avoid': '能截真网页就别用 mock；荧光笔高亮的字必须与截图原文一字不差', 'params': 'img, hl, zoom, hlAt'},
    {'id': 'docpage', 'name': '逐字条款页', 'group': '真画面与证据', 'img': 'docpage.jpg',
     'use': '法规条文、公告原文、合同条款的逐字展示与重点标出',
     'avoid': '禁止断章取义拼接原文；找不到原始出处就不要硬造', 'params': 'title, lines, hl'},
    {'id': 'desk', 'name': '新闻桌面摊开', 'group': '真画面与证据', 'img': 'desk.jpg',
     'use': '多家权威媒体同时报道同一事件，截图依次落桌、圈注、盖章',
     'avoid': '截图里不要混入营销号或来源不明的截图', 'params': 'items(img, at, hl), all, read'},
    {'id': 'popup', 'name': '证据弹出小窗', 'group': '真画面与证据', 'img': 'popup.jpg',
     'use': '在现有画面之上临时拎出一份短证据或 1–2 秒反应原声',
     'avoid': 'board 系列镜头直接用 pop 步骤更自然；别盖住关键主内容太久', 'params': 'img|clip, back'},
    {'id': 'headlines', 'name': '媒体标题墙', 'group': '真画面与证据', 'img': 'headlines.jpg',
     'use': '舆论沸腾、说法众多，满屏标题里精准挑出最关键的一句',
     'avoid': '每条标题都要有真实来源，不要 AI 编假新闻标题', 'params': 'items, pick, mark'},
    {'id': 'device', 'name': '设备/产品界面', 'group': '真画面与证据', 'img': 'device.jpg',
     'use': '展示 App、网站、AI 产品真实界面并推近高亮操作区',
     'avoid': '截图要记下产品版本和日期，避免过时旧界面误导观众', 'params': 'img, hl, zoom, label'},

    # 结构与包装
    {'id': 'title', 'name': '片名 / 章节卡', 'group': '结构与包装', 'img': 'title.jpg',
     'use': '正式片名落版或中长片的大章节切换',
     'avoid': '90 秒内短片别塞 3 张章节卡；章节标题控制在 8 字内', 'params': 'title, brow, kind, items'},
    {'id': 'agenda', 'name': '长片目录进度', 'group': '结构与包装', 'img': 'agenda.jpg',
     'use': '中长片开头预告“今天讲三件事”，以及每章开始时亮出当前章',
     'avoid': '目录项别超过 5 条；短片没必要上目录', 'params': 'items, at, cur'},
    {'id': 'statement', 'name': '核心金句大字', 'group': '结构与包装', 'img': 'statement.jpg',
     'use': '把一段讲完后的核心判断压成一句极短金句（配底层真图更佳）',
     'avoid': '千万别把整句口播字幕抄进大字里复读！全片短片最多 3 次', 'params': 'lines, hl, at, items'},
    {'id': 'flash', 'name': '开头快闪钩子', 'group': '结构与包装', 'img': 'flash.jpg',
     'use': '片头 3 秒抓人：全网都在提的一个词配高频真实素材快闪',
     'avoid': '不要用在片中平缓解释段；快闪素材同样禁止循环复用', 'params': 'keyword, items'},
    {'id': 'bubble', 'name': '误区/普遍说法气泡', 'group': '结构与包装', 'img': 'bubble.jpg',
     'use': '先摆出“很多人以为……”的普遍误区，下一镜立刻反转打脸',
     'avoid': '气泡里别写真实素人可识别的头像/昵称，用泛化虚构昵称', 'params': 'items, deny'},
]

# 竖屏 34 个场景（20 个新版 vpro 精装组件 + 14 个旧版 v- 独有补充场景，均源自 kit/VERTICAL.md）
VPRO_SCENES = [
    {'id': 'vp-words', 'name': '口播重词卡点', 'group': '精装 · 故事与口播', 'use': '一两个要记住的核心词，卡着口播说到的那个字啪地亮出来', 'avoid': '别把一整句字幕全放进 words 里复读', 'params': 'words, en, zoom, fx'},
    {'id': 'vp-newspile', 'name': '新闻卡摞叠', 'group': '精装 · 故事与口播', 'use': '这件事各家都在报：新闻卡一张张飞下去摞成一摞，最后可盖章', 'avoid': '不要塞超过 6 张卡；只用真实媒体截图或核实标题', 'params': 'items, bg, brow, stamp'},
    {'id': 'vp-person', 'name': '当事人抠像+原话', 'group': '精装 · 故事与口播', 'use': '当事人高清抠像站前面，原话打出、巨字从身后滑出', 'avoid': '没有真实清晰人物图别硬用，改用 vp-quote', 'params': 'cut, lines, quote, name'},
    {'id': 'vp-reject', 'name': '反转/被拒砸字', 'group': '精装 · 故事与口播', 'use': '强转折或被拒绝：一个重词砸下，下一个词从头顶落下（可配道具）', 'avoid': '一条片最多用 1–2 次，连着用会显得很刻意', 'params': 'stamp, drop, props'},
    {'id': 'vp-paper', 'name': '报头原文刷黄', 'group': '精装 · 故事与口播', 'use': '带报头的白纸证据转正，镜头推近到那一行荧光笔刷黄', 'avoid': '白纸只留给真截图证据，不要放随便编的总结文字', 'params': 'img, mast, hl, tag'},
    {'id': 'vp-verdict', 'name': '全片最重结论', 'group': '精装 · 故事与口播', 'use': '全片最重的一锤定音结论镜（标 hero:true，带重拍节奏）', 'avoid': '全片只能用一次！标多个 hero 等于全都不重', 'params': 'lines, cut, note, hero:true'},
    {'id': 'vp-voices', 'name': '各方表态被压下', 'group': '精装 · 故事与口播', 'use': '几个人纷纷表态，随后被一句更有分量的话压下去', 'avoid': '各方观点没冲突/递进时别用，普通列举改用 vp-list', 'params': 'items, deny, bar'},
    {'id': 'vp-number', 'name': '收尾巨数(可置人后)', 'group': '精装 · 故事与口播', 'use': '用一个核心大数字定调或收尾；有抠像时巨数真的站在她身后', 'avoid': '不要塞两个以上大数字；注意选亮/深色与背景拉出对比', 'params': 'value, unit, label, pct'},
    {'id': 'vp-ask', 'name': '抛问观众大问号', 'group': '精装 · 故事与口播', 'use': '把核心疑问抛给观众：背后压巨大问号，拉近注意力', 'avoid': '不是真正设问句别硬挂问号', 'params': 'lines, at, zoom'},
    {'id': 'vp-bars', 'name': '3D 长方柱对比', 'group': '精装 · 图形镜头', 'use': '几个数在斜台面上比高低，主角那根用主题强调色浮起来', 'avoid': '超过 5 根柱子太细，改用 vp-rank', 'params': 'items(hl), unit, title'},
    {'id': 'vp-versus', 'name': '双边正面对决', 'group': '精装 · 图形镜头', 'use': '两样东西面对面比较，可用 win 让胜出一方高亮', 'avoid': '超过两个对比对象改用 vp-list 或 vp-rank', 'params': 'left, right, win'},
    {'id': 'vp-chain', 'name': '因果传导链', 'group': '精装 · 图形镜头', 'use': '3–4 环一环扣一环讲清机制链，支持每环配小图或数值', 'avoid': '超过 4 环竖屏放不下，拆两镜讲', 'params': 'items(value, sub, img)'},
    {'id': 'vp-list', 'name': '要点逐条翻出', 'group': '精装 · 图形镜头', 'use': '几条要点一条条翻出来，可带打勾/打叉（mark:ok/no）', 'avoid': '每条别超过 12 个字，否则会变成 PPT 文字墙', 'params': 'items(mark, hl)'},
    {'id': 'vp-line', 'name': '真实走势画线', 'group': '精装 · 图形镜头', 'use': '走势线从左画到右，带关键点标记（必须注明真实来源）', 'avoid': '无真实数据序列禁止手编点位', 'params': 'data, marks, drawTo, source'},
    {'id': 'vp-photo', 'name': '大窗主图证据', 'group': '精装 · 图形镜头', 'use': '一张核心真实照片当主角大窗转入，配标签与出处', 'avoid': '模糊低像素图别放大当主角', 'params': 'img, tags, source'},
    {'id': 'vp-quote', 'name': '人物引语卡', 'group': '精装 · 图形镜头', 'use': '没有抠像时引用一句真实原话，配小圆头像和头衔', 'avoid': '不要把旁白总结伪装成名人原话', 'params': 'lines, name, tag, img'},
    {'id': 'vp-timeline', 'name': '日期节点时间线', 'group': '精装 · 图形镜头', 'use': '3–5 个带具体日期/年份的先后节点依次亮起', 'avoid': '没明确日期顺序的内容改用 vp-list', 'params': 'items(date, text, hl)'},
    {'id': 'vp-share', 'name': '圆环占比图', 'group': '精装 · 图形镜头', 'use': '突出一个核心百分比：圆环平滑画到目标比例', 'avoid': '多个并列百分比对比改用 vp-bars', 'params': 'value, label, note'},
    {'id': 'vp-rank', 'name': '横条排行榜', 'group': '精装 · 图形镜头', 'use': '有名次顺序的多方横条排行，高亮主角行', 'avoid': '只有 2 项别用排行，改用 vp-versus', 'params': 'items(hl)'},
    {'id': 'vp-chapter', 'name': '分段章节小标', 'group': '精装 · 图形镜头', 'use': '中长竖屏视频的段落切换小标题', 'avoid': '30–60 秒短竖屏不要硬塞章节卡打断节奏', 'params': 'title, no, en'},
    # 14 个旧版 v- 独有补充场景（vp- 中没有，可在同一条竖屏片里直接混用）
    {'id': 'v-clip', 'name': '实拍宽带画面', 'group': '补充 · 画面与手机', 'use': '实拍视频/现场图放在中间宽带里，顶部标题+叠标签数字', 'avoid': '素材与当前台词无关时别硬放凑时长；严禁循环素材', 'params': 'clip|img, title, tags, source'},
    {'id': 'v-phone', 'name': '竖屏手机滑动框', 'group': '补充 · 画面与手机', 'use': '展示 App、网页、评论区竖屏截图，支持屏幕往下滚动', 'avoid': '横版截图别硬塞进手机框（改用 vp-paper 或 v-doc）', 'params': 'img, title, scroll, tags'},
    {'id': 'v-collage', 'name': '多图并列拼贴', 'group': '补充 · 画面与手机', 'use': '2–4 张照片一张张贴上来举例（几款产品/几个现场/几个人）', 'avoid': '超过 4 张太挤；照片之间没并列关系别硬拼', 'params': 'title, items(img, label, at)'},
    {'id': 'v-meme', 'name': '梗图/网友吐槽卡', 'group': '补充 · 画面与手机', 'use': '调侃、自嘲或展示网友反应，让节奏轻松一下', 'avoid': '一条片最多两次；严肃财报数据段别用梗图', 'params': 'img, title, caption'},
    {'id': 'v-table', 'name': '多列横向对比表', 'group': '补充 · 表格与算账', 'use': '三样以上的对象按多维度横着比，一行行翻出并高亮主角列', 'avoid': '超过 4 列 6 行手机上看不清；格子里别写长句子', 'params': 'title, cols, rows, rowAt, hlCol'},
    {'id': 'v-data', 'name': '多行指标名+数', 'group': '补充 · 表格与算账', 'use': '一句话里报出 2–4 个并列指标（左名字、右数字）', 'avoid': '只有一个数改用 vp-number；要比高低改用 vp-bars', 'params': 'title, rows(label, value, hl, at)'},
    {'id': 'v-move', 'name': '数字原地翻变', 'group': '补充 · 表格与算账', 'use': '同一个数从 A 变成 B（暴跌、翻倍、腰斩），强调变化幅度', 'avoid': '只有一个静态数别用，改用 vp-number', 'params': 'title, from, to, delta, at'},
    {'id': 'v-sum', 'name': '逐项累加算总账', 'group': '补充 · 表格与算账', 'use': '几项成本或收入一笔笔加上去，底下落出合计总数', 'avoid': '不是加法关系的几个数别用（改用 v-data）', 'params': 'title, items, total'},
    {'id': 'v-quiz', 'name': '互动选择题', 'group': '补充 · 互动与口播', 'use': '开头或反转前抛一道选择题让观众先猜，再亮出正确答案', 'avoid': '答案一眼看穿时别用；一条片最多用一次', 'params': 'q, options, answer, at'},
    {'id': 'v-brand', 'name': '品牌/公司色块墙', 'group': '补充 · 互动与口播', 'use': '行业点名：几家公司/几个国家色块并排，说到谁亮谁', 'avoid': '超过 6 家太挤；要比数值大小改用 vp-bars', 'params': 'title, items(name, sub, keep), dimAt'},
    {'id': 'v-host', 'name': '纯口播景别切', 'group': '补充 · 互动与口播', 'use': '主持人对着镜头说观点/打招呼/收尾，配合名字条与景别跳', 'avoid': '一口气超过 8 秒不换景别也不出东西会显闷', 'params': 'zoom, name, role, caption'},
    {'id': 'v-host-cards', 'name': '口播胸前弹卡片', 'group': '补充 · 互动与口播', 'use': '一边口播，胸前一张张弹出 2–3 个选项/要点小卡', 'avoid': '超过 3 张卡改用 vp-list；每张卡别写长句子', 'params': 'items(text, hl, at)'},
    {'id': 'v-host-bubbles', 'name': '口播头两侧气泡', 'group': '补充 · 互动与口播', 'use': '转述“有人说…/网友问…”时，气泡在主持人头两侧冒出', 'avoid': '单条气泡超过 14 个字会挡画面', 'params': 'items(text, side, at)'},
    {'id': 'v-host-sides', 'name': '口播两侧人物/公司照', 'group': '补充 · 互动与口播', 'use': '提到一两个当事人或两家对手时，照片卡立在主持人两侧', 'avoid': '没有真照片时改用 v-host-cards', 'params': 'items(img, name, tag, at)'},
]


# 通用画面效果层 fx（浓缩自 21 个滤镜与手感，任何横竖屏场景都能直接挂）
FX_EFFECTS = [
    {
        'id': 'focus-pull', 'name': '拉焦对焦', 'code': "fx: 'focus-pull'",
        'img': 'footage.jpg',
        'use': '像电影镜头拧对焦环：画面先柔和虚化再拉清，适合开场或切入新话题',
        'avoid': '不要每镜都加，只在切大段落或开场前 1 秒用',
    },
    {
        'id': 'spotlight', 'name': '局部聚光', 'code': "fx: {kind:'spotlight', x:960, y:440, r:280}",
        'img': 'article.jpg',
        'use': '四周柔和压暗，只打亮画面里最关键的一块，直接把观众眼神钉过去',
        'avoid': '画面本身已经很暗、只有一个元素居中时没必要再加',
    },
    {
        'id': 'bw', 'name': '黑白 / 回忆调色', 'code': "fx: 'bw'  或  fx: 'vintage'",
        'img': 'footage.jpg',
        'use': '画面平滑褪色成黑白纪实感或冷调复古回忆，讲历史往事、情绪转折极有质感',
        'avoid': '不要在需要靠红绿涨跌色区分的数据图表上用黑白',
    },
    {
        'id': 'glass', 'name': '毛玻璃底板', 'code': "fx: 'glass'",
        'img': 'montage.jpg',
        'use': '在杂乱的实拍画面上垫一块柔焦毛玻璃，让前面的文字、金句或数字清晰好读',
        'avoid': '纯深蓝/石墨织物底上不需要再叠毛玻璃',
    },
    {
        'id': 'frame', 'name': '描边装裱', 'code': "fx: 'frame'",
        'img': 'number.jpg',
        'use': '沿画面四周细线一笔画出一圈暖金精致边框，增加纪录片与封面级仪式感',
        'avoid': '不要和繁杂的多窗格拼图叠加，避免线条太多显得乱',
    },
    {
        'id': 'sweep', 'name': '克制扫光亮相', 'code': "fx: 'sweep'",
        'img': 'number.jpg',
        'use': '一道克制的斜向暖金高光轻轻划过主角，适合重磅大数字或品牌标题亮相',
        'avoid': '一条片最多用 1–2 次，切忌像网游广告一样反复闪光',
    },
]


def slice_vpro_previews():
    """从仓库已有的竖屏拼图（frames.jpg 8 格 + gallery12.jpg 2×6 格）自动裁出 20 张单组件预览图到 kit/gallery/vpro/。"""
    from PIL import Image
    out_dir = ROOT / 'kit' / 'gallery' / 'vpro'
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. 前 8 个故事/口播组件：examples/nvda-vertical/frames.jpg（8 列，格间 6px 黑缝）
    f8 = ROOT / 'examples' / 'nvda-vertical' / 'frames.jpg'
    ids8 = ['vp-words', 'vp-newspile', 'vp-person', 'vp-reject', 'vp-paper', 'vp-verdict', 'vp-voices', 'vp-number']
    if f8.is_file():
        im = Image.open(f8)
        W, H = im.size
        gap = 6
        cw = (W - gap * (len(ids8) - 1)) / len(ids8)
        for i, cid in enumerate(ids8):
            x0 = int(round(i * (cw + gap)))
            x1 = int(round(x0 + cw))
            im.crop((x0, 0, min(W, x1), H)).save(out_dir / f'{cid}.jpg', quality=92)

    # 2. 后 12 个图形/提问组件：examples/vpro-gallery/gallery12.jpg（2 行 × 6 列，格间 6px 缝）
    g12 = ROOT / 'examples' / 'vpro-gallery' / 'gallery12.jpg'
    ids12 = [
        'vp-ask', 'vp-bars', 'vp-versus', 'vp-chain', 'vp-list', 'vp-line',
        'vp-photo', 'vp-quote', 'vp-timeline', 'vp-share', 'vp-rank', 'vp-chapter',
    ]
    if g12.is_file():
        im = Image.open(g12)
        W, H = im.size
        cols, rows, gap = 6, 2, 6
        cw = (W - gap * (cols - 1)) / cols
        ch = (H - gap * (rows - 1)) / rows
        for idx, cid in enumerate(ids12):
            r, c = divmod(idx, cols)
            x0 = int(round(c * (cw + gap)))
            y0 = int(round(r * (ch + gap)))
            x1 = int(round(x0 + cw))
            y1 = int(round(y0 + ch))
            im.crop((x0, y0, min(W, x1), min(H, y1))).save(out_dir / f'{cid}.jpg', quality=92)


def load_ext_meta() -> list:
    p = ROOT / 'kit' / 'ext_meta.json'
    if not p.is_file():
        return []
    return json.loads(p.read_text(encoding='utf-8-sig'))


def load_prop_styles() -> list:
    p = ROOT / 'kit' / 'prop_styles.json'
    if not p.is_file():
        return []
    data = json.loads(p.read_text(encoding='utf-8-sig'))
    return data.get('styles', [])


def build_html() -> str:
    slice_vpro_previews()
    props = load_prop_styles()
    ext_meta = load_ext_meta()

    gal = ROOT / 'kit' / 'gallery'
    horiz_items = []
    for sc in HORIZ_SCENES:
        gif_rel = f'gif_h/{sc["id"]}.gif'
        horiz_items.append({**sc, 'img': gif_rel if (gal / gif_rel).is_file() else sc['img']})
    for m in ext_meta:
        gif_rel = f'ext/{m["id"]}.gif'
        horiz_items.append({
            'id': m['id'],
            'name': m['name'] + (' [横屏专属]' if m.get('horizOnly') else ''),
            'group': '扩展 · ' + m['group'],
            'img': gif_rel if (gal / gif_rel).is_file() else f'ext/{m["id"]}.jpg',
            'use': m['use'],
            'avoid': m['avoid'],
            'params': m.get('params', ''),
        })

    vpro_items = []
    for sc in VPRO_SCENES:
        gif_rel = f'gif_v/{sc["id"]}.gif'
        jpg_rel = f'vpro/{sc["id"]}.jpg'
        img_rel = gif_rel if (gal / gif_rel).is_file() else (jpg_rel if (gal / jpg_rel).is_file() else '')
        vpro_items.append({**sc, 'img': img_rel})
    for m in ext_meta:
        if m.get('horizOnly'):
            continue
        gif_rel = f'ext_v/{m["id"]}.gif'
        vpro_items.append({
            'id': m['id'],
            'name': m['name'],
            'group': '扩展 · ' + m['group'],
            'img': gif_rel if (gal / gif_rel).is_file() else f'ext_v/{m["id"]}.jpg',
            'use': m['use'],
            'avoid': m['avoid'],
            'params': m.get('params', ''),
        })

    themes_p = ROOT / 'kit' / 'themes.json'
    themes_data = json.loads(themes_p.read_text(encoding='utf-8'))['themes'] if themes_p.is_file() else {}
    theme_items = [
        {
            'id': k,
            'name': v['name'],
            'tagline': v.get('tagline', ''),
            'fit': ' · '.join(v.get('fit', [])),
            'mode': v.get('mode', 'dark'),
            'tex': v.get('tex', 'grid'),
            'cap': v.get('cap', 'bar'),
            'shape': v.get('shape', 'bar'),
            'fontPack': v.get('fontPack', 'wallstreet'),
            'avoid': v.get('avoid', ''),
            'img': f'themes/{k}.jpg' if (ROOT / 'kit' / 'gallery' / 'themes' / f'{k}.jpg').is_file() else '',
        }
        for k, v in themes_data.items()
    ]

    sk_p = ROOT / 'kit' / 'skeletons.json'
    sk_data = json.loads(sk_p.read_text(encoding='utf-8'))['skeletons'] if sk_p.is_file() else {}
    skeleton_items = list(sk_data.values())

    def load_mod(mod_name: str) -> dict:
        mdir = ROOT / 'modules' / mod_name
        comps = json.loads((mdir / 'components_meta.json').read_text('utf-8-sig')) if (mdir / 'components_meta.json').is_file() else []
        tpl_raw = json.loads((mdir / 'templates.json').read_text('utf-8-sig')).get('templates', []) if (mdir / 'templates.json').is_file() else []
        cams = {x['id']: x['name']['zh'] for x in (json.loads((mdir / 'camera_presets.json').read_text('utf-8-sig')).get('presets', []) if (mdir / 'camera_presets.json').is_file() else [])}
        looks = {x['id']: x['name']['zh'] for x in (json.loads((mdir / 'look_presets.json').read_text('utf-8-sig')).get('presets', []) if (mdir / 'look_presets.json').is_file() else [])}
        tpls = []
        for t in tpl_raw:
            cam_zh = ' / '.join(f'{k}:{cams.get(v, v)}' for k, v in (t.get('cameraPlan') or {}).items())
            tpls.append({
                'id': t['id'],
                'emoji': t.get('emoji', ''),
                'name': (t.get('name') or {}).get('zh', t['id']),
                'tagline': (t.get('tagline') or {}).get('zh', ''),
                'group': t.get('group', ''),
                'goodFor': t.get('goodFor') or [],
                'styleType': t.get('styleType', ''),
                'videoMode': t.get('videoMode', ''),
                'look': looks.get(t.get('look', ''), t.get('look', '')),
                'cam': cam_zh,
                'hint': (t.get('scriptHint') or {}).get('zh', ''),
            })
        return {'components': comps, 'templates': tpls}

    cm_mod = load_mod('commerce')
    sv_mod = load_mod('store_visit')

    payload = {
        'skeletons': skeleton_items,
        'horiz': horiz_items,
        'vpro': vpro_items,
        'fx': FX_EFFECTS,
        'themes': theme_items,
        'modules': {'commerce': cm_mod, 'store_visit': sv_mod},
        'props': [
            {
                'id': x['id'],
                'zh': x['zh'],
                'img': f'../assets/prop_styles/{x["id"]}.png' if (ROOT / 'kit' / 'assets' / 'prop_styles' / f'{x["id"]}.png').is_file() else '',
                'topics': x.get('topics', ''),
                'dark': bool(x.get('dark', True)),
                'light': bool(x.get('light', True)),
                'shadow': x.get('shadow', 'soft'),
                'note': x.get('note', ''),
            }
            for x in props
        ],
    }
    data_json = json.dumps(payload, ensure_ascii=False).replace('</', '<\\/')

    tpl = (ROOT / 'scripts' / 'atlas_template.html').read_text(encoding='utf-8')
    repls = {
        '__DATA_JSON__': data_json,
        '__CNT_SK__': str(len(skeleton_items)),
        '__CNT_HORIZ__': str(len(horiz_items)),
        '__CNT_VPRO__': str(len(vpro_items)),
        '__CNT_EXT_V__': str(len(vpro_items) - len(VPRO_SCENES)),
        '__CNT_THEMES__': str(len(theme_items)),
        '__CNT_PROPS__': str(len(props)),
        '__CNT_FX__': str(len(FX_EFFECTS)),
        '__CNT_CM_COMP__': str(len(cm_mod['components'])),
        '__CNT_CM_TPL__': str(len(cm_mod['templates'])),
        '__CNT_SV_COMP__': str(len(sv_mod['components'])),
        '__CNT_SV_TPL__': str(len(sv_mod['templates'])),
    }
    for k, v in repls.items():
        tpl = tpl.replace(k, v)
    return tpl


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='生成本地离线选景词典与开工单网页 kit/gallery/atlas.html')
    p.add_argument('--out', default=str(ROOT / 'kit' / 'gallery' / 'atlas.html'))
    args = p.parse_args()
    outp = Path(args.out)
    outp.parent.mkdir(parents=True, exist_ok=True)
    outp.write_text(build_html(), encoding='utf-8')
    ext_n = len(load_ext_meta())
    print(f'已生成交互式选景词典与开工单：{outp}（横屏 {len(HORIZ_SCENES) + ext_n} · 竖屏 {len(VPRO_SCENES) + sum(1 for m in load_ext_meta() if not m.get("horizOnly"))} · 道具画风 {len(load_prop_styles())} · 画面效果 {len(FX_EFFECTS)}）')
    return 0


if __name__ == '__main__':
    sys.exit(main())

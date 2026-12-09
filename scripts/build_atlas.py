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

    return f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>wallstreet-explainer · 选景词典与开工单</title>
<style>
:root {{
  --bg: #0f1115;
  --panel: #161920;
  --panel2: #1d212a;
  --line: #292f3c;
  --text: #eef1f6;
  --muted: #98a2b3;
  --gold: #dfb45f;
  --gold-dim: rgba(223, 180, 95, .14);
  --red: #e57373;
  --red-dim: rgba(229, 115, 115, .12);
  --green: #69c98f;
}}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; padding: 0; background: var(--bg); color: var(--text); font: 14px/1.55 "MiSans", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; }}
body {{ padding-bottom: 108px; }}
header {{ position: sticky; top: 0; z-index: 40; background: rgba(15,17,21,.92); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }}
.wrap {{ max-width: 1280px; margin: 0 auto; padding: 0 20px; }}
.topbar {{ display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 62px; flex-wrap: wrap; }}
.brand {{ display: flex; align-items: baseline; gap: 10px; }}
.brand h1 {{ margin: 0; font-size: 18px; letter-spacing: .02em; color: #fff; }}
.brand span {{ color: var(--gold); font-size: 12px; font-weight: 600; background: var(--gold-dim); padding: 2px 8px; border-radius: 999px; }}
.tabs {{ display: flex; gap: 6px; flex-wrap: wrap; }}
.tab {{ background: transparent; color: var(--muted); border: 1px solid transparent; padding: 7px 14px; border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: 600; }}
.tab:hover {{ color: #fff; background: var(--panel); }}
.tab.active {{ color: #111; background: var(--gold); }}
main {{ padding: 22px 0; }}
.panel {{ display: none; }}
.panel.active {{ display: block; }}
.toolbar {{ display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }}
.pills {{ display: flex; gap: 6px; flex-wrap: wrap; }}
.pill {{ background: var(--panel); color: var(--muted); border: 1px solid var(--line); padding: 5px 12px; border-radius: 999px; cursor: pointer; font-size: 12px; }}
.pill.active {{ border-color: var(--gold); color: var(--gold); background: var(--gold-dim); }}
.search {{ background: var(--panel); color: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 7px 12px; min-width: 240px; outline: none; }}
.search:focus {{ border-color: var(--gold); }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; }}
.card {{ background: var(--panel); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; transition: border-color .15s, transform .15s; }}
.card:hover {{ border-color: #3f485c; }}
.card.picked {{ border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold) inset; }}
.thumb {{ position: relative; aspect-ratio: 16/9; background: #0a0c10; overflow: hidden; cursor: zoom-in; }}
.thumb.vpro {{ aspect-ratio: 4/5; background: #10131c; }}
.thumb.prop {{ aspect-ratio: 4/3; display: flex; align-items: center; justify-content: center; padding: 14px; background: radial-gradient(circle at 50% 45%, #232836, #111319); }}
.thumb.prop.light-only {{ background: radial-gradient(circle at 50% 45%, #f7f4ec, #e8e2d5); }}
.thumb img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.thumb.vpro img {{ object-fit: contain; }}
.thumb.prop img {{ object-fit: contain; max-height: 100%; max-width: 100%; }}
/* 实时 fx 动态演示舞台 */
.fx-stage {{ position: relative; aspect-ratio: 16/9; background: #0a0c10; overflow: hidden; }}
.fx-stage .fx-img {{ width: 100%; height: 100%; object-fit: cover; display: block; transition: filter .6s ease, transform .6s ease; }}
.fx-stage.fx-off .fx-img {{ filter: none !important; transform: none !important; animation: none !important; }}
.fx-stage.fx-off .fx-over {{ opacity: 0 !important; animation: none !important; }}
.fx-over {{ position: absolute; inset: 0; pointer-events: none; }}
.fx-tag {{ position: absolute; right: 10px; top: 10px; z-index: 6; font-size: 11px; padding: 2px 8px; border-radius: 6px; background: rgba(10,12,16,.82); color: #8be2aa; border: 1px solid rgba(105,201,143,.4); }}
.fx-stage.fx-off .fx-tag {{ color: var(--muted); border-color: var(--line); }}
@keyframes fxFocus {{ 0%, 15% {{ filter: blur(11px); transform: scale(1.06); }} 48%, 88% {{ filter: blur(0px); transform: scale(1); }} 100% {{ filter: blur(11px); transform: scale(1.06); }} }}
@keyframes fxBw {{ 0%, 15% {{ filter: saturate(1) contrast(1); }} 48%, 85% {{ filter: saturate(0) contrast(1.1); }} 100% {{ filter: saturate(1) contrast(1); }} }}
@keyframes fxSpot {{ 0%, 12% {{ opacity: 0; }} 35%, 85% {{ opacity: 1; }} 100% {{ opacity: 0; }} }}
@keyframes fxGlass {{ 0%, 12% {{ opacity: 0; transform: translate(-50%,-46%) scale(.96); }} 35%, 85% {{ opacity: 1; transform: translate(-50%,-50%) scale(1); }} 100% {{ opacity: 0; transform: translate(-50%,-46%) scale(.96); }} }}
@keyframes fxFrameDraw {{ 0%, 10% {{ stroke-dashoffset: 1; }} 48%, 88% {{ stroke-dashoffset: 0; }} 100% {{ stroke-dashoffset: 1; }} }}
@keyframes fxSweepRun {{ 0%, 18% {{ transform: translateX(-80%) skewX(-24deg); opacity: 0; }} 32% {{ opacity: 1; }} 68% {{ transform: translateX(130%) skewX(-24deg); opacity: 0; }} 100% {{ transform: translateX(130%) skewX(-24deg); opacity: 0; }} }}
.fx-focus-pull .fx-img {{ animation: fxFocus 3.4s ease-in-out infinite; }}
.fx-bw .fx-img {{ animation: fxBw 3.6s ease-in-out infinite; }}
.fx-spotlight .fx-spot-mask {{ background: radial-gradient(circle 78px at 52% 46%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 56%, rgba(4,6,10,.78) 100%); animation: fxSpot 3.6s ease-in-out infinite; }}
.fx-glass .fx-glass-card {{ position: absolute; left: 50%; top: 50%; width: 72%; height: 54%; border-radius: 12px; background: rgba(16,20,28,.48); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(223,180,95,.48); box-shadow: 0 12px 32px rgba(0,0,0,.45); display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 16px; letter-spacing: .04em; animation: fxGlass 3.6s ease-in-out infinite; }}
.fx-glass .fx-glass-card small {{ font-size: 11px; color: var(--gold); font-weight: 500; margin-bottom: 4px; }}
.fx-frame svg rect {{ stroke: #dfb45f; stroke-width: 2.5; fill: none; stroke-dasharray: 1 1; animation: fxFrameDraw 3.6s ease-in-out infinite; }}
.fx-sweep .fx-sweep-bar {{ position: absolute; inset: -25%; background: linear-gradient(90deg, rgba(232,207,134,0) 36%, rgba(232,207,134,.55) 50%, rgba(232,207,134,0) 64%); animation: fxSweepRun 2.8s ease-in-out infinite; }}
.badge {{ position: absolute; left: 10px; top: 10px; background: rgba(10,12,16,.8); color: var(--gold); font-size: 11px; padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(223,180,95,.35); }}
.gif-tag {{ position: absolute; right: 10px; top: 10px; background: rgba(10,12,16,.82); color: #8be2aa; font-size: 10px; font-weight: 700; letter-spacing: .06em; padding: 2px 6px; border-radius: 5px; border: 1px solid rgba(105,201,143,.45); }}
.body {{ padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 8px; flex: 1; }}
.head {{ display: flex; align-items: center; justify-content: space-between; gap: 8px; }}
.title {{ font-size: 15px; font-weight: 700; color: #fff; }}
.code {{ font-family: ui-monospace, Consolas, monospace; font-size: 12px; color: var(--gold); background: var(--panel2); padding: 2px 7px; border-radius: 5px; }}
.use {{ font-size: 13px; color: #d6dce6; }}
.avoid {{ font-size: 12px; color: var(--red); background: var(--red-dim); padding: 6px 9px; border-radius: 7px; border-left: 3px solid var(--red); }}
.params {{ font-size: 11px; color: var(--muted); font-family: ui-monospace, Consolas, monospace; }}
.actions {{ margin-top: auto; padding-top: 6px; display: flex; gap: 8px; }}
.btn {{ flex: 1; border: 1px solid var(--line); background: var(--panel2); color: #fff; padding: 7px 10px; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 600; }}
.btn:hover {{ border-color: var(--gold); color: var(--gold); }}
.btn.primary {{ background: var(--gold); color: #111; border-color: var(--gold); }}
.btn.primary:hover {{ filter: brightness(1.06); color: #111; }}
.form-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }}
.box {{ background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 16px; }}
.box h3 {{ margin: 0 0 12px; font-size: 15px; color: var(--gold); }}
.field {{ margin-bottom: 12px; }}
.field label {{ display: block; font-size: 12px; color: var(--muted); margin-bottom: 6px; }}
.field input[type="text"], .field textarea, .field select {{ width: 100%; background: var(--panel2); color: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; font: inherit; outline: none; }}
.field input:focus, .field textarea:focus, .field select:focus {{ border-color: var(--gold); }}
.choice-row {{ display: flex; gap: 8px; flex-wrap: wrap; }}
.choice {{ padding: 7px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--muted); cursor: pointer; font-size: 13px; }}
.choice.active {{ border-color: var(--gold); color: #111; background: var(--gold); font-weight: 700; }}
.check-line {{ display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 13px; cursor: pointer; }}
.preview-box {{ background: #0a0c10; border: 1px solid var(--line); border-radius: 10px; padding: 12px; font-family: ui-monospace, Consolas, monospace; font-size: 12.5px; white-space: pre-wrap; color: #e4e8f0; max-height: 360px; overflow: auto; }}
.banner-tip {{ background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px; margin-bottom: 14px; font-size: 13px; color: var(--muted); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }}
.cartbar {{ position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; background: rgba(18,21,28,.96); backdrop-filter: blur(12px); border-top: 1px solid var(--gold); padding: 12px 20px; }}
.cart-inner {{ max-width: 1280px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }}
.cart-tags {{ display: flex; gap: 6px; flex-wrap: wrap; align-items: center; max-width: 760px; }}
.ctag {{ background: var(--gold-dim); color: var(--gold); border: 1px solid rgba(223,180,95,.35); padding: 3px 8px; border-radius: 6px; font-size: 12px; cursor: pointer; }}
.ctag:hover {{ background: var(--red-dim); color: var(--red); border-color: var(--red); }}
.modal {{ position: fixed; inset: 0; z-index: 80; background: rgba(0,0,0,.84); display: none; align-items: center; justify-content: center; padding: 24px; }}
.modal.open {{ display: flex; }}
.modal img {{ max-width: 92vw; max-height: 86vh; border-radius: 10px; border: 1px solid var(--line); }}
.toast {{ position: fixed; right: 20px; top: 76px; z-index: 90; background: var(--green); color: #09130d; font-weight: 700; padding: 9px 16px; border-radius: 8px; display: none; }}
</style>
</head>
<body>
<header>
  <div class="wrap topbar">
    <div class="brand">
      <h1>wallstreet-explainer 选景词典 & 开工单</h1>
      <span>离线单文件</span>
    </div>
    <nav class="tabs">
      <button class="tab active" data-tab="skeletons">00 骨架参数库（{len(skeleton_items)}）</button>
      <button class="tab" data-tab="brief">01 快速开工单</button>
      <button class="tab" data-tab="horiz">02 横屏场景（{len(horiz_items)}）</button>
      <button class="tab" data-tab="vpro">03 竖屏场景（{len(vpro_items)}）</button>
      <button class="tab" data-tab="props">04 道具画风（{len(props)}）</button>
      <button class="tab" data-tab="fx">05 画面效果 fx（{len(FX_EFFECTS)}）</button>
      <button class="tab" data-tab="themes">06 皮肤骨架库（{len(theme_items)}）</button>
      <button class="tab" data-tab="commerce">07 卖货模块（{len(cm_mod['components'])}组件·{len(cm_mod['templates'])}模板）</button>
      <button class="tab" data-tab="store_visit">08 探店模块（{len(sv_mod['components'])}组件·{len(sv_mod['templates'])}模板）</button>
    </nav>
  </div>
</header>

<main class="wrap">
  <section id="tab-skeletons" class="panel active">
    <div class="banner-tip">
      <span><b>骨架导演宪法库</b>（来自 <code>kit/skeletons.json</code>）：每套骨架锁死画幅、切镜节奏、配色底纹与允许/禁区组件白名单。新大 V 视频用 <code>python scripts/teardown_skeleton.py analyze 视频 --id K05 --name "名称" --merge</code> 自动逆推进入候选区，真片过关后 <code>promote</code> 晋升正式库。</span>
    </div>
    <div class="grid" id="skeletons-grid"></div>
  </section>

  <section id="tab-brief" class="panel">
    <div class="form-grid">
      <div class="box">
        <h3>第一步：定基本规格</h3>
        <div class="field">
          <label>1. 画幅</label>
          <div class="choice-row" data-key="aspect">
            <button class="choice active" data-val="横屏 16:9（B站 / YouTube）">横屏 16:9</button>
            <button class="choice" data-val="竖屏 9:16（小红书 / 抖音 / 视频号，默认 vpro）">竖屏 9:16 (vpro)</button>
          </div>
        </div>
        <div class="field">
          <label>2. 出镜模式</label>
          <div class="choice-row" data-key="mode">
            <button class="choice active" data-val="无人动效包装（配音 + 新闻实拍 + 当事人抠像）">无人出镜</button>
            <button class="choice" data-val="真人口播包装（我有录好的口播视频）">真人口播</button>
            <button class="choice" data-val="AI 数字主持人（Vidu 圆窗 / AutoDL 大画幅）">AI 数字人</button>
          </div>
        </div>
        <div class="field">
          <label>3. 题材赛道（三问自动推荐骨架）</label>
          <div class="choice-row" data-key="topicCat">
            <button class="choice active" data-val="财经">财经</button>
            <button class="choice" data-val="商业">商业</button>
            <button class="choice" data-val="科技">科技</button>
            <button class="choice" data-val="宏观">宏观</button>
            <button class="choice" data-val="历史">历史</button>
            <button class="choice" data-val="故事">故事</button>
          </div>
        </div>
        <div id="sk-rec-box" class="banner-tip" style="margin:6px 0 12px;padding:10px 12px;"></div>
        <div class="field">
          <label>4. 目标时长档位</label>
          <div class="choice-row" data-key="length">
            <button class="choice active" data-val="30–90 秒快节奏短片">30–90 秒短片</button>
            <button class="choice" data-val="1.5–3 分钟标准深度短片">1.5–3 分钟标准片</button>
            <button class="choice" data-val="5–10 分钟中长深度解读（需 brief.md + 反方证据）">5–10 分钟长片</button>
          </div>
        </div>
        <div class="field">
          <label>4. 选题一句话（或想讲透的核心问题）</label>
          <textarea id="f-topic" rows="3" placeholder="例如：为什么 AI 巨头一年砸 7000 亿美元买芯片，大家反而更怕泡沫？"></textarea>
        </div>
        <div class="field">
          <label>5. 已有素材 / 口播文件路径（没有可留空）</label>
          <input id="f-assets" type="text" placeholder="例如：D:/videos/host_raw.mp4（或留空让 AI 自己找素材）">
        </div>
      </div>

      <div class="box">
        <h3>第二步：勾选附加流程 & 实时生成派活指令</h3>
        <div class="field">
          <label>可选增效选项</label>
          <label class="check-line"><input type="checkbox" id="c-roughcut"> 口播毛片先跑 roughcut.py 去口误和冷场</label>
          <label class="check-line"><input type="checkbox" id="c-subwrap" checked> 字幕开启语义断句（短行不拆词）+ 防大字复读检查</label>
          <label class="check-line"><input type="checkbox" id="c-face"> 有出镜时先跑 face_guard.py 自动测 faceY 并防压脸</label>
          <label class="check-line"><input type="checkbox" id="c-match" checked> 写完文案先跑 match_shots.py 出一版导演表初稿</label>
          <label class="check-line"><input type="checkbox" id="c-cache" checked> 渲染开启 --cache 增量缓存（改单镜免全片重渲）</label>
        </div>
        <div class="field">
          <label>实时生成的 AI 开工指令（下方可一键复制）</label>
          <div id="prompt-preview" class="preview-box"></div>
        </div>
        <div class="actions">
          <button class="btn primary" id="btn-copy-top">复制这份开工指令给 AI</button>
          <button class="btn" id="btn-reset">重置选项</button>
        </div>
      </div>
    </div>
  </section>

  <section id="tab-horiz" class="panel">
    <div id="horiz-sk-bar" class="banner-tip" style="display:none"></div>
    <div class="toolbar">
      <div class="pills" id="horiz-groups"></div>
      <input class="search" id="horiz-q" placeholder="搜索场景名、用途、避坑点...">
    </div>
    <div class="grid" id="horiz-grid"></div>
  </section>

  <section id="tab-vpro" class="panel">
    <div id="vpro-sk-bar" class="banner-tip" style="display:none"></div>
    <div class="banner-tip">
      <span>竖屏 9:16 共收录 <b>{len(vpro_items)} 个场景</b>（20 个精装 vp- + 14 个 v- 补充 + {len(vpro_items) - len(VPRO_SCENES)} 个自适应华尔街扩展组件），全部为实渲动效 GIF。</span>
      <button class="btn" style="flex:0 0 auto" onclick="openImg('../../examples/vpro-gallery/gallery12.jpg')">查看 12 组件合集样张</button>
    </div>
    <div class="toolbar">
      <div class="pills" id="vpro-groups"></div>
      <input class="search" id="vpro-q" placeholder="搜索 vp- 组件名、用途、避坑点...">
    </div>
    <div class="grid" id="vpro-grid"></div>
  </section>

  <section id="tab-props" class="panel">
    <div class="banner-tip">
      <span>每期片子只挑 <b>1 种道具画风</b>，保持全片插画/道具统一，不串味（来自 kit/prop_styles.json）。</span>
      <div class="pills" id="props-filter">
        <button class="pill active" data-pf="all">全部（{len(props)}）</button>
        <button class="pill" data-pf="dark">适合深底</button>
        <button class="pill" data-pf="light">适合浅底</button>
      </div>
    </div>
    <div class="grid" id="props-grid"></div>
  </section>

  <section id="tab-fx" class="panel">
    <div class="banner-tip">
      <span>这 <b>6 种通用画面效果（fx）</b>不是独立场景，可以像调料一样直接挂在任意横/竖屏镜头上。下方卡片都是<b>实时动态演示</b>，点「关掉对比原图」就能一眼看出差别。</span>
    </div>
    <div class="grid" id="fx-grid"></div>
  </section>

  <section id="tab-themes" class="panel">
    <div class="banner-tip">
      <span><b>8 套原创骨架皮肤（S01–S08）</b>：全库 309 个组件共享同一套换肤引擎，在 <code>film.js</code> 开头写一句 <code>KIT.theme('S03')</code> 即可整片换装，支持传第二参数做混搭微调。</span>
    </div>
    <div class="grid" id="themes-grid"></div>
  </section>

  <section id="tab-commerce" class="panel">
    <div class="banner-tip">
      <span><b>独立模块 · 卖货带货（<code>modules/commerce/</code>）</b>：按需挂载 <code>--module commerce</code> 建片，与主仓库财经管线彻底隔离。内置 6 个实渲 GIF 卖货组件 + <b>{len(cm_mod['templates'])} 套原版卖货模板</b> + 4 评委口语审稿法 +《广告法》扫雷器 + Hook×CTA 变体矩阵。</span>
      <div class="pills" id="cm-aspect-pills">
        <button class="pill active" data-as="v">竖屏 9:16 GIF</button>
        <button class="pill" data-as="h">横屏 16:9 GIF</button>
      </div>
    </div>
    <h3 style="margin:8px 0 12px;color:var(--gold);font-size:15px">一、卖货专属动效组件（{len(cm_mod['components'])} 个实渲 GIF）</h3>
    <div class="grid" id="cm-comp-grid"></div>
    <h3 style="margin:26px 0 12px;color:var(--gold);font-size:15px">二、原版卖货成片模板库（{len(cm_mod['templates'])} 套 · 支持分组 / 品类 / 关键词秒筛）</h3>
    <div class="toolbar">
      <div class="pills" id="cm-tpl-groups"></div>
      <div class="pills" id="cm-tpl-cats"></div>
      <input class="search" id="cm-tpl-q" placeholder="搜索卖货模板名、卖点、分镜思路...">
    </div>
    <div id="cm-tpl-count" style="font-size:12px;color:var(--muted);margin-bottom:10px"></div>
    <div class="grid" id="cm-tpl-grid"></div>
    <div style="text-align:center;margin-top:16px"><button class="btn" id="cm-tpl-more" style="display:none;max-width:260px;margin:0 auto">加载更多模板</button></div>
  </section>

  <section id="tab-store_visit" class="panel">
    <div class="banner-tip">
      <span><b>独立模块 · 本地探店（<code>modules/store_visit/</code>）</b>：按需挂载 <code>--module store_visit</code> 建片，专为餐饮/酒店/团购/线下实测打造。内置 6 个实渲 GIF 探店组件 + <b>{len(sv_mod['templates'])} 套原版探店模板</b> + 探店 4 评委口语审稿法 + 探店真实性合规扫雷器。</span>
      <div class="pills" id="sv-aspect-pills">
        <button class="pill active" data-as="v">竖屏 9:16 GIF</button>
        <button class="pill" data-as="h">横屏 16:9 GIF</button>
      </div>
    </div>
    <h3 style="margin:8px 0 12px;color:var(--gold);font-size:15px">一、探店专属动效组件（{len(sv_mod['components'])} 个实渲 GIF）</h3>
    <div class="grid" id="sv-comp-grid"></div>
    <h3 style="margin:26px 0 12px;color:var(--gold);font-size:15px">二、原版探店成片模板库（{len(sv_mod['templates'])} 套）</h3>
    <div class="toolbar">
      <div class="pills" id="sv-tpl-groups"></div>
      <input class="search" id="sv-tpl-q" placeholder="搜索探店模板名、后厨、团购、实住...">
    </div>
    <div id="sv-tpl-count" style="font-size:12px;color:var(--muted);margin-bottom:10px"></div>
    <div class="grid" id="sv-tpl-grid"></div>
  </section>
</main>

<div class="cartbar">
  <div class="cart-inner">
    <div class="cart-tags" id="cart-tags"></div>
    <div style="display:flex;gap:8px;align-items:center">
      <button class="btn" style="flex:0 0 auto;padding:8px 14px" id="btn-clear-cart">清空已选</button>
      <button class="btn primary" style="flex:0 0 auto;padding:8px 18px" id="btn-copy-cart">复制成发给 AI 的开工话</button>
    </div>
  </div>
</div>

<div class="modal" id="modal" onclick="this.classList.remove('open')">
  <img id="modal-img" alt="样张预览">
</div>
<div class="toast" id="toast">已复制到剪贴板，直接粘贴发给 AI 即可</div>

<script>
const DATA = {data_json};
const state = {{
  aspect: '横屏 16:9（B站 / YouTube）',
  mode: '无人动效包装（配音 + 新闻实拍 + 当事人抠像）',
  topicCat: '财经',
  length: '30–90 秒快节奏短片',
  topic: '',
  assets: '',
  propStyle: '',
  theme: '',
  skeleton: '',
  skFilter: '',
  picked: [],
  pickedFx: [],
  fxOff: {{}},
  horizGroup: '全部',
  vproGroup: '全部',
  propFilter: 'all'
}};

function toast(msg) {{
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window._tt);
  window._tt = setTimeout(() => el.style.display = 'none', 2200);
}}

function openImg(src) {{
  const m = document.getElementById('modal');
  document.getElementById('modal-img').src = src;
  m.classList.add('open');
}}

function buildPrompt() {{
  const lines = [
    '请使用 wallstreet-explainer 帮我制作一条财经/科技解读视频，按流程每站停下来给我确认：',
    `- 画幅：${{state.aspect}}`,
    `- 出镜模式：${{state.mode}}`,
    `- 目标时长：${{state.length}}`,
    `- 选题：${{state.topic.trim() || '（待补充：请先给我 3 个备选切入角度）'}}`
  ];
  if (state.assets.trim()) lines.push(`- 已有素材/口播：${{state.assets.trim()}}`);
  if (state.skeleton) {{
    const sk = (DATA.skeletons || []).find(x => x.id === state.skeleton);
    if (sk) {{
      lines.push(`- 导演宪法骨架锁定：KIT.skeleton('${{sk.id}}')（${{sk.name}} · 绑定皮肤 ${{sk.look?.theme || 'S01'}} · 字体包 ${{sk.look?.fontPack || 'wallstreet'}}）`);
      if ((sk.locked || []).length) lines.push(`- 锁死不换红线：${{sk.locked.join('；')}}`);
      if ((sk.components?.forbidden || []).length) lines.push(`- 严禁混入组件：${{sk.components.forbidden.join('、')}}`);
    }}
  }}
  if (state.theme) {{
    const th = DATA.themes.find(x => x.id === state.theme);
    lines.push(`- 整片皮肤骨架锁定：KIT.theme('${{state.theme}}')（${{th ? th.name : state.theme}}）`);
  }}
  if (state.propStyle) {{
    const ps = DATA.props.find(x => x.id === state.propStyle);
    lines.push(`- 本期道具画风锁定：${{ps ? ps.zh + ' (' + ps.id + ')' : state.propStyle}}`);
  }}
  if (state.picked.length) {{
    lines.push(`- 意向优先考虑的场景/组件：${{state.picked.join('、')}}（仅在语义贴合时使用，不硬凑）`);
  }}
  if (state.pickedFx.length) {{
    lines.push(`- 意向可点缀使用的通用画面效果 (fx)：${{state.pickedFx.join('、')}}`);
  }}
  const opts = [];
  if (document.getElementById('c-roughcut').checked) opts.push('口播毛片先用 scripts/roughcut.py 检出重录/冷场供我确认再粗剪');
  if (document.getElementById('c-subwrap').checked) opts.push('字幕开启语义断句，并用 --check 确保画面大字不复读字幕');
  if (document.getElementById('c-face').checked) opts.push('先用 scripts/face_guard.py 自动测 faceY 并检查挂墙元素不压脸');
  if (document.getElementById('c-match').checked) opts.push('文案定稿后先用 scripts/match_shots.py 跑出导演表初稿');
  if (document.getElementById('c-cache').checked) opts.push('渲染优先带 --cache 增量缓存，修改单镜免全片重渲');
  if (opts.length) lines.push('- 流程要求：' + opts.join('；') + '。');
  lines.push('请先从【站 0 选题与事实核查】开始。');
  return lines.join('\\n');
}}

function updateUI() {{
  renderRecBox();
  document.getElementById('prompt-preview').textContent = buildPrompt();
  const box = document.getElementById('cart-tags');
  const tags = [];
  if (state.skeleton) {{
    const sk = (DATA.skeletons || []).find(x => x.id === state.skeleton);
    tags.push(`<span class="ctag" onclick="toggleSkeleton('${{state.skeleton}}')">骨架: ${{state.skeleton}} ${{sk ? sk.name : ''}} ×</span>`);
  }}
  if (state.theme) {{
    const th = DATA.themes.find(x => x.id === state.theme);
    tags.push(`<span class="ctag" onclick="toggleTheme('${{state.theme}}')">皮肤: ${{state.theme}} ${{th ? th.name : ''}} ×</span>`);
  }}
  if (state.propStyle) {{
    const ps = DATA.props.find(x => x.id === state.propStyle);
    tags.push(`<span class="ctag" onclick="toggleProp('${{state.propStyle}}')">画风: ${{ps ? ps.zh : state.propStyle}} ×</span>`);
  }}
  state.picked.forEach(id => {{
    tags.push(`<span class="ctag" onclick="togglePick('${{id}}')">${{id}} ×</span>`);
  }});
  state.pickedFx.forEach(id => {{
    tags.push(`<span class="ctag" onclick="toggleFx('${{id}}')">fx: ${{id}} ×</span>`);
  }});
  box.innerHTML = tags.length ? tags.join('') : '<span style="color:var(--muted);font-size:12px">还没加购场景/画风：可直接复制开工单，也可以切到上方画廊点选意向场景。</span>';
}}

function togglePick(id) {{
  const i = state.picked.indexOf(id);
  if (i >= 0) state.picked.splice(i, 1); else state.picked.push(id);
  renderHoriz(); renderVpro(); updateUI();
}}

function toggleProp(id) {{
  state.propStyle = state.propStyle === id ? '' : id;
  renderProps(); updateUI();
}}

function toggleTheme(id) {{
  state.theme = state.theme === id ? '' : id;
  renderThemes(); updateUI();
}}

function switchTab(tabId) {{
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === tabId));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabId));
}}

function toggleSkeleton(id) {{
  state.skeleton = state.skeleton === id ? '' : id;
  renderSkeletons(); updateUI();
  if (state.skeleton) toast('已锁定骨架 ' + state.skeleton + '，开工单已自动填入红线与白名单');
}}

function viewSkeletonComponents(id) {{
  const sk = (DATA.skeletons || []).find(x => x.id === id);
  if (!sk) return;
  state.skFilter = id;
  const target = sk.aspect === 'vertical' ? 'vpro' : 'horiz';
  switchTab(target);
  renderHoriz(); renderVpro();
}}

function clearSkFilter() {{
  state.skFilter = '';
  renderHoriz(); renderVpro();
}}

function recommendSkeleton() {{
  const prod = (DATA.skeletons || []).filter(s => s.status !== 'candidate');
  if (!prod.length) return null;
  const wantVert = state.aspect.includes('竖屏');
  const wantCam = !state.mode.includes('无人');
  const scored = prod.map(s => {{
    let sc = 0;
    if ((wantVert && s.aspect === 'vertical') || (!wantVert && s.aspect === 'horizontal')) sc += 5;
    if (s.camera === 'both' || (wantCam && s.camera === 'on') || (!wantCam && s.camera === 'off')) sc += 4;
    if ((s.topics || []).includes(state.topicCat)) sc += 3;
    if (state.length.includes('5–10') && s.id === 'K03') sc += 2;
    return {{ sk: s, sc }};
  }}).sort((a, b) => b.sc - a.sc);
  return scored[0]?.sk || prod[0];
}}

function renderRecBox() {{
  const box = document.getElementById('sk-rec-box');
  if (!box) return;
  const rec = recommendSkeleton();
  if (!rec) {{ box.innerHTML = '<span>暂无正式骨架</span>'; return; }}
  const locked = state.skeleton === rec.id;
  box.innerHTML = `<span><b>三问智能推荐：</b><code>${{rec.id}}</code> ${{rec.name}}（${{rec.rhythm?.cutEverySec?.join('–') || '4–6'}}s 节奏 · 皮肤 ${{rec.look?.theme || 'S01'}}）</span>
    <div style="display:flex;gap:6px;flex:0 0 auto">
      <button class="btn ${{locked ? 'primary' : ''}}" style="padding:5px 10px" onclick="toggleSkeleton('${{rec.id}}')">${{locked ? '已锁定 ✓' : '一键采用'}}</button>
      <button class="btn" style="padding:5px 10px" onclick="viewSkeletonComponents('${{rec.id}}')">看白名单组件</button>
    </div>`;
}}

function renderSkeletons() {{
  document.getElementById('skeletons-grid').innerHTML = (DATA.skeletons || []).map(s => {{
    const on = state.skeleton === s.id;
    const isCand = s.status === 'candidate';
    const r = s.rhythm || {{}};
    const sig = (s.components?.signature || []).join(' · ');
    return `<article class="card ${{on ? 'picked' : ''}}">
      ${{s.previewImg ? `<div class="thumb" onclick="openImg('${{s.previewImg}}')">
        <img src="${{s.previewImg}}" alt="${{s.name}}" loading="lazy">
        <span class="badge">${{isCand ? '候选待验 · ' : '正式宪法 · '}}${{s.aspect === 'vertical' ? '竖屏' : '横屏'}} · ${{s.camera === 'on' ? '出镜' : (s.camera === 'off' ? '不出镜' : '出镜/不出镜')}}</span>
      </div>` : ''}}
      <div class="body">
        <div class="head"><span class="title">${{s.name}}</span><span class="code">${{s.id}}</span></div>
        <div class="use">${{s.tagline}}</div>
        <div class="params">节奏：${{(r.cutEverySec || []).join('–')}}s 换镜 · 气口 ${{r.breathCutSec || 0.16}}s · 皮肤 ${{s.look?.theme || 'S01'}} · 招牌：${{sig}}</div>
        <div class="avoid"><b>锁死不换：</b>${{(s.locked || []).slice(0, 2).join('；')}}</div>
        <div class="use" style="font-size:12px"><b>可以换：</b>${{(s.swappable || []).join(' / ')}}</div>
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="toggleSkeleton('${{s.id}}')">${{on ? '已锁定此骨架 ✓' : '就用它，写进开工单'}}</button>
          <button class="btn" onclick="viewSkeletonComponents('${{s.id}}')">看它能用的组件</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function toggleFx(id) {{
  const i = state.pickedFx.indexOf(id);
  if (i >= 0) state.pickedFx.splice(i, 1); else state.pickedFx.push(id);
  renderFx(); updateUI();
}}

function toggleFxDemo(id) {{
  state.fxOff[id] = !state.fxOff[id];
  renderFx();
}}

function replayFx(id) {{
  state.fxOff[id] = false;
  const el = document.getElementById('fx-stage-' + id);
  if (!el) return renderFx();
  el.classList.remove('fx-' + id);
  void el.offsetWidth;
  el.classList.add('fx-' + id);
}}

function copyPrompt() {{
  const text = buildPrompt();
  if (navigator.clipboard && navigator.clipboard.writeText) {{
    navigator.clipboard.writeText(text).then(() => toast('已复制开工指令！直接粘给 AI 即可')).catch(() => fallbackCopy(text));
  }} else fallbackCopy(text);
}}
function fallbackCopy(text) {{
  const ta = document.createElement('textarea');
  ta.value = text; document.body.appendChild(ta); ta.select();
  document.execCommand('copy'); ta.remove();
  toast('已复制开工指令！直接粘给 AI 即可');
}}

function skAllows(sk, item) {{
  if (!sk) return true;
  const forb = sk.components?.forbidden || [];
  if (forb.includes(item.id)) return false;
  const sig = sk.components?.signature || [];
  if (sig.includes(item.id)) return true;
  const groups = sk.components?.allowedGroups || [];
  return !groups.length || groups.includes(item.group);
}}

function renderHoriz() {{
  const sk = state.skFilter ? (DATA.skeletons || []).find(s => s.id === state.skFilter) : null;
  const bar = document.getElementById('horiz-sk-bar');
  if (sk) {{
    bar.style.display = 'flex';
    bar.innerHTML = `<span>当前按骨架 <b>${{sk.id}} · ${{sk.name}}</b> 白名单过滤（已自动隐藏禁区组件）</span><button class="btn" style="flex:0 0 auto" onclick="clearSkFilter()">显示全部横屏组件</button>`;
  }} else bar.style.display = 'none';
  const q = document.getElementById('horiz-q').value.trim().toLowerCase();
  const list = DATA.horiz.filter(x =>
    skAllows(sk, x) &&
    (state.horizGroup === '全部' || x.group === state.horizGroup) &&
    (!q || (x.id + x.name + x.use + x.avoid + x.group).toLowerCase().includes(q))
  );
  document.getElementById('horiz-grid').innerHTML = list.map(x => {{
    const on = state.picked.includes(x.id);
    return `<article class="card ${{on ? 'picked' : ''}}">
      <div class="thumb" onclick="openImg('${{x.img}}')">
        <img src="${{x.img}}" alt="${{x.name}}" loading="lazy" decoding="async">
        <span class="badge">${{x.group}}</span>
        ${{x.img.endsWith('.gif') ? '<span class="gif-tag">GIF</span>' : ''}}
      </div>
      <div class="body">
        <div class="head"><span class="title">${{x.name}}</span><span class="code">${{x.id}}</span></div>
        <div class="use">${{x.use}}</div>
        <div class="avoid"><b>别用在：</b>${{x.avoid}}</div>
        <div class="params">常用参数：${{x.params}}</div>
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="togglePick('${{x.id}}')">${{on ? '已加入购物车 ✓' : '+ 加入镜头购物车'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function renderVpro() {{
  const sk = state.skFilter ? (DATA.skeletons || []).find(s => s.id === state.skFilter) : null;
  const bar = document.getElementById('vpro-sk-bar');
  if (sk) {{
    bar.style.display = 'flex';
    bar.innerHTML = `<span>当前按骨架 <b>${{sk.id}} · ${{sk.name}}</b> 白名单过滤（已自动隐藏禁区组件）</span><button class="btn" style="flex:0 0 auto" onclick="clearSkFilter()">显示全部竖屏组件</button>`;
  }} else bar.style.display = 'none';
  const q = document.getElementById('vpro-q').value.trim().toLowerCase();
  const list = DATA.vpro.filter(x =>
    skAllows(sk, x) &&
    (state.vproGroup === '全部' || x.group === state.vproGroup) &&
    (!q || (x.id + x.name + x.use + x.avoid + x.group).toLowerCase().includes(q))
  );
  document.getElementById('vpro-grid').innerHTML = list.map(x => {{
    const on = state.picked.includes(x.id);
    return `<article class="card ${{on ? 'picked' : ''}}">
      ${{x.img ? `<div class="thumb vpro" onclick="openImg('${{x.img}}')">
        <img src="${{x.img}}" alt="${{x.name}}" loading="lazy" decoding="async">
        <span class="badge">${{x.group}}</span>
        ${{x.img.endsWith('.gif') ? '<span class="gif-tag">GIF</span>' : ''}}
      </div>` : ''}}
      <div class="body">
        <div class="head"><span class="title">${{x.name}}</span><span class="code">${{x.id}}</span></div>
        <div class="use">${{x.use}}</div>
        <div class="avoid"><b>别用在：</b>${{x.avoid}}</div>
        <div class="params">参数：${{x.params}}</div>
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="togglePick('${{x.id}}')">${{on ? '已加入购物车 ✓' : '+ 加入镜头购物车'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function renderProps() {{
  const list = DATA.props.filter(x =>
    state.propFilter === 'all' || (state.propFilter === 'dark' ? x.dark : x.light)
  );
  document.getElementById('props-grid').innerHTML = list.map(x => {{
    const on = state.propStyle === x.id;
    const cls = !x.dark && x.light ? 'light-only' : '';
    return `<article class="card ${{on ? 'picked' : ''}}">
      ${{x.img ? `<div class="thumb prop ${{cls}}" onclick="openImg('${{x.img}}')">
        <img src="${{x.img}}" alt="${{x.zh}}" loading="lazy">
        <span class="badge">${{x.dark && x.light ? '深浅通吃' : (x.dark ? '深底专属' : '浅底专属')}}</span>
      </div>` : ''}}
      <div class="body">
        <div class="head"><span class="title">${{x.zh}}</span><span class="code">${{x.id}}</span></div>
        <div class="use"><b>适合题材：</b>${{x.topics}}</div>
        <div class="params">深底: ${{x.dark ? '✓' : '×'}} · 浅底: ${{x.light ? '✓' : '×'}} · 阴影: ${{x.shadow}}</div>
        ${{x.note ? `<div class="avoid"><b>注意：</b>${{x.note}}</div>` : ''}}
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="toggleProp('${{x.id}}')">${{on ? '已选为本期画风 ✓' : '设为本期道具画风'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function renderFx() {{
  document.getElementById('fx-grid').innerHTML = DATA.fx.map(x => {{
    const on = state.pickedFx.includes(x.id);
    const off = !!state.fxOff[x.id];
    let over = '';
    if (x.id === 'spotlight') over = '<div class="fx-over fx-spot-mask"></div>';
    else if (x.id === 'glass') over = '<div class="fx-over"><div class="fx-glass-card"><small>毛玻璃衬底示意</small>前景文字清晰可读</div></div>';
    else if (x.id === 'frame') over = '<div class="fx-over"><svg viewBox="0 0 320 180" width="100%" height="100%"><rect x="12" y="12" width="296" height="156" rx="4" pathLength="1"/></svg></div>';
    else if (x.id === 'sweep') over = '<div class="fx-over"><div class="fx-sweep-bar"></div></div>';
    return `<article class="card ${{on ? 'picked' : ''}}">
      <div id="fx-stage-${{x.id}}" class="fx-stage fx-${{x.id}} ${{off ? 'fx-off' : ''}}">
        <img class="fx-img" src="${{x.img}}" alt="${{x.name}}">
        ${{over}}
        <span class="fx-tag">${{off ? '已关闭（原图）' : '实时效果播放中'}}</span>
      </div>
      <div class="body">
        <div class="head"><span class="title">${{x.name}}</span><span class="code">${{x.id}}</span></div>
        <div class="use">${{x.use}}</div>
        <div class="avoid"><b>别用在：</b>${{x.avoid}}</div>
        <div class="params">镜头写法：${{x.code}}</div>
        <div class="actions">
          <button class="btn" onclick="toggleFxDemo('${{x.id}}')">${{off ? '开启效果看变化' : '关掉对比原图'}}</button>
          <button class="btn" onclick="replayFx('${{x.id}}')">重播</button>
          <button class="btn ${{on ? 'primary' : ''}}" onclick="toggleFx('${{x.id}}')">${{on ? '已加购 ✓' : '+ 加购'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function renderThemes() {{
  document.getElementById('themes-grid').innerHTML = (DATA.themes || []).map(x => {{
    const on = state.theme === x.id;
    return `<article class="card ${{on ? 'picked' : ''}}">
      ${{x.img ? `<div class="thumb" onclick="openImg('${{x.img}}')">
        <img src="${{x.img}}" alt="${{x.name}}" loading="lazy">
        <span class="badge">${{x.mode === 'light' ? '浅色皮肤' : '深色皮肤'}}</span>
      </div>` : ''}}
      <div class="body">
        <div class="head"><span class="title">${{x.name}}</span><span class="code">${{x.id}}</span></div>
        <div class="use">${{x.tagline}}</div>
        <div class="params">适用：${{x.fit}}<br>纹理: ${{x.tex}} · 字幕: ${{x.cap}} · 强调: ${{x.shape}} · 字体包: ${{x.fontPack}}</div>
        ${{x.avoid ? `<div class="avoid"><b>别用在：</b>${{x.avoid}}</div>` : ''}}
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="toggleTheme('${{x.id}}')">${{on ? '已设为本期皮肤 ✓' : '设为本期整片皮肤'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

// 初始化分组按钮
function initGroups(elId, items, key, renderFn) {{
  const groups = ['全部', ...new Set(items.map(x => x.group))];
  const el = document.getElementById(elId);
  el.innerHTML = groups.map(g => `<button class="pill ${{g === '全部' ? 'active' : ''}}" data-g="${{g}}">${{g}}</button>`).join('');
  el.addEventListener('click', e => {{
    const b = e.target.closest('.pill'); if (!b) return;
    state[key] = b.dataset.g;
    el.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === b));
    renderFn();
  }});
}}

document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {{
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab));
}}));
document.querySelectorAll('.choice-row').forEach(row => row.addEventListener('click', e => {{
  const b = e.target.closest('.choice'); if (!b) return;
  state[row.dataset.key] = b.dataset.val;
  row.querySelectorAll('.choice').forEach(x => x.classList.toggle('active', x === b));
  updateUI();
}}));
document.getElementById('f-topic').addEventListener('input', e => {{ state.topic = e.target.value; updateUI(); }});
document.getElementById('f-assets').addEventListener('input', e => {{ state.assets = e.target.value; updateUI(); }});
['c-roughcut','c-subwrap','c-face','c-match','c-cache'].forEach(id => document.getElementById(id).addEventListener('change', updateUI));
document.getElementById('horiz-q').addEventListener('input', renderHoriz);
document.getElementById('vpro-q').addEventListener('input', renderVpro);
document.getElementById('props-filter').addEventListener('click', e => {{
  const b = e.target.closest('.pill'); if (!b) return;
  state.propFilter = b.dataset.pf;
  document.querySelectorAll('#props-filter .pill').forEach(x => x.classList.toggle('active', x === b));
  renderProps();
}});
document.getElementById('btn-copy-top').addEventListener('click', copyPrompt);
document.getElementById('btn-copy-cart').addEventListener('click', copyPrompt);
document.getElementById('btn-clear-cart').addEventListener('click', () => {{ state.picked = []; state.pickedFx = []; state.propStyle = ''; state.theme = ''; state.skeleton = ''; state.skFilter = ''; renderSkeletons(); renderHoriz(); renderVpro(); renderProps(); renderFx(); renderThemes(); updateUI(); }});
document.getElementById('btn-reset').addEventListener('click', () => {{
  state.topic = ''; state.assets = ''; state.picked = []; state.pickedFx = []; state.propStyle = ''; state.theme = ''; state.skeleton = ''; state.skFilter = '';
  document.getElementById('f-topic').value = ''; document.getElementById('f-assets').value = '';
  renderSkeletons(); renderHoriz(); renderVpro(); renderProps(); renderFx(); renderThemes(); updateUI();
}});

initGroups('horiz-groups', DATA.horiz, 'horizGroup', renderHoriz);
initGroups('vpro-groups', DATA.vpro, 'vproGroup', renderVpro);
renderSkeletons(); renderHoriz(); renderVpro(); renderProps(); renderFx(); renderThemes(); updateUI();

// ========== 独立模块 07 卖货 & 08 探店渲染与开工指令复制 ==========
const MOD_GRP_ZH = {{ product_show:'商品展示', lifestyle:'生活种草', presenter:'真人讲解', story:'剧情叙事', promo:'促销转化', creative:'创意视觉' }};
const MOD_CAT_ZH = {{ beauty:'美妆', food:'食品美食', home:'家居家电', fashion:'服饰', digital:'数码3C' }};
const MOD_VM_ZH = {{ product_closeup:'商品特写', scene_demo:'生活实演', live_presenter:'真人口播', graphic_montage:'图文快剪' }};
const modState = {{
  commerce: {{ aspect:'v', group:'全部', cat:'全部', limit:48 }},
  store_visit: {{ aspect:'v', group:'全部', cat:'全部', limit:60 }}
}};

function copyModPrompt(modName, tplId) {{
  const mod = (DATA.modules || {{}})[modName];
  if (!mod) return;
  const t = (mod.templates || []).find(x => x.id === tplId);
  if (!t) return;
  const isCm = modName === 'commerce';
  const lines = [
    `请使用 wallstreet-explainer 的独立【${{isCm ? '卖货模块' : '探店模块'}}】制作一条短视频：`,
    `- 建片按需挂载：node scripts/new_film.mjs out/my-${{modName}} --vertical --module ${{modName}}`,
    `- 选用原版模板：${{t.id}}（${{t.name}} · ${{t.tagline}}）`,
    `- 分镜与脚本要求：${{t.hint}}`,
    `- 画面色调 / 运镜：Look=${{t.look}}${{t.cam ? '；运镜=' + t.cam : ''}}`,
    `- 专属动效组件库：${{(mod.components || []).map(c => c.id).join(' / ')}}（配音前按需选用）`,
    `- 审稿与合规流程：写完初稿先严格执行 modules/${{modName}}/script_judge.md 的 4 评委口语审稿，再运行 python modules/${{modName}}/${{isCm ? 'ad_check.py' : 'visit_check.py'}} 扫雷通过后再配音渲染。`,
    `- 本地实拍优先：如我提供了手机实拍素材目录，请先用 scripts/local_media_pool.py 匹配本地素材填镜；成片后用 scripts/publish_pack.py 打包多平台规格与 SRT 字幕。`
  ];
  const txt = lines.join('\\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {{
    navigator.clipboard.writeText(txt).then(() => toast('已复制【' + t.name + '】专属开工指令！')).catch(() => fallbackCopy(txt));
  }} else fallbackCopy(txt);
}}

function renderModuleComps(modName, gridId) {{
  const mod = (DATA.modules || {{}})[modName];
  const el = document.getElementById(gridId);
  if (!mod || !el) return;
  const as = modState[modName].aspect;
  el.innerHTML = (mod.components || []).map(c => {{
    const src = as === 'v' ? c.gifV : c.gifH;
    const on = state.picked.includes(c.id);
    return `<article class="card ${{on ? 'picked' : ''}}">
      <div class="thumb ${{as === 'v' ? 'vpro' : ''}}" onclick="openImg('${{src}}')">
        <img src="${{src}}" alt="${{c.name}}" loading="lazy" decoding="async">
        <span class="badge">${{c.group}}</span>
        <span class="gif-tag">GIF</span>
      </div>
      <div class="body">
        <div class="head"><span class="title">${{c.name}}</span><span class="code">${{c.id}}</span></div>
        <div class="use">${{c.use}}</div>
        <div class="avoid"><b>别用在：</b>${{c.avoid}}</div>
        <div class="params">参数：${{c.params}}</div>
        <div class="actions">
          <button class="btn ${{on ? 'primary' : ''}}" onclick="togglePick('${{c.id}}');renderModuleComps('${{modName}}','${{gridId}}')">${{on ? '已加入购物车 ✓' : '+ 加入组件购物车'}}</button>
        </div>
      </div>
    </article>`;
  }}).join('');
}}

function renderModuleTpls(modName, prefix) {{
  const mod = (DATA.modules || {{}})[modName];
  if (!mod) return;
  const st = modState[modName];
  const q = (document.getElementById(prefix + '-tpl-q')?.value || '').trim().toLowerCase();
  const filtered = (mod.templates || []).filter(t =>
    (st.group === '全部' || t.group === st.group) &&
    (st.cat === '全部' || (t.goodFor || []).includes(st.cat)) &&
    (!q || (t.id + t.name + t.tagline + t.hint + t.look).toLowerCase().includes(q))
  );
  const cntEl = document.getElementById(prefix + '-tpl-count');
  if (cntEl) cntEl.textContent = `当前匹配 ${{filtered.length}} / ${{(mod.templates || []).length}} 套原版模板`;
  const slice = filtered.slice(0, st.limit);
  document.getElementById(prefix + '-tpl-grid').innerHTML = slice.map(t => {{
    const cats = (t.goodFor || []).length ? t.goodFor.map(k => MOD_CAT_ZH[k] || k).join(' · ') : '全品类通用';
    return `<article class="card">
      <div class="body">
        <div class="head"><span class="title">${{t.emoji ? t.emoji + ' ' : ''}}${{t.name}}</span><span class="code">${{t.id}}</span></div>
        <div class="use"><b>${{t.tagline}}</b></div>
        <div class="use" style="font-size:12.5px;color:#b8c1d1">${{t.hint}}</div>
        <div class="params">分组：${{MOD_GRP_ZH[t.group] || t.group}} · 形态：${{MOD_VM_ZH[t.videoMode] || t.videoMode}} · 品类：${{cats}}<br>色调：${{t.look}}${{t.cam ? ' · 运镜：' + t.cam : ''}}</div>
        <div class="actions">
          <button class="btn primary" onclick="copyModPrompt('${{modName}}','${{t.id}}')">用此模板 · 复制开工指令</button>
        </div>
      </div>
    </article>`;
  }}).join('');
  const moreBtn = document.getElementById(prefix + '-tpl-more');
  if (moreBtn) {{
    if (filtered.length > st.limit) {{
      moreBtn.style.display = 'inline-block';
      moreBtn.textContent = `加载更多（剩余 ${{filtered.length - st.limit}} 套）`;
    }} else moreBtn.style.display = 'none';
  }}
}}

function initModUI(modName, prefix) {{
  const mod = (DATA.modules || {{}})[modName];
  if (!mod) return;
  const gEl = document.getElementById(prefix + '-tpl-groups');
  const gs = ['全部', ...new Set((mod.templates || []).map(x => x.group))];
  if (gEl) {{
    gEl.innerHTML = gs.map(g => `<button class="pill ${{g === '全部' ? 'active' : ''}}" data-g="${{g}}">${{g === '全部' ? '全部分组' : (MOD_GRP_ZH[g] || g)}}</button>`).join('');
    gEl.addEventListener('click', e => {{
      const b = e.target.closest('.pill'); if (!b) return;
      modState[modName].group = b.dataset.g; modState[modName].limit = 48;
      gEl.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === b));
      renderModuleTpls(modName, prefix);
    }});
  }}
  const cEl = document.getElementById(prefix + '-tpl-cats');
  if (cEl) {{
    const cats = ['全部', 'beauty', 'food', 'home', 'fashion', 'digital'];
    cEl.innerHTML = cats.map(c => `<button class="pill ${{c === '全部' ? 'active' : ''}}" data-c="${{c}}">${{c === '全部' ? '全部品类' : MOD_CAT_ZH[c]}}</button>`).join('');
    cEl.addEventListener('click', e => {{
      const b = e.target.closest('.pill'); if (!b) return;
      modState[modName].cat = b.dataset.c; modState[modName].limit = 48;
      cEl.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === b));
      renderModuleTpls(modName, prefix);
    }});
  }}
  const asEl = document.getElementById(prefix + '-aspect-pills');
  if (asEl) {{
    asEl.addEventListener('click', e => {{
      const b = e.target.closest('.pill'); if (!b) return;
      modState[modName].aspect = b.dataset.as;
      asEl.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === b));
      renderModuleComps(modName, prefix + '-comp-grid');
    }});
  }}
  document.getElementById(prefix + '-tpl-q')?.addEventListener('input', () => {{ modState[modName].limit = 48; renderModuleTpls(modName, prefix); }});
  document.getElementById(prefix + '-tpl-more')?.addEventListener('click', () => {{ modState[modName].limit += 60; renderModuleTpls(modName, prefix); }});
  renderModuleComps(modName, prefix + '-comp-grid');
  renderModuleTpls(modName, prefix);
}}
initModUI('commerce', 'cm');
initModUI('store_visit', 'sv');
</script>
</body>
</html>
'''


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

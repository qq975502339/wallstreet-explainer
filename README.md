<div align="center">
> **配音和道具生图按量计费。** 在项目根目录的 `.env` 配置 `VOLC_SPEECH_API_KEY` 和 `ARK_API_KEY`。默认使用豆包语音合成 3.0 和 Seedream 5.5 透明贴纸。Vidu S3 仍使用单独的密钥。详见 [火山服务配置](references/volc-media.md)。



<h1>wallstreet-explainer</h1>

<p>给一个选题或者一段真人口播，让 AI 做出一条财经、科技解读短片。横屏 16:9 和竖屏 9:16 都能出，新闻原文、实拍片段和数据图表自动配齐。</p>

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-2.7.1-B45309?style=flat-square" alt="Version 2.7.1"></a>
  <img src="https://img.shields.io/badge/aspect-16%3A9%20%7C%209%3A16-16181D?style=flat-square" alt="16:9 and 9:16">
  <img src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex-4B505C?style=flat-square" alt="Agents">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6B7280?style=flat-square" alt="MIT License"></a>
</p>

<p>
  <a href="#样片">样片</a> ·
  <a href="#四种模式">四种模式</a> ·
  <a href="#能做什么">能做什么</a> ·
  <a href="#安装">安装</a> ·
  <a href="#使用">使用</a> ·
  <a href="#常见问题">常见问题</a> ·
  <a href="#目录">目录</a> ·
  <a href="CHANGELOG.md">更新记录</a>
</p>

</div>

[横屏财经组件与审片指南](kit/FINANCE.md) · [15 镜咖啡店示例](kit/demo3/film.js) · 用 `node scripts/new_film.mjs coffee --demo3` 创建独立示例。

---

## 样片

> GIF 没有声音。片中新闻截图和实拍为评论引用，出处见 [`examples/ai-burn-money/CREDITS.md`](examples/ai-burn-money/CREDITS.md) 和 [竖屏样片的出处](examples/nvda-vertical/README.md)。

<img src="examples/gold-rates/sample.gif" alt="真人口播样片" width="100%">

**横屏真人口播版**：《打仗了，黄金为什么反而跌》，29 秒。主持人是 AI 生成的数字人。

<img src="examples/ai-burn-money/sample.gif" alt="无人出镜样片" width="100%">

**横屏无人出镜版**：《AI 到底有多烧钱》，全片 77 秒，GIF 是前 29 秒。

<p>
  <img src="examples/nvda-vertical/sample.gif" alt="竖屏真人口播样片" width="49%">
  <img src="examples/nvda-vertical/sample_nohost.gif" alt="竖屏无人出镜样片" width="49%">
</p>

**竖屏版（9:16）**：《英伟达拒绝老黄回归》，29 秒。左边是真人口播，右边是无人出镜：同一份镜头表，把她的实拍换成图，配音换成 TTS。

---

## 四种模式

| 画幅 | 有真人口播 | 没有人出镜 |
| :--- | :--- | :--- |
| **横屏 16:9**（B 站、YouTube） | 围着人做：证据挂在她身后的墙上 | 把新闻里的当事人抠出来，站在大字前面 |
| **竖屏 9:16**（小红书、抖音、视频号） | 她是底，大字和道具压在她胸口；讲证据时她缩到角上的圆头像里 | 同一份镜头表，底换成图，主角换成东西 |

说「竖屏」「9:16」「手机上看」就走竖屏；给了口播视频就走真人口播，没给就走无人出镜。

竖屏版默认使用吉卜力水彩，包括 29 个 `v-*` 场景和 20 个 `vp-*` 精装组件。暮色和纸面共用固定的青绿、暖金、玫瑰和叶绿色板，标题使用随工程复制的思源宋体。组件参数见 [`kit/VERTICAL.md`](kit/VERTICAL.md)。

<img src="previews/ghibli-vertical/render/vpro-sheet-1.jpg" alt="竖屏水彩组件样张" width="100%">

---

## 能做什么

给它一个选题，它会自己写文案、找素材、配音、出片：

- 有口播视频（真人或数字人），就围着人做：证据挂在人身后的墙上，讲细节时人缩到角上的小窗。
- 只有一张人物图片时，用豆包语音合成 3.0 配音，默认由 Vidu S3 离线 API 按出镜镜头逐段生成。单镜时长跟随配音，默认发送表情和手势时间轴，横竖屏均可。原 AutoDL MiniMax 路线加 `--provider minimax`，仍要求每镜 <15 秒。详见[数字人出镜](references/presenter.md)。
- 没有口播视频，就把新闻里的当事人抠出来，站在大字前面。
- 素材自己去视频网站找，新闻网页自己截，关键句刷黄。
- 数字和钱的关系用大字、柱子、图表演出来。
- 出片前跑 `render.mjs --check`，哪里参数写错、镜头单调、时间线没对上，会用大白话报出来。

---

## 安装

最简单：把这个仓库链接发给你的 AI 工具，让它装。

手动装（以 Claude Code 为例，需要 **Python 3.10+**、**Node.js 18+** 和放进 `PATH` 的 **ffmpeg**）：

```bash
git clone https://github.com/HeyChengC/wallstreet-explainer.git ~/.claude/skills/wallstreet-explainer
cd ~/.claude/skills/wallstreet-explainer
pip install -r requirements.txt
npm install && npx playwright install chromium
```

MiSans、阿里妈妈数黑体、Bebas Neue、Montserrat、Noto Sans SC 放进 `fonts/`，文件名和 `kit/kit.css` 对齐。竖屏的思源宋体随 `new_film.mjs --vertical` / `--demo-v` 复制到 `assets/kit/fonts/`。

---

## 使用

重启 Claude Code，直接说：

```text
用 wallstreet-explainer 做一条 1 分钟的片子，讲 AI 到底有多烧钱
```

有口播视频就一起发给它。没有视频时，默认用豆包语音合成 3.0 按量配音，也可以在 `script.json` 写 `"tts": "edge"` 使用 edge-tts。上传一张人物图片和文案后，可用 `scripts/gen_host.py` 逐镜生成数字人出镜片段。道具贴纸默认使用 Seedream 5.5，`--provider codex` 改用本机 Codex CLI。详见[配置与计费](references/volc-media.md)。

也可以手动建一个新片目录。横屏跑 `node scripts/new_film.mjs <目录>`，竖屏加 `--vertical`。`--demo-v` 可查看无人出镜的基础场景。用 `node tests/vertical.mjs <截图目录>` 可以用 Chromium 检查全部 49 个竖屏组件并保存截图。

---

## 常见问题

| 问题 | 办法 |
| :--- | :--- |
| `yt-dlp`、`edge-tts` 报 403 | 更新 yt-dlp / `pip install -U edge-tts`；`footage.py` 优先用桌面端 `C:\Users\DELL\Desktop\yt-dlp\yt-dlp.exe`（自动带同目录 `yt-dlp.conf` 的 cookies），可用 `.env` 的 `YTDLP_BIN` 改路径 |
| 配音或生图报 401、缺少密钥 | 按[火山服务配置](references/volc-media.md)核对对应服务的密钥、开通状态和环境变量 |
| 数字人生成 | 默认配置 `VIDU_API_KEY`（国内站），使用 Vidu S3 云端离线版，`--dry-run` 查看动作，`--auto-motion` 改由平台自动安排。已有官方推理环境时可用 `--vidu-local` 按[官方动作提示词](references/vidu-s3/s3-avatar-prompt-writing/SKILL.md)控制表演。备用 MiniMax 使用 `AUTODL_API_KEY`。 |
| 抠人报错 | 装 `onnxruntime-gpu`（N 卡）或 `onnxruntime` |
| 逐字对齐太慢 | 用 N 卡跑 `faster-whisper`，或设 `WHISPER_MODEL` 指本地模型 |
| 字体不在 `fonts/` | 在 `scripts/local.json` 写 `"fonts_dir": "<路径>"` |
| Playwright 装在别处 | 设环境变量 `PLAYWRIGHT_FROM` |

---

## 目录

| 位置 | 内容 |
| :--- | :--- |
| [`SKILL.md`](SKILL.md) | AI 读的入口 |
| [`references/`](references/) | 做片的方法、主持人融合和踩过的坑 |
| [`scripts/`](scripts/) | 下片、截图、配音、抠像、渲染、自检和混音 |
| [`kit/`](kit/) | 横竖屏现成场景模板（竖屏看 [`kit/VERTICAL.md`](kit/VERTICAL.md)） |
| [`starter/`](starter/) · [`starter-v/`](starter-v/) | 横屏 / 竖屏新片起点 |
| [`examples/`](examples/) | 样片的文案、镜头表和画面代码 |
| [`CHANGELOG.md`](CHANGELOG.md) | 从 `v2.0` 到 `v2.7.1` 的改动记录 |

---

## 版权与联系

- 素材只用于评论和解读，每条片在简介里写清出处。代码和文档是 [MIT 协议](LICENSE)，样片里的第三方画面、截图、logo 和人物不在 MIT 范围内。
- 微信：`Yangdavee`（加的时候备注来意） · GitHub：[@HeyChengC](https://github.com/HeyChengC)
- 友情链接：[LINUX DO](https://linux.do/)

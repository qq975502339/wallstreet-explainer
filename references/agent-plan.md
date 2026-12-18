# 火山引擎 Agent Plan

默认配音和贴纸生图共用火山引擎个人版 Agent Plan 专用 Key。先在项目根目录新建 `.env.agent-plan.local`，写入一行 `ARK_AGENT_PLAN_API_KEY=你的专用密钥`。已设置的同名进程环境变量优先。不要将这个文件提交到仓库或复制到片子目录。

| 环节 | 新片设置 | 服务 |
| --- | --- | --- |
| 旁白 | 在 `script.json` 顶层省略 `tts` 或填 `"tts": "doubao"` | 豆包语音合成 2.0，资源 ID 为 `seed-tts-2.0` |
| 道具 | `gen_prop.py` 默认使用 `--provider seedream` | `doubao-seedream-5.5`，透明 PNG，固定 `sticker25d` |
| 数字人 | 沿用 Vidu S3 分段流程 | 使用独立的 `VIDU_API_KEY` |

旧片的 `qwen` 参数会映射到上表对应的服务。新片请直接使用上表的配置。可在项目根目录的 `.env` 里设置 `ARK_TTS_SPEAKER`，默认音色为 `zh_female_vv_uranus_bigtts`。原先使用千问音色的片子，换音后要重新核对音频、时间线和数字人镜头时长。需要保留原声时，请先保留原片工程和正式配音。

配音使用 `openspeech.bytedance.com/api/v3/plan/tts/unidirectional`，生图使用 `ark.cn-beijing.volces.com/api/plan/v3/images/generations`。出现认证错误时检查专用 Key 和套餐权限。套餐额度不足时请先检查用量，脚本不会自动改用按量计费地址。

在项目根目录运行 `python -m unittest discover -s tests -p test_model_paths.py` 可以用模拟响应检查请求与解析。这些测试不会消耗套餐额度。实际制作时先试一小段配音和一张贴纸，确认音色、时长与透明背景后再批量制作。

# 火山按量服务

项目根目录的 `.env.volc.local` 保存两项独立配置。同名的非空环境变量优先。不要将密钥填入普通 `.env`、示例、脚本、命令行或片子目录。禁止提交本地密钥。

- `VOLC_SPEECH_API_KEY` 来自[豆包语音控制台](https://console.volcengine.com/speech/new/setting/apikeys)，项目需要开通语音合成 3.0。
- `ARK_API_KEY` 来自火山方舟，需要有 Seedream 5.5 推理权限。

默认配音和贴纸均按量计费。配音支持 `"tts": "doubao"`（默认）和 `"tts": "edge"`，生图支持 `--provider seedream`（默认）和 `--provider codex`。需要保留原声时先另存为 `voice/<id>.final.wav`。

[配音](https://docs.volcengine.com/docs/doubao-voice/seed-tts-3-0-http-streaming?lang=zh)使用 `doubao-seed-tts-3.0`，默认团子 3.0。可在 `.env` 中设置 `ARK_TTS_SPEAKER`，只使用[3.0 音色](https://docs.volcengine.com/docs/doubao-voice/voice-list-3-0-1?lang=zh)。更换音色后重新生成音频和时间线，复核数字人镜头的声音与时长。

[道具生图](https://docs.volcengine.com/docs/ark/image-generation-api?lang=zh)使用 `doubao-seedream-5-5-261028`，固定请求 1600×1600 透明 PNG（256 万像素）。5.5 默认单图，不接受 `sequential_image_generation` 参数。若响应总像素达到 2,610,000，脚本会拒绝该图。服务方可能已对这次生成计费。换模型不会改变已经存盘的旧素材。

合成中断后，用原命令重跑可复用已完成句子的配音和时间戳。加 --redo 会重新合成并可能再次计费。

Vidu S3 的 `VIDU_API_KEY` 仍独立配置。

配音时间戳和降级规则见[声音](audio.md)。离线自检在仓库根目录运行 `python -m unittest discover -s tests`、`node tests/chunks.mjs`、`node tests/film.mjs`，不消耗接口额度。

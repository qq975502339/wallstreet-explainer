"""兼容旧脚本的导入路径。语音与图片均由 volc_media 按量调用。"""
from volc_media import (
    DEFAULT_SPEAKER, IMAGE_MODEL, IMAGE_URL, SAMPLE_RATE, TTS_RESOURCE, TTS_URL,
    speech_rate, sticker, synthesize,
)

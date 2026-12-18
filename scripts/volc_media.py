"""火山按量接口。仅向对应服务发送该服务的凭据。"""
import base64
from contextlib import contextmanager
import io
import json
import math
import os
import re
import wave
import urllib.request
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.parse import urlsplit

from env_util import ROOT, parse_env

SAMPLE_RATE = 24000
TTS_URL = 'https://voice.cn-beijing.volces.com/api/v3/text-to-speech'
TTS_RESOURCE = 'doubao-seed-tts-3.0'
DEFAULT_SPEAKER = 'multi_female_tuanzi_v3_uranus_bigtts'
IMAGE_URL = 'https://ark.cn-beijing.volces.com/api/v3/images/generations'
IMAGE_MODEL = 'doubao-seedream-5-5-261028'
IMAGE_SIZE = '1600x1600'
PIXEL_LIMIT = 2_610_000


def key_for(name):
    key = os.environ.get(name, '').strip()
    if not key:
        key = parse_env(ROOT / '.env.volc.local').get(name, '').strip()
    if not key:
        raise RuntimeError(f'请在 .env.volc.local 配置 {name}')
    if not re.fullmatch(r'[!-~]+', key):
        raise RuntimeError(f'{name} 格式无效')
    return key


@contextmanager
def _request(url, payload=None):
    # 密钥只加在精确匹配的生成端点，不随重定向转发；下载不附加鉴权头。
    if payload is not None:
        req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                     headers={'Content-Type': 'application/json'})
        if url == IMAGE_URL:
            req.add_unredirected_header('Authorization', 'Bearer ' + key_for('ARK_API_KEY'))
        elif re.fullmatch(re.escape(TTS_URL) + r'/[a-zA-Z0-9_-]+/streaming', url):
            req.add_unredirected_header('X-Api-Key', key_for('VOLC_SPEECH_API_KEY'))
        else:
            raise ValueError('火山接口地址不匹配')
    else:
        if not isinstance(url, str) or not url.startswith('https://') or not urlsplit(url).hostname:
            raise ValueError('缺少 HTTPS 图片地址')
        req = url
    try:
        with urllib.request.urlopen(req, timeout=240 if payload else 120) as response:
            yield response
    except HTTPError as error:
        error.close()
        stage = '图片下载' if payload is None else 'Seedream' if url == IMAGE_URL else 'TTS 3.0'
        raise RuntimeError(f'{stage} HTTP {error.code}，请检查请求参数、权限或下载状态') from None
    except (OSError, HTTPException) as error:
        raise RuntimeError(f'火山服务连接异常（{type(error).__name__}）') from None


def _events(response):
    for raw in response:
        if not raw.strip():
            continue
        try:
            obj = json.loads(raw)
        except ValueError:
            raise RuntimeError('TTS 3.0 返回无效 JSON') from None
        event = obj.get('event') if isinstance(obj, dict) else None
        if event == 'final':
            if obj.get('reason') != 'TTS_STREAM_FINAL_REASON_CLOSED' or obj.get('is_final') is not True:
                raise RuntimeError('TTS 3.0 异常结束')
            return
        if event == 'error':
            raise RuntimeError('TTS 3.0 合成失败，请检查语音密钥、音色和用量')
        if event == 'ready':
            continue
        if event not in ('audio', 'alignment'):
            raise RuntimeError('未知 TTS 3.0 事件')
        yield obj
    raise RuntimeError('TTS 3.0 音频流不完整，缺少 final')


def speech_rate(rate):
    try:
        value = int(str(rate).strip().removesuffix('%') or '0')
    except ValueError:
        raise SystemExit('语速请写成 +10% 或 -5% 等整数百分比') from None
    if not -50 <= value <= 100:
        raise SystemExit('豆包语速须在 -50% 到 +100% 之间')
    return value


def speaker_id(voice):
    if voice == 'zh_female_vv_uranus_bigtts':
        return DEFAULT_SPEAKER
    if not re.fullmatch(r'[a-zA-Z0-9_-]+', voice):
        raise ValueError('无效的 TTS 3.0 音色 ID')
    return voice


def synthesize(text, dst, speaker, rate):
    payload = {
        'text': text, 'model_id': TTS_RESOURCE,
        'output_format': {'format': 'pcm', 'sample_rate': SAMPLE_RATE},
        'voice_settings': {'speed': 1 + speech_rate(rate) / 100},
        'enable_subtitle': True,
    }
    pcm = bytearray()
    stamps = {}
    with _request(f'{TTS_URL}/{speaker_id(speaker)}/streaming', payload) as response:
        for event in _events(response):
            if event['event'] == 'audio':
                try:
                    pcm.extend(base64.b64decode(event.get('audio'), validate=True))
                except (TypeError, ValueError):
                    raise RuntimeError('TTS 3.0 音频数据无效') from None
                continue
            words = event.get('words')
            if not isinstance(words, list):
                continue
            for token in words:
                try:
                    word = token['word'].strip()
                    a, b = float(token['startTime']), float(token['endTime'])
                except (AttributeError, TypeError, KeyError, ValueError, OverflowError):
                    continue
                if word and 0 <= a < b and math.isfinite(b):
                    stamps[a, word] = [word, a, b]
    if not pcm or len(pcm) % 2:
        raise RuntimeError('豆包音频流不完整，未覆盖已有配音')
    with wave.open(str(dst), 'wb') as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', ''))
        wav.writeframes(pcm)
    return list(stamps.values())


def check_size(width, height):
    if width <= 0 or height <= 0 or width * height >= PIXEL_LIMIT:
        raise ValueError(f'图片 {width}x{height}，要求总像素小于 {PIXEL_LIMIT}')


def check_png(data):
    from PIL import Image
    try:
        with Image.open(io.BytesIO(data), formats=['PNG']) as image:
            check_size(*image.size)
            image.verify()
    except (OSError, SyntaxError, Image.DecompressionBombError):
        raise ValueError('Seedream 未返回有效 PNG') from None
    return data


def sticker(prompt):
    check_size(*map(int, IMAGE_SIZE.split('x')))
    # 5.5 默认单图，传 sequential_image_generation（即使 disabled）会报错。
    payload = {
        'model': IMAGE_MODEL, 'prompt': prompt, 'size': IMAGE_SIZE,
        'background': 'transparent', 'output_format': 'png',
        'response_format': 'url', 'watermark': False,
    }
    with _request(IMAGE_URL, payload) as response:
        result = json.load(response)
    items = result.get('data') if isinstance(result, dict) and not result.get('error') else None
    if not isinstance(items, list) or len(items) != 1 or not isinstance(items[0], dict) or items[0].get('error'):
        raise RuntimeError('Seedream 未返回单张图片')
    item = items[0]
    if item.get('b64_json'):
        return check_png(base64.b64decode(item['b64_json'], validate=True))
    with _request(item.get('url')) as response:
        data = response.read()
    return check_png(data)

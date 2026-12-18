"""火山方舟 Agent Plan 个人版。只使用套餐端点，不回退到按量付费 API。"""
import base64
import binascii
import json
import math
import os
import urllib.error
import urllib.request
import wave

from env_util import ROOT, parse_env


TTS_URL = 'https://openspeech.bytedance.com/api/v3/plan/tts/unidirectional'
IMAGE_URL = 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations'
TTS_RESOURCE = 'seed-tts-2.0'
DEFAULT_SPEAKER = 'zh_female_vv_uranus_bigtts'
IMAGE_MODEL = 'doubao-seedream-5.5'
SAMPLE_RATE = 24000


def api_key():
    key = os.environ.get('ARK_AGENT_PLAN_API_KEY', '').strip()
    if not key:
        key = parse_env(ROOT / '.env.agent-plan.local').get('ARK_AGENT_PLAN_API_KEY', '').strip()
    if not key:
        raise SystemExit('请在项目根目录 .env.agent-plan.local 配置 ARK_AGENT_PLAN_API_KEY（Agent Plan 专属密钥）')
    return key


def post(url, body):
    if url not in (TTS_URL, IMAGE_URL):
        raise ValueError('仅允许 Agent Plan 专属端点')
    req = urllib.request.Request(url, data=json.dumps(body, ensure_ascii=False).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'}, method='POST')
    if url == TTS_URL:
        req.add_unredirected_header('X-Api-Key', api_key())
        req.add_header('X-Api-Resource-Id', TTS_RESOURCE)
    else:
        req.add_unredirected_header('Authorization', 'Bearer ' + api_key())
    try:
        return urllib.request.urlopen(req, timeout=240)
    except urllib.error.HTTPError as exc:
        raise SystemExit(f'Agent Plan HTTP {exc.code}，请核对专属密钥、套餐额度与模型权限') from None
    except (urllib.error.URLError, TimeoutError) as exc:
        raise SystemExit(f'无法连接 Agent Plan（{type(exc).__name__}）') from None


def decode(value):
    try:
        return base64.b64decode(value.split(',', 1)[-1], validate=True)
    except (AttributeError, binascii.Error, ValueError):
        raise SystemExit('Agent Plan 返回的 Base64 数据无效') from None


def speech_rate(rate):
    try:
        value = int(str(rate).strip().removesuffix('%') or '0')
    except ValueError:
        raise SystemExit('语速请写成 +10% 或 -5% 等整数百分比') from None
    if not -50 <= value <= 100:
        raise SystemExit('豆包语速须在 -50% 到 +100% 之间')
    return value


def synthesize(text, dst, speaker, rate):
    params = {'text': text, 'speaker': speaker, 'audio_params': {
        'format': 'pcm', 'sample_rate': SAMPLE_RATE, 'speech_rate': speech_rate(rate),
        'enable_subtitle': True}}
    pcm = bytearray()
    stamps = {}
    finished = False
    with post(TTS_URL, {'req_params': params}) as response:
        for line in response:
            if not line.strip():
                continue
            try:
                event = json.loads(line)
                code = int(event.get('code', 0))
            except (AttributeError, TypeError, ValueError):
                raise SystemExit('豆包语音返回格式异常') from None
            if code not in (0, 20000000):
                raise SystemExit(f'豆包语音合成失败，错误码 {code}，请核对音色、额度和授权')
            if event.get('data'):
                pcm.extend(decode(event['data']))
            for token in (event.get('sentence') or {}).get('words') or []:
                try:
                    word = token['word'].strip()
                    a, b = float(token['startTime']), float(token['endTime'])
                except (AttributeError, TypeError, KeyError, ValueError):
                    continue
                if word and 0 <= a < b and math.isfinite(b):
                    stamps[a, word] = [word, a, b]
            if code == 20000000:
                finished = True
                break
    if not finished or not pcm or len(pcm) % 2:
        raise SystemExit('豆包音频流不完整，未覆盖已有配音')
    with wave.open(str(dst), 'wb') as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', ''))
        wav.writeframes(pcm)
    return list(stamps.values())


def sticker(prompt):
    payload = {'model': IMAGE_MODEL, 'prompt': prompt, 'size': '2K',
               'background': 'transparent', 'output_format': 'png',
               'response_format': 'url', 'watermark': False}
    with post(IMAGE_URL, payload) as response:
        try:
            item = json.load(response)['data'][0]
        except (KeyError, IndexError, ValueError, TypeError):
            raise SystemExit('Seedream 未返回图片，请检查套餐权限与提示词') from None
    if not isinstance(item, dict) or item.get('error'):
        raise SystemExit('Seedream 单张图片生成失败')
    if item.get('b64_json'):
        data = decode(item['b64_json'])
    elif isinstance(item.get('url'), str) and item['url'].startswith('https://'):
        # 临时下载链接不携带套餐凭据，也不写入日志。
        try:
            with urllib.request.urlopen(item['url'], timeout=180) as image:
                data = image.read()
        except (urllib.error.URLError, TimeoutError):
            raise SystemExit('Seedream 图片下载失败，请检查网络') from None
    else:
        raise SystemExit('Seedream 没有返回有效的图片地址或数据')
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise SystemExit('Seedream 返回的内容不是 PNG 图片')
    return data

"""配音时间戳与经过 FFmpeg 裁静音的单声道 WAV 对齐。"""
import base64
import difflib
import json
import math
import wave


def read_stream(lines):
    """按顺序合并 SSE 音频块。部分服务会在多个事件里重复同一句的时间戳。"""
    chunks = bytearray()
    stamps = {}
    stopped = False
    for line in lines:
        if not line.startswith(b'data:'):
            continue
        raw = line[5:].strip()
        if raw == b'[DONE]':
            break
        event = json.loads(raw)
        if event.get('code'):
            raise SystemExit(f"千问流式合成失败：{event['code']}")
        output = event.get('output') or {}
        data = (output.get('audio') or {}).get('data')
        if data:
            chunks.extend(base64.b64decode(data.split(',', 1)[-1], validate=True))
        sentence = output.get('sentence') or {}
        for item in sentence.get('words') or []:
            if not isinstance(item, dict):
                continue
            try:
                word = str(item['text'])
                start, end = float(item['begin_time']) / 1000, float(item['end_time']) / 1000
            except (KeyError, TypeError, ValueError):
                continue
            if word.strip() and 0 <= start < end and math.isfinite(end):
                stamps[sentence.get('index'), start, word] = [word, start, end]
        if output.get('finish_reason') == 'stop':
            stopped = True
            break
    if not stopped or not chunks:
        raise SystemExit('千问音频流没有完整结束，请稍后重试')
    return chunks, list(stamps.values())


def usable(words, caption, duration):
    if not words:
        return False
    previous = 0
    for word, start, end in words:
        if not (previous <= start < end <= duration + .25):
            return False
        previous = start
    # 去掉标点后按顺序匹配，避免一个字重复计数。句中允许有真实的停顿。
    def plain(text):
        return ''.join(c for c in text.casefold() if c.isalnum())
    expected = plain(caption)
    recognized = plain(''.join(w for w, _, _ in words))
    if not expected or not recognized or duration <= 0:
        return False
    match = difflib.SequenceMatcher(None, expected, recognized, autojunk=False)
    matched = sum(block.size for block in match.get_matching_blocks())
    if matched < .6 * max(len(expected), len(recognized)):
        return False
    if words[0][1] > duration * .25 or words[-1][2] < duration * .75:
        return False
    return all(a[2] <= b[1] + .05 and a[1] < b[1] and a[2] <= b[2]
               for a, b in zip(words, words[1:]))


def estimate(wav, caption):
    """最后手段：以 20ms 为单位，在有声区间分配字时刻，跳过句中静音。"""
    import numpy as np

    with wave.open(str(wav), 'rb') as f:
        if f.getnchannels() != 1 or f.getsampwidth() != 2:
            raise ValueError('估时需要单声道 16-bit PCM WAV')
        samples = np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype(float)
        rate = f.getframerate()
    step = max(1, rate // 50)
    rms = np.sqrt(np.mean(np.pad(samples, (0, -len(samples) % step)).reshape(-1, step) ** 2, axis=1))
    active = np.flatnonzero(rms >= max(1., np.percentile(rms, 90) * .06)) if rms.size else []
    if not len(active):
        raise ValueError(f'{wav} 没有可用人声，请检查配音')
    chars = [c for c in caption if not c.isspace()]
    weights = np.array([1. if c.isalnum() else .12 for c in chars])
    # 最后一帧可能只有几个采样点，不能把它当成完整的 20ms。
    lengths = np.minimum(step, len(samples) - active * step)
    ends = lengths.cumsum()
    starts = (weights.cumsum() - weights) / weights.sum() * ends[-1]
    slots = np.searchsorted(ends, starts, side='right')
    times = (active[slots] * step + starts - (ends - lengths)[slots]) / rate
    times = times.tolist()
    duration = len(samples) / rate
    return [[c, min(float(t), duration), min(float(end), duration)]
            for c, t, end in zip(chars, times, times[1:] + [duration])]

# -*- coding: utf-8 -*-
"""临时配音 + 时间线：script.json → voice/<id>.wav + timeline.json（画面全部挂在这份时间线的字上）

配音一律：切首尾静音、原速（不用 atempo 事后加速——切掉静音后再加速会很急促）。句间停顿只由 gap 决定。
默认用 edge-tts 出临时配音，它自带逐词时间，不用识别就能给每个字一个时刻。
也可以换千问 Token Plan 的 qwen-audio-3.0-tts-plus（龙安灵心音色）：script.json 顶层写 "tts": "qwen"（或 voice 写 longanlingxin 自动识别），
Key 放在项目根目录 .env 的 TOKEN_PLAN_API_KEY。龙安灵心优先用千问流式字级时间戳，缺失时使用 faster-whisper 或有声区间估时。
有正式配音（任何 TTS、克隆音色或真人录音，存成 voice/<id>.final.wav）时自动换上，并用 --asr 重新逐字对齐。

script.json 例：
{
  "tts": "qwen", "voice": "longanlingxin", "rate": "+0%", "pre": 0.3,
  "title": {"after": "s01", "len": 1.7},
  "lines": [
    {"id": "s01", "text": "今年，光是谷歌、微软、亚马逊、Meta 这四家……", "gap": 0.35},
    {"id": "s10b", "text": "难怪黄仁勋总爱说这句：", "gap": 0.5,
     "bite": {"pre": 0.15, "post": 0.4, "parts": [["footage/jensen.m4a", 101.60, 1.95, "买得越多，省得越多", 2.5]]}}
  ]
}
- tts：'edge'（默认）或 'qwen'（千问 Token Plan，模型 QWEN_TTS_MODEL，默认 qwen-audio-3.0-tts-plus；音色默认龙安灵心 longanlingxin）
- say：只给 TTS 读的写法（数字、英文怎么念），不改屏上的 text
- bite：这句之后插一段原声，parts = [源文件, 入点秒, 时长, 中文字幕, 增益dB]；源文件相对 script.json
- pre：开头先空多久再开口（开头快闪垫在下面）；title：哪句后面留片名的时间

  python temp_voice.py film/script.json            # 缺的句子补配音（edge 或 qwen），已有的不重做
  python temp_voice.py film/script.json --redo     # 全部重做临时配音
  python temp_voice.py film/script.json --asr      # 用 faster-whisper 给所有句子逐字对齐（换成正式配音后用）
"""
import asyncio, base64, difflib, hashlib, json, os, subprocess, sys, urllib.error, urllib.request
from pathlib import Path
from env_util import load_env
import voice_timing

load_env()

SP = Path(sys.argv[1]).resolve(); D = SP.parent
script_bytes = SP.read_bytes()
S = json.loads(script_bytes.decode('utf-8-sig'))
REDO, ASR = '--redo' in sys.argv, '--asr' in sys.argv
_voice0 = str(S.get('voice') or '')
PROVIDER = str(S.get('tts') or ('qwen' if _voice0.startswith(('longan', 'qwen')) else 'edge')).lower()
if PROVIDER not in ('edge', 'qwen'):
    sys.exit(f"script.json 的 tts 只能是 'edge' 或 'qwen'，现在是 {PROVIDER}")
QWEN_MODEL = os.environ.get('QWEN_TTS_MODEL', 'qwen-audio-3.0-tts-plus')
QWEN_BASE = os.environ.get('TOKEN_PLAN_BASE_URL', 'https://token-plan.cn-beijing.maas.aliyuncs.com').rstrip('/')
VOICE = _voice0.strip()
if PROVIDER == 'qwen':
    if not VOICE or VOICE.lower().endswith('neural'):
        VOICE = os.environ.get('QWEN_TTS_VOICE', '').strip() or 'longanlingxin'
        if VOICE.lower().endswith('neural'):
            sys.exit('QWEN_TTS_VOICE 不能使用 Edge 音色，请填写千问音色，例如 longanlingxin')
elif not VOICE or VOICE.startswith(('longan', 'qwen')):
    VOICE = 'zh-CN-YunxiNeural'
RATE = S.get('rate', '+0%')
(D / 'voice').mkdir(exist_ok=True)
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03"


def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)]))


def lead_silence(f):
    """切掉的开头静音有多长（逐字时间要减掉它）"""
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(f), '-af', 'silencedetect=n=-45dB:d=0.02', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    for ln in out.splitlines():
        if 'silence_end' in ln and 'silence_start: 0' in out.split('silence_end')[0][-60:]:
            return max(0.0, float(ln.split('silence_end:')[1].split('|')[0]) - .03)
    return 0.0


async def edge(text, mp3):
    import edge_tts
    words = []
    com = edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary')
    with open(mp3, 'wb') as fp:
        async for ch in com.stream():
            if ch['type'] == 'audio': fp.write(ch['data'])
            elif ch['type'] == 'WordBoundary': words.append([ch['text'], ch['offset'] / 1e7, (ch['offset'] + ch['duration']) / 1e7])
    return words


def qwen_rate():
    """edge 的 '+10%' → 千问 TTS 的 rate 倍数 1.1。"""
    try:
        v = RATE.strip()
        return max(0.5, min(2.0, 1 + float(v.rstrip('%')) / 100)) if v not in ('', '+0%', '0%') else None
    except ValueError:
        return None


def qwen_tts(text, dst):
    """合成 WAV，兼容流式和整段响应。支持时间戳时返回字级时间。"""
    key = os.environ.get('TOKEN_PLAN_API_KEY', '').strip()
    if not key:
        sys.exit('缺少 TOKEN_PLAN_API_KEY：在 wallstreet-explainer/.env 里写 TOKEN_PLAN_API_KEY=sk-sp-...（格式见 .env.example）')
    inp = {'text': text, 'voice': VOICE, 'format': 'wav', 'sample_rate': 48000}
    headers = {'Content-Type': 'application/json'}
    # 字级时间戳只在流式模式下提供。其他音色保留原来的一次性下载方式。
    default_stream = '1' if VOICE == 'longanlingxin' and QWEN_MODEL == 'qwen-audio-3.0-tts-plus' else '0'
    if os.getenv('QWEN_TTS_TIMESTAMPS', default_stream).strip() == '1':
        inp['word_timestamp_enabled'] = True
        headers['X-DashScope-SSE'] = 'enable'
    rate = qwen_rate()
    if rate:
        inp['rate'] = rate
    body = {'model': QWEN_MODEL, 'input': inp}
    req = urllib.request.Request(
        f'{QWEN_BASE}/api/v1/services/audio/tts/SpeechSynthesizer',
        data=json.dumps(body, ensure_ascii=False).encode('utf-8'), method='POST',
        headers=headers)
    req.add_unredirected_header('Authorization', f'Bearer {key}')
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            if 'text/event-stream' in getattr(r, 'headers', {}).get('Content-Type', '').lower():
                audio_bytes, words = voice_timing.read_stream(r)
                Path(dst).write_bytes(audio_bytes)
                return words
            res = json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', 'replace')[:800]
        sys.exit(f'千问 TTS 请求失败 HTTP {e.code}：{detail}\n检查 .env 里的 TOKEN_PLAN_API_KEY（sk-sp- 开头）和 QWEN_TTS_VOICE / QWEN_TTS_MODEL')
    except urllib.error.URLError as e:
        sys.exit(f'千问 TTS 连不上：{e.reason}')
    audio = ((res.get('output') or {}).get('audio') or {})
    if audio.get('url'):
        with urllib.request.urlopen(urllib.request.Request(audio['url'], headers={'User-Agent': 'wallstreet-explainer'}), timeout=180) as r:
            Path(dst).write_bytes(r.read())
        return
    data = audio.get('data') or audio.get('b64') or audio.get('base64')
    if data:
        Path(dst).write_bytes(base64.b64decode(data.split(',', 1)[-1]))
        return
    sys.exit(f'千问 TTS 返回里没有 output.audio.url：{json.dumps(res, ensure_ascii=False)[:600]}')


def char_times(caption, words):
    """把逐词时间对到屏上文字的每个字；对不上的字（标点、写法不同的数字）按前后插值"""
    seq = []
    for w, s, e in words:
        w = w.strip()
        for i, ch in enumerate(w): seq.append((ch, s + (e - s) * i / max(1, len(w))))
    a, b = list(caption), [c for c, _ in seq]; tm = [None] * len(a)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size): tm[blk.a + k] = seq[blk.b + k][1]
    known = [i for i, x in enumerate(tm) if x is not None]
    for i in range(len(tm)):
        if tm[i] is None:
            p = max([k for k in known if k < i], default=None); n = min([k for k in known if k > i], default=None)
            tm[i] = (0 if p is None and n is None else (tm[n] - .12 * (n - i)) if p is None else (tm[p] + .12 * (i - p)) if n is None
                     else tm[p] + (tm[n] - tm[p]) * (i - p) / (n - p))
    for i in range(1, len(tm)): tm[i] = max(tm[i], tm[i - 1])
    return [max(0.0, x) for x in tm]


whisper = None
def asr_words(wav):
    global whisper
    if whisper is None:
        from faster_whisper import WhisperModel
        M = os.environ.get('WHISPER_MODEL', 'large-v3')   # 可以写本机的模型文件夹：写名字要连网去核对，网不好会一直等
        try: whisper = WhisperModel(M, device='cuda', compute_type='float16')
        except Exception: whisper = WhisperModel(M, device='cpu', compute_type='int8')
    segs, _ = whisper.transcribe(str(wav), language='zh', word_timestamps=True)
    return [[w.word, float(w.start), float(w.end)] for s in segs for w in s.words]


def align_words(wav, caption, native=None):
    duration = dur(wav)
    if voice_timing.usable(native, caption, duration):
        return native, 'qwen'
    try:
        words = asr_words(wav)
        if voice_timing.usable(words, caption, duration):
            return words, 'whisper'
        reason = '识别结果缺失或时间不完整'
    except Exception as e:
        reason = type(e).__name__
    print(f'提示：{wav.name} 逐字对齐不可用（{reason}），按有声区间估时。请核对停顿，之后可用 --asr 重新对齐', file=sys.stderr)
    return voice_timing.estimate(wav, caption), 'estimated'


t = .15 + S.get('pre', 0.0); beats, inserts, title = [], [], None
meta_p = D / 'voice' / 'words.json'; meta = json.loads(meta_p.read_text('utf-8')) if meta_p.exists() else {}
for ln in S['lines']:
    lid, text = ln['id'], ln['text']; wav = D / 'voice' / f'{lid}.wav'; final = D / 'voice' / f'{lid}.final.wav'
    say = ln.get('say', text)
    src_key = f"{say}|qwen|{QWEN_MODEL}|{VOICE}|{RATE}|{final.exists()}" if PROVIDER == 'qwen' else f"{say}|{VOICE}|{RATE}|{final.exists()}"
    if final.is_file():
        src_key = 'final|' + hashlib.sha256(final.read_bytes()).hexdigest() + '|' + text
    if REDO or not wav.exists() or meta.get(lid, {}).get('key') != src_key:
        if final.exists():                       # 正式配音：只切静音，不变速
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(final), '-af', f'{TRIM},areverse,{TRIM},areverse', '-ar', '48000', '-ac', '1', str(wav)], check=True)
            words, timing = align_words(wav, text)
        elif PROVIDER == 'qwen':                 # 千问 Token Plan 临时配音
            raw = D / 'voice' / f'{lid}.qwen.wav'; native = qwen_tts(say, raw)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', f'{TRIM},areverse,{TRIM},areverse', '-ar', '48000', '-ac', '1', str(wav)], check=True)
            if native:
                lead = lead_silence(raw)
                native = [[w, max(0, a - lead), b - lead] for w, a, b in native if b > lead]
            words, timing = align_words(wav, text, native)
        else:                                    # 临时配音：edge-tts
            mp3 = D / 'voice' / f'{lid}.edge.mp3'; words = asyncio.run(edge(say, mp3))
            lead = lead_silence(mp3)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp3), '-af', f'{TRIM},areverse,{TRIM},areverse', '-ar', '48000', '-ac', '1', str(wav)], check=True)
            words = [[w, s - lead, e - lead] for w, s, e in words]
            timing = 'edge'
        meta[lid] = {'key': src_key, 'words': words, 'timing': timing}
    elif meta[lid].get('timing') == 'estimated' and meta[lid].get('caption') != text:
        # 同一发音可用不同字幕。估算的字时刻属于旧字幕，音频本身仍可复用。
        words, timing = align_words(wav, text) if ASR else (voice_timing.estimate(wav, text), 'estimated')
        meta[lid].update(words=words, timing=timing)
    elif ASR or meta[lid].get('timing') in ('qwen', 'whisper'):
        cached = meta[lid]
        valid = voice_timing.usable(cached.get('words'), text, dur(wav))
        if ASR or not valid:
            words, timing = align_words(wav, text)
            if not valid or timing != 'estimated' or cached.get('timing') not in ('edge', 'qwen', 'whisper'):
                cached.update(words=words, timing=timing)
    elif 'timing' not in meta[lid] and (PROVIDER == 'qwen' or final.exists()):
        # 旧版均分结果没有标记。只重新对齐已有音频，避免重复调用 TTS。
        old = meta[lid]['words']
        duration = dur(wav)
        uniform = [[c, duration*i/len(text), duration*(i+1)/len(text)]
                   for i, c in enumerate(text) if c.strip()]
        if old == uniform or not voice_timing.usable(old, text, duration):
            words, timing = align_words(wav, text)
            meta[lid].update(words=words, timing=timing)
        else:
            meta[lid]['timing'] = 'whisper'
    # Edge 的词边界也可能与显示字幕完全不同（例如中文读法与阿拉伯数字）。
    if meta[lid].get('timing', 'edge') == 'edge' and say != text and not voice_timing.usable(meta[lid]['words'], text, dur(wav)):
        meta[lid].update(words=voice_timing.estimate(wav, text), timing='estimated')
    meta[lid]['caption'] = text
    d = dur(wav); tm = char_times(text, meta[lid]['words'])
    beats.append({'id': lid, 'text': text, 'start': round(t, 4), 'end': round(t + d, 4), 'wav': f'voice/{lid}.wav',
                  'timing': meta[lid].get('timing', 'edge'),
                  'chars': [[c, round(t + min(d, x), 4)] for c, x in zip(text, tm)]})
    t += d + ln.get('gap', .35)
    if 'bite' in ln:                              # 这句后面插原声
        bt = ln['bite']; t += bt.get('pre', .15) - ln.get('gap', .35); t0 = t; parts = []
        for src, a, l, sub, g in bt['parts']:
            parts.append({'src': src, 'in': a, 'dur': l, 'gain_db': g, 'start': round(t, 4), 'end': round(t + l, 4), 'sub': sub}); t += l
        inserts.append({'id': f'bite_{lid}', 'after': lid, 'start': round(t0, 4), 'end': round(t, 4), 'parts': parts}); t += bt.get('post', .4)
    if S.get('title', {}).get('after') == lid:
        title = {'start': round(t, 4), 'end': round(t + S['title']['len'], 4)}; t += S['title']['len']
meta_p.write_text(json.dumps(meta, ensure_ascii=False, indent=1), 'utf-8')
tl = {'script_sha256': hashlib.sha256(script_bytes).hexdigest(), 'fps': 30, 'duration': round(t + .95, 4), 'pre': S.get('pre', 0.0), 'title': title, 'beats': beats, 'inserts': inserts}
(D / 'timeline.json').write_text(json.dumps(tl, ensure_ascii=False, indent=1), 'utf-8')
for b in beats: print(f"{b['id']:6s} {b['start']:7.2f}–{b['end']:6.2f}  {b['text'][:28]}")
for i in inserts: print(f"{i['id']:6s} {i['start']:7.2f}–{i['end']:6.2f}  原声 {len(i['parts'])} 段")
print('总长', tl['duration'], '秒；片名', title)

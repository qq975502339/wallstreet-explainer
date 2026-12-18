# -*- coding: utf-8 -*-
"""数字人：用户上传一张图片 + 配音 → 按她出镜的镜头逐段生成（默认 Vidu S3 离线 API，可选 AutoDL MiniMax） → 抽成 host 帧序列。

  python gen_host.py <片子目录> --image <正脸照.png> [--dry-run] [--orientation auto|horizontal|vertical]
                     [--provider vidu|minimax] [--auto-motion] [--resolution 720p|1080p|2K] [--prompt "..."] [--redo] [--offline]

流程：
  1. 写 script.json（顶层 "tts":"doubao"，默认火山 Agent Plan 配音），跑 python scripts/temp_voice.py <片>/script.json
     → voice/<id>.wav + timeline.json（每句的时间；这时片子还没有 timeline.host，混音会用这些 TTS wav）
  2. 写 film.js：她出镜的镜头照常写 scene:'host' / host:'pip'|'window' / v-host / 带 host 的组件
  3. node scripts/render.mjs --dir <片> --host-shots
     → <片>/out/host_shots.json（只列她出镜的镜头；每镜一段，不生成整条长视频）
  4. python scripts/gen_host.py <片> --image <图>
     每镜：从时间线切出配音 wav → Vidu S3 离线任务按音频时长生成（仅 MiniMax 要求 <15 秒）
     → 轮询下载 clip.mp4 → 按 timeline 的 fps 抽帧
     → 按全局帧号写进 assets/clips/host/NNNN.jpg（没出镜的时段用相邻帧顶住），更新 counts.json 和 meta.json。
     已生成的镜头会按图片/音频/提示词哈希复用；中途断了再跑会接着查上次的 task_id。

.env（项目根目录，见 .env.example）：
  VIDU_API_KEY=...              Vidu 离线生成，国内默认 https://api.vidu.cn
  VIDU_RESOLUTION=720p          云端可选 720p / 1080p / 2K。--offline 只复用已有视频，不提交任务。
  --vidu-local <Vidu-S3目录>     已安装官方开源版时，可用 CLI 读取逐镜表演提示词。

  --provider minimax 使用以下配置：
  AUTODL_BASE_URL=https://www.autodl.art
  AUTODL_API_KEY=...            AutoDL 令牌，原样放进请求头 Authorization（不加 Bearer）
  AUTODL_WORKFLOW=minimax_h3_zm_u24
  AUTODL_UPLOAD_URL=...         可选：素材上传 HTTP 接口（multipart，字段 file，返回 JSON 带 url）
  AUTODL_UPLOAD_CMD=...         可选：本地命令把 {path} 变成公网 URL；都不配时直接把图和音频转成 base64 data URI 提交
  AUTODL_IMAGE_URL=...          可选：图片已有公网 URL，就直接用
  AUTODL_SUBMIT_URL / AUTODL_RESULT_URL  可选：覆盖默认的提交 / 查询地址（RESULT 里可用 {task_id} {workflow}）
  AUTODL_RESOLUTION_H / AUTODL_RESOLUTION_V  可选：默认 768p横 / 768p竖

说明：横屏帧统一缩成 1920×1080（给 kit/host.js 用）；竖屏帧缩成 1080×1920，meta.json 告诉 kit/vert.js 源尺寸和脸的位置，
竖屏会按竖屏原片铺满画面区（不用再把 16:9 原片裁进竖屏）。
"""
import argparse
import base64
import hashlib
import io
import json
import math
import mimetypes
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from contextlib import nullcontext
from fractions import Fraction
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

import host_motion
import vidu_avatar as vidu
from env_util import load_env

load_env()

MINIMAX_MAX_SEG = 15.0
DEFAULT_PROMPT = (
    '参考图中的同一个人物面对镜头自然说话，口型与参考音频同步，表情自然，有轻微点头和手势，'
    '上半身出镜，机位固定，背景简洁干净，主体清晰，不要字幕、不要水印、不要文字。'
)
ALLOWED_RES = ('480p竖', '768p竖', '480p横', '768p横', '480p(1:1)', '768p(1:1)')
VIDEO_EXT = re.compile(r'\.(mp4|mov|webm|m4v)(\?|#|$)', re.I)


def ff_dur(path):
    return float(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)]))


class ShortVideo(RuntimeError):
    """视频可解码，但实际时长不足，重复查询同一任务无法补足。"""


def validate_video(path, duration):
    """容器可能有更长的音轨。按视频流时长和实际可解码帧数做双重检查。"""
    try:
        probe = subprocess.check_output([
            'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
            '-show_entries', 'stream=duration,avg_frame_rate,nb_read_frames', '-of', 'json', str(path)])
        stream = json.loads(probe)['streams'][0]
        fps = float(Fraction(stream['avg_frame_rate']))
        frames = int(stream['nb_read_frames'])
        seconds = float(stream['duration'])
        if fps <= 0 or frames <= 0 or not math.isfinite(seconds) or seconds <= 0:
            raise ValueError
    except (subprocess.CalledProcessError, KeyError, IndexError, ValueError, ZeroDivisionError) as exc:
        raise RuntimeError(f'{path.name} 缺少可用视频轨道或无法读取帧数') from exc
    if min(seconds, frames / fps) + min(.15, 1 / fps) + 1e-6 < duration:
        raise ShortVideo(f'视频轨道不足，实际 {seconds:.3f}s、{frames} 帧，预期 {duration:.3f}s')


def validate_result(path, duration, marker):
    try:
        validate_video(path, duration)
    except ShortVideo as exc:
        # 仅明确时长不足时结束这次任务。下载中断、无法探测等仍保留编号。
        marker.unlink(missing_ok=True)
        raise ShortVideo(f'{exc}。重跑原命令可单独重试此镜，重新提交可能计费') from None


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def link_or_copy(src, dst):
    dst = Path(dst)
    if dst.exists() or dst.is_symlink():
        dst.unlink()
    try:
        os.link(src, dst)
    except OSError:
        shutil.copyfile(src, dst)


def base_url():
    return os.environ.get('AUTODL_BASE_URL', 'https://www.autodl.art').rstrip('/')


def workflow_name():
    return os.environ.get('AUTODL_WORKFLOW', 'minimax_h3_zm_u24').strip() or 'minimax_h3_zm_u24'


def request_signature(value):
    """缓存只记地址摘要，避免把带签名的远程素材 URL 落盘。"""
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def request_json(url, body=None, timeout=120):
    data = None
    headers = {'User-Agent': 'wallstreet-explainer', 'Accept': 'application/json'}
    method = 'GET'
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode('utf-8')
        headers['Content-Type'] = 'application/json'
        method = 'POST'
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    key = os.environ.get('AUTODL_API_KEY', '').strip()
    if key:
        req.add_unredirected_header('Authorization', key)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            text = r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'AutoDL HTTP {e.code}：{e.reason}') from None
    except urllib.error.URLError as e:
        raise RuntimeError(f'AutoDL 连接失败：{e.reason}') from None
    try:
        return json.loads(text), text
    except json.JSONDecodeError:
        return None, text


def looks_like_url(text):
    text = text.strip()
    if text.startswith(('http://', 'https://')):
        return text
    try:
        obj = json.loads(text)
    except Exception:
        for line in reversed(text.splitlines()):
            line = line.strip()
            if line.startswith(('http://', 'https://')):
                return line
        return None

    def walk(v):
        if isinstance(v, str):
            if v.startswith(('http://', 'https://')):
                return v
        elif isinstance(v, dict):
            for key in ('url', 'link', 'file_url', 'public_url', 'download_url', 'src'):
                if key in v:
                    got = walk(v[key])
                    if got:
                        return got
            for x in v.values():
                got = walk(x)
                if got:
                    return got
        elif isinstance(v, list):
            for x in v:
                got = walk(x)
                if got:
                    return got
        return None

    url = walk(obj)
    if url and url.startswith('/'):
        url = base_url() + url
    return url


IMAGE_MIMES = ('image/jpeg', 'image/png', 'image/webp')
AUDIO_MIMES = ('audio/mpeg', 'audio/wav', 'audio/flac')


def data_uri(path, kind):
    """把本地图/音频转成服务支持的 data:<mime>;base64,...（网页输入框的「URL地址/base64文件」也是这个格式）。"""
    path = Path(path)
    # Windows 等平台的 mimetypes 可能把 .wav 识别为 audio/x-wav。
    ctype = {'.wav': 'audio/wav', '.mp3': 'audio/mpeg'}.get(path.suffix.lower())
    ctype = ctype or (mimetypes.guess_type(path.name)[0] or '').lower()
    allowed = IMAGE_MIMES if kind == 'image' else AUDIO_MIMES
    data = path.read_bytes()
    if ctype not in allowed:
        if kind == 'image':
            try:
                from PIL import Image
            except ImportError:
                raise SystemExit('图片不是 JPG/PNG/WebP，转 PNG 需要 Pillow：pip install Pillow')
            buf = io.BytesIO()
            Image.open(path).save(buf, format='PNG')
            data, ctype = buf.getvalue(), 'image/png'
        else:
            raise SystemExit(f'音频格式 {ctype or path.suffix} 不被支持：AutoDL 只收 MP3 / WAV / FLAC')
    if len(data) > 40 * 1024 * 1024:
        raise SystemExit(f'{path.name} 有 {len(data) / 1048576:.1f}MB，太大了：请压缩素材')
    return f'data:{ctype};base64,' + base64.b64encode(data).decode('ascii')


def media_value(path, kind, cache):
    """图片/音频入参：配了上传接口就用传回的 URL，否则默认 base64 data URI；图片可用 AUTODL_IMAGE_URL 直接覆盖。"""
    path = Path(path)
    if kind == 'image':
        override = os.environ.get('AUTODL_IMAGE_URL', '').strip()
        if override:
            return override
    if os.environ.get('AUTODL_UPLOAD_CMD', '').strip() or os.environ.get('AUTODL_UPLOAD_URL', '').strip():
        return upload_file(path, cache)
    return data_uri(path, kind)


def upload_file(path, cache):
    path = Path(path)
    digest = sha256(path)
    if digest in cache:
        return cache[digest]
    cmd = os.environ.get('AUTODL_UPLOAD_CMD', '').strip()
    endpoint = os.environ.get('AUTODL_UPLOAD_URL', '').strip()
    if cmd:
        quote = (lambda s: '"' + str(s).replace('"', '\\"') + '"') if os.name == 'nt' else shlex.quote
        full = cmd.replace('{path}', quote(path)) if '{path}' in cmd else f'{cmd} {quote(path)}'
        env = {k: v for k, v in os.environ.items()
               if k.upper() not in {'AUTODL_API_KEY', 'TOKEN_PLAN_API_KEY', 'ARK_AGENT_PLAN_API_KEY', 'VIDU_API_KEY'}}
        res = subprocess.run(full, shell=True, capture_output=True, text=True, encoding='utf-8',
                             errors='replace', timeout=900, env=env)
        if res.returncode != 0:
            raise SystemExit(f'素材上传命令失败（{res.returncode}）')
        url = looks_like_url(res.stdout)
    elif endpoint:
        boundary = '----wallstreet' + uuid.uuid4().hex
        ctype = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        body = bytearray()
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: {ctype}\r\n\r\n'.encode('utf-8')
        body += path.read_bytes()
        body += f'\r\n--{boundary}--\r\n'.encode('utf-8')
        headers = {'Content-Type': f'multipart/form-data; boundary={boundary}'}
        req = urllib.request.Request(endpoint, data=bytes(body), method='POST', headers=headers)
        upload_key = os.environ.get('AUTODL_UPLOAD_AUTHORIZATION', '').strip()
        if upload_key:
            req.add_unredirected_header('Authorization', upload_key)
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                url = looks_like_url(r.read().decode('utf-8', 'replace'))
        except urllib.error.HTTPError as e:
            raise SystemExit(f'素材上传失败 HTTP {e.code}：{e.reason}') from None
        except urllib.error.URLError as e:
            raise SystemExit(f'素材上传连不上：{e.reason}')
    else:
        raise SystemExit(
            '还没有配置素材上传：在工作目录 .env 里写 AUTODL_UPLOAD_URL（HTTP 上传接口）或 AUTODL_UPLOAD_CMD（本地上传命令），'
            '也可以先用 --dry-run 检查镜头和时长。配置说明见 .env.example')
    if not url:
        raise SystemExit(f'素材上传了但没拿到 URL（{path.name}）：检查上传接口返回 / 命令输出')
    cache[digest] = url
    return url


def find_task_id(obj):
    def walk(v):
        if isinstance(v, dict):
            for key in ('task_id', 'taskId', 'job_id', 'jobId', 'prompt_id'):
                if isinstance(v.get(key), (str, int)) and str(v[key]).strip():
                    return str(v[key])
            for key in ('data', 'result', 'output', 'task', 'result_data'):
                if key in v:
                    got = walk(v[key])
                    if got:
                        return got
            for key in ('id',):
                if isinstance(v.get(key), (str, int)) and str(v[key]).strip():
                    return str(v[key])
            for x in v.values():
                got = walk(x)
                if got:
                    return got
        elif isinstance(v, list):
            for x in v:
                got = walk(x)
                if got:
                    return got
        return None
    return walk(obj)


def find_statuses(obj):
    out = []

    def walk(v):
        if isinstance(v, dict):
            for key, val in v.items():
                if key.lower() in ('status', 'state', 'task_status', 'taskstatus') and isinstance(val, str):
                    out.append(val.strip().lower())
                walk(val)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk(obj)
    return out


def find_video_url(obj):
    urls = []

    def is_video_dict(d):
        return str(d.get('type', '')).lower() == 'video' or str(d.get('file_type', '')).lower() in ('mp4', 'mov', 'webm', 'm4v')

    def walk(v, key=''):
        if isinstance(v, str):
            if v.startswith(('http://', 'https://')) and (VIDEO_EXT.search(v) or 'video' in key.lower()):
                urls.append(v)
        elif isinstance(v, dict):
            u = v.get('url')
            if isinstance(u, str) and u.startswith(('http://', 'https://')) and (is_video_dict(v) or VIDEO_EXT.search(u)):
                urls.append(u)
            for k, val in v.items():
                walk(val, k)
        elif isinstance(v, list):
            for x in v:
                walk(x, key)

    walk(obj)
    return urls[0] if urls else None


FAIL_WORDS = ('fail', 'error', 'cancel', 'timeout', 'reject')
DONE_WORDS = ('success', 'succeed', 'complete', 'done', 'finish')


class TaskFailed(RuntimeError):
    """明确失败的任务不可续查。断网或等待超时仍保留任务。"""


def poll_result(out_dir, task_id, timeout, interval):
    wf = workflow_name()
    tpl = os.environ.get('AUTODL_RESULT_URL', '').strip()
    url = tpl.replace('{task_id}', task_id).replace('{workflow}', wf) if tpl else \
        f'{base_url()}/api/v1/comfyui/comfyui_workflow/result/{task_id}'
    deadline = time.time() + timeout
    last_status = None
    net_errors = 0
    while time.time() < deadline:
        try:
            res, text = request_json(url, timeout=60)
            net_errors = 0
        except Exception as e:
            net_errors += 1
            print(f'  查询失败（第 {net_errors} 次）：{e}')
            time.sleep(min(interval * 2, 30))
            continue
        if res is None:
            url_found = looks_like_url(text)
            if url_found and VIDEO_EXT.search(url_found):
                return url_found
        else:
            statuses = find_statuses(res)
            st = statuses[0] if statuses else None
            if st and st != last_status:
                print(f'  状态：{st}')
                last_status = st
            if st and any(w in st for w in FAIL_WORDS):
                raise TaskFailed(f'AutoDL 任务 {task_id} 已失败（{st}），修正后重跑可重新提交')
            video = find_video_url(res)
            if video:
                return video
            if st and any(w in st for w in DONE_WORDS):
                raise RuntimeError(f'任务 {task_id} 状态为 {st}，但未返回视频 URL')
        time.sleep(interval)
    raise RuntimeError(f'等待超时（{timeout:.0f} 秒）：task_id={task_id}，可以再跑一次接着查')


def download(url, dst, *, open_url=urllib.request.urlopen):
    req = urllib.request.Request(url, headers={'User-Agent': 'wallstreet-explainer'})
    with open_url(req, timeout=600) as r, open(dst, 'wb') as f:
        shutil.copyfileobj(r, f)


def build_voice_track(film, timeline, dst):
    beats = timeline.get('beats') or []
    if not beats:
        raise SystemExit('timeline.json 里没有 beats：先用 temp_voice.py 出配音和时间线')
    inputs, flt, labels = [], [], []
    for i, b in enumerate(beats):
        wav = film / b['wav']
        if not wav.exists():
            raise SystemExit(f'缺少配音文件 {wav}：先跑 python scripts/temp_voice.py "{film / "script.json"}"')
        inputs += ['-i', str(wav)]
        ms = int(round(float(b['start']) * 1000))
        flt.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}|{ms}[v{i}]')
        labels.append(f'[v{i}]')
    duration = float(timeline['duration'])
    flt.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0,apad=whole_dur={duration:.3f}[out]')
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', ';'.join(flt),
                    '-map', '[out]', '-ar', '48000', '-ac', '1', str(dst)], check=True)


def slice_audio(track, t0, dur, dst):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t0:.3f}', '-t', f'{dur:.3f}',
                    '-i', str(track), '-ar', '48000', '-ac', '1', str(dst)], check=True)


def extract_clip_frames(clip, frames_dir, fps, width, height):
    frames_dir.mkdir(parents=True, exist_ok=False)
    vf = f'fps={fps},scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(clip), '-vf', vf, '-q:v', '2',
                    str(frames_dir / '%04d.jpg')], check=True)
    frames = sorted(frames_dir.glob('*.jpg'), key=lambda frame: int(frame.stem))
    if not frames:
        raise SystemExit(f'从 {clip} 里没抽出画面：检查生成视频能不能用 ffprobe 打开')
    return frames


def detect_orientation(film):
    idx = film / 'index.html'
    if idx.exists():
        m = re.search(r'STAGE\s*=\s*\{\s*w\s*:\s*(\d+)\s*,\s*h\s*:\s*(\d+)', idx.read_text('utf-8', errors='replace'))
        if m:
            return 'vertical' if int(m.group(2)) > int(m.group(1)) else 'horizontal'
    return 'horizontal'


def vidu_clip(shot, out_dir, image, audio, meta, args):
    """单独保存 Vidu 的任务进度，提交成功后即使下载中断也不重复计费。"""
    clip = out_dir / 'clip.mp4'
    tmp = out_dir / 'clip.part.mp4'
    pending = out_dir / 'task.json'
    done = out_dir / 'meta.json'
    if not args.redo and clip.is_file() and done.is_file() and not pending.exists():
        if json.loads(done.read_text('utf-8'))['request'] == meta:
            validate_result(clip, shot['dur'], done)
            print(f"{shot['id']}：复用 Vidu 视频")
            return clip
    task_id = None
    if args.vidu_local:
        vidu.run_cli(args.vidu_local, args.vidu_variant, image, audio, meta['prompt'], shot['dur'], tmp)
    else:
        if pending.exists() and not args.redo:
            prev = json.loads(pending.read_text('utf-8'))
            if prev['request'] == meta:
                task_id = prev['task_id']
                print(f'  续查 Vidu 任务 {task_id}')
        if not task_id:
            task_id = vidu.submit(data_uri(image, 'image'), data_uri(audio, 'audio'), meta['resolution'], meta['actions'])
            print(f'  Vidu task_id={task_id}')
            draft = out_dir / 'task.tmp'
            draft.write_text(json.dumps({'task_id': task_id, 'request': meta}), 'utf-8')
            draft.replace(pending)
        try:
            url = vidu.poll(task_id, args.timeout, args.poll)
        except vidu.TaskFailed:
            pending.unlink(missing_ok=True)
            raise
        download(url, tmp, open_url=vidu.open_url)
    validate_result(tmp, shot['dur'], pending)
    done.unlink(missing_ok=True)
    tmp.replace(clip)
    done.write_text(json.dumps({'request': meta, 'task_id': task_id}, ensure_ascii=False, indent=1), 'utf-8')
    pending.unlink(missing_ok=True)
    return clip


def offline_source(shot, timeline_sha, audio_sources):
    # 声音按整条时间线合成。只校验本镜覆盖的配音，避免其他镜头换音时误报。
    return {'timeline_sha': timeline_sha, 't0': shot['t0'], 't1': shot['t1'],
            'voices': {name: digest for name, a, b, digest in audio_sources
                       if a < shot['t1'] and b > shot['t0']}}


def remember_source(clip, source):
    meta = clip.with_name('meta.json')
    record = json.loads(meta.read_text('utf-8'))
    if record.get('source') != source:
        record['source'] = source
        temp = meta.with_suffix('.tmp')
        temp.write_text(json.dumps(record, ensure_ascii=False, indent=1), 'utf-8')
        temp.replace(meta)


def offline_clip(clip, shot, request, film, voice_track):
    sid = shot['id']
    meta = clip.with_name('meta.json')
    if not meta.is_file():
        raise SystemExit(f'{sid}：缺少生成记录，无法确认离线视频对应的配音')
    record = json.loads(meta.read_text('utf-8'))
    if record.get('request') != request:
        raise SystemExit(f'{sid}：离线视频与当前形象图、配音或生成参数不匹配')
    current = shot.get('source')
    previous = record.get('source')
    if not current:
        raise SystemExit(f'{sid}：无法确认当前配音来源')
    if previous is None:
        # 旧版没有记录时间线摘要。仅在临时目录还原音轨，核实旧请求的切片哈希。
        if not voice_track.exists():
            timeline = json.loads((film / 'timeline.json').read_text('utf-8-sig'))
            build_voice_track(film, timeline, voice_track)
        check = voice_track.with_name('slice.wav')
        slice_audio(voice_track, shot['t0'], shot['dur'], check)
        if sha256(check) != request['audio_sha']:
            raise SystemExit(f'{sid}：旧版缓存的配音与当前时间线不匹配')
    else:
        if any(previous.get(k) != current[k] for k in ('timeline_sha', 't0', 't1')):
            raise SystemExit(f'{sid}：时间线或镜头位置已变更，不能复用旧视频')
        # 原始分句允许归档，此时仍需核对生成时保存的切片 audio.wav 和时间线。
        for name, digest in current['voices'].items():
            if digest is not None and previous.get('voices', {}).get(name) != digest:
                raise SystemExit(f'{sid}：配音 {name} 已更换，不能复用旧视频')
    validate_video(clip, shot['dur'])
    print(f'{sid}：离线校验通过，使用 {clip}')
    return clip


def process_shot(shot, *, film, host_root, voice_track, image_path, image_sha, resolution, orientation,
                 default_prompt, seed, args, upload_cache):
    sid = shot['id']
    out_dir = host_root / sid
    if not args.offline:
        out_dir.mkdir(parents=True, exist_ok=True)
    clip = out_dir / 'clip.mp4'
    audio = out_dir / 'audio.wav'
    if args.offline:
        if (out_dir / 'task.json').exists():
            raise SystemExit(f'{sid}：存在未完成的生成任务，不能离线复用旧视频')
        if not clip.is_file():
            raise SystemExit(f'--offline：缺少 {clip}')
        if not audio.is_file() and not (out_dir / 'meta.json').exists() and getattr(args, 'import_clips', False):
            validate_video(clip, shot['dur'])
            print(f'{sid}：使用手动导入的片段，无法核验其配音与形象来源')
            return clip
        if not audio.is_file():
            raise SystemExit(f'{sid}：缺少生成时的音频切片，无法核对离线视频。手工提供的视频请明确使用 --offline --import-clips')
    else:
        slice_audio(voice_track, shot['t0'], shot['dur'], audio)
    prompt = shot.get('prompt') or default_prompt
    if args.provider == 'vidu':
        meta = {'provider': vidu.MODEL, 'image_sha': image_sha, 'audio_sha': sha256(audio),
                'duration': shot['dur'], 'orientation': orientation, 'resolution': resolution}
        if args.vidu_local:
            meta.update(variant=args.vidu_variant, prompt=prompt)
        else:
            meta.update(endpoint=vidu.base_url(), actions=shot['actions'])
        if args.offline:
            return offline_clip(clip, shot, meta, film, voice_track)
        if args.vidu_local:
            padded = out_dir / 'padded.wav'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(audio), '-af', 'apad',
                            '-t', str(vidu.cli_duration(shot['dur'])), str(padded)], check=True)
            audio = padded
        else:
            if shot['dur'] < 1 and shot['actions']:
                padded = out_dir / 'padded.wav'
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(audio), '-af', 'apad',
                                '-t', '1', str(padded)], check=True)
                audio = padded
            # 长 WAV 转单声道 MP3，避免长镜头因 base64 请求过大而被截断。
            if audio.stat().st_size > 4 * 1024 * 1024:
                compact = out_dir / 'audio.mp3'
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(audio), '-b:a', '96k',
                                str(compact)], check=True)
                audio = compact
        try:
            return vidu_clip(shot, out_dir, image_path, audio, meta, args)
        except (RuntimeError, OSError, ValueError, subprocess.CalledProcessError) as e:
            raise SystemExit(f'{sid}：Vidu 生成失败：{vidu.safe_message(e)}') from None
    wf = workflow_name()
    submit_url = os.environ.get('AUTODL_SUBMIT_URL', '').strip() or \
        f'{base_url()}/api/v1/comfyui/comfyui_workflow/{wf}'
    result_url = os.environ.get('AUTODL_RESULT_URL', '').strip() or \
        f'{base_url()}/api/v1/comfyui/comfyui_workflow/result/{{task_id}}'
    remote_image = os.environ.get('AUTODL_IMAGE_URL', '').strip()
    req_meta = {
        'workflow': wf,
        'submit_sha': request_signature(submit_url),
        'result_sha': request_signature(result_url),
        'image_sha': request_signature(remote_image) if remote_image else image_sha,
        'image_source': 'url' if remote_image else 'file',
        'audio_sha': sha256(audio),
        'prompt': prompt,
        'resolution': resolution,
        'orientation': orientation,
        'duration': max(1, min(15, int(math.ceil(shot['dur'] - 1e-9)))),
        'seed': seed,
    }
    if args.offline:
        return offline_clip(clip, shot, req_meta, film, voice_track)
    meta_path = out_dir / 'meta.json'
    task_path = out_dir / 'task.json'
    if not args.redo and clip.exists() and meta_path.exists() and not task_path.exists():
        try:
            old = json.loads(meta_path.read_text('utf-8'))
        except Exception:
            old = {}
        if old.get('request') == req_meta:
            validate_result(clip, shot['dur'], meta_path)
            print(f'{sid}：参数没变，复用 {clip.name}')
            return clip
    task_id = None
    if not args.redo and task_path.exists():
        try:
            old = json.loads(task_path.read_text('utf-8'))
        except Exception:
            old = {}
        if old.get('request') == req_meta and old.get('task_id'):
            task_id = old['task_id']
            print(f'{sid}：接着查上次的任务 {task_id}')
    if not task_id:
        img_url = media_value(image_path, 'image', upload_cache)
        audio_url = media_value(audio, 'audio', upload_cache)
        body = {
            'prompt': prompt,
            'duration': req_meta['duration'],
            'resolution': resolution,
            'ref_image_0': img_url,
            'ref_audio_0': audio_url,
        }
        if seed is not None:
            body['seed'] = seed
        print(f'{sid}：{shot["t0"]:.2f}–{shot["t1"]:.2f} 秒（{shot["dur"]:.2f}s）→ duration={req_meta["duration"]} / {resolution}')
        try:
            res, text = request_json(submit_url, body, timeout=300)
        except Exception as e:
            raise SystemExit(f'{sid}：提交失败：{e}')
        task_id = find_task_id(res) if res is not None else None
        if not task_id:
            url_found = looks_like_url(text)
            if url_found and VIDEO_EXT.search(url_found):
                tmp = out_dir / 'clip.part.mp4'
                download(url_found, tmp)
                validate_video(tmp, shot['dur'])
                tmp.replace(clip)
                meta_path.write_text(json.dumps({'request': req_meta}, ensure_ascii=False, indent=1), 'utf-8')
                task_path.unlink(missing_ok=True)
                return clip
            raise SystemExit(f'{sid}：AutoDL 提交响应里没有 task_id，请检查工作流和账户状态')
        draft = out_dir / 'task.tmp'
        draft.write_text(json.dumps({'task_id': task_id, 'request': req_meta}, ensure_ascii=False, indent=1), 'utf-8')
        draft.replace(task_path)
        print(f'  task_id={task_id}')
    try:
        video_url = poll_result(out_dir, task_id, args.timeout, args.poll)
    except TaskFailed as e:
        task_path.unlink(missing_ok=True)
        raise SystemExit(f'{sid}：{e}') from None
    except Exception as e:
        raise SystemExit(f'{sid}：{e}')
    print('  视频好了，下载中…')
    tmp = out_dir / 'clip.part.mp4'
    try:
        download(video_url, tmp)
    except Exception as e:
        raise SystemExit(f'{sid}：下载视频失败：{e}')
    validate_result(tmp, shot['dur'], task_path)
    tmp.replace(clip)
    meta_path.write_text(json.dumps({'request': req_meta, 'task_id': task_id},
                                    ensure_ascii=False, indent=1), 'utf-8')
    if task_path.exists():
        task_path.unlink()
    return clip


def check_shot_inputs(film, raw, manual):
    inputs = raw.get('inputs') if isinstance(raw, dict) else None
    refresh = '请重新运行 render.mjs --dir <片目录> --host-shots'
    if inputs is None:
        # 显式 --shots 可以传用户手写的时间段，独立分段任务也可以没有 film.js。
        if not manual and any((film / name).exists() for name in ('film.js', 'script.json', 'index.html')):
            raise SystemExit(f'旧版出镜清单缺少输入校验信息，{refresh}')
        return
    if not isinstance(inputs, dict) or not {'timeline.json', 'film.js', 'script.json'} <= inputs.keys():
        raise SystemExit(f'出镜清单输入校验信息不完整，{refresh}')
    for name, expected in inputs.items():
        source = (film / name).resolve()
        if not source.is_relative_to(film):
            raise SystemExit('出镜清单引用了片目录以外的输入')
        actual = sha256(source) if source.is_file() else None
        if actual != expected:
            raise SystemExit(f'出镜清单已过期，{name} 已改动，{refresh}')


def frame_target(film, name):
    if (not re.fullmatch(r'[\w-]+(?:[ .][\w-]+)*', name) or
            re.fullmatch(r'(?i)(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?', name)):
        raise SystemExit('--name 只能是单个帧目录名，例如 host')
    dest = film / 'assets' / 'clips' / name
    if dest.is_symlink() or dest.resolve() != dest:
        raise SystemExit('帧目录不能通过链接指向其他位置')
    if dest.exists():
        meta = dest / 'meta.json'
        if not dest.is_dir() or any(f.is_symlink() or not f.is_file() or
                (f != meta and not re.fullmatch(r'\d{4,}\.jpg', f.name)) for f in dest.iterdir()):
            raise SystemExit(f'{dest} 含有其他素材，请另选 --name')
        if any(dest.iterdir()):
            info = json.loads(meta.read_text('utf-8')) if meta.is_file() else {}
            if not isinstance(info, dict) or not info.get('workflow') or not isinstance(info.get('shots'), list):
                raise SystemExit(f'{dest} 不是数字人生成目录，请另选 --name')
    return dest


def build_frames(stage, out_dir, clips, shots, fps, width, height, total, cx, face_y, orientation, workflow):
    out_dir.mkdir()
    placement = {}
    for s in shots:
        clip = clips[s['id']]
        frames_dir = stage / ('frames-' + s['id'])
        frames = extract_clip_frames(clip, frames_dir, fps, width, height)
        need = s['g1'] - s['g0'] + 1
        if len(frames) + 1 < need:
            raise SystemExit(f'{s["id"]} 抽帧不足，实际 {len(frames)} 帧，需要 {need} 帧，保留原有画面')
        if len(frames) < need:
            print(f'  提示：{s["id"]} 生成视频只抽到 {len(frames)} 帧，需要 {need} 帧，后面用最后一帧顶住')
        for k in range(need):
            g = s['g0'] + k
            placement[g] = frames[min(k, len(frames) - 1)]
    first_g = min(placement)
    last = placement[first_g]
    for g in range(1, total + 1):
        if g in placement:
            last = placement[g]
        link_or_copy(last, out_dir / f'{g:04d}.jpg')
    meta_out = {
        'w': width, 'h': height, 'cx': cx, 'faceY': face_y, 'orientation': orientation,
        'workflow': workflow, 'shots': [
            {'id': s['id'], 't0': round(s['t0'], 3), 't1': round(s['t1'], 3), 'host': s['host']} for s in shots],
    }
    (out_dir / 'meta.json').write_text(json.dumps(meta_out, ensure_ascii=False, indent=1), 'utf-8')


def publish_frames(film, name, ready, total):
    # 同盘重命名。留在临时目录外的备份只在画面和 counts 都发布成功后清理。
    dest = frame_target(film, name)
    counts_path = dest.parent / 'counts.json'
    counts = json.loads(counts_path.read_text('utf-8')) if counts_path.exists() else {}
    counts[name] = total
    draft = ready.parent / 'counts.json'
    draft.write_text(json.dumps(counts, ensure_ascii=False, indent=1), 'utf-8')
    backup = dest.with_name('.host-backup-' + uuid.uuid4().hex)
    if dest.exists():
        dest.rename(backup)
    try:
        ready.rename(dest)
        try:
            draft.replace(counts_path)
        except BaseException:
            dest.rename(ready)
            raise
    except BaseException:
        if backup.exists():
            backup.rename(dest)
        raise
    if backup.exists():
        shutil.rmtree(backup)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('film', type=Path)
    parser.add_argument('--image', type=Path, required=True, help='用户上传的正脸 / 半身照（JPG/PNG/WebP）')
    parser.add_argument('--shots', type=Path, default=None, help='默认读 <片>/out/host_shots.json')
    parser.add_argument('--name', default='host', help='host 帧目录名，默认 host')
    parser.add_argument('--orientation', choices=['auto', 'horizontal', 'vertical'], default='auto')
    parser.add_argument('--provider', choices=('vidu', 'minimax'), default='vidu')
    parser.add_argument('--vidu-local', type=Path, help='指定已安装的 Vidu-S3 仓库，改用官方开源 CLI')
    parser.add_argument('--vidu-variant', choices=('mini', 'pro'), help='仅开源版使用，默认 mini')
    parser.add_argument('--resolution')
    parser.add_argument('--prompt', help='默认动作描述，镜头 prompt 优先')
    parser.add_argument('--auto-motion', action='store_true', help='仅 Vidu 云端：关闭项目的表演编排，由平台自动生成动作')
    parser.add_argument('--seed', type=int, default=None)
    parser.add_argument('--fps', type=float, default=None)
    parser.add_argument('--cx', type=float, default=None, help='竖屏 meta：脸的中心 x（默认画面宽的一半）')
    parser.add_argument('--face-y', type=float, default=None, help='竖屏 meta：脸的中心 y（默认高 * 0.31）')
    parser.add_argument('--poll', type=float, default=5.0)
    parser.add_argument('--timeout', type=float, default=1800.0)
    parser.add_argument('--redo', action='store_true', help='强制重做清单内全部镜头，可能再次扣费。重试失败镜头请直接重跑原命令')
    parser.add_argument('--offline', action='store_true', help='只抽取已有视频帧，Vidu 云端缓存位于 host_gen/vidu-s3/<镜头>/clip.mp4')
    parser.add_argument('--import-clips', action='store_true', help='搭配 --offline，仅允许手工导入没有生成记录和音频切片的外部视频')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()

    if args.import_clips and not args.offline:
        parser.error('--import-clips 仅适用于 --offline')
    film = args.film.resolve()
    out_dir = frame_target(film, args.name)
    timeline_path = film / 'timeline.json'
    if not timeline_path.exists():
        raise SystemExit(f'找不到 {timeline_path}：先在片目录里建 timeline.json（temp_voice.py 或 timeline_stub.mjs）')
    timeline_bytes = timeline_path.read_bytes()
    timeline = json.loads(timeline_bytes.decode('utf-8-sig'))
    if timeline.get('script_sha256'):
        script = film / 'script.json'
        if not script.is_file() or sha256(script) != timeline['script_sha256']:
            raise SystemExit('文案与配音时间线不一致，请先重跑 temp_voice.py，再导出 --host-shots')
    fps = args.fps or timeline.get('fps') or 30
    if not math.isfinite(fps) or fps <= 0:
        parser.error('fps 必须为正数')
    duration = float(timeline.get('duration') or 0)
    if duration <= 0:
        raise SystemExit('timeline.json 的 duration 不对')
    orientation = detect_orientation(film) if args.orientation == 'auto' else args.orientation
    if args.auto_motion and (args.provider != 'vidu' or args.vidu_local):
        parser.error('--auto-motion 仅适用于云端 Vidu')
    if args.vidu_variant and not args.vidu_local:
        parser.error('--vidu-variant 仅适用于 --vidu-local')
    if args.provider == 'minimax':
        if args.vidu_local:
            parser.error('--vidu-local 与 --provider minimax 不能同时指定')
        args.prompt = args.prompt or DEFAULT_PROMPT
        resolution = args.resolution or (
            os.environ.get('AUTODL_RESOLUTION_V' if orientation == 'vertical' else 'AUTODL_RESOLUTION_H') or
            ('768p竖' if orientation == 'vertical' else '768p横'))
        if resolution not in ALLOWED_RES:
            parser.error(f'MiniMax 分辨率可选 {"/".join(ALLOWED_RES)}')
        workflow = workflow_name()
    else:
        if args.seed is not None:
            parser.error('--seed 仅适用于 MiniMax')
        if args.vidu_local:
            args.vidu_variant = args.vidu_variant or 'mini'
            if args.resolution:
                parser.error('开源版由官方 CLI 决定分辨率')
            resolution = 'auto'
            workflow = f'{vidu.MODEL}-local-{args.vidu_variant}'
        else:
            resolution = args.resolution or os.environ.get('VIDU_RESOLUTION') or '720p'
            if resolution not in vidu.RESOLUTIONS:
                parser.error(f'Vidu 分辨率可选 {"/".join(vidu.RESOLUTIONS)}')
            workflow = vidu.MODEL
    image = args.image.resolve()
    if not image.exists():
        raise SystemExit(f'找不到上传的图片：{image}')
    shots_path = args.shots or (film / 'out' / 'host_shots.json')
    if not shots_path.exists():
        raise SystemExit(f'找不到 {shots_path}：先跑 node scripts/render.mjs --dir "{film}" --host-shots')
    raw = json.loads(shots_path.read_text('utf-8-sig'))
    check_shot_inputs(film, raw, args.shots is not None)
    raw_shots = raw.get('shots') if isinstance(raw, dict) else raw
    if not raw_shots:
        print('host_shots.json 里没有她出镜的镜头：不用生成数字人')
        return
    shots = []
    ids = set()
    for i, s in enumerate(raw_shots):
        sid = str(s.get('id') or f'shot{i + 1:02d}')
        sid = re.sub(r'[^\w.-]+', '_', sid)
        if sid in ('.', '..') or sid.casefold() in ids:
            raise SystemExit(f'镜头 ID 非法或重复：{sid}')
        ids.add(sid.casefold())
        t0 = max(0.0, float(s.get('t0', s.get('start', 0))))
        t1 = min(duration, float(s.get('t1', s.get('end', 0))))
        if t1 <= t0:
            raise SystemExit(f'镜头 {sid} 的时间不对：{t0:.2f}–{t1:.2f}')
        dur = t1 - t0
        prompt = s.get('prompt') if s.get('prompt') is not None else args.prompt
        if not args.offline:
            if args.vidu_local:
                try:
                    vidu.cli_prompt(prompt, dur)
                except ValueError as e:
                    raise SystemExit(f'{sid}：{e}')
            elif args.auto_motion and prompt is not None:
                raise SystemExit(f'{sid}：--auto-motion 与指定 prompt 不能同时使用')
            elif args.provider == 'minimax' and not isinstance(prompt, str):
                raise SystemExit(f'{sid}：MiniMax 只接受文本提示词')
        if not args.offline and args.provider == 'minimax' and dur >= MINIMAX_MAX_SEG - 1e-6:
            raise SystemExit(
                f'镜头 {sid}（{t0:.2f}–{t1:.2f} 秒）长 {dur:.2f} 秒：每段必须 <15 秒。'
                f'把这镜拆成两镜（在 film.js 中间加一个 until，把镜头分开）再跑 render.mjs --host-shots')
        shots.append({'id': sid, 'scene': s.get('scene', ''), 't0': t0, 't1': t1, 'dur': dur,
                      'host': s.get('host', ''), 'prompt': prompt, 'says': s.get('says') or ''})
    shots.sort(key=lambda x: x['t0'])
    for a, b in zip(shots, shots[1:]):
        if b['t0'] < a['t1'] - 1e-3:
            raise SystemExit(f'出镜镜头重叠了：{a["id"]} 到 {a["t1"]:.2f} 秒，{b["id"]} 从 {b["t0"]:.2f} 秒开始')
    for index, s in enumerate(shots):
        if args.provider == 'vidu' and not args.vidu_local:
            try:
                s['actions'] = [] if args.auto_motion else host_motion.plan(
                    s, timeline.get('beats') or [], index, s['prompt'])
            except ValueError as e:
                raise SystemExit(f"{s['id']}：{e}") from None
        s['g0'] = max(1, int(math.ceil(s['t0'] * fps - 1e-9)) + 1)
        s['g1'] = max(s['g0'], int(math.ceil(s['t1'] * fps - 1e-9)))
    total = int(math.ceil(duration * fps))
    width, height = (1080, 1920) if orientation == 'vertical' else (1920, 1080)
    cx = args.cx if args.cx is not None else width / 2
    face_y = args.face_y if args.face_y is not None else round(height * 0.31)

    print(f'片子：{film}  数字人：{workflow}')
    print(f'方向：{orientation}（{width}×{height}） 分辨率档：{resolution}  fps：{fps}  总帧数：{total}')
    print(f'她出镜的镜头：{len(shots)} 个（逐镜生成，不生成整条视频）')
    if args.provider == 'vidu' and not args.vidu_local:
        print('动作：平台自动生成' if args.auto_motion else '动作：按镜头提交表演时间轴（--dry-run 预览）')
    for s in shots:
        print(f'  {s["id"]:<8} {s["t0"]:6.2f}–{s["t1"]:6.2f}  {s["dur"]:5.2f}s  {str(s["host"]):<8} {s["says"][:26]}')
        if args.dry_run:
            for action in s.get('actions', []):
                a, b = action['time_range']
                print(f"    {a}–{b}s  {action['text']}")
    if args.dry_run:
        missing = [b.get('wav') or b.get('id', '?') for b in timeline.get('beats', [])
                   if not b.get('wav') or not (film / b['wav']).is_file()]
        if missing:
            print(f'提示：缺 {len(missing)} 个配音文件（先跑 temp_voice.py）：{missing[:3]}')
        if not args.offline:
            print('（--dry-run：没有上传、没有调接口、没有写帧）')
            return

    host_root = film / 'host_gen'
    if args.provider == 'vidu':
        host_root /= workflow
        if not args.offline:
            if args.vidu_local:
                if not (args.vidu_local / 'scripts/run_avatar.sh').is_file():
                    parser.error('--vidu-local 需指向含 scripts/run_avatar.sh 的 Vidu-S3 目录')
            else:
                vidu.api_key()
                vidu.base_url()
    timeline_sha = hashlib.sha256(timeline_bytes).hexdigest()
    audio_sources = []
    for beat in timeline.get('beats', []):
        name = beat.get('wav')
        if name:
            wav = film / name
            audio_sources.append((name, beat['start'], beat['end'], sha256(wav) if wav.is_file() else None))
    voice_track = host_root / 'voice_track.wav'
    if not args.offline:
        host_root.mkdir(parents=True, exist_ok=True)
        print('合成配音轨…')
        build_voice_track(film, timeline, voice_track)
    image_sha = sha256(image)
    upload_cache = {}
    clips = {}
    with tempfile.TemporaryDirectory() if args.offline else nullcontext() as temp_audio:
        if args.offline:
            voice_track = Path(temp_audio) / 'offline.wav'
        for s in shots:
            s['source'] = offline_source(s, timeline_sha, audio_sources)
            clips[s['id']] = process_shot(
                s, film=film, host_root=host_root, voice_track=voice_track, image_path=image,
                image_sha=image_sha, resolution=resolution, orientation=orientation,
                default_prompt=args.prompt, seed=args.seed, args=args, upload_cache=upload_cache)
            if not args.offline:
                remember_source(clips[s['id']], s['source'])

    if args.dry_run:
        print('离线检查完成，没有上传、没有调接口、没有写帧')
        return
    out_dir.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out_dir.parent, prefix='.host-stage-') as temp:
        stage = Path(temp)
        ready = stage / 'ready'
        build_frames(stage, ready, clips, shots, fps, width, height, total, cx, face_y, orientation, workflow)
        publish_frames(film, args.name, ready, total)
    cut_box = film / 'assets' / 'cut' / args.name / 'box.json'
    if cut_box.exists():
        print('提示：已有 assets/cut/host/box.json（旧抠像），kit/vert.js 会优先用它记录的尺寸；尺寸不一致就删掉旧的 box.json 再重跑')
    print(f'写好 {total} 帧 → {out_dir}；counts.json["{args.name}"] = {total}')
    print('下一步：node scripts/render.mjs --dir <片> --check / --sheet / --video；声音仍用 temp_voice 的配音（mix.py）')


if __name__ == '__main__':
    main()

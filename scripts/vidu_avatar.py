"""Vidu S3 Avatar 离线任务。云端 API 和开源 CLI 的输入协议独立。"""
import json
import math
import os
import re
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

from env_util import external_env

MODEL = 'vidu-s3'
RESOLUTIONS = ('720p', '1080p', '2K')


def base_url():
    url = os.getenv('VIDU_BASE_URL', '').strip().rstrip('/') or 'https://api.vidu.cn'
    if url not in ('https://api.vidu.cn', 'https://api.vidu.com'):
        raise SystemExit('VIDU_BASE_URL 请使用 https://api.vidu.cn 或 https://api.vidu.com')
    return url


def api_key():
    key = os.getenv('VIDU_API_KEY', '').strip()
    if not key:
        raise SystemExit('请在项目根目录 .env 配置 VIDU_API_KEY')
    return key


def open_url(req, timeout):
    if os.getenv('VIDU_DIRECT', '').strip() == '1':
        return urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=timeout)
    return urllib.request.urlopen(req, timeout=timeout)


def request(path, body=None):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    req = urllib.request.Request(base_url() + path, data=data, headers={
        'Content-Type': 'application/json', 'Accept': 'application/json',
        'User-Agent': 'wallstreet-explainer'})
    req.add_unredirected_header('Authorization', 'Token ' + api_key())
    try:
        with open_url(req, timeout=300 if data else 60) as response:
            result = json.load(response)
    except urllib.error.HTTPError as exc:
        if data is None and (exc.code == 429 or exc.code >= 500):
            raise
        # 不回显服务端可能返回的鉴权信息、图片或音频。
        try:
            error = json.load(exc)
            reason = str(error.get('reason', '')) + ' ' + str(error.get('message', ''))
        except (ValueError, AttributeError):
            reason = ''
        raise RuntimeError(f'Vidu HTTP {exc.code} {safe_message(reason)}') from None
    if not isinstance(result, dict):
        raise RuntimeError('Vidu 返回的任务信息格式不正确')
    if result.get('model') not in (None, MODEL):
        raise RuntimeError('Vidu 返回的模型与 vidu-s3 不符，请检查任务')
    return result


def safe_message(value):
    return re.sub(r'vda_\S+|data:\S+|https?://\S+', '[已隐藏]', str(value))[:300]


def submit(image, audio, resolution, actions):
    body = {'model': MODEL, 'image': image, 'audio': audio, 'resolution': resolution}
    if actions:
        # 同一离线端点要求 timeline 是序列化的字符串，不接受 JSON 对象或小数秒。
        body['timeline'] = json.dumps({'actions': actions}, ensure_ascii=False)
    res = request('/ent/s_avatar/offline', body)
    task_id = str(res.get('task_id') or '')
    if res.get('state') != 'created' or not re.fullmatch(r'[a-zA-Z0-9_-]+', task_id):
        raise RuntimeError('Vidu 未确认受理任务：' + safe_message(res.get('err_msg') or res.get('reason')))
    return task_id


class TaskFailed(RuntimeError):
    """平台已明确终止任务，原任务编号不能再续查。"""


def poll(task_id, timeout, interval):
    deadline = time.monotonic() + timeout
    delay = max(2, min(interval, 30))
    last = None
    while time.monotonic() < deadline:
        try:
            result = request(f'/ent/v2/tasks/{task_id}/creations')
        except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
            print(f'  Vidu 查询暂时失败（{getattr(exc, "code", type(exc).__name__)}），稍后重试')
        else:
            state = result.get('state')
            if state != last:
                print(f'  Vidu 状态：{state}')
                last = state
            if state == 'success':
                for item in result.get('creations') or []:
                    url = item.get('url') or item.get('watermarked_url')
                    if isinstance(url, str) and url.startswith('https://'):
                        return url
                raise RuntimeError('Vidu 任务已完成，但没有可下载的视频地址')
            if state == 'failed':
                msg = safe_message(f"{result.get('err_code', '')} {result.get('err_msg', '')}")
                raise TaskFailed(f'Vidu 任务失败：{msg}。处理后重跑原命令即可重试失败镜头')
            if state not in ('created', 'queueing', 'processing'):
                raise RuntimeError('Vidu 返回未知任务状态，已保留任务编号')
        time.sleep(min(delay, max(0, deadline - time.monotonic())))
        delay = min(30, delay * 1.5)
    raise RuntimeError(f'等待 Vidu 超时，task_id={task_id}，原命令重跑会续查')


def cli_duration(duration):
    # 官方 CLI 接受 1 秒起、步长 0.5 秒。补的尾部不会进入全局画面。
    return max(1.0, math.ceil(duration * 2 - 1e-8) / 2)


def cli_prompt(prompt, duration):
    if isinstance(prompt, str) and prompt.strip():
        return prompt
    if not isinstance(prompt, list) or not prompt:
        raise ValueError('开源版需要英文 prompt 或 [{time_range:[起,止],prompt:"..."}]，时间从本镜 0 秒起')
    end = 0
    for entry in prompt:
        span = entry.get('time_range') if isinstance(entry, dict) else None
        if not (isinstance(span, list) and len(span) == 2
                and all(type(t) in (int, float) and math.isfinite(t) for t in span)
                and span[0] == end and span[1] > end
                and isinstance(entry.get('prompt'), str) and entry['prompt'].strip()):
            raise ValueError('表演时间轴必须从 0 开始、连续有序且每段有 prompt')
        end = span[1]
    if abs(end - cli_duration(duration)) > 1e-6:
        raise ValueError(f'表演时间轴需覆盖补齐后的 {cli_duration(duration)} 秒')
    return prompt


def run_cli(root: Path, variant, image, audio, prompt, duration, output):
    prompt_file = output.with_name('prompt.json' if isinstance(prompt, list) else 'prompt.txt')
    text = prompt if isinstance(prompt, str) else json.dumps(prompt, ensure_ascii=False, indent=2)
    prompt_file.write_text(text, 'utf-8')
    subprocess.run(['bash', 'scripts/run_avatar.sh', '--variant', variant,
                    '--image', str(image), '--audio', str(audio), '--prompt-file', str(prompt_file),
                    '--duration', str(cli_duration(duration)), '--output', str(output)],
                   cwd=root, check=True, env=external_env())

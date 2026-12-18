# -*- coding: utf-8 -*-
"""读取项目根目录的 .env（KEY=VALUE，一行一个）。环境变量里已有的值优先，不会被 .env 覆盖。

  from env_util import load_env
  load_env()
"""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def parse_env(path):
    values = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding='utf-8-sig').splitlines():
        line = raw.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        if line.startswith('export '):
            line = line[7:].strip()
        key, value = line.split('=', 1)
        key, value = key.strip(), value.strip()
        if not key:
            continue
        if len(value) >= 2 and value[0] == value[-1] and value[0] in '"\'':
            value = value[1:-1]
        else:
            value = value.split(' #', 1)[0].rstrip()
        values[key] = value
    return values


def load_env(path=None):
    """把项目根目录 .env 里的变量放进 os.environ（已存在的同名环境变量优先）。返回读到的字典。"""
    path = Path(path) if path else ROOT / '.env'
    values = parse_env(path)
    for key, value in values.items():
        # 两个按量密钥由 volc_media 单独读取，避免 .env 覆盖专用文件或传给子进程。
        if key.upper() not in ('ARK_API_KEY', 'VOLC_SPEECH_API_KEY'):
            os.environ.setdefault(key, value)
    return values


def external_env():
    """第三方上传命令和生图 CLI 不需要项目的服务密钥。"""
    private = {'AUTODL_API_KEY', 'TOKEN_PLAN_API_KEY', 'ARK_AGENT_PLAN_API_KEY',
               'ARK_API_KEY', 'VOLC_SPEECH_API_KEY', 'VIDU_API_KEY', 'AUTODL_UPLOAD_AUTHORIZATION'}
    return {k: v for k, v in os.environ.items() if k.upper() not in private}

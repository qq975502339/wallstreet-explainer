# -*- coding: utf-8 -*-
"""本机工具路径：优先查找项目内置 bin/yt-dlp/，其次读 scripts/local.json 的 yt_dlp / ffmpeg / ffprobe，最后回落 PATH。
yt-dlp 指到目录时取目录里的 yt-dlp.exe：它的便携配置（yt-dlp.conf）和 cookies 放在 exe 同目录会自动生效。
local.json 只放本机配置，不进仓库。"""
import json, os
from pathlib import Path

_HERE = Path(__file__).resolve().parent
_ROOT = _HERE.parent
_L = {}
try:
    _L = json.loads((_HERE / 'local.json').read_text(encoding='utf-8-sig'))
except Exception:
    pass

_KEY = {'yt-dlp': 'yt_dlp', 'ffmpeg': 'ffmpeg', 'ffprobe': 'ffprobe'}


def _bundled(name):
    exe_name = name + ('.exe' if os.name == 'nt' else '')
    candidates = [
        _ROOT / 'bin' / name / exe_name,
        _ROOT / 'bin' / exe_name,
    ]
    for c in candidates:
        if c.is_file():
            return str(c)
    return None


def bin(name):
    # 1. 项目内置便携工具（打包迁移开箱即用）
    local_bin = _bundled(name)
    if local_bin:
        return local_bin
    # 2. scripts/local.json 配置
    v = _L.get(_KEY.get(name, name))
    if not v:
        return name
    p = Path(v)
    if not p.is_absolute():
        p = (_ROOT / p).resolve()
    if p.is_dir():
        exe = p / (name + ('.exe' if os.name == 'nt' else ''))
        return str(exe) if exe.exists() else name
    return str(p)

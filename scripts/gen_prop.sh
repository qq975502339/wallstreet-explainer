#!/usr/bin/env bash
# 兼容旧调用。Windows 可直接运行 python scripts/gen_prop.py。
set -eu
exec "${PYTHON:-python}" "$(dirname "$0")/gen_prop.py" "$@"

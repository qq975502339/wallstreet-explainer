# -*- coding: utf-8 -*-
"""验收 B站/YouTube 下载路由规则：bin/ 下有 yt-dlp 必走 yt-dlp，缺失时才走 TikHub API 且仅限 B站/YouTube。"""
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import teardown_skeleton as ts
import tikhub_download as td


def test_platform_detection_only_bilibili_and_youtube():
    assert td.detect_platform("https://www.bilibili.com/video/BV1xx411c7mD/") == "bilibili"
    assert td.detect_platform("https://b23.tv/abc123") == "bilibili"
    assert td.detect_platform("https://www.youtube.com/watch?v=dQw4w9WgXcQ") == "youtube"
    assert td.detect_platform("https://youtu.be/dQw4w9WgXcQ") == "youtube"
    assert td.detect_platform("https://www.youtube.com/shorts/dQw4w9WgXcQ") == "youtube"
    # 明确不处理 B站 / YouTube 以外站点
    assert td.detect_platform("https://www.douyin.com/video/123456") is None
    assert td.detect_platform("https://www.xiaohongshu.com/explore/abc") is None


def test_extract_ids():
    assert td.extract_bvid("https://www.bilibili.com/video/BV1xx411c7mD?p=2") == "BV1xx411c7mD"
    assert td.extract_youtube_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s") == "dQw4w9WgXcQ"
    assert td.extract_youtube_id("https://youtu.be/dQw4w9WgXcQ") == "dQw4w9WgXcQ"
    assert td.extract_youtube_id("https://www.youtube.com/shorts/dQw4w9WgXcQ") == "dQw4w9WgXcQ"


def test_has_bundled_ytdlp_checks_bin_dir(tmp_path):
    assert td.has_bundled_ytdlp(tmp_path) is False
    exe = tmp_path / "bin" / "yt-dlp" / ("yt-dlp.exe" if sys.platform == "win32" else "yt-dlp")
    exe.parent.mkdir(parents=True, exist_ok=True)
    exe.write_bytes(b"stub")
    assert td.has_bundled_ytdlp(tmp_path) is True


def test_download_video_uses_tikhub_only_when_bin_ytdlp_missing(tmp_path):
    fake_mp4 = tmp_path / "ref_ok.mp4"
    fake_mp4.write_bytes(b"\x00" * 2048)

    # 1. bin/ 无 yt-dlp + B站链接 -> 触发 TikHub API
    with patch.object(td, "has_bundled_ytdlp", return_value=False), \
         patch.object(td, "download_via_tikhub", return_value=fake_mp4) as mock_api:
        res = ts.download_video("https://www.bilibili.com/video/BV1xx411c7mD", tmp_path)
        assert res == fake_mp4
        mock_api.assert_called_once()

    # 2. bin/ 无 yt-dlp + 非 B站/YouTube 链接 -> 拒绝走 API
    with patch.object(td, "has_bundled_ytdlp", return_value=False):
        with pytest.raises(RuntimeError, match="仅支持 B站 与 YouTube"):
            ts.download_video("https://www.douyin.com/video/700000000", tmp_path)

    # 3. bin/ 有 yt-dlp -> 严格走 yt-dlp，绝不调用 TikHub API
    class _FakeRes:
        returncode = 0
        stderr = ""

    def _fake_run(cmd, **kw):
        (tmp_path / "ref_local.mp4").write_bytes(b"\x00" * 2048)
        return _FakeRes()

    with patch.object(td, "has_bundled_ytdlp", return_value=True), \
         patch.object(td, "download_via_tikhub") as mock_api, \
         patch("subprocess.run", side_effect=_fake_run):
        res = ts.download_video("https://www.youtube.com/watch?v=dQw4w9WgXcQ", tmp_path)
        assert res.name == "ref_local.mp4"
        mock_api.assert_not_called()

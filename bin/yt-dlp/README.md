# Portable yt-dlp Directory (`bin/yt-dlp/`)

本项目优先自动查找此目录下的 `yt-dlp.exe`（Windows）或 `yt-dlp`（macOS/Linux），无需依赖桌面绝对路径，方便整包迁移或打包分发。

- `yt-dlp.exe`：便携可执行文件（已被 `.gitignore` 忽略，不占用 Git 仓库体积；本地打包时随目录一并带上即可）。
- `yt-dlp.conf`：便携默认配置（纯 ASCII，避免 Windows GBK 编码问题）。
- `www.bilibili.com_cookies.txt` / `www.youtube.com_cookies.txt`：个人站点登录 Cookie（**严格被 `.gitignore` 忽略，绝不上传远程仓库**；工具会按下载域名自动匹配对应文件）。

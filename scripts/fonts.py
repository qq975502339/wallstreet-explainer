#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""免费商用字体库管理器（scripts/fonts.py）：查目录、一键下载安装、自动配通 local.json fonts_dir、生成对比样张。

用法：
  python scripts/fonts.py list                     # 查看所有免费商用字体与搭配包（✓ 表示已安装）
  python scripts/fonts.py install wallstreet       # 一键下载华尔街默认核心 4 字体并自动写好 local.json
  python scripts/fonts.py install xiaolin-talk     # 安装其他搭配包（或单个字体编号 / all）
  python scripts/fonts.py preview --out out/fonts.jpg   # 生成已装字体/字体包的对比样张 JPG
  python scripts/fonts.py use ziqi-wide            # 切换当前激活字体包并输出 kit/fonts/active.css
  python scripts/fonts.py status                   # 查看当前配置与缺失情况
"""
import argparse
import json
import os
import shutil
import sys
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional

for _s in (sys.stdout, sys.stderr):
    getattr(_s, "reconfigure", lambda **k: None)(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]
LIB_PATH = ROOT / "kit" / "fonts" / "library.json"
ACTIVE_JSON = ROOT / "kit" / "fonts" / "active.json"
ACTIVE_CSS = ROOT / "kit" / "fonts" / "active.css"
LOCAL_JSON = ROOT / "scripts" / "local.json"
ROLES = ("sub", "title", "accent", "num")


def load_lib() -> dict:
    return json.loads(LIB_PATH.read_text(encoding="utf-8"))


def get_fonts_dir(create: bool = False) -> Path:
    if LOCAL_JSON.exists():
        try:
            j = json.loads(LOCAL_JSON.read_text(encoding="utf-8-sig"))
            fd = j.get("fonts_dir")
            if fd:
                p = Path(fd)
                if create:
                    p.mkdir(parents=True, exist_ok=True)
                return p
        except Exception:
            pass
    default_dir = ROOT / "fonts"
    if create:
        default_dir.mkdir(parents=True, exist_ok=True)
    return default_dir


def ensure_local_fonts_dir(fonts_dir: Path) -> None:
    """若 scripts/local.json 未配置 fonts_dir，则自动写入，避免 selftest 报缺字。"""
    j = {}
    if LOCAL_JSON.exists():
        try:
            j = json.loads(LOCAL_JSON.read_text(encoding="utf-8-sig"))
        except Exception:
            j = {}
    if j.get("fonts_dir") != str(fonts_dir):
        j["fonts_dir"] = str(fonts_dir)
        LOCAL_JSON.parent.mkdir(parents=True, exist_ok=True)
        LOCAL_JSON.write_text(json.dumps(j, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def ok_font_file(p: Path) -> bool:
    return p.exists() and p.stat().st_size > 12_000


def font_path(font_id: str, fonts_dir: Optional[Path] = None) -> Path:
    d = fonts_dir or get_fonts_dir()
    return d / load_lib()["fonts"][font_id]["file"]


def is_installed(font_id: str, fonts_dir: Optional[Path] = None) -> bool:
    return ok_font_file(font_path(font_id, fonts_dir))


def pack_font_ids(pack_name: str) -> List[str]:
    lib = load_lib()
    p = lib["packs"].get(pack_name)
    if not p:
        raise SystemExit(f"未知字体包「{pack_name}」，可选：{', '.join(lib['packs'])}")
    return list(dict.fromkeys(p["roles"].values()))


def resolve_ids(names: List[str]) -> List[str]:
    lib = load_lib()
    ids: List[str] = []
    for n in names:
        if n == "all":
            ids.extend(lib["fonts"].keys())
        elif n == "core":
            ids.extend(pack_font_ids("wallstreet"))
        elif n in lib["packs"]:
            ids.extend(pack_font_ids(n))
        elif n in lib["fonts"]:
            ids.append(n)
        else:
            raise SystemExit(f"不认识「{n}」：既不是字体包名也不是字体编号")
    return list(dict.fromkeys(ids))


def install_fonts(ids: List[str], fonts_dir: Optional[Path] = None, quiet: bool = False) -> List[str]:
    lib = load_lib()
    d = fonts_dir or get_fonts_dir(create=True)
    d.mkdir(parents=True, exist_ok=True)
    failed: List[str] = []
    for fid in ids:
        info = lib["fonts"][fid]
        dest = d / info["file"]
        if ok_font_file(dest):
            continue
        if not quiet:
            print(f"下载 {info['name']}（{info['license']}）→ {info['file']} ...", flush=True)
        for url in info.get("urls", []):
            tmp = dest.with_suffix(dest.suffix + ".part")
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "wallstreet-explainer-fonts/1.0"})
                with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as fh:
                    shutil.copyfileobj(resp, fh)
                if ok_font_file(tmp):
                    os.replace(tmp, dest)
                    break
                tmp.unlink(missing_ok=True)
            except Exception as e:
                tmp.unlink(missing_ok=True)
                if not quiet:
                    print(f"  镜像失败 ({url[:50]}...): {str(e)[:80]}")
        if not ok_font_file(dest):
            failed.append(fid)
            if not quiet:
                print(f"  ✗ 未能下载 {info['name']}，可手动从「{info['from']}」下载并改名为 {info['file']} 放入 {d}")
    ensure_local_fonts_dir(d)
    return failed


def generate_preview(
    out_jpg: Path,
    pack_names: Optional[List[str]] = None,
    sample_text: str = "黄金暴涨真相 · 央行连续增持 1080 吨",
    fonts_dir: Optional[Path] = None,
) -> Path:
    """用 Pillow 绘制字体包对比样张 JPG，方便直观挑字。"""
    from PIL import Image, ImageDraw, ImageFont

    lib = load_lib()
    d = fonts_dir or get_fonts_dir()
    packs = pack_names or list(lib["packs"].keys())

    W = 1480
    row_h = 200
    head_h = 92
    H = head_h + len(packs) * row_h + 24
    img = Image.new("RGB", (W, H), (14, 16, 22))
    draw = ImageDraw.Draw(img)

    def load_f(fid: str, size: int):
        p = d / lib["fonts"][fid]["file"]
        if ok_font_file(p):
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
        for sys_f in ("C:/Windows/Fonts/msyhbd.ttc", "C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/arial.ttf"):
            if Path(sys_f).exists():
                try:
                    return ImageFont.truetype(sys_f, size)
                except Exception:
                    pass
        return ImageFont.load_default()

    f_hdr = load_f("shuhei", 34)
    f_meta = load_f("misans-regular", 18)
    draw.text((36, 24), "wallstreet-explainer 免费商用字体搭配样张", fill=(235, 196, 106), font=f_hdr)
    draw.text((36, 66), f"字体目录：{d}   |   命令：python scripts/fonts.py use <包名>", fill=(156, 164, 178), font=f_meta)

    for idx, pname in enumerate(packs):
        p = lib["packs"][pname]
        y0 = head_h + idx * row_h
        draw.rounded_rectangle([28, y0, W - 28, y0 + row_h - 14], radius=12, fill=(24, 28, 38), outline=(56, 64, 82), width=2)
        have_all = all(is_installed(fid, d) for fid in p["roles"].values())
        badge = "✓ 已装齐" if have_all else "○ 未装齐（运行 install 下载）"
        badge_col = (82, 204, 132) if have_all else (229, 184, 92)

        draw.text((48, y0 + 14), f"{pname}  ·  {p['name']}", fill=(244, 240, 232), font=load_f(p["roles"]["title"], 24))
        draw.text((W - 360, y0 + 18), badge, fill=badge_col, font=f_meta)

        # 四个角色预览：大标题 / 字幕 / 数字
        f_title = load_f(p["roles"]["title"], 44)
        f_sub = load_f(p["roles"]["sub"], 26)
        f_num = load_f(p["roles"]["num"], 68)
        draw.text((48, y0 + 54), sample_text[:18], fill=(246, 220, 142), font=f_title)
        draw.text((48, y0 + 118), f"字幕：{sample_text}", fill=(228, 232, 240), font=f_sub)
        draw.text((W - 340, y0 + 62), "$3,120", fill=(235, 196, 106), font=f_num)
        roles_str = " / ".join(f"{r}:{lib['fonts'][p['roles'][r]]['name']}" for r in ROLES)
        draw.text((48, y0 + 156), roles_str, fill=(138, 148, 166), font=f_meta)

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_jpg, quality=92)
    return out_jpg


def use_pack(pack_name: str, fonts_dir: Optional[Path] = None) -> dict:
    lib = load_lib()
    p = lib["packs"].get(pack_name)
    if not p:
        raise SystemExit(f"未知字体包「{pack_name}」，可选：{', '.join(lib['packs'])}")
    d = fonts_dir or get_fonts_dir(create=True)
    roles_files = {r: lib["fonts"][p["roles"][r]]["file"] for r in ROLES}
    ACTIVE_JSON.parent.mkdir(parents=True, exist_ok=True)
    cfg = {"pack": pack_name, "name": p["name"], "roles": roles_files}
    ACTIVE_JSON.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    css = (
        f"/* 由 scripts/fonts.py use {pack_name} 自动生成 */\n"
        f"@font-face{{font-family:PackSub;src:url(../../fonts/{roles_files['sub']})}}\n"
        f"@font-face{{font-family:PackTitle;src:url(../../fonts/{roles_files['title']})}}\n"
        f"@font-face{{font-family:PackAccent;src:url(../../fonts/{roles_files['accent']})}}\n"
        f"@font-face{{font-family:PackNum;src:url(../../fonts/{roles_files['num']})}}\n"
        f"#stage{{--k-ui:PackSub,Mi,sans-serif;--k-han:PackTitle,Shu,sans-serif;--k-en:PackAccent,Mont,sans-serif;--k-num:PackNum,Num,sans-serif}}\n"
    )
    ACTIVE_CSS.write_text(css, encoding="utf-8")
    ensure_local_fonts_dir(d)
    return cfg


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="免费商用字体库管理与一键安装")
    sub = ap.add_subparsers(dest="cmd", required=True)

    c_list = sub.add_parser("list", help="列出所有字体包与单个字体")
    c_list.add_argument("--cat", help="按分类过滤")

    c_inst = sub.add_parser("install", help="下载安装字体包或单个字体（如 wallstreet / core / all）")
    c_inst.add_argument("names", nargs="+")

    c_prev = sub.add_parser("preview", help="生成字体包对比样张 JPG")
    c_prev.add_argument("packs", nargs="*")
    c_prev.add_argument("--text", default="黄金暴涨真相 · 央行连续增持 1080 吨")
    c_prev.add_argument("--out", default=str(ROOT / "out" / "font_sheet.jpg"))

    c_use = sub.add_parser("use", help="切换激活字体包并生成 active.css")
    c_use.add_argument("pack")

    sub.add_parser("status", help="查看当前字体目录与安装状态")

    args = ap.parse_args(argv)
    lib = load_lib()
    d = get_fonts_dir()

    if args.cmd == "list":
        print(f"字体目录：{d}\n\n【字体搭配包】（✓ 已装齐）")
        for pn, pv in lib["packs"].items():
            ok = all(is_installed(fid, d) for fid in pv["roles"].values())
            print(f"  {'✓' if ok else '○'} {pn:16s} {pv['name']} —— {pv['note']}")
        print("\n【免费商用单字】（✓ 已安装）")
        for fid, fv in lib["fonts"].items():
            if args.cat and fv["cat"] != args.cat:
                continue
            print(f"  {'✓' if is_installed(fid, d) else '○'} {fid:20s} {fv['name']:14s} [{fv['cat']}] {fv['license']}")
        return 0

    if args.cmd == "install":
        ids = resolve_ids(args.names)
        bad = install_fonts(ids, d)
        print(f"安装完成：{len(ids) - len(bad)}/{len(ids)} 成功（目录：{d}）")
        if bad:
            print("未下载成功：", ", ".join(bad))
            return 1
        return 0

    if args.cmd == "preview":
        out = generate_preview(Path(args.out), args.packs or None, sample_text=args.text, fonts_dir=d)
        print(f"字体样张已生成 → {out}")
        return 0

    if args.cmd == "use":
        cfg = use_pack(args.pack, d)
        print(f"已切换字体包：{cfg['pack']}（{cfg['name']}）→ {ACTIVE_CSS}")
        return 0

    if args.cmd == "status":
        core_ids = pack_font_ids("wallstreet")
        miss = [lib["fonts"][fid]["file"] for fid in core_ids if not is_installed(fid, d)]
        cur = json.loads(ACTIVE_JSON.read_text(encoding="utf-8")).get("pack") if ACTIVE_JSON.exists() else "wallstreet"
        print(f"fonts_dir: {d}\n当前激活包: {cur}\n核心四字体: {'齐全 ✓' if not miss else '缺 ' + ', '.join(miss)}")
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

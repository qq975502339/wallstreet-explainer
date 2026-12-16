"""Generate one transparent sticker25d prop using the local Codex CLI."""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

PALETTE = 'warm cream, coral orange and teal'


def prompt(subject, palette):
    return (
        'Use your built-in image generation tool to create ONE isolated 1024x1024 PNG '
        'prop on a fully transparent background. Fixed style sticker25d: 2.5D illustrated '
        'sticker, chunky rounded silhouette, thin dark brown contour, warm soft gradients, '
        'light from top left, friendly commercial editorial illustration. '
        f'Palette: {palette}. Subject: {subject}. '
        'Centered, generous margin. No floor, cast shadow, text, numbers, logos, watermark '
        'or additional objects. Reply with just the absolute path of the generated PNG.'
    )


def executable():
    cli = os.environ.get('CODEX_BIN') or shutil.which('codex')
    if cli:
        return str(Path(cli).resolve())
    base = Path.home() / 'AppData/Local/OpenAI/Codex/bin'
    options = sorted(base.glob('*/codex.exe'), key=lambda p: p.stat().st_mtime, reverse=True)
    if not options:
        raise SystemExit('找不到 Codex CLI，请设置 CODEX_BIN')
    return str(options[0])


def images(log):
    pattern = r"""(?:[A-Za-z]:[\\/]|/)[^\r\n"'<>]*?generated_images[\\/][^\r\n"'<>]*?\.png"""
    return re.findall(pattern, log, re.I)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('name')
    parser.add_argument('subject')
    parser.add_argument('palette', nargs='?', default=PALETTE)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    if not re.fullmatch(r'[\w -]+', args.name) or not args.name.strip():
        parser.error('名字只用中英文、数字、空格、下划线或短横线')
    request = prompt(args.subject, args.palette or PALETTE)
    if args.dry_run:
        print(request)
        return
    cli = executable()
    args.out.mkdir(parents=True, exist_ok=True)
    logfile = args.out / f'log_{args.name}.txt'
    with logfile.open('wb') as stream, tempfile.TemporaryFile() as prompt_file:
        prompt_file.write(request.encode('utf8'))
        prompt_file.seek(0)
        result = subprocess.run(
            [cli, 'exec', '--skip-git-repo-check', '-s', 'workspace-write',
             '--enable', 'image_generation', '-'],
            cwd=args.out, stdin=prompt_file, stdout=stream,
            stderr=subprocess.STDOUT, timeout=900, check=False)
    if result.returncode == 0:
        for path in reversed(images(logfile.read_text(encoding='utf8', errors='replace'))):
            if Path(path).is_file():
                target = args.out / (args.name + '.png')
                shutil.copyfile(path, target)
                print(target)
                return
    raise SystemExit(f'未生成有效 PNG，检查 {logfile}')


if __name__ == '__main__':
    main()

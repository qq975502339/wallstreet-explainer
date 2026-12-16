"""Compare exact rendered frame indices to review stills. Needs opencv-python and numpy."""
import argparse
import json
from pathlib import Path
import cv2
import numpy as np


def compare(video, registry, threshold):
    spec = json.loads(registry.read_text(encoding='utf8'))
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise ValueError(f'无法打开 {video}')
    fps = cap.get(cv2.CAP_PROP_FPS)
    targets = {item['frame']: item for item in spec['frames']}
    errors, rows = [], []
    if abs(fps-spec['fps']) > .001:
        errors.append('视频帧率与审片表不同')
    count = 0
    try:
        while cap.grab():
            idx = count
            count += 1
            if idx not in targets:
                continue
            item = targets.pop(idx)
            path = registry.parent / item['file']
            ok, decoded = cap.retrieve()
            ref = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR) if path.is_file() and path.stat().st_size else None
            if not ok or ref is None or ref.shape != decoded.shape:
                errors.append(f'第 {idx} 帧无法读取或分辨率不符')
                continue
            delta = cv2.absdiff(ref, decoded)
            mean = float(delta.mean())
            peak = float(cv2.resize(delta, (16, 9), interpolation=cv2.INTER_AREA).mean(axis=2).max())
            rows.append(dict(frame=idx, shot=item['shot'], mae=round(mean, 3), worst_block=round(peak, 3)))
            if mean > threshold or peak > 4*threshold:
                errors.append(f'第 {idx} 帧与静帧差异过大')
    finally:
        cap.release()
    if count != spec['total'] or targets or not rows:
        errors.append('帧数不符或审片帧缺失')
    return dict(fps=fps, total=count, checks=rows, errors=errors)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('--registry', type=Path)
    parser.add_argument('--threshold', type=float, default=6.0)
    args = parser.parse_args()
    result = compare(args.video, args.registry or args.video.with_name('keyframes.json'), args.threshold)
    target = args.video.with_suffix('.audit.json')
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf8')
    print(target, '检查帧', len(result['checks']), '异常', len(result['errors']))
    raise SystemExit(2 if result['errors'] else 0)

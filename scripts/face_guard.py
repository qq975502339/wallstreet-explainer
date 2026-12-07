#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""主持人人脸框自动检测与压脸避让告警工具（零额外依赖，优先 OpenCV 内置级联分类器，有 mediapipe 时可选加速）。

用法：
  1. 自动检测口播视频 / 帧目录 / 单帧图片里的人脸位置、faceY 与左右安全挂墙区：
     python scripts/face_guard.py detect <口播.mp4 或 frames目录 或 单图.jpg> [--samples 15] [--out face.json]
  2. 检查 film.js 里的挂墙 items / props（或自定义布局 JSON）是否压到主持人的脸，并给出避让坐标：
     python scripts/face_guard.py check <film.js 或 rects.json> --face <face.json> [--margin 36]

设计思路借鉴 msaysay/ningdirector（MIT）faces.py + facecheck.py，按本项目 1920×1080 / 1080×1920 舞台坐标独立实现。
"""
import argparse
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np

IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.bmp'}
ROOT = Path(__file__).resolve().parents[1]
MP_MODEL_CANDIDATES = (
    ROOT / 'library' / 'models' / 'blaze_face_short_range.tflite',
    Path.home() / '.cache' / 'mediapipe' / 'blaze_face_short_range.tflite',
)


def _init_mediapipe():
    """优先初始化 MediaPipe 人脸检测（兼容 1.x tasks API 与旧版 solutions API）；不可用时返回 (None, None)。"""
    try:
        import mediapipe as mp
    except ImportError:
        return None, None
    # MediaPipe 0.10+/1.x Tasks API
    if hasattr(mp, 'tasks') and hasattr(mp.tasks, 'vision'):
        model_path = next((p for p in MP_MODEL_CANDIDATES if p.is_file()), None)
        if model_path is not None:
            try:
                base_opts = mp.tasks.BaseOptions(model_asset_path=str(model_path))
                opts = mp.tasks.vision.FaceDetectorOptions(base_options=base_opts, min_detection_confidence=0.5)
                detector = mp.tasks.vision.FaceDetector.create_from_options(opts)
                return 'mediapipe-tasks', (mp, detector)
            except Exception:
                pass
    # 旧版 MediaPipe solutions API
    if hasattr(mp, 'solutions') and hasattr(mp.solutions, 'face_detection'):
        try:
            detector = mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.5)
            return 'mediapipe-solutions', (mp, detector)
        except Exception:
            pass
    return None, None


def _detect_with_mediapipe(bgr: np.ndarray, mp_kind: str, mp_obj):
    h, w = bgr.shape[:2]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    mp, detector = mp_obj
    candidates = []
    if mp_kind == 'mediapipe-tasks':
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        res = detector.detect(mp_img)
        for det in (res.detections or []):
            bb = det.bounding_box
            fx, fy, fw, fh = int(bb.origin_x), int(bb.origin_y), int(bb.width), int(bb.height)
            if fw <= 0 or fh <= 0:
                continue
            cx, cy = (fx + fw / 2.0) / w, (fy + fh / 2.0) / h
            area_score = (fw * fh) / float(w * h)
            pos_bonus = 1.15 if (0.12 <= cy <= 0.65 and 0.15 <= cx <= 0.85) else 0.8
            candidates.append((area_score * pos_bonus, [fx, fy, fw, fh]))
    elif mp_kind == 'mediapipe-solutions':
        res = detector.process(rgb)
        for det in (res.detections or []):
            bb = det.location_data.relative_bounding_box
            fx, fy = int(bb.xmin * w), int(bb.ymin * h)
            fw, fh = int(bb.width * w), int(bb.height * h)
            if fw <= 0 or fh <= 0:
                continue
            cx, cy = (fx + fw / 2.0) / w, (fy + fh / 2.0) / h
            area_score = (fw * fh) / float(w * h)
            pos_bonus = 1.15 if (0.12 <= cy <= 0.65 and 0.15 <= cx <= 0.85) else 0.8
            candidates.append((area_score * pos_bonus, [fx, fy, fw, fh]))
    if not candidates:
        return None
    candidates.sort(key=lambda x: x[0], reverse=True)
    return candidates[0][1]


def _load_cascades():
    base = Path(cv2.data.haarcascades)
    cascades = []
    for name in ('haarcascade_frontalface_alt2.xml', 'haarcascade_frontalface_default.xml'):
        p = base / name
        if p.is_file():
            c = cv2.CascadeClassifier(str(p))
            if not c.empty():
                cascades.append(c)
    if not cascades:
        raise RuntimeError('未找到 OpenCV 内置人脸检测模型（haarcascade_frontalface_*.xml）')
    return cascades


def detect_face_in_image(bgr: np.ndarray, cascades=None):
    """在单帧 BGR 图中检测主发言人人脸，返回 [x, y, w, h]（像素）或 None。"""
    if bgr is None or bgr.size == 0:
        return None
    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    gray = cv2.equalizeHist(gray)
    min_sz = max(36, int(min(w, h) * 0.08))
    cascades = cascades or _load_cascades()
    candidates = []
    for cas in cascades:
        faces = cas.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(min_sz, min_sz))
        for (fx, fy, fw, fh) in faces:
            # 偏好面积较大且位于画面上半部（主持人通常不在画面底边）的人脸
            cx = (fx + fw / 2.0) / w
            cy = (fy + fh / 2.0) / h
            area_score = (fw * fh) / float(w * h)
            pos_bonus = 1.15 if (0.12 <= cy <= 0.65 and 0.15 <= cx <= 0.85) else 0.8
            candidates.append((area_score * pos_bonus, [int(fx), int(fy), int(fw), int(fh)]))
        if candidates:
            break
    if not candidates:
        return None
    candidates.sort(key=lambda x: x[0], reverse=True)
    return candidates[0][1]


def compute_safe_layout(face_box, img_w: int, img_h: int, head_pad_ratio=0.35):
    """根据人脸框 [x, y, w, h] 计算：
    - 归一化到 1920×1080（横屏）或 1080×1920（竖屏）的 faceY、安全禁区（含头发和肩颈缓冲）
    - 左侧/右侧推荐挂墙安全区及首选一侧（recommended_side）
    """
    fx, fy, fw, fh = [float(v) for v in face_box]
    # 扩展为头部保护框（上方多留发际线，左右略留耳廓缓冲）
    hx0 = max(0.0, fx - fw * 0.22)
    hx1 = min(float(img_w), fx + fw * 1.22)
    hy0 = max(0.0, fy - fh * head_pad_ratio)
    hy1 = min(float(img_h), fy + fh * 1.18)

    vert = img_h > img_w
    sw, sh = (1080.0, 1920.0) if vert else (1920.0, 1080.0)
    sx, sy = sw / img_w, sh / img_h

    stage_face = [round(fx * sx, 1), round(fy * sy, 1), round((fx + fw) * sx, 1), round((fy + fh) * sy, 1)]
    stage_head = [round(hx0 * sx, 1), round(hy0 * sy, 1), round(hx1 * sx, 1), round(hy1 * sy, 1)]
    face_y = round(((fy + fh * 0.5) * sy))
    face_x = round(((fx + fw * 0.5) * sx))

    # 字幕安全底线：横屏 870，竖屏 1280
    sub_top = 1280.0 if vert else 870.0
    margin = 60.0 if vert else 80.0

    left_w = max(0.0, stage_head[0] - margin - 24.0)
    right_w = max(0.0, (sw - margin) - (stage_head[2] + 24.0))
    left_zone = {
        'x0': round(margin, 1), 'y0': 80.0, 'x1': round(max(margin, stage_head[0] - 24.0), 1), 'y1': sub_top,
        'center_x': round((margin + max(margin, stage_head[0] - 24.0)) / 2.0, 1),
        'center_y': round((80.0 + sub_top) / 2.0, 1),
        'max_width': round(left_w, 1),
    }
    right_zone = {
        'x0': round(min(sw - margin, stage_head[2] + 24.0), 1), 'y0': 80.0, 'x1': round(sw - margin, 1), 'y1': sub_top,
        'center_x': round((min(sw - margin, stage_head[2] + 24.0) + (sw - margin)) / 2.0, 1),
        'center_y': round((80.0 + sub_top) / 2.0, 1),
        'max_width': round(right_w, 1),
    }
    recommended_side = 'right' if right_w >= left_w else 'left'

    return {
        'source_size': [int(img_w), int(img_h)],
        'stage_size': [int(sw), int(sh)],
        'face_center': {'x': face_x, 'y': face_y},
        'faceY': face_y,
        'face_box_stage': stage_face,
        'head_guard_box_stage': stage_head,
        'safe_zones': {'left': left_zone, 'right': right_zone},
        'recommended_side': recommended_side,
        'host_hint': f'KIT_HOST.use(K, {{faceY: {face_y}}})' if not vert else f'host: {{faceY: {face_y}}}',
    }


def detect_from_source(source_path: Path, samples: int = 15):
    """支持单张图片、帧序列目录或视频文件，优先 MediaPipe 检测，不可用时回退 OpenCV，抽样取中位数稳定人脸框。"""
    source_path = Path(source_path)
    if not source_path.exists():
        raise FileNotFoundError(f'输入路径不存在：{source_path}')

    mp_kind, mp_obj = _init_mediapipe()
    cascades = None if mp_kind else _load_cascades()
    backend = mp_kind or 'opencv-haar'

    def _detect(bgr):
        if mp_kind:
            b = _detect_with_mediapipe(bgr, mp_kind, mp_obj)
            if b:
                return b
        nonlocal cascades
        if cascades is None:
            cascades = _load_cascades()
        return detect_face_in_image(bgr, cascades)

    boxes = []
    img_w = img_h = 0
    checked = 0

    if source_path.is_dir():
        files = sorted(p for p in source_path.iterdir() if p.suffix.lower() in IMAGE_EXTS)
        if not files:
            raise ValueError(f'目录里没有图片：{source_path}')
        idxs = np.linspace(0, len(files) - 1, min(samples, len(files)), dtype=int)
        for idx in idxs:
            bgr = cv2.imdecode(np.fromfile(str(files[idx]), dtype=np.uint8), cv2.IMREAD_COLOR)
            if bgr is None:
                continue
            img_h, img_w = bgr.shape[:2]
            checked += 1
            b = _detect(bgr)
            if b:
                boxes.append(b)
    elif source_path.suffix.lower() in IMAGE_EXTS:
        bgr = cv2.imdecode(np.fromfile(str(source_path), dtype=np.uint8), cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError(f'无法读取图片：{source_path}')
        img_h, img_w = bgr.shape[:2]
        checked = 1
        b = _detect(bgr)
        if b:
            boxes.append(b)
    else:
        cap = cv2.VideoCapture(str(source_path))
        if not cap.isOpened():
            raise ValueError(f'无法打开视频：{source_path}')
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        img_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        img_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        if total > 0:
            idxs = np.linspace(0, max(0, total - 1), min(samples, total), dtype=int)
            for idx in idxs:
                cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
                ok, frame = cap.read()
                if not ok or frame is None:
                    continue
                img_h, img_w = frame.shape[:2]
                checked += 1
                b = _detect(frame)
                if b:
                    boxes.append(b)
        else:
            while checked < samples:
                ok, frame = cap.read()
                if not ok or frame is None:
                    break
                img_h, img_w = frame.shape[:2]
                checked += 1
                b = _detect(frame)
                if b:
                    boxes.append(b)
        cap.release()

    if mp_obj and hasattr(mp_obj[1], 'close'):
        try:
            mp_obj[1].close()
        except Exception:
            pass

    if not boxes:
        return {
            'detected': False,
            'backend': backend,
            'frames_checked': checked,
            'frames_with_face': 0,
            'source_size': [img_w, img_h],
            'message': '未检测到清晰正脸（可能光线偏暗、大侧脸或无人出镜），建议人工量 faceY',
        }

    arr = np.array(boxes, dtype=np.float64)
    med = np.median(arr, axis=0).tolist()
    result = compute_safe_layout(med, img_w, img_h)
    result.update({
        'detected': True,
        'backend': backend,
        'frames_checked': checked,
        'frames_with_face': len(boxes),
        'detection_rate': round(len(boxes) / max(1, checked), 3),
    })
    return result


def box_overlap(a, b):
    """计算两个 [x0, y0, x1, y1] 框的交集面积和占框 a / b 的比例。"""
    ix0 = max(a[0], b[0])
    iy0 = max(a[1], b[1])
    ix1 = min(a[2], b[2])
    iy1 = min(a[3], b[3])
    if ix1 <= ix0 or iy1 <= iy0:
        return 0.0, 0.0, 0.0
    inter = (ix1 - ix0) * (iy1 - iy0)
    area_a = max(1.0, (a[2] - a[0]) * (a[3] - a[1]))
    area_b = max(1.0, (b[2] - b[0]) * (b[3] - b[1]))
    return inter, inter / area_a, inter / area_b


def check_rects_against_face(face_info: dict, rects: list, margin: float = 36.0):
    """检查一组屏幕元素框（center x, y, w, h 或 x0, y0, x1, y1）是否侵入人脸保护框。
    返回每条检查结果及自动避让坐标建议。
    """
    if not face_info.get('detected', True) or 'head_guard_box_stage' not in face_info:
        return [{'status': 'review', 'message': '缺少有效的人脸框数据，无法自动检查压脸'}]

    gx0, gy0, gx1, gy1 = face_info['head_guard_box_stage']
    guard = [gx0 - margin, gy0 - margin, gx1 + margin, gy1 + margin]
    sw, _ = face_info.get('stage_size', [1920, 1080])
    zones = face_info.get('safe_zones', {})
    findings = []

    for idx, r in enumerate(rects, 1):
        name = r.get('name') or r.get('label') or f'元素#{idx}'
        if all(k in r for k in ('x0', 'y0', 'x1', 'y1')):
            box = [float(r['x0']), float(r['y0']), float(r['x1']), float(r['y1'])]
            rw = box[2] - box[0]
        else:
            cx, cy = float(r['x']), float(r['y'])
            rw = float(r['w'])
            rh = float(r.get('h', rw))
            box = [cx - rw / 2.0, cy - rh / 2.0, cx + rw / 2.0, cy + rh / 2.0]

        inter, ratio_rect, ratio_face = box_overlap(box, guard)
        if inter > 0:
            # 给出避让到左/右安全区的推荐中心 x
            cand_right = round(min(sw - 60 - rw / 2.0, gx1 + margin + rw / 2.0 + 16), 1)
            cand_left = round(max(60 + rw / 2.0, gx0 - margin - rw / 2.0 - 16), 1)
            left_space = zones.get('left', {}).get('max_width', 0)
            right_space = zones.get('right', {}).get('max_width', 0)
            rec_x = cand_right if right_space >= left_space else cand_left
            rec_side = '右侧' if right_space >= left_space else '左侧'
            findings.append({
                'status': 'fail',
                'name': name,
                'rect': [round(v, 1) for v in box],
                'overlap_face_ratio': round(ratio_face, 3),
                'overlap_rect_ratio': round(ratio_rect, 3),
                'suggest_x': rec_x,
                'message': f'「{name}」压到主持人脸部保护区（占人脸区 {ratio_face:.0%}）：建议挪到{rec_side}安全区 x≈{rec_x:g}',
            })
        else:
            findings.append({
                'status': 'pass',
                'name': name,
                'rect': [round(v, 1) for v in box],
                'overlap_face_ratio': 0.0,
                'message': f'「{name}」未遮挡人脸',
            })
    return findings


def extract_rects_from_film_js(js_text: str) -> list:
    """从 film.js 中启发式提取显式写有 {..., x:..., y:..., w:...} 的挂墙卡片和道具位置用于压脸静态预检。"""
    rects = []
    # 匹配对象字面量中的 x/y/w/h/label/img（忽略注释）
    cleaned = re.sub(r'//[^\n]*', '', js_text)
    for m in re.finditer(r'\{[^{}]{6,400}\}', cleaned):
        blk = m.group(0)
        mx = re.search(r'\bx\s*:\s*(-?\d+(?:\.\d+)?)', blk)
        my = re.search(r'\by\s*:\s*(-?\d+(?:\.\d+)?)', blk)
        mw = re.search(r'\bw\s*:\s*(\d+(?:\.\d+)?)', blk)
        if not (mx and my and mw):
            continue
        x, y, w = float(mx.group(1)), float(my.group(1)), float(mw.group(1))
        # 过滤掉极小的相对偏移（如 zoom 的 x:-0.2）
        if w < 20 or (abs(x) <= 5 and abs(y) <= 5):
            continue
        mh = re.search(r'\bh\s*:\s*(\d+(?:\.\d+)?)', blk)
        h = float(mh.group(1)) if mh else w
        ml = (
            re.search(r"(?:label|title|name)\s*:\s*['\"]([^'\"]+)['\"]", blk)
            or re.search(r"img\s*:\s*['\"]([^'\"]+)['\"]", blk)
        )
        label = ml.group(1) if ml else f'({x:g},{y:g})'
        rects.append({'name': label, 'x': x, 'y': y, 'w': w, 'h': h})
    return rects


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='主持人人脸框检测与压脸避让告警工具')
    sub = p.add_subparsers(dest='cmd', required=True)

    pd = sub.add_parser('detect', help='从视频 / 帧目录 / 图片自动检测人脸和 faceY')
    pd.add_argument('source', help='口播视频、帧序列目录或单张图片')
    pd.add_argument('--samples', type=int, default=15, help='抽样帧数（默认 15）')
    pd.add_argument('--out', help='输出 face.json 路径')

    pc = sub.add_parser('check', help='检查 film.js 或布局 JSON 里的元素是否压脸')
    pc.add_argument('target', help='film.js 或包含元素框数组的 JSON 文件')
    pc.add_argument('--face', required=True, help='detect 生成的 face.json')
    pc.add_argument('--margin', type=float, default=36.0, help='人脸额外安全边距像素（默认 36）')

    args = p.parse_args()
    if args.cmd == 'detect':
        res = detect_from_source(Path(args.source), samples=args.samples)
        if args.out:
            outp = Path(args.out)
            outp.parent.mkdir(parents=True, exist_ok=True)
            outp.write_text(json.dumps(res, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        if res.get('detected'):
            print(f'检测成功（{res["frames_with_face"]}/{res["frames_checked"]} 帧命中）：faceY = {res["faceY"]}')
            print(f'  推荐写法：{res["host_hint"]}')
            print(f'  人脸保护框（舞台坐标）：{res["head_guard_box_stage"]}')
            rs = res['recommended_side']
            rz = res['safe_zones'][rs]
            print(f'  首选挂墙侧：{rs}（可用宽 {rz["max_width"]:.0f}px，中心 x≈{rz["center_x"]:.0f}）')
            if args.out:
                print('  已保存：', args.out)
            return 0
        print('未检测到清晰人脸：', res.get('message'))
        return 1

    if args.cmd == 'check':
        face_info = json.loads(Path(args.face).read_text(encoding='utf-8-sig'))
        tp = Path(args.target)
        if tp.suffix.lower() == '.json':
            raw = json.loads(tp.read_text(encoding='utf-8-sig'))
            rects = raw if isinstance(raw, list) else raw.get('rects', [])
        else:
            rects = extract_rects_from_film_js(tp.read_text(encoding='utf-8-sig'))
        if not rects:
            print('未在目标文件里找到带坐标的挂墙卡片/道具框（无需避让检查）。')
            return 0
        findings = check_rects_against_face(face_info, rects, margin=args.margin)
        fails = [f for f in findings if f['status'] == 'fail']
        for f in findings:
            print(f'**{f["status"]}**：{f["message"]}')
        print(f'汇总：检查 {len(findings)} 个元素，通过 {len(findings) - len(fails)}，压脸告警 {len(fails)}')
        return 1 if fails else 0
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ValueError, KeyError, OSError, RuntimeError, json.JSONDecodeError) as e:
        print(f'错误：{e}', file=sys.stderr)
        sys.exit(2)

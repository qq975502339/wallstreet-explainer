"""把出镜段内的台词和表演指令转成 Vidu 云端离线接口的整秒动作时间轴。"""
import math
import re

# 每段一个表演重点。由导演写的 prompt 优先，只有未指定时才按口播拟定。
CUES = (
    (r'风险|警惕|亏损|违约|失业|破产|危机|暴雷|裁员', (
        '眉心微收，缓缓点一次头，目光认真地停在镜头上',
        '收起笑意，肩膀放松，神情转为凝重，轻轻压低下巴')),
    (r'为什么|怎么回事|怎么会|凭什么|你猜|想过|有没有|到底|难道', (
        '眉梢微抬，上身轻轻前倾，带着好奇看向镜头，在问句末尾短暂停住',
        '头微偏，眼神带一点疑问，一手在腰际轻轻摊开，等观众思考')),
    (r'然而|反而|可是|但是|结果却|没想到|偏偏|居然|竟然|恰恰相反|实际上', (
        '先略微扬眉，头轻轻一偏，语气转折时将一只手掌翻向上方',
        '目光短暂移向侧方再看回镜头，带一点意外的神情，轻轻摇一次头')),
    (r'[？?]', (
        '轻抬眉梢，用探询的眼神看着观众，在句末稍停',
        '轻微偏头，掌心朝上，小幅摊手发问')),
    (r'增长|涨|上升|翻倍|提高|攀升|增加|走高', (
        '眼神变得专注，重音处单手掌心向上，小幅抬高示意上升',
        '下巴微抬，目光跟随手指轻轻向上划出一小段，随即看回镜头')),
    (r'下跌|降低|降息|下滑|缩水|减少|下降|跌|下调|回落', (
        '神情认真，手掌朝下随重音缓慢下压一次，示意下降',
        '视线稍向下随手势移动，单手轻轻向下划一小段，再看回镜头')),
    (r'所以|总之|归根结底|说到底|记住|结论|关键在于|这意味着', (
        '目光回到镜头，语气笃定，在结论重音处轻点一次头，句尾自然停住',
        '上身回正，眼神坚定，一手轻轻向前送出，强调最后的结论')),
    (r'相比|对比|一边|另一方面|区别|两种|分别是|一个是|另一个', (
        '目光在两侧短暂切换，两手在腰际轻轻分开，示意两种情况',
        '微微侧头，单手从一侧平移到另一侧，眼神回到观众')),
    (r'\d|百分之|万亿|亿元|倍|百分点', (
        '眼神聚焦，在读到关键数字时用一只手轻轻打一个节拍',
        '眉梢略抬，读到数字时拇指和食指轻轻靠近，强调量级')),
)
EXPLAIN = (
    '保持亲切的眼神，一手在胸前小幅摊开，像在给面前的朋友解释原因',
    '目光专注，头略侧后回正，配合语气自然眨眼，双手放松',
    '神情舒展，肩膀放松，随讲述用单手由内向外轻轻带出一个动作',
)


def speech(beats, start, end):
    """优先利用逐字时间，避免同一句跨镜头时提前表演后半句。"""
    parts = []
    for beat in beats:
        if beat['start'] >= end or beat.get('end', end) <= start:
            continue
        if beat.get('chars'):
            parts.append(''.join(c for c, t in beat['chars'] if start <= t < end))
        else:
            parts.append(beat.get('text', ''))
    return ''.join(parts).strip()


def spans(shot, beats, seconds):
    # 在 3–5 秒内优先选口播换句点。时间均为本镜的相对秒数。
    start = 0
    cuts = {round(b['start'] - shot['t0']) for b in beats}
    while seconds - start > 5:
        stop = min(seconds - 3, start + 5)
        end = next((t for t in range(stop, start + 2, -1) if t in cuts), stop)
        yield start, end
        start = end
    yield start, seconds


def manual(prompt, duration, seconds):
    if isinstance(prompt, str):
        prompt = [{'time_range': [0, seconds], 'prompt': prompt}]
    if not isinstance(prompt, list) or not prompt:
        raise ValueError('prompt 需为文字或分段提示词数组')
    actions = []
    previous = 0
    for item in prompt:
        span = item.get('time_range') if isinstance(item, dict) else None
        if not (isinstance(span, list) and len(span) == 2 and
                all(type(t) in (int, float) and math.isfinite(t) for t in span)
                and previous <= span[0] < span[1] <= max(1, duration) + 1e-6):
            raise ValueError('time_range 需为镜头内按秒递增且不重叠的 [起,止]')
        previous = span[1]
        start, end = (min(seconds, math.floor(t + .5)) for t in span)
        text = item.get('prompt')
        if end <= start or not isinstance(text, str) or not text.strip():
            raise ValueError('每段需有动作文字，时间换算成整秒后至少持续 1 秒')
        actions.append({'time_range': [start, end], 'text': text.strip()})
    return actions


def plan(shot, beats, index, prompt=None):
    # 末尾不足一秒让上个动作自然收尾，绝不超出音频。极短镜头由调用方补静音。
    seconds = max(1, math.floor(shot['dur'] + 1e-6))
    if prompt is not None:
        return manual(prompt, shot['dur'], seconds)
    actions = []
    counts = {}
    for start, end in spans(shot, beats, seconds):
        t1 = shot['t1'] if end == seconds else shot['t0'] + end
        words = speech(beats, shot['t0'] + start, t1) if beats else shot.get('says', '')
        options = next((opts for pattern, opts in CUES if re.search(pattern, words)), EXPLAIN)
        n = counts.get(options, 0)
        counts[options] = n + 1
        cue = options[(index + n) % len(options)]
        if not words:
            cue = '嘴唇自然放松闭合，安静注视镜头，微微呼吸'
        elif n and n % len(options) == 0:
            cue = '自然回正，眼神保持交流，用轻微的眉眼变化回应语气'
        scale = '小窗内克制手势，突出眉眼变化。' if shot.get('host') in ('pip', 'window') else ''
        text = f'机位固定，跟随配音自然开合嘴唇，停顿时闭口。{scale}{cue}，随后放松回正。'
        actions.append({'time_range': [start, end], 'text': text})
    return actions

import fs from 'node:fs';
import path from 'node:path';

// 选题视觉设计表：starter/visual.md 的 markdown 表格解析与校验。
export const VISUAL_FIELDS = ['选题', '视觉主张', '主隐喻', '主道具', '道具画风', '辅助道具', '贯穿元素', '背景方案', '实拍与证据', '配色画风', '禁用项'];

const clean = s => String(s ?? '').replace(/\*\*/g, '').replace(/`/g, '').trim();
const placeholder = s => !s || /^[（(]?待填|^<.*>$|^TODO\b|^待补充|^占位/.test(s);

export function parseVisual(text, dir) {
  const data = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = /^\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|/.exec(line.trim());
    if (!m) continue;
    const k = clean(m[1]), v = clean(m[2]);
    if (k === '项' || /^-+$/.test(k)) continue;
    data[k] = v;
  }
  const errors = [], warnings = [];
  for (const k of VISUAL_FIELDS) {
    if (!(k in data)) errors.push(`缺少「${k}」`);
    else if (k !== '禁用项' && placeholder(data[k])) errors.push(`「${k}」还没填`);
  }
  if (data['道具画风'] && !placeholder(data['道具画风']) && data['道具画风'] !== 'sticker25d')
    errors.push(`「道具画风」只能是 sticker25d，现在是「${data['道具画风']}」`);
  const prop = data['主道具'];
  if (prop && !placeholder(prop) && /\.(png|jpe?g|webp|svg)$/i.test(prop) && dir) {
    const rel = prop.replace(/^\.\//, '');
    if (!fs.existsSync(path.join(dir, rel))) warnings.push(`主道具图片还不存在：${rel}`);
  }
  return {data, errors, warnings};
}

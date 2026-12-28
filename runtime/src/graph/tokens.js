// bbops live — the style of a project as a file of design tokens, and as variables for the CSS of a page.
//
// The file follows the format of the Design Tokens Community Group (designtokens.org), which Figma and other tools read
// and write: { "accent": { "$type": "color", "$value": … } }, in groups. What that format has no word for (sizes in % of
// the canvas, modes) travels under "$extensions", so a file from here comes back whole. A value that was changed in
// another tool wins from what stands there.

import { BOX_START, goodName, inMode, readStyle } from './style.js';

const OURS = 'live.bbops', GROUPS = { colours: 'color', type: 'typography', sizes: 'space', boxes: 'box', times: 'time' };
const rgb = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
const hexOf = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
const clean = (o) => JSON.parse(JSON.stringify(o));

export function toTokens(style) {
  const out = { $description: 'A style of bbops live', $extensions: { [OURS]: { style: clean(style) } } }, group = (part) => (out[GROUPS[part]] = {});
  const colours = group('colours'), type = group('type'), sizes = group('sizes'), boxes = group('boxes'), times = group('times');
  colours.$type = 'color'; type.$type = 'typography'; sizes.$type = 'number'; times.$type = 'duration';
  for (const [k, v] of Object.entries(style.colours)) colours[k] = { $value: { colorSpace: 'srgb', components: rgb(v), hex: v } };
  // The size of letters is in % of the canvas height here: 1 rem stands for 2%, so 16 pixels on a canvas 800 high.
  for (const [k, t] of Object.entries(style.type)) type[k] = { $value: { fontFamily: t.font.split(',').map((f) => f.trim().replace(/^"|"$/g, '')), fontSize: { value: +(t.size / 2).toFixed(3), unit: 'rem' }, fontWeight: t.weight, letterSpacing: { value: +(t.tracking * t.size / 2).toFixed(4), unit: 'rem' }, lineHeight: t.leading } };
  for (const [k, v] of Object.entries(style.sizes)) sizes[k] = { $value: v, $description: 'in % of the shorter side of the canvas' };
  for (const [k, b] of Object.entries(style.boxes || {})) {
    const colour = (c) => (c.startsWith('#') ? { colorSpace: 'srgb', components: rgb(c), hex: c } : `{color.${c}}`);
    boxes[k] = { fill: { $type: 'color', $value: colour(b.fill) }, solid: { $type: 'number', $value: b.solid }, line: { $type: 'color', $value: colour(b.line) }, thick: { $type: 'dimension', $value: { value: b.thick, unit: 'px' } }, corners: { $type: 'dimension', $value: { value: b.corners, unit: 'px' } } };
  }
  for (const [k, v] of Object.entries(style.times || {})) times[k] = { $value: { value: v, unit: 's' } };
  for (const part of ['boxes', 'times']) if (!Object.keys(style[part] || {}).length) delete out[GROUPS[part]];
  return out;
}

// A file of tokens as a style, over "base" (the style there is, or null). Null when nothing in it can be used. A token of
// another tool gets its place by its type; one deeper in a group is called by both words ("brand primary").
export function fromTokens(file, base = null) {
  if (!file || typeof file !== 'object') return null;
  if (file.style || file.comps) return readStyle(file.style); // (a project of bbops live)
  const own = readStyle(file.$extensions?.[OURS]?.style), style = clean(own || readStyle(base) || { colours: {}, type: {}, sizes: {} });
  if (!own) delete style.mode;
  const flat = new Map();
  (function walk(node, path, type) {
    if (!node || typeof node !== 'object') return;
    type = node.$type || type;
    if ('$value' in node) { flat.set(path.join('.'), { type, value: node.$value, path }); return; }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...path, k], type);
  })(file, []);
  const real = (v, deep = 0) => { const m = typeof v === 'string' && /^\{(.+)\}$/.exec(v); return m && deep < 9 ? real(flat.get(m[1])?.value, deep + 1) : v; };
  const colour = (v) => { v = real(v); const s = typeof v === 'string' ? v : v?.hex || (v?.colorSpace === 'srgb' && Array.isArray(v.components) ? hexOf(v.components.map(Number)) : ''); return /^#[0-9a-f]{3}$/i.test(s) ? '#' + [...s.slice(1)].map((c) => c + c).join('').toLowerCase() : /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s) ? s.slice(0, 7).toLowerCase() : null; };
  const number = (v) => { v = real(v); const n = typeof v === 'object' && v ? +v.value : parseFloat(v); return Number.isFinite(n) ? n : null; };
  const unit = (v) => { v = real(v); return typeof v === 'object' && v ? v.unit : /[a-z]+$/i.exec(String(v))?.[0] || ''; };
  const rem = (v) => (number(v) === null ? null : unit(v) === 'px' ? number(v) / 16 : number(v));
  const seconds = (v) => (number(v) === null ? null : unit(v) === 'ms' ? number(v) / 1000 : number(v));
  const nameOf = (path) => { const words = Object.values(GROUPS).includes(path[0]) || ['colors', 'colour', 'colours'].includes(path[0]) ? path.slice(1) : path, s = words.join(' ').replace(/[^a-z0-9 -]+/gi, ' ').trim().slice(0, 24).trim(); return goodName(s) ? s : null; };
  let some = !!own;
  for (const { type, value, path } of flat.values()) {
    const box = path[0] === GROUPS.boxes && path.length === 3 ? path[1] : null;
    if (box) {
      if (!goodName(box)) continue;
      const ref = typeof value === 'string' && /^\{color\.(.+)\}$/.exec(value)?.[1], v = path[2] === 'fill' || path[2] === 'line' ? ref || colour(value) : number(value);
      if (path[2] in BOX_START && v !== null) { ((style.boxes ||= {})[box] ||= { ...BOX_START })[path[2]] = v; some = true; }
      continue;
    }
    const name = nameOf(path);
    if (!name) continue;
    if (type === 'color' && colour(value)) { style.colours[name] = colour(value); some = true; }
    else if (type === 'duration' && seconds(value) !== null) { (style.times ||= {})[name] = seconds(value); some = true; }
    else if (type === 'number' && path[0] === GROUPS.sizes && number(value) !== null) { style.sizes[name] = number(value); some = true; }
    else if (type === 'typography') {
      const v = real(value) || {}, was = style.type[name] || {}, fonts = [].concat(real(v.fontFamily) || []).map(String), size = rem(v.fontSize), space = rem(v.letterSpacing);
      const list = fonts.map((f) => (/[^a-z-]/i.test(f) && !f.includes(',') ? `"${f}"` : f)).join(', '), bare = (s) => String(s || '').replace(/["\s]/g, '');
      style.type[name] = { ...was, ...(fonts.length && bare(list) !== bare(was.font) ? { font: list } : null), ...(size ? { size: +(size * 2).toFixed(3) } : null), ...(number(v.fontWeight) !== null ? { weight: number(v.fontWeight) } : null),
        ...(size && space !== null ? { tracking: +(space / size).toFixed(4) } : null), ...(number(v.lineHeight) !== null && !unit(v.lineHeight) ? { leading: number(v.lineHeight) } : null) };
      some = true;
    }
  }
  return some ? readStyle(style) : null;
}

// The style as variables for the CSS of the page: { '--live-accent': '#ddff75', … }. A page can take them for its own
// buttons and text, so they go along.
// A value as it may stand in CSS: no end of a rule, no escape, no address (until nothing more is taken out: u\rl( is url( once the \ goes).
const plainValue = (v) => { let t = String(v), was; do { was = t; t = t.replace(/[;{}<>\\]/g, '').replace(/url\s*\(|image-set\s*\(/gi, ''); } while (t !== was); return t; };
export function cssOf(style) {
  const out = {}, now = inMode(style), put = (name, v) => { out['--live-' + name.toLowerCase().replace(/ +/g, '-').replace(/[^\w-]/g, '')] = plainValue(v); }; // (a style comes with a project: no address and no end of a rule in it)
  for (const [k, v] of Object.entries(now?.colours || {})) put(k, v);
  for (const [k, t] of Object.entries(now?.type || {})) { put(`${k}-font`, t.font); put(`${k}-weight`, t.weight); put(`${k}-tracking`, t.tracking + 'em'); put(`${k}-leading`, t.leading); }
  for (const [k, b] of Object.entries(now?.boxes || {})) { put(`${k}-fill`, now.colours[b.fill] || b.fill); put(`${k}-line`, now.colours[b.line] || b.line); put(`${k}-thick`, b.thick + 'px'); put(`${k}-corners`, b.corners + 'px'); }
  for (const [k, v] of Object.entries(now?.times || {})) put(`${k}-time`, v + 's');
  return out;
}
export const cssText = (style) => `:root {\n${Object.entries(cssOf(style)).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;

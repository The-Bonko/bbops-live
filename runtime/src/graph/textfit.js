// bbops live — the size and the font of a Text.
//
// Used by the page (design.js) and by the handle on the canvas in the studio (gizmo.js), so both always agree.
//
//   fit     a Text can find its own size: "width" makes its longest line as wide as "width" says, "box" makes
//           it as large as fits in "width" by "height", with the lines broken where that needs it.
//   file    a font that travels inside the project, as a picture does. It gets a family name of its own.

// The widths a font can have by name. The 2D canvas only knows these names, so the mask and the page agree.
import { within } from './layout.js';

export const STRETCH = { 'ultra condensed': 50, 'extra condensed': 62.5, condensed: 75, 'semi condensed': 87.5, normal: 100, 'semi expanded': 112.5, expanded: 125, 'extra expanded': 150, 'ultra expanded': 200 };
const BY_PART = new Map(Object.entries(STRETCH).map(([name, v]) => [v, name.replace(' ', '-')]));
// What the page says ("75%") as a word for a canvas.
export const stretchWord = (css) => BY_PART.get(parseFloat(css)) || 'normal';

// ---------------------------------------------------------------- fonts
const fonts = new Map(); // what was given -> { family, wrong, ready }
const waiting = new Set(); // called when a font arrived, or could not be read
export const onFont = (f) => { waiting.add(f); return () => waiting.delete(f); };

export function fontOf(src) {
  if (!src) return null;
  let font = fonts.get(src);
  if (font) return font;
  font = { family: `bbops-font-${fonts.size + 1}`, wrong: '' };
  fonts.set(src, font);
  const done = () => { for (const f of [...waiting]) f(); };
  font.ready = (async () => {
    try {
      // The whole range: a variable font then follows the weight and the width, another one stays as it is.
      const face = new FontFace(font.family, src.startsWith('data:') ? await (await fetch(src)).arrayBuffer() : `url(${JSON.stringify(src)})`, { weight: '1 1000', stretch: '50% 200%' });
      await face.load();
      document.fonts.add(face);
    } catch { font.wrong = `the font ${src.startsWith('data:') ? 'in this project' : `"${src.slice(0, 80)}"`} could not be read: it has to be a WOFF2, WOFF, TTF or OTF file`; }
    done();
  })();
  return font;
}

// The type of the house (brand kit 05) travels with the runtime: a Text whose font names Anybody gets that file when it
// has none of its own, on every page (the studio, a player, a render), not only where a style sheet has it.
export const HOUSE_FONT = new URL('../../../studio/fonts/Anybody-Variable.ttf', import.meta.url).href;
// The file a Text reads its letters from: its own, or that of the house.
export const fileOf = (p) => p.file || (/\banybody\b/i.test(p.font || '') ? HOUSE_FONT : '');
// The families of a Text: its file first, then what "font" says.
export const familyOf = (p) => { const f = fontOf(fileOf(p)); return f && !f.wrong ? `${f.family}, ${p.font}` : p.font; };

// ---------------------------------------------------------------- the size
// el: the element of the text, styled but for its size. w, h: the canvas in CSS pixels, or the block of a Layout the
// text stands in: then "min" and "max" hold the size of its letters. Sets the size, and how lines break.
export function setSize(el, p, w, h) {
  findSize(el, p, w, h);
  if (!p.in || !(p.min > 0 || p.max > 0)) return;
  const now = parseFloat(el.style.fontSize), to = within(now, p.min, p.max);
  if (to !== now) el.style.fontSize = to + 'px';
}
function findSize(el, p, w, h) {
  const s = el.style, wide = p.width / 100 * w, high = (p.height ?? 100) / 100 * h;
  Object.assign(s, { whiteSpace: 'pre-wrap', width: 'max-content', maxWidth: wide + 'px' });
  if (!['width', 'box'].includes(p.fit) || !String(p.text).trim()) { s.fontSize = p.size / 100 * h + 'px'; return; }
  const now = (k) => parseFloat(getComputedStyle(el)[k]) || 0, TRY = 100;
  s.fontSize = TRY + 'px';
  if (p.fit === 'width') {
    Object.assign(s, { whiteSpace: 'pre', maxWidth: 'none' });
    s.fontSize = (TRY * wide / Math.max(now('width'), 0.01)).toFixed(2) + 'px';
    return;
  }
  // The longest word has to fit, and all lines together.
  Object.assign(s, { width: 'min-content', maxWidth: 'none' });
  let low = 0.1, top = Math.min(TRY * wide / Math.max(now('width'), 0.01) * 0.9995, high / Math.max(+p.leading, 0.1));
  Object.assign(s, { width: 'max-content', maxWidth: wide + 'px' });
  const fits = (size) => { s.fontSize = size + 'px'; return now('height') <= high + 0.01; };
  if (!fits(top)) {
    for (let k = 0; k < 14; k++) { const mid = (low + top) / 2; if (fits(mid)) low = mid; else top = mid; }
    top = low;
  }
  s.fontSize = Math.max(0.1, Math.floor(top * 100) / 100) + 'px';
}

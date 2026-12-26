// bbops live — the letters of a Text as points.
//
// The browser sets the text as a whole, and the place of every letter is read from that (a Range per
// letter): letters that are set one by one lose their kerning. One row per visible letter in reading order,
// so the same text gives the same rows whatever the font, the format or the line breaks. Spaces get no row.
//
// What goes to the GPU is laid out as in Curves to Points (curves/nodes.js), 3 texels per point:
//
//   0  x, y (the middle, CSS pixels), turn (0), size (half the font size, CSS pixels)
//   1  the colour of the text
//   2  the table beside the points: word, line, place, advance (BESIDE). Nodes read it by name through the
//      row number, so it takes none of the four numbers a point carries for itself.

import { pane } from '../core/pane.js';
import { POINTS_MAX, POINTS_W, TEXELS } from '../curves/nodes.js';

export const BESIDE = ['word', 'line', 'place', 'advance'];

export const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' }); // the same cut on every computer
// Scripts whose letters are joined: cut loose they would get another shape, so a word of them stays one piece.
const JOINED = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Nko}\p{Script=Mandaic}\p{Script=Adlam}]/u;
const UNSEEN = /^[\p{Cf}\p{Cc}\p{Z}]+$/u; // a soft hyphen, a zero-width space

// The letters (or the words) of a text, in order: [{ from, to, word }], places in the text.
export function pieces(text, per) {
  const list = [];
  let word = 0;
  for (const m of text.matchAll(/\S+/g)) {
    if (UNSEEN.test(m[0])) continue;
    if (per === 'word' || JOINED.test(m[0])) list.push({ from: m.index, to: m.index + m[0].length, word });
    else for (const g of graphemes.segment(m[0])) if (!UNSEEN.test(g.segment)) list.push({ from: m.index + g.index, to: m.index + g.index + g.segment.length, word });
    word++;
  }
  return list.slice(0, POINTS_MAX);
}

// How many points a text gives, without a page to set it on (for lines: the most it can be).
export const countPieces = (text, per) => pieces(String(text ?? ''), per === 'line' ? 'word' : per).length;

// Where they stand on the page now: [{ x, y, word, line, place, advance, text, left, top, gap }] in CSS pixels. el: the element of
// the Text. text: the piece itself, left and top: the corner of its box (for drawing it again, see type.js). gap: how many spaces stand before it on its line.
const range = typeof document === 'undefined' ? null : document.createRange();
// A Text that writes one label for every point has an element for each: its letters then have that label as their line.
export function measure(el, per, fontSize, tracking) {
  // Cards (design.js): one piece for every card, the whole card. Its text is empty: the card itself is what a Render Type shows.
  if (el.firstElementChild?.classList.contains('bbops-live-card')) return [...el.children].slice(0, POINTS_MAX).map((e, i) => {
    const r = pane.rect(e.getBoundingClientRect());
    // (wide: of a card of its own HTML, how wide what it shows is, when its CSS makes that narrower than its box: a name in a pill)
    const own = e.dataset.cardOf !== undefined && e.firstElementChild ? e.firstElementChild.getBoundingClientRect().width : 0;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, word: i, line: i, place: 0, advance: r.width, left: r.left, top: r.top, text: '', gap: 0, card: e, high: r.height, ...(own > 0 && own < r.width ? { wide: own } : null) };
  });
  if (!el.firstElementChild) return measureOne(el.firstChild, per, fontSize, tracking);
  let words = 0;
  return [...el.children].flatMap((e, line) => {
    const list = measureOne(e.firstChild, per, fontSize, tracking), from = words;
    words += Math.max(-1, ...list.map((q) => q.word)) + 1;
    return list.map((q) => ({ ...q, line, word: q.word + from }));
  }).slice(0, POINTS_MAX);
}
function measureOne(node, per, fontSize, tracking) {
  const list = [];
  if (!node) return list;
  let line = -1, at = 0;
  for (const p of pieces(node.data, per === 'word' ? 'word' : 'letter')) {
    range.setStart(node, p.from); range.setEnd(node, p.to);
    const r = pane.rect([...range.getClientRects()].find((q) => q.width > 0) || range.getBoundingClientRect());
    const y = (r.top + r.bottom) / 2;
    if (line < 0 || Math.abs(y - at) > fontSize * 0.3) { line++; at = y; }
    const last = list[list.length - 1];
    list.push({ gap: last?.line === line ? p.from - last.to : 0, left: r.left, right: r.right - tracking, top: r.top, y, word: p.word, line, from: p.from, to: p.to }); // (the space between letters comes after each of them)
  }
  const lines = [];
  for (const q of list) (lines[q.line] ||= []).push(q);
  const give = (q, place) => ({ x: (q.left + q.right) / 2, y: q.y, word: q.word, line: q.line, place, advance: q.right - q.left, left: q.left, top: q.top, text: node.data.slice(q.from, q.to), gap: q.gap || 0 });
  if (per === 'line') return lines.map((l) => give({ ...l[0], left: Math.min(...l.map((q) => q.left)), right: Math.max(...l.map((q) => q.right)), to: l[l.length - 1].to }, 0));
  return lines.flatMap((l) => l.map((q, i) => give(q, l.length > 1 ? i / (l.length - 1) : 0)));
}

// The same as texels: { n, rows, data }, rows of texels that hold something.
export function letterRows(list, fontSize, colour) {
  const n = list.length, rows = Math.ceil(n / POINTS_W) * TEXELS, row = POINTS_W * 4, data = new Float32Array(rows * row);
  list.forEach((q, i) => {
    const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * TEXELS * POINTS_W) * 4;
    data.set([q.x, q.y, 0, fontSize / 2], o);
    data.set([...colour, 1], o + row);
    data.set([q.word, q.line, q.place, q.advance], o + row * 2);
  });
  return { n, rows, data };
}

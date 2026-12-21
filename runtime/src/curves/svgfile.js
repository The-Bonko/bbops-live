// bbops live — an SVG file as curves.
//
// The browser reads the file, not this script: styles, classes, units, nested
// transforms and inherited colours are then simply right. That happens in a frame
// of its own in which no script runs and nothing can be loaded, so a file from
// somewhere else can do no harm and its styles do not reach the page.
//
// Text, pictures, masks and filters are left out; a gradient becomes its first colour.

import { ellipse, rect, polyline, parsePath, transform } from './geometry.js';

const APART = 'defs, clipPath, mask, symbol, pattern, marker'; // what is in these is not drawn by itself
const NS = 'http://www.w3.org/2000/svg';
const hrefOf = (el) => (el.getAttribute('href') || el.getAttribute('xlink:href') || '').trim();
const colour = (text, alpha) => {
  const m = text.match(/[\d.]+/g);
  return m && m.length >= 3 ? [m[0] / 255, m[1] / 255, m[2] / 255, (m[3] === undefined ? 1 : +m[3]) * alpha] : null;
};

// { shapes, w, h }, in the units of the file.
export async function readSVG(src) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const given = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
  if (given.localName !== 'svg' || given.querySelector('parsererror')) throw new Error('this is not an SVG file');
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin'); // and so no scripts
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', left: '-9999px', top: '0', width: '100px', height: '100px', border: '0' });
  frame.srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><body style="margin:0">';
  try {
    await new Promise((done) => { frame.onload = done; document.body.append(frame); });
    return shapesOf(frame.contentDocument, frame.contentWindow, given);
  } finally { frame.remove(); }
}

function shapesOf(doc, win, given) {
  const svg = doc.importNode(given, true), px = (k) => { const v = svg.getAttribute(k); return /^[\d.]+(px)?$/.test(v || '') ? parseFloat(v) : 0; };
  const box = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const [bx, by, w, h] = box.length === 4 && box[2] > 0 && box[3] > 0 ? box : [0, 0, px('width') || 100, px('height') || 100];
  // One unit of the file is one pixel in the frame.
  for (const [k, v] of [['viewBox', `${bx} ${by} ${w} ${h}`], ['width', w], ['height', h]]) svg.setAttribute(k, v);
  Object.assign(svg.style, { display: 'block', width: w + 'px', height: h + 'px', maxWidth: 'none', maxHeight: 'none' });
  doc.body.append(svg);
  // A <use> is a copy: write it out, so every shape is there by itself.
  for (let round = 0; round < 4; round++) for (const u of [...svg.querySelectorAll('use')]) {
    const ref = hrefOf(u), from = ref.startsWith('#') && doc.getElementById(ref.slice(1));
    if (!from || from.contains(u) || svg.querySelectorAll('*').length > 20000) { u.remove(); continue; }
    const g = doc.createElementNS(NS, 'g');
    for (const a of u.attributes) if (!/^(x|y|width|height|id|href|xlink:href)$/.test(a.name)) g.setAttribute(a.name, a.value);
    g.setAttribute('transform', `${u.getAttribute('transform') || ''} translate(${parseFloat(u.getAttribute('x')) || 0} ${parseFloat(u.getAttribute('y')) || 0})`);
    g.append(...(from.localName === 'symbol' ? [...from.childNodes] : [from]).map((n) => n.cloneNode(true)));
    u.replaceWith(g);
  }
  // A colour, or the first colour of a gradient.
  const paint = (text, alpha) => {
    if (text === 'none') return null;
    const url = text.match(/url\(["']?#([^"')]+)/);
    if (!url) return colour(text, alpha);
    let g = doc.getElementById(url[1]);
    for (let k = 0; g && k < 5 && !g.querySelector('stop'); k++) g = doc.getElementById(hrefOf(g).slice(1));
    const stop = g?.querySelector('stop'), s = stop && win.getComputedStyle(stop);
    return s ? colour(s.stopColor, alpha * parseFloat(s.stopOpacity)) : null;
  };
  const shapes = [];
  for (const el of svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')) {
    const m = !el.closest(APART) && el.getCTM(), cs = win.getComputedStyle(el);
    if (!m || cs.visibility !== 'visible') continue;
    let opacity = 1;
    for (let at = el; at !== doc.body; at = at.parentNode) { const s = win.getComputedStyle(at); opacity *= s.display === 'none' ? 0 : parseFloat(s.opacity); }
    if (!(opacity > 0)) continue;
    const v = (k) => el[k].baseVal.value, points = () => Array.from(el.points).flatMap((q) => [q.x, q.y]);
    const paths = ({
      path: () => parsePath(el.getAttribute('d') || ''),
      rect: () => [rect(v('x'), v('y'), v('width'), v('height'), v(el.hasAttribute('rx') ? 'rx' : 'ry'), v(el.hasAttribute('ry') ? 'ry' : 'rx'))],
      circle: () => [ellipse(v('cx'), v('cy'), v('r'), v('r'))], ellipse: () => [ellipse(v('cx'), v('cy'), v('rx'), v('ry'))],
      line: () => [polyline([v('x1'), v('y1'), v('x2'), v('y2')], false)],
      polyline: () => [polyline(points(), false)], polygon: () => [polyline(points(), true)],
    })[el.localName]().filter((q) => q.p.length > 2);
    if (!paths.length) continue;
    const ink = paint(cs.stroke, opacity * parseFloat(cs.strokeOpacity));
    shapes.push(...transform([{ paths, rule: cs.fillRule, fill: paint(cs.fill, opacity * parseFloat(cs.fillOpacity)),
      line: ink && { colour: ink, width: parseFloat(cs.strokeWidth) || 0, cap: cs.strokeLinecap, join: cs.strokeLinejoin } }], [m.a, m.b, m.c, m.d, m.e, m.f]));
  }
  return { shapes, w, h };
}

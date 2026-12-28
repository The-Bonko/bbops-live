// bbops live — the HTML node: a piece of HTML and CSS of your own, as Point Code is a piece of WGSL of your own.
//
// What Text, Menu and Layout cannot say (a price list, a card with an icon, a legend of your own) is written here in the
// two languages every designer and every agent knows best. It lies on the page as real HTML, so it is sharp, can be
// selected and is read by a screen reader. The graph gets back where it stands ("out", a mask of its boxes) and, when
// something reads it, what it looks like ("look", a picture of it that effects can bend).
//
//   numbers   a, b, c and d are wires: {a} in the text writes one, var(--a) in the CSS uses one. --t is the seconds.
//   style     every block has the style of the project as variables (var(--live-accent), tokens.js), and the CSS of
//             the style ("css" beside its colours) comes before its own: classes written once, used by every block.
//   clicks    an element with data-input="name" gives 1 (or its data-value) under that name when it is clicked, as the
//             page would (a Page In with that name hears it); a field with data-input gives what is typed in it.
//
// A project from somebody else runs in your studio, so no script runs: <script>, on… attributes, frames and addresses
// outside the project are taken out before anything reaches the page (cleanHtml, cleanCss). The browser moves nothing by
// itself either: CSS animations and transitions run on its own clock and not on the fixed step of the graph, so a render
// would show something else than the screen. Movement comes in on the wires.
//
// "look" is the block drawn into a picture: the HTML in an SVG (foreignObject), drawn to a canvas and sent to the video
// card. That works in every browser. It is only drawn again when what it shows changed, and on a phone at most 15 times a
// second while it plays (a render waits for every one). An SVG picture sees nothing of the page, so the fonts it uses go
// along inside it: those of the @font-face rules of the page and Anybody, the type of the house, as data: addresses.

import { pane } from '../core/pane.js';
import { SAYS, fillIn } from './holes.js';
import { cssOf } from './tokens.js';
import { HOUSE_FONT } from './textfit.js';

export const BOXES = 12; // the elements at the top of a block that make its mask
const EACH = ['x', 'y', 'w', 'h', 'r'];
const RISKS = [
  [/<\s*script\b/i, 'a <script> (no code of your own runs on the page)'],
  [/<\s*(iframe|object|embed|frame|base|meta|link|form)\b/i, 'a frame, a form or an element that loads something else'],
  [/\son[a-z]+\s*=/i, 'an on… attribute (use data-input for a click)'],
  [/javascript:/i, 'a javascript: address'],
  [/(src|href)\s*=\s*["']?\s*(https?:)?\/\//i, 'an address outside the project (a picture has to be a data: address)'],
];
const CSS_RISKS = [
  [/@import\b/i, 'an @import'],
  [/url\(\s*["']?\s*(?!data:|#)/i, 'a url() that is not a data: address'],
  [/\b(animation|transition)\s*:/i, 'an animation or transition (they run on the clock of the browser and not on the fixed step; move it with a wire and var(--a), or with var(--t))'],
];
// What would be taken out of a block, in words, for the check of a graph. Plain text: no page needed.
export function risksOf(html, css) {
  return [...RISKS.filter(([re]) => re.test(String(html ?? ''))), ...CSS_RISKS.filter(([re]) => re.test(String(css ?? '')))].map(([, say]) => say);
}

// ---------------------------------------------------------------- the node
const HTML_START = '<div class="card">\n  <h2>Open today</h2>\n  <p>until {a=17}:00</p>\n  <button data-input="more">More</button>\n</div>';
const CSS_START = '.card {\n  padding: 1.2em 1.6em;\n  border-radius: 1em;\n  background: var(--live-ground, #15171a);\n  color: var(--live-ink, #f2f2ee);\n}\nh2 { margin: 0 0 0.2em; font-size: 2em; }\np { margin: 0 0 0.8em; }\nbutton {\n  font: inherit; border: 0; border-radius: 2em;\n  padding: 0.4em 1.2em;\n  background: var(--live-accent, #ddff75);\n  color: #111;\n}';
export const htmlNode = {
  gizmo: { kind: 'html' }, // (its sides are its width, the dot at the bottom right the size of 1em: studio/gizmo.js)
  group: 'Generate', title: 'HTML', also: ['CSS', 'HTML and CSS', 'Web', 'Markup', 'Card', 'Panel', 'Info panel', 'Price list', 'Legend', 'HUD', 'Overlay', 'DOM', 'Element', 'Div', 'Own design', 'Code'],
  topics: ['Layout>text', 'Interaction'], after: ['dropshadow', 'warp', 'blur', 'wetglass'],
  icon: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  uses: ['an info panel or a price list of your own design on a screen in a museum or a shop', 'labels, a legend or a HUD beside data and tracking, written by an agent in a few lines'],
  help: 'A piece of HTML and CSS of your own, on the page as real HTML: sharp, selectable and read by a screen reader. For what Text, Menu and Layout have no parameter for. ' +
    'Numbers come in on "a" to "d": {a} in the text writes one ({a:0.0} with one digit, {a=17} says 17 until a wire gives one), var(--a) in the CSS is one, and var(--t) is the seconds and var(--u) 1% of the canvas height. ' +
    'Every block has the colours, fonts and sizes of the style of the project as variables (var(--live-accent), var(--live-body-font)), and the "css" of the style comes before its own CSS, so classes written there once work in every HTML node. ' +
    'An element with data-input="name" gives 1 under that name when it is clicked (or what its data-value says), and a field with data-input gives what is typed: a Page In with that name hears it, and a Text with {name} writes it. ' +
    '"out" is where its elements stand (the boxes of the elements at the top of the block, with their round corners), for effects around it. "look" is the block as a picture, for effects on it: a Warp, a Blur, Cards. While "look" is read the real HTML stays on the page but cannot be seen (see "page"), so what you see is the effect. ' +
    'When a work with a Page node is published, the headings, words and links of the block are written into the page itself, so a search engine reads them before anything runs. ' +
    'In "look" the fonts of the page (its @font-face rules) and Anybody show, beside those of the computer, and pictures as data: addresses. No script runs and nothing moves by itself: <script>, on… attributes, frames, addresses outside the project, CSS animations and transitions are taken out; moving comes in on the wires.',
  in: SAYS.map((name) => ({ name, type: 'value', help: `a number: {${name}} in the text, var(--${name}) in the CSS` })),
  grow: { names: SAYS, min: 1 },
  types: { out: { type: 'mono', label: 'mask' }, look: 'color' },
  params: {
    html: { tab: 'HTML', v: HTML_START, code: true, dom: true, wire: false, port: false, help: 'the HTML of the block. {a} writes the number on "a"; data-input="name" on an element gives a click or what is typed under that name' },
    css: { tab: 'HTML', v: CSS_START, code: true, dom: true, wire: false, port: false, help: 'the CSS of the block. It holds only inside this block. var(--a) to var(--d) are the numbers on the wires, var(--t) the seconds, var(--live-…) the style of the project, var(--u) 1% of the canvas height. 1em is "size"' },
    size: { tab: 'Place', v: 2.2, min: 0.5, max: 20, soft: [1, 6], dom: true, help: 'how large 1em is, in % of the canvas height: everything in em grows with the canvas' },
    x: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas width' },
    y: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas height' },
    width: { tab: 'Place', v: 40, min: 2, max: 100, dom: true, help: 'how wide the block is, in % of the canvas width; its height is what its HTML needs' },
    anchor: { tab: 'Place', v: 'middle', choice: ['middle', 'top left', 'top', 'bottom'], dom: true, help: 'which point of the block stands at x and y' },
    page: { tab: 'Place', v: 'auto', choice: ['auto', 'always', 'never'], dom: true, help: 'whether the real HTML can be seen. "auto": yes, unless "look" is read (then you see the effect on it). It always stays on the page for clicks and for a screen reader' },
    ...Object.fromEntries(Array.from({ length: BOXES }, (_, i) => EACH.map((k) => [`b${i}${k}`, { v: 0, hidden: true }])).flat()), // filled in by the runtime
  },
  out: {
    out: (c) => `  let at: vec2f = p * U.cell;\n  var m: f32 = 0.0;\n${Array.from({ length: BOXES }, (_, i) => {
      const u = (k) => c.u(`b${i}${k}`);
      return `  { let hw: vec2f = vec2f(${u('w')}, ${u('h')}) * 0.5; let r: f32 = min(${u('r')}, min(hw.x, hw.y)); let e: vec2f = abs(at - vec2f(${u('x')}, ${u('y')}) - hw) - hw + r; let d: f32 = length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r; m = max(m, select(0.0, clamp(0.5 - d, 0.0, 1.0), hw.x > 0.0 && hw.y > 0.0)); }\n`;
    }).join('')}  return vec4f(m);`,
    look: (c) => `  return ${c.sheet()}At(p);`,
  },
};

// A word for the check of a graph (hints.js): what of a block would not reach the page.
export function htmlHints({ nodes = {} }) {
  const said = [];
  for (const [id, n] of Object.entries(nodes)) {
    if (n?.type !== 'html' || n.bypass) continue;
    const risks = risksOf(n.params?.html ?? HTML_START, n.params?.css ?? CSS_START);
    if (risks.length) said.push([id, `has ${risks.join(', ')}. That is taken out before the block reaches the page`]);
  }
  return said;
}

// ---------------------------------------------------------------- for a crawler (no page needed)
// The words, headings and links of a block as plain HTML, to write into the page itself when a work is published
// (pagemeta.js, tools/pagebake.mjs): a search engine reads it without running anything, and once the graph runs the
// real block takes over. Only tags that say something about the text stay, with no attributes but a safe href and an
// alt; what holds code or loads something goes with all it holds. A hole says what it says until a wire gives a number
// ({a=17} is 17), or nothing.
const SAYING = new Set('a abbr b blockquote br caption cite code dd del dfn dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre q s samp small strong sub sup table tbody td tfoot th thead time tr u ul'.split(' '));
const GONE = /<\s*(script|style|iframe|object|embed|template|noscript|svg|math|textarea|select|button)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;
const attr = (attrs, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attrs); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null; };
const plainAttr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export function staticHtml(html) {
  const text = String(html ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*$/, '') /* (a tag left open at the end would run on into the page) */.replace(GONE, (m, tag) => (tag.toLowerCase() === 'button' ? m.replace(/<[^>]*>/g, ' ') : ''));
  const holes = text.replace(/\{([^{}:=|]+)(?:=([^{}:]*))?(?::[^{}]*)?\}/g, (all, name, other) => (other !== undefined ? other : ''));
  return holes.replace(/<\s*(\/?)\s*([a-zA-Z][\w-]*)([^>]*)>/g, (all, close, name, attrs) => {
    const tag = name.toLowerCase();
    if (!SAYING.has(tag)) return /^(div|section|article|header|footer|main|nav|aside|label|fieldset|legend|details|summary)$/.test(tag) ? (close ? '\n' : '') : '';
    if (close) return `</${tag}>`;
    if (tag === 'a') { const href = attr(attrs, 'href'); return href && goodLink(href) ? `<a href="${plainAttr(href)}">` : '<a>'; }
    if (tag === 'img') { const alt = attr(attrs, 'alt'); return alt ? `<span>${plainAttr(alt)}</span>` : ''; } // (a picture of the block is a data: address: its words are enough)
    return `<${tag}>`;
  }).replace(/\n\s*\n+/g, '\n').trim();
}

// ---------------------------------------------------------------- cleaning (in the browser)
const TAGS = new Set(('a abbr address article aside b bdi bdo blockquote br button caption cite code col colgroup data dd del details dfn div dl dt em fieldset figcaption figure footer ' +
  'h1 h2 h3 h4 h5 h6 header hgroup hr i img input ins kbd label legend li main mark menu meter nav ol optgroup option output p picture pre progress q rp rt ruby s samp section select ' +
  'small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul var wbr').split(' '));
const SVG_TAGS = new Set('svg g path circle ellipse line polyline polygon rect text tspan defs lineargradient radialgradient stop clippath mask pattern symbol use title desc'.split(' '));
const ADDRESS = ['href', 'src', 'srcset', 'xlink:href', 'action', 'formaction', 'poster', 'background', 'ping', 'srcdoc'];
const goodLink = (v) => /^(https?:|mailto:|tel:|#)/i.test(v.trim()) && !/^https?:\/\/[^/]*@/i.test(v.trim());
// A CSS escape that stands for a letter, a digit or one of ( - @ : is written as that character first, so u\rl( and \75 rl(
// are seen as the url( a browser reads in them (an escape for a quote or a backslash stays, so strings stay strings).
const unescaped = (css) => css.replace(/\\([0-9a-fA-F]{1,6})[ \t\n]?|\\([^\n0-9a-fA-F])/g, (all, hex, ch) => { const c = hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff) || 0xfffd) : ch; return /^[A-Za-z0-9(@:-]$/.test(c) ? c : all; });
// The CSS only as far as its braces close: a } too many would close the block it is put in (the @scope of a Text's cards)
// and make the rest CSS of the whole page.
function closed(css) {
  let depth = 0, quote = null;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 1; }
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth < 0) return css.slice(0, i);
  }
  return css + '}'.repeat(depth);
}
export function cleanCss(css) {
  return closed(unescaped(String(css ?? ''))
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\(\s*(['"]?)(?!data:|#)[^)]*\)/gi, 'none')
    .replace(/(-webkit-)?image-set\s*\(/gi, 'none-set(') // (its plain strings are addresses too)
    .replace(/expression\s*\(|-moz-binding|behavior\s*:/gi, '')
    .replace(/<\/?\s*style/gi, ''));
}
// An attribute of SVG can hold a url() too (fill, mask, filter, cursor): only one to a place in the block itself (#id).
const outside = (v) => /url\s*\(\s*['"]?\s*(?!#)|image-set\s*\(/i.test(unescaped(v));
// The HTML as elements that may be on the page: an element of another kind goes with all it holds, an attribute that
// runs or loads something goes, a link stays a link.
export function cleanHtml(html, doc = document) {
  const parsed = new DOMParser().parseFromString(`<!DOCTYPE html><body>${String(html ?? '')}</body>`, 'text/html'); // (a script in it never runs: the document is not shown)
  const out = doc.createElement('div'), taken = [];
  const walk = (from, to) => {
    for (const n of [...from.childNodes]) {
      if (n.nodeType === 3) { to.append(doc.createTextNode(n.data)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.localName.toLowerCase(), svg = n.namespaceURI === 'http://www.w3.org/2000/svg';
      if (!(svg ? SVG_TAGS.has(tag) : TAGS.has(tag))) { taken.push(`<${tag}>`); continue; }
      const el = svg ? doc.createElementNS(n.namespaceURI, n.localName) : doc.createElement(tag);
      for (const a of [...n.attributes]) {
        const k = a.name.toLowerCase();
        if (k.startsWith('on')) { taken.push(k); continue; }
        if (k === 'style') { el.setAttribute('style', cleanCss(a.value)); continue; }
        if (ADDRESS.includes(k)) {
          const v = a.value.trim();
          if (tag === 'a' && k === 'href' && goodLink(v)) { el.setAttribute('href', v); if (!v.startsWith('#')) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); } continue; }
          if (k === 'src' && /^data:image\//i.test(v)) { el.setAttribute('src', v); continue; }
          if (svg && (k === 'href' || k === 'xlink:href') && v.startsWith('#')) { el.setAttribute('href', v); continue; }
          taken.push(k); continue;
        }
        if (outside(a.value)) { taken.push(k); continue; }
        try { el.setAttribute(a.name, a.value); } catch { /* a name the page does not take */ }
      }
      if (tag === 'button' && !el.hasAttribute('type')) el.setAttribute('type', 'button');
      to.append(el);
      walk(n, el);
    }
  };
  walk(parsed.body, out);
  return { el: out, taken };
}

// ---------------------------------------------------------------- fonts
// The fonts the page has by an @font-face rule, and the house type, which travels with the runtime: [{ family, url, more }]
// (more: the weight, width and style the rule says). A sheet of another site cannot be read and gives none.
function facesOnPage(doc = document) {
  const out = [];
  for (const sheet of doc.styleSheets) {
    let rules; try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (r.constructor?.name !== 'CSSFontFaceRule') continue;
      const family = r.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), m = /url\(\s*["']?([^"')]+)/.exec(r.style.getPropertyValue('src'));
      if (!family || !m || m[1].startsWith('data:')) continue;
      const more = ['font-weight', 'font-stretch', 'font-style'].map((k) => [k, r.style.getPropertyValue(k)]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v};`).join(' ');
      out.push({ family, url: new URL(m[1], sheet.href || doc.baseURI).href, more });
    }
  }
  if (!out.some((f) => /^anybody$/i.test(f.family))) out.push({ family: 'Anybody', url: HOUSE_FONT, more: 'font-weight: 100 900; font-stretch: 50% 150%;' });
  return out;
}
const asData = new Map(); // address -> a promise of the file as a data: address, or null
const dataOf = (url) => {
  if (!asData.has(url)) asData.set(url, fetch(url).then((r) => (r.ok ? r.blob() : null)).then((b) => b && new Promise((done) => { const f = new FileReader(); f.onload = () => done(f.result); f.onerror = () => done(null); f.readAsDataURL(b); })).catch(() => null));
  return asData.get(url);
};
// The @font-face rules a block needs, with the files inside: only the families its CSS, its HTML or the style name.
async function facesFor(text) {
  const said = text.toLowerCase(), wanted = facesOnPage().filter((f) => said.includes(f.family.toLowerCase()));
  const rules = await Promise.all(wanted.map(async (f) => { const d = await dataOf(f.url); return d ? `@font-face { font-family: "${f.family}"; src: url("${d}"); ${f.more} }` : ''; }));
  return rules.join('\n');
}
// The house type on the page itself, for a block that names it on a page without a rule for it (a page of your own).
function houseOnPage(text) {
  if (!/anybody/i.test(text) || [...document.fonts].some((f) => /^["']?anybody["']?$/i.test(f.family)) || facesOnPage().some((f) => f.url !== HOUSE_FONT && /^anybody$/i.test(f.family))) return;
  const face = new FontFace('Anybody', `url(${JSON.stringify(HOUSE_FONT)})`, { weight: '100 900', stretch: '50% 150%' });
  document.fonts.add(face); face.load().catch(() => {});
}
// A phone draws "look" at most this often while it plays (ms between two), so a block that changes at every step does
// not take the time of the simulation.
const PHONE_GAP = 1000 / 15;
const onPhone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;

// ---------------------------------------------------------------- on the page
const BASE = `.live-html { position: relative; line-height: 1.3; color: var(--live-ink, inherit); font-family: var(--live-body-font, system-ui, sans-serif); }
.live-html, .live-html *, .live-html *::before, .live-html *::after { box-sizing: border-box; animation: none !important; transition: none !important; }
.live-html > * { pointer-events: auto; }
.live-html img, .live-html svg { max-width: 100%; }
[data-input] { cursor: pointer; }
input[data-input], textarea[data-input], select[data-input] { cursor: auto; }
`;
const SHIFT = { middle: ['-50%', '-50%'], 'top left': ['0', '0'], top: ['-50%', '0'], bottom: ['-50%', '-100%'] };
const num = (v) => (Number.isFinite(+v) ? String(+(+v).toFixed(5)) : '0');
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// list: [{ id, params, sheet }] from compile.js. put(key, value): a number of the graph (the boxes).
// look: the style of the project (style.js), or null. backend: for "look".
export function createHtmls(list, { put, look = null, backend = null, changed = () => {} }) {
  const layer = document.createElement('div');
  layer.className = 'bbops-live-html';
  Object.assign(layer.style, { position: pane.position(), inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '1' });
  pane.lay(layer); pane.host().append(layer);
  const vars = cssOf(look), shared = cleanCss(look?.css || ''), problems = [];
  let words = () => undefined;
  const give = (name, value) => document.dispatchEvent(new CustomEvent('bbops-live:input', { detail: { name, value } }));
  const items = list.map((h) => {
    const host = document.createElement('div');
    host.dataset.liveHtml = h.id;
    host.style.position = 'absolute';
    const root = host.attachShadow({ mode: 'open' }), rules = document.createElement('style'), box = document.createElement('div');
    box.className = 'live-html';
    root.append(rules, box);
    for (const [k, v] of Object.entries(vars)) box.style.setProperty(k, v);
    const t = { ...h, params: { ...h.params }, host, rules, box, holes: [], said: {}, version: 1, drawn: 0, busy: null, taken: [] };
    box.addEventListener('click', (e) => {
      const el = e.target.closest?.('[data-input]');
      if (!el || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const v = el.dataset.value;
      give(el.dataset.input, v === undefined ? 1 : Number.isFinite(+v) && v.trim() !== '' ? +v : v);
    });
    const typed = (e) => { const el = e.target; if (el?.dataset?.input && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) give(el.dataset.input, el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.type === 'range' || el.type === 'number' ? +el.value : el.value); };
    box.addEventListener('input', typed); box.addEventListener('change', typed);
    box.addEventListener('keydown', (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.stopPropagation(); }); // (a key typed in a field is no shortcut)
    layer.append(host);
    fill(t); dress(t);
    return t;
  });
  function fill(t) {
    const { el, taken } = cleanHtml(t.params.html);
    t.taken = taken;
    t.box.replaceChildren(...el.childNodes);
    t.holes = [];
    const walker = document.createTreeWalker(t.box, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.includes('{')) t.holes.push({ n, text: n.data });
    t.rules.textContent = BASE + shared + '\n' + cleanCss(t.params.css);
    t.faces = null; houseOnPage(t.rules.textContent + t.params.html + Object.values(vars).join(' '));
    t.said = {}; say(t);
    if (t.box.children.length > BOXES) problems.push([t.id, `has ${t.box.children.length} elements at the top: only the first ${BOXES} are in its mask. Put them in one element`]);
  }
  function dress(t) {
    const p = t.params, [sx, sy] = SHIFT[p.anchor] || SHIFT.middle, seen = p.page === 'always' || (p.page !== 'never' && !(t.read ?? t.sheet)); // (read: an effect reads its look, not only a preview)
    Object.assign(t.host.style, { left: p.x + '%', top: p.y + '%', width: p.width + '%', transform: `translate(${sx}, ${sy})`, opacity: seen ? '' : '0' });
    t.box.style.fontSize = (pane.h * p.size / 100).toFixed(3) + 'px';
    t.box.style.setProperty('--u', (pane.h / 100).toFixed(4) + 'px');
    t.version++;
  }
  // The numbers on the wires and the seconds, in the text and as variables. Only what changed is written.
  function say(t, value = () => null, time = 0) {
    let moved = false;
    const wired = {};
    for (const name of SAYS) {
      const v = value(t.id, name);
      if (v !== null && v !== undefined) wired[name] = v;
      const css = v === null || v === undefined ? null : num(v);
      if (t.said[name] !== css) { t.said[name] = css; if (css === null) t.box.style.removeProperty('--' + name); else t.box.style.setProperty('--' + name, css); moved = true; }
    }
    const tt = num(time);
    if (t.said.t !== tt && /--t\b/.test(t.params.css + t.params.html)) { t.said.t = tt; t.box.style.setProperty('--t', tt); moved = true; }
    for (const h of t.holes) { const s = fillIn(h.text, { wired, word: words }); if (h.n.data !== s) { h.n.data = s; moved = true; } }
    if (moved) t.version++;
  }
  // Where the elements at the top stand, in pixels of the canvas, for "out".
  function measure(t) {
    const kids = [...t.box.children].slice(0, BOXES);
    for (let i = 0; i < BOXES; i++) {
      const el = kids[i], r = el ? pane.rect(el.getBoundingClientRect()) : null;
      const vals = r ? [r.left, r.top, r.width, r.height, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0] : [0, 0, 0, 0, 0];
      EACH.forEach((k, j) => put(`${t.id}_b${i}${k}`, vals[j]));
    }
  }
  // "look": the block in an SVG, drawn to a canvas as large as the picture and sent to the video card.
  const canvas = document.createElement('canvas');
  // As a data: address (a blob: address would make the canvas tainted). faces: the @font-face rules, already written out
  // for an address, once per block, as they hold the files of the fonts.
  function svgOf(t, w, h, faces = '') {
    const W = pane.w, H = pane.h, hostStyle = t.host.getAttribute('style').replace(/opacity:[^;]*;?/, ''), box = new XMLSerializer().serializeToString(t.box);
    const all = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden"><style>${'${FACES}'}\n${xml(t.rules.textContent)}</style><div style="${xml(hostStyle)}">${box}</div></div></foreignObject></svg>`, [head, tail] = all.split('${FACES}');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(head) + faces + encodeURIComponent(tail);
  }
  async function draw(t, w, h, live) {
    const want = `${t.version} ${w} ${h} ${pane.w} ${pane.h}`;
    if (t.drawn === want) return;
    if (t.busy) { t.again = true; return t.busy; }
    if (live && gap && performance.now() - (t.at || -1e9) < gap) { if (!t.later) t.later = setTimeout(() => { t.later = null; changed(); }, gap); return; } // (the next picture draws it)
    t.at = performance.now();
    t.busy = (async () => {
      try {
        t.faces ??= encodeURIComponent(xml(await facesFor(t.rules.textContent + t.params.html + Object.values(vars).join(' '))));
        const img = new Image();
        img.src = svgOf(t, w, h, t.faces);
        await img.decode();
        if (dead) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        backend.uploadSheet('sheet_' + t.id, canvas, w, h);
        t.drawn = want; t.wrong = '';
        changed();
      } catch (e) { t.wrong = `could not be drawn into "look" (${e.message || 'the browser refused'})`; t.drawn = want; }
    })();
    await t.busy; t.busy = null;
    if (t.again) { t.again = false; return draw(t, w, h, live); }
  }
  let dead = false, size = '';
  const gap = onPhone() ? PHONE_GAP : 0;
  return {
    items,
    has: (k) => items.some((t) => k.startsWith(t.id + '_') && k.slice(t.id.length + 1) in t.params),
    set(k, v) {
      const t = items.find((q) => k.startsWith(q.id + '_') && k.slice(q.id.length + 1) in q.params), name = k.slice(t.id.length + 1);
      if (t.params[name] === v) return;
      t.params[name] = v;
      if (name === 'html' || name === 'css') fill(t); else dress(t);
      changed();
    },
    // Before the kernels of a picture: the numbers, then where everything stands. w, h: the size of the picture.
    // value(id, name): a number on a wire (index.js: said); word(name): what the page gave under a name.
    // live: false in a render, which draws every step.
    update({ value, word, time, w, h, live = true }) {
      words = word || words;
      const now = `${pane.w} ${pane.h}`;
      if (now !== size) { size = now; pane.lay(layer); for (const t of items) dress(t); }
      for (const t of items) { say(t, value, time); measure(t); if (t.sheet && backend) draw(t, w, h, live); }
    },
    // The real HTML as it stands on the page, drawn onto a canvas of w by h (the picture of the canvas under it): for a
    // picture of the whole page, such as the sheet of tools/agent.mjs look. What is hidden on the page stays out.
    // Gives the ids it drew.
    async drawOn(ctx, w, h) {
      const drew = [];
      for (const t of items) {
        const p = t.params;
        if (!(p.page === 'always' || (p.page !== 'never' && !(t.read ?? t.sheet)))) continue;
        t.faces ??= encodeURIComponent(xml(await facesFor(t.rules.textContent + t.params.html + Object.values(vars).join(' '))));
        const img = new Image();
        img.src = svgOf(t, w, h, t.faces);
        try { await img.decode(); ctx.drawImage(img, 0, 0, w, h); drew.push(t.id); } catch { /* (the browser refused it: it is not in the picture) */ }
      }
      return drew;
    },
    // Everything of "look" is on the video card (a render waits for it at every step).
    settle: () => Promise.all(items.map((t) => t.busy || null)),
    get problems() { return [...problems, ...items.filter((t) => t.taken.length).map((t) => [t.id, `had ${[...new Set(t.taken)].join(', ')}: taken out, nothing of yours runs on the page`]), ...items.filter((t) => t.wrong).map((t) => [t.id, t.wrong])]; },
    destroy() { dead = true; for (const t of items) clearTimeout(t.later); layer.remove(); },
  };
}

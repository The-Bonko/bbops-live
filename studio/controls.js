// bbops live — the panel a client gets beside the picture: what a graph publishes (runtime/src/graph/published.js),
// as a narrow box over the canvas. The Player shows it; any page can, with three lines:
//
//   import { controls } from 'https://bbops.live/studio/controls.js';
//   const api = await mount({ src: 'work.live.json' });
//   controls({ panel: published(api.graph, describe()), set: (p) => api.set(p), build: (values) => … mount again with { values } });
//
// options
//   panel     what published() gives: { controls, presets }
//   set       (params) => …   a number, a colour or the words of a Text, by their key, while it runs (mount().set)
//   build     (values) => …   a change that builds (a choice, a text that is not the words of a Text): every value of the
//                             panel by its name, for mount({ values }). Left out: those controls are not shown
//   into      where the box goes (document.body)
//   side      'left' or 'right' ('left')
//   title     a line on top ('')
//   values    { name: value } to start from, instead of what the graph says (a look a client chose)
//   changed   (values) => …   after every change, for a page that keeps the look
//
// Gives { el, values(), set(values), show(on), destroy() }. H on the keyboard hides and shows it. Nothing here builds a
// kernel by itself: a slider is a uniform (mount().set), so dragging it never holds up the picture.

import { typing } from './menu.js';
import { randomValues } from '../runtime/src/graph/published.js';

const CSS = `
.bbc *{box-sizing:border-box}
.bbc{position:fixed;top:12px;z-index:2147483100;width:212px;max-height:calc(100% - 24px);overflow:auto;background:#08090bf2;color:#eceae4;
  font:11px/1.45 ui-monospace,"JetBrains Mono",Menlo,Consolas,monospace;border-radius:3px;padding:6px 8px 8px;box-shadow:0 2px 12px #0006;user-select:none}
.bbc.left{left:12px}.bbc.right{right:12px}.bbc[hidden]{display:none}
.bbc h2{font:inherit;font-weight:600;margin:0 0 4px;color:#DDFF75;letter-spacing:0}
.bbc details{border-top:1px solid #2a2c30}.bbc details:first-of-type{border-top:0}
.bbc summary{cursor:pointer;font-weight:600;padding:4px 0;list-style:none;display:flex;justify-content:space-between}
.bbc summary::-webkit-details-marker{display:none}.bbc summary::after{content:"+";color:#a3a5ab}.bbc details[open]>summary::after{content:"–"}
.bbc .r{display:grid;grid-template-columns:70px minmax(0,1fr) 34px;gap:4px;align-items:center;margin:3px 0;min-height:18px}
.bbc .r.w{grid-template-columns:70px minmax(0,1fr)}
.bbc label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#cfcdc6}
.bbc output{text-align:right;color:#a3a5ab;font-variant-numeric:tabular-nums}
.bbc input[type=range]{-webkit-appearance:none;appearance:none;height:16px;background:transparent;width:100%;margin:0}
.bbc input[type=range]::-webkit-slider-runnable-track{height:2px;background:#4a4c52}
.bbc input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:8px;height:12px;margin-top:-5px;background:#DDFF75;border-radius:1px}
.bbc input[type=range]::-moz-range-track{height:2px;background:#4a4c52}
.bbc input[type=range]::-moz-range-thumb{width:8px;height:12px;background:#DDFF75;border:0;border-radius:1px}
.bbc input[type=checkbox]{accent-color:#DDFF75;margin:0;justify-self:start}
.bbc input[type=color]{width:100%;height:16px;border:1px solid #33353a;background:none;padding:0}
.bbc input[type=text],.bbc textarea,.bbc select{font:inherit;width:100%;background:#1d1f23;color:#eceae4;border:1px solid #33353a;border-radius:2px;padding:1px 4px}
.bbc textarea{resize:vertical;min-height:34px}
.bbc .b{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}
.bbc button{font:inherit;background:#1d1f23;color:#eceae4;border:1px solid #33353a;border-radius:2px;padding:1px 6px;cursor:pointer}
.bbc button:hover{border-color:#6a6c72}.bbc button[aria-pressed=true]{background:#DDFF75;color:#08090b;border-color:#DDFF75}
.bbc :focus-visible{outline:1px solid #DDFF75;outline-offset:1px}
.bbc .busy{color:#a3a5ab;margin-top:4px}
.bbc .fold{display:none}
/* A phone: a small pill beside the picture, and on a tap a sheet of glass at the bottom that leaves the picture in view.
   A page with something of its own at the bottom moves both up (--bbc-pill, --bbc-sheet). */
@media (max-width:600px){
  .bbc{top:auto;bottom:var(--bbc-sheet,12px);max-height:50%;width:auto;touch-action:pan-y;background:#08090b8f;
    -webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);border:1px solid #ffffff1c;border-radius:16px;
    padding:2px 12px 10px;font-size:12px;box-shadow:0 4px 20px #0004}
  .bbc.left,.bbc.right{left:8px;right:8px}
  .bbc h2{display:none}
  .bbc .fold{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:0;border:0;background:none;color:#eceae4;font:600 13px Inter,system-ui,sans-serif;white-space:nowrap}
  .bbc .fold::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:#DDFF75}
  .bbc .fold::after{content:"×";margin-left:auto;font-weight:400;font-size:18px;color:#c9cbd0}
  .bbc.folded{bottom:var(--bbc-pill,12px);border-radius:19px;padding:0 14px;overflow:hidden}
  .bbc.folded.left{right:auto}.bbc.folded.right{left:auto}
  .bbc.folded>:not(.fold){display:none}
  .bbc.folded .fold::after{content:none}
  .bbc details{border-top-color:#ffffff1c}
  .bbc summary{padding:8px 0}
  .bbc .r{grid-template-columns:64px minmax(0,1fr) 36px;gap:8px;margin:0;min-height:34px}
  .bbc .r.w{grid-template-columns:64px minmax(0,1fr)}
  .bbc input[type=range]{height:34px}
  .bbc input[type=range]::-webkit-slider-thumb{width:16px;height:16px;margin-top:-7px;border-radius:50%}
  .bbc input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%}
  .bbc input[type=range]::-webkit-slider-runnable-track{background:#ffffff40}
  .bbc input[type=range]::-moz-range-track{background:#ffffff40}
  .bbc input[type=checkbox]{width:18px;height:18px}
  .bbc input[type=color]{height:28px;border-color:#ffffff26;border-radius:8px}
  .bbc input[type=text],.bbc textarea,.bbc select{font-size:16px;min-height:30px;background:#ffffff14;border-color:#ffffff1c;border-radius:8px;padding:2px 8px}
  .bbc .b{gap:6px;margin-top:8px}
  .bbc button:not(.fold){min-height:32px;padding:0 12px;background:#ffffff14;border-color:#ffffff1c;border-radius:16px}
  .bbc button[aria-pressed=true]:not(.fold){background:#DDFF75;border-color:#DDFF75}
}
`;

const toHex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const shown = (c, v) => (c.step >= 1 ? String(Math.round(v)) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));

export function controls({ panel, set = () => {}, build = null, into = document.body, side = 'left', title = '', values = {}, changed = () => {} } = {}) {
  if (!panel?.controls?.length) return null;
  if (!document.getElementById('bbc-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'bbc-css', textContent: CSS }));
  const list = panel.controls.filter((c) => !c.builds || build);
  const start = Object.fromEntries(list.map((c) => [c.name, structuredClone(c.v)]));
  const now = { ...start, ...Object.fromEntries(Object.entries(values).filter(([k]) => k in start)) };
  const box = document.createElement('div');
  box.className = 'bbc ' + (side === 'right' ? 'right' : 'left');
  box.setAttribute('role', 'group'); box.setAttribute('aria-label', title || 'Controls');
  const inputs = {};
  let wait = 0, busy = null;

  // A change: a value that runs goes to the page at once; one that builds waits a moment for the next.
  const give = (names) => {
    const run = {}, builds = names.some((n) => list.find((c) => c.name === n)?.builds);
    for (const n of names) { const c = list.find((x) => x.name === n); if (!c.builds) run[c.key] = c.kind === 'colour' ? toHex(now[n]) : now[n]; }
    if (Object.keys(run).length) set(run);
    if (builds) { clearTimeout(wait); busy.hidden = false; wait = setTimeout(async () => { await build({ ...now }); busy.hidden = true; }, 250); }
    changed({ ...now });
  };
  const field = (c) => {
    const id = 'bbc-' + c.name, row = document.createElement('div'), lab = document.createElement('label');
    lab.htmlFor = id; lab.textContent = c.label; if (c.help) lab.title = c.help;
    row.className = 'r'; row.append(lab);
    let input, out;
    if (c.kind === 'slider') {
      input = Object.assign(document.createElement('input'), { type: 'range', min: c.min, max: c.max, step: c.step || 'any' });
      out = document.createElement('output');
      input.oninput = () => { now[c.name] = +input.value; out.textContent = shown(c, now[c.name]); give([c.name]); };
      input.ondblclick = () => { now[c.name] = structuredClone(start[c.name]); put(c); give([c.name]); };
    } else if (c.kind === 'toggle') {
      input = Object.assign(document.createElement('input'), { type: 'checkbox' }); row.classList.add('w');
      input.onchange = () => { now[c.name] = input.checked ? 1 : 0; give([c.name]); };
    } else if (c.kind === 'colour') {
      input = Object.assign(document.createElement('input'), { type: 'color' }); row.classList.add('w');
      input.oninput = () => { now[c.name] = fromHex(input.value); give([c.name]); };
    } else if (c.kind === 'choice') {
      input = document.createElement('select'); row.classList.add('w');
      for (const o of c.choices) input.append(Object.assign(document.createElement('option'), { value: o, textContent: o }));
      input.onchange = () => { now[c.name] = input.value; give([c.name]); };
    } else {
      const long = String(c.v).length > 24 || String(c.v).includes('\n');
      input = Object.assign(document.createElement(long ? 'textarea' : 'input'), long ? { rows: 2 } : { type: 'text' }); row.classList.add('w');
      input.spellcheck = false;
      input.oninput = () => { now[c.name] = input.value; give([c.name]); };
    }
    input.id = id; if (c.help) input.title = c.help;
    row.append(input); if (out) row.append(out);
    inputs[c.name] = { input, out, c };
    return row;
  };
  // Shows a value in its field, without sending it.
  const put = (c) => {
    const { input, out } = inputs[c.name], v = now[c.name];
    if (c.kind === 'slider') { input.value = v; out.textContent = shown(c, v); }
    else if (c.kind === 'toggle') input.checked = v >= 0.5;
    else if (c.kind === 'colour') input.value = toHex(v);
    else input.value = v;
  };

  if (title) box.append(Object.assign(document.createElement('h2'), { textContent: title }));
  // On a phone the panel starts as a pill and opens on a tap (the button is not shown on a wider screen).
  const phone = matchMedia('(max-width:600px)');
  const fold = Object.assign(document.createElement('button'), { type: 'button', className: 'fold' });
  const folded = (on) => { box.classList.toggle('folded', on); fold.textContent = on ? 'Adjust' : title || 'Controls'; fold.setAttribute('aria-expanded', String(!on)); };
  fold.onclick = () => folded(!box.classList.contains('folded'));
  box.prepend(fold);
  folded(phone.matches);
  const tabs = [...new Set(list.map((c) => c.tab))];
  for (const tab of tabs) {
    const rows = list.filter((c) => c.tab === tab).map(field);
    if (!tab) { box.append(...rows); continue; }
    const d = document.createElement('details'), s = document.createElement('summary');
    d.open = tabs.length <= 3; s.textContent = tab; d.append(s, ...rows); box.append(d);
  }
  // The looks, a random one within the ranges, and back to how the graph came.
  const looks = (panel.presets || []).filter((p) => Object.keys(p.params).length);
  const bar = document.createElement('div'); bar.className = 'b';
  const press = (b) => { for (const x of bar.querySelectorAll('[aria-pressed]')) x.setAttribute('aria-pressed', String(x === b)); };
  const use = (vals, b) => {
    const names = Object.keys(vals).filter((k) => k in now && !same(now[k], vals[k]));
    for (const k of names) { now[k] = structuredClone(vals[k]); put(inputs[k].c); }
    if (names.length) give(names);
    press(b);
  };
  for (const p of looks) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: p.name, title: p.help || 'This look' });
    b.setAttribute('aria-pressed', 'false'); b.onclick = () => use(p.params, b); bar.append(b);
  }
  const rnd = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Random', title: 'Every number somewhere in its range' });
  rnd.onclick = () => use(randomValues(list), null);
  const back = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Reset', title: 'Back to how the work came' });
  back.onclick = () => use(start, null);
  bar.append(rnd, back);
  busy = Object.assign(document.createElement('div'), { className: 'busy', textContent: 'building…', hidden: true });
  box.append(bar, busy);
  for (const c of list) put(c);
  into.append(box);
  // What it starts from, when that is not what the graph says.
  const differs = Object.keys(now).filter((k) => !same(now[k], start[k]));
  if (differs.some((k) => !list.find((c) => c.name === k).builds)) { const run = {}; for (const k of differs) { const c = list.find((x) => x.name === k); if (!c.builds) run[c.key] = c.kind === 'colour' ? toHex(now[k]) : now[k]; } set(run); }

  const key = (e) => { if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) { box.hidden = !box.hidden; e.preventDefault(); } };
  addEventListener('keydown', key);
  return {
    el: box,
    values: () => ({ ...now }),
    set(vals) { use(vals, null); },
    show(on) { box.hidden = !on; },
    destroy() { clearTimeout(wait); removeEventListener('keydown', key); box.remove(); },
  };
}

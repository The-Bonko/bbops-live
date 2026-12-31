// bbops live — Table: rows of numbers as points.
//
// Every row is a point, and its columns are numbers with a name, so whatever reads points reads a table: a Curve
// Duplicate makes bars of it, a Points to Curves a line, a Render Points dots, a Text its labels. It is worked out in
// plain code before every picture (run.js), because curves and labels need it there; the kernels read the same numbers
// from a grid.
//
// Other numbers glide to their place: every row starts where it is, on the clock of the picture, so a render shows the
// same. A row is known by its first word ("Red" stays "Red" when the rows change places), else by its number.

import { inBlock, middleIn } from '../graph/layout.js';
import { fillIn } from '../graph/holes.js';
export { fillIn };

export const TABLE_ROWS = 4096; // more is no table but a file
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), ease = (k) => k * k * (3 - 2 * k);
const HEX = /^#[0-9a-f]{6}$/i, rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
// Colours that are told apart, also by most people who see fewer colours, on a dark and on a light ground.
export const EACH = ['#4C9BE8', '#F2A33A', '#3FB68B', '#E8648A', '#9B7BE8', '#C9C24A', '#4CC6D6', '#D9754A'].map(rgb);

// One line in cells. "a, b" or a; b, or with tabs, as a spreadsheet copies them. A cell in "quotes" may hold a comma.
function cells(line, by) {
  const out = [];
  let at = 0;
  while (at <= line.length) {
    while (line[at] === ' ') at++;
    if (line[at] === '"') {
      let s = '', i = at + 1;
      for (; i < line.length; i++) { if (line[i] !== '"') s += line[i]; else if (line[i + 1] === '"') { s += '"'; i++; } else break; }
      const end = line.indexOf(by, i + 1);
      out.push(s); at = end < 0 ? line.length + 1 : end + 1;
    } else { const end = line.indexOf(by, at); out.push(line.slice(at, end < 0 ? line.length : end).trim()); at = end < 0 ? line.length + 1 : end + 1; }
  }
  return out;
}
// 1200, -3.5, 1.200,50 no: a point is the decimal sign, or a comma when the cells are parted by something else. 40% is 40.
const numberOf = (s, comma) => { const t = s.replace(/\s|%$/g, '').replace(comma ? /,/ : /$^/, '.'); return t !== '' && Number.isFinite(+t) ? +t : null; };

// The lines of a song (LRC: [01:12.50] words) or the captions of a film (SRT, WebVTT: 00:01:12,500 --> 00:01:15,000 and
// the words below it), pasted as they are, as rows with "time" in seconds and "label": what a Cues node asks for. Captions
// get a row without words where one ends before the next begins, so they go away. null: it is neither.
const clock = (h, m, s) => (+h || 0) * 3600 + +m * 60 + +String(s).replace(',', '.');
const tidy = (s) => s.replace(/<[^>]*>|\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
export function cueRows(text) {
  const lines = String(text ?? '').split(/\r?\n/), rows = [];
  if (lines.some((l) => /^\s*\[\d+:\d+(?:[.:]\d+)?\]/.test(l))) {
    for (const l of lines) {
      const stamps = [], words = l.replace(/\[(\d+):(\d+(?:\.\d+)?)(?::(\d+))?\]/g, (_, m, s, f) => { stamps.push(clock(0, m, f ? `${s}.${f}` : s)); return ''; });
      for (const t of stamps) rows.push([t, tidy(words.replace(/^\s*\[[a-z]+:[^\]]*\]/i, ''))]);
    }
  } else if (lines.some((l) => /\d+:\d+[.,]\d+\s*-->/.test(l))) {
    const stamp = /(?:(\d+):)?(\d+):(\d+[.,]\d+)\s*-->\s*(?:(\d+):)?(\d+):(\d+[.,]\d+)/, cues = [];
    for (let i = 0; i < lines.length; i++) {
      const m = stamp.exec(lines[i]);
      if (!m) continue;
      const words = [];
      for (i++; i < lines.length && lines[i].trim() && !stamp.test(lines[i]); i++) words.push(lines[i]);
      if (i < lines.length && stamp.test(lines[i])) { i--; if (/^\d+$/.test(words[words.length - 1]?.trim() || '')) words.pop(); }
      cues.push([clock(m[1], m[2], m[3]), clock(m[4], m[5], m[6]), tidy(words.join(' '))]);
    }
    cues.sort((a, b) => a[0] - b[0]);
    cues.forEach(([from, till, words], k) => { rows.push([from, words]); if (!cues[k + 1] || cues[k + 1][0] > till + 0.05) rows.push([till, '']); });
  } else return null;
  rows.sort((a, b) => a[0] - b[0]);
  return 'time\tlabel\n' + rows.map(([t, words]) => `${+t.toFixed(3)}\t${words.replace(/\t/g, ' ').replace(/^"/, '\u201c')}`).join('\n');
}

// { columns: [{ name, kind: 'number' | 'text' | 'colour', digits }], rows: [{ name: value }] }
const read = new Map();
export function readTable(text) {
  const key = String(text ?? '');
  if (read.has(key)) return read.get(key);
  const lines = (cueRows(key) ?? key).split(/\r?\n/).filter((l) => l.trim()), by = ['\t', ';', ','].find((s) => lines[0]?.includes(s)) || ',', all = lines.map((l) => cells(l, by)), comma = by !== ',';
  const head = all[0] || [], titled = head.length > 0 && head.every((h) => h !== '' && numberOf(h, comma) === null && !HEX.test(h)), body = (titled ? all.slice(1) : all).slice(0, TABLE_ROWS);
  const wide = Math.max(head.length, ...body.map((r) => r.length), 0), columns = [], taken = new Set();
  for (let i = 0; i < wide; i++) {
    const own = body.map((r) => r[i] ?? '').filter((s) => s !== ''), kind = own.length && own.every((s) => HEX.test(s)) ? 'colour' : own.length && own.every((s) => numberOf(s, comma) !== null) ? 'number' : 'text';
    let name = titled ? head[i] || '' : '';
    if (!name) { name = kind === 'number' ? 'value' : kind === 'colour' ? 'colour' : 'label'; if (taken.has(name)) name += i + 1; }
    taken.add(name);
    columns.push({ name, kind, i, digits: kind === 'number' ? Math.min(6, Math.max(0, ...own.map((s) => (/[.,](\d+)%?$/.exec(comma ? s : s.replace(/,/g, '')) || ['', ''])[1].length))) : 0 });
  }
  const rows = body.map((r) => Object.fromEntries(columns.map((c) => [c.name, c.kind === 'number' ? numberOf(r[c.i] ?? '', comma) ?? 0 : r[c.i] ?? ''])));
  const got = { columns, rows };
  if (read.size > 100) read.clear();
  read.set(key, got);
  return got;
}
const numbersOf = (t) => t.columns.filter((c) => c.kind === 'number').map((c) => c.name);

// Looking for words ("find"): every row gets the number "match", the first of its numbers: 1 where every word stands in
// its words (big or small letters alike), 0 elsewhere. No words: 1 for all of them.
const seeks = (find) => String(find ?? '').trim() !== '';
const sought = new WeakMap(); // table: { words, got }, the last search of each
function searched(t, words) {
  if (sought.get(t)?.words === words) return sought.get(t).got;
  const want = words.toLowerCase().split(/\s+/).filter(Boolean), texts = t.columns.filter((c) => c.kind === 'text').map((c) => c.name);
  const got = { columns: [{ name: 'match', kind: 'number', i: -1, digits: 0 }, ...t.columns.filter((c) => c.name !== 'match')],
    rows: t.rows.map((r) => { const all = texts.map((k) => r[k]).join(' ').toLowerCase(); return { ...r, match: want.every((w) => all.includes(w)) ? 1 : 0 }; }) };
  sought.set(t, { words, got });
  return got;
}

// "value" is the first column of numbers when none is called that, as {value} is in a text.
const named = (name, names) => (name === 'value' && !names.includes(name) ? names[0] ?? name : name);

export const tableNode = {
  group: 'Points', title: 'Table', also: ['Data', 'CSV', 'Spreadsheet', 'Chart', 'Graph', 'Numbers', 'Rows', 'Infographic', 'Statistics', 'Excel'],
  help: 'Rows of numbers as points: one row is one point, and its columns are numbers with a name. Type them, or paste them from a spreadsheet; the first line holds the names. ' +
    'Without more the points stand next to each other; "across" and "up" name the columns that say where a point stands. "points" is where each number is, "axis" the same points on the line they start from. ' +
    'A Curve Duplicate makes bars of them, a Points to Curves a line, a Render Points dots, and a Text with these points in "points" writes a label at each: {label} and {value} are filled in. ' +
    'Other numbers glide to their place. A column of colours such as #ff8800 paints the points. The first four columns of numbers also go along to every node for points.',
  uses: ['the numbers of a chart', 'pins on a map, or the steps of a timeline, each with its label'],
  types: { points: 'points', axis: 'points' },
  params: {
    rows: { v: 'label, value\nRed, 12\nGreen, 30\nBlue, 21\nWhite, 8', text: true, lines: true, asset: true, table: true, help: 'one row a line, with commas, semicolons or tabs between the cells. The first line holds the names of the columns. The lines of a song with their times (LRC) or the captions of a film (SRT, WebVTT) can be pasted as they are: they become rows with "time" in seconds and "label", for a Cues' },
    address: { v: '', text: true, asset: true, help: 'an address the rows come from, instead of the ones above: a CSV file, or JSON such as a weather or stock service gives. The rows above stand there until it answers, and stay when it does not. The other site has to let pages read it. Never put a secret key in it: everybody who opens the page can see it' },
    part: { needs: 'address', v: '', code: true, line: true, help: 'which part of the JSON holds the rows, such as hourly or data.stations. Empty: the only list there is, or the whole as one row' },
    every: { needs: 'address', plain: true, v: 0, min: 0, max: 86400, soft: [0, 600], help: 'the seconds after which it asks again. 0 is once. A render asks once, before it starts' },
    lay: { v: 'across', choice: ['across', 'down', 'around'], fixed: true, help: 'how the rows follow each other when no column says so: next to each other, below each other, or around a ring in which every row has a part as large as its number' },
    up: { v: '', code: true, line: true, help: 'the column that says how far a point is from the axis, "value" for the first one with numbers (for "around": how large its part is). Empty: they all stand on the middle' },
    across: { v: '', code: true, line: true, help: 'the column that says where a point stands along the axis, such as a year. Empty: at equal distances, in the order of the rows' },
    low: { v: 0, min: -1000000, max: 1000000, soft: [0, 100], help: 'the number of "up" at the axis' },
    high: { v: 0, min: -1000000, max: 1000000, soft: [0, 100], help: 'the number of "up" at the other side. The same as "low": the largest number there is' },
    from: { v: 0, min: -1000000, max: 1000000, soft: [0, 100], help: 'the number of "across" at the start' },
    till: { v: 0, min: -1000000, max: 1000000, soft: [0, 100], help: 'the number of "across" at the end. The same as "from": the numbers there are, from the smallest to the largest' },
    grow: { tab: 'Motion', v: 1, min: 0, max: 1, help: 'how far the numbers have come: 0 is all on the axis, 1 is there. Keys on it build a chart up' },
    apart: { tab: 'Motion', v: 0.5, min: 0, max: 1, help: 'for "grow": 0 lets all rows come at once, 1 one after the other' },
    glide: { tab: 'Motion', v: 0.8, min: 0, max: 20, soft: [0, 3], help: 'the seconds in which other numbers go to their place' },
    x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
    y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
    width: { tab: 'Place', v: 100, min: 0, max: 300, help: 'in % of the canvas height, or of the width of its mask (for "around": of its height)' },
    height: { tab: 'Place', v: 60, min: 0, max: 300, help: 'in % of the canvas height, or of the height of its mask' },
    ...Object.fromEntries(Object.entries(inBlock()).filter(([k]) => !['min', 'max'].includes(k))),
    size: { tab: 'Point', v: 6, min: 0, max: 200, soft: [0.5, 40], help: 'radius of a point, in pixels' },
    paint: { tab: 'Point', v: 'one colour', choice: ['one colour', 'first to last', 'a colour each'], fixed: true, help: 'the colour of the points: one for all, from the first colour to the last, or eight colours that are easy to tell apart. A column of colours goes first' },
    colour: { show: { paint: ['one colour', 'first to last'] }, tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point, or of the first' },
    last: { show: { paint: ['first to last'] }, tab: 'Point', v: [0.3, 0.6, 1.0], help: 'the colour of the last point' },
    find: { tab: 'Find', v: '', code: true, line: true, help: 'words to look for. Every row then gets the number "match" (the first of its four): 1 where all of these words stand in its text, 0 elsewhere. {name} takes what people type in a Text with "field" on that name, while they type. A Point Style that reads "match" makes the rows that fit larger, or the others pale' },
    n: { v: -1, max: TABLE_ROWS, hidden: true }, // how many rows there are now, filled in by the runtime
  },
  count: (get) => Math.max(0, get('n') >= 0 ? get('n') : readTable(get('rows')).rows.length),
  names: (get) => (seeks(get('find')) ? ['match'] : []).concat(numbersOf(readTable(get('rows'))).filter((k) => !seeks(get('find')) || k !== 'match')).slice(0, 4),
  out: { points: (c) => kernel(c, 'q.xy'), axis: (c) => kernel(c, 'q.zw') },
};
const kernel = (c, at) => {
  const g = c.rows();
  c.lib('nopoint');
  return `  if (i >= u32(max(${c.u('n')}, 0.0) + 0.5)) { return noPoint(i); }
  let at: vec2i = vec2i(i32(i % 256u), i32(i / 256u) * 3);
  let q: vec4f = ${g}Raw(at);
  let own: vec4f = ${g}Raw(at + vec2i(0, 2));
  var r: Point = mkPoint(vec3f(${at} / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(${g}Raw(at + vec2i(0, 1)).rgb, 1.0), ${c.u('size')} / U.cell, 0.0, own.x, own.y);
  r.c = own.z;
  r.d = own.w;
  return r;`;
};

// ---------------------------------------------------------------- while it runs
// What a table holds and what it held: the numbers of every row as parts of the way, so they can glide. text(): what
// stands in "rows" now.
export function createTable(text) {
  let typed = text, now = null, was = null, since = 0, turn = 0, shown = null;
  const kept = [null, null]; // the last points, with and without foot: { v, out }, given again while nothing they depend on changed
  // Where the rows stand and how large they are, without the canvas: { key, u (along the axis), v (away from it), part, nums }.
  function solve(t, c) {
    const names = numbersOf(t), up = named(c.choice('up').trim(), names), across = c.choice('across').trim(), n = t.rows.length, first = t.columns.find((q) => q.kind === 'text')?.name;
    const upTo = names.includes(up), along = names.includes(across), all = (k) => t.rows.map((r) => r[k]);
    const low = c.num('low'), high = c.num('high') === low ? Math.max(low, ...(upTo ? all(up) : [])) : c.num('high');
    let a = c.num('from'), b = c.num('till');
    if (along && a === b) { a = Math.min(...all(across)); b = Math.max(...all(across)); }
    const seen = new Set();
    return t.rows.map((r, i) => {
      let key = first && r[first] !== '' ? r[first] : '#' + i;
      while (seen.has(key)) key += '_';
      seen.add(key);
      return { key, u: along ? (b === a ? 0.5 : (r[across] - a) / (b - a)) : (i + 0.5) / n, v: upTo ? (high === low ? 0 : (r[up] - low) / (high - low)) : 0.5, part: upTo ? Math.max(0, r[up]) : 1, nums: Object.fromEntries(names.map((k) => [k, r[k]])) };
    });
  }
  return {
    // far: the rows of an address, which go before what was typed.
    get typed() { return typed; }, get text() { return text; },
    set(v, far = false) { if (!far) typed = String(v); text = String(v); },
    // The points at a time: { v, list }, v another text whenever they changed. c: the numbers of the node (run.js).
    points(c, foot) {
      const time = c.env.time;
      if (now === null || now !== text) {
        if (now !== null && !c.env.still && shown) { was = shown; since = time; } else was = null;
        now = text; turn++;
      }
      const find = c.choice('find'), words = seeks(find) ? fillIn(find, { word: c.env.word || (() => undefined) }) : null, glide = c.num('glide');
      let k = was ? (glide > 0 ? (time - since) / glide : 1) : 1;
      if (k >= 1 || k < 0) { was = null; k = 1; }
      // Everything the points depend on: the same line gives the same points, without reading the rows again (a home of
      // 305 rows read and laid them out at every picture, the largest part of a frame on a phone).
      const v = `${turn} ${was ? time : ''} ${c.key()}${foot ? ' axis' : ''}${words === null ? '' : ' ' + words}`;
      if (kept[+foot]?.v === v) return kept[+foot].out;
      const t = words === null ? readTable(text) : searched(readTable(text), words), across = c.choice('across').trim();
      const list = solve(t, c), n = list.length, names = numbersOf(t);
      if (was) {
        const old = new Map(was.map((r) => [r.key, r])), f = ease(k), mix = (a, b) => a + (b - a) * f;
        for (const r of list) { const o = old.get(r.key); r.u = mix(o?.u ?? r.u, r.u); r.v = mix(o?.v ?? 0, r.v); r.part = mix(o?.part ?? 0, r.part); for (const q of names) r.nums[q] = mix(o?.nums[q] ?? 0, r.nums[q]); }
      }
      shown = list.map((r) => ({ ...r, nums: { ...r.nums } }));
      const grow = clamp(c.num('grow'), 0, 1), apart = clamp(c.num('apart'), 0, 1), step = n > 1 ? apart * (1 - 1 / n) : 0;
      if (grow < 1) list.forEach((r, i) => { const g = ease(clamp((grow - (n > 1 ? step * i / (n - 1) : 0)) / (1 - step), 0, 1)); r.v *= g; r.part *= g; for (const q of names) if (q !== across) r.nums[q] *= g; });
      // On the canvas.
      const A = c.choice('in') ? ['ax', 'ay', 'aw', 'ah'].map((q) => c.num(q)) : null, [vw, vh] = c.view;
      const w = c.num('width') * 0.01 * (A ? A[c.choice('lay') === 'around' ? 3 : 2] : vh), h = c.num('height') * 0.01 * (A ? A[3] : vh), [mx, my] = A ? middleIn(A, w, h, c.choice('pin'), c.num('x'), c.num('y')) : [c.num('x') * 0.01 * vw, c.num('y') * 0.01 * vh];
      // (a ring is round: both of its sizes are in % of the height)
      const lay = c.choice('lay'), left = mx - w / 2, top = my - h / 2, sum = list.reduce((s, r) => s + r.part, 0) || 1, colours = t.columns.find((q) => q.kind === 'colour')?.name, paint = c.choice('paint'), one = c.colour('colour'), last = c.colour('last');
      // A ring that builds up goes round with it: the parts are of what the whole will be.
      const whole = grow < 1 ? shown.reduce((s, r) => s + r.part, 0) || 1 : sum;
      let gone = 0;
      const places = list.map((r) => {
        if (lay === 'down') return [[left + r.v * w, top + r.u * h], [left, top + r.u * h]];
        if (lay === 'around') { const a = (gone + r.part / 2) / whole * 2 * Math.PI; gone += r.part; return [[mx + Math.sin(a) * w / 2, my - Math.cos(a) * h / 2], [mx, my]]; }
        return [[left + r.u * w, top + (1 - r.v) * h], [left + r.u * w, top + h]];
      });
      const out = list.map((r, i) => {
        const row = t.rows[i], [p, q] = places[i], u = n > 1 ? i / (n - 1) : 0, own = colours && HEX.test(row[colours]) ? rgb(row[colours]) : null;
        return { ...row, ...r.nums, nums: r.nums, x: foot ? q[0] : p[0], y: foot ? q[1] : p[1], at: p, foot: q, z: 0, row: i, share: r.part / whole, part: named(c.choice('up').trim(), names), colour: own || (paint === 'a colour each' ? EACH[i % EACH.length] : paint === 'first to last' ? one.map((v, j) => v + (last[j] - v) * u) : one), names, digits: t.columns };
      });
      const gap = n > 1 ? Math.min(...out.slice(1).map((r, i) => Math.hypot(r.foot[0] - out[i].foot[0], r.foot[1] - out[i].foot[1]))) : lay === 'down' ? h : w; // (the room each has along the axis)
      kept[+foot] = { v, out: { v, list: out, gap, down: lay !== 'across' } };
      return kept[+foot].out;
    },
    rewind() { was = null; shown = null; kept[0] = kept[1] = null; },
  };
}
// The points as texels, three for each: { n, rows } (rows of texels that hold something).
export function fillTable(data, list, across, texels) {
  const row = across * 4, n = Math.min(list.length, TABLE_ROWS);
  for (let i = 0; i < n; i++) {
    const q = list[i], o = ((i % across) + Math.floor(i / across) * texels * across) * 4;
    data[o] = q.at[0]; data[o + 1] = q.at[1]; data[o + 2] = q.foot[0]; data[o + 3] = q.foot[1];
    data[o + row] = q.colour[0]; data[o + row + 1] = q.colour[1]; data[o + row + 2] = q.colour[2]; data[o + row + 3] = 1;
    // (the numbers of the columns: a column named x or y is its own number, not where the point stands)
    for (let k = 0; k < 4; k++) data[o + row * 2 + k] = q.names[k] === undefined ? 0 : q.nums && q.names[k] in q.nums ? q.nums[q.names[k]] : q[q.names[k]];
  }
  return { n, rows: Math.max(1, Math.ceil(n / across)) * texels };
}

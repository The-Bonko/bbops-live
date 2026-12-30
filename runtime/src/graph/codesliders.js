// bbops live — the sliders a code names in its code: a Volume Code (volumecode.js), a Kernel and a Point Code. On its own,
// so the editor can read them too.
//
//   {name 40}            a slider with that name; {name 40 0 200} gives it a range
//   {name #ff8800}       a colour (a vec3f in the code)
//   {name on}, {name off}   on/off (true or false in the code)
//   {name soft|hard|wavy}   a choice: the code sees the number of the one picked (0, 1, 2), the first is where it starts
//
// Where each one is kept: a slider has a slot (n1 … n8 of a Kernel and a Point Code, k1 … k8 of a Volume Code, which
// had k1 and k2 of its own already; colours nc1 … nc4 / kc1 …, choices and on/off ns1 … ns4 / ks1 …). The slot of a name
// is written down beside the code in the hidden parameter "slots" ("radius:n1 tint:nc1") and never moves: a slider put
// in front of it, two sliders swapped, one taken out, and the tuned values, wires, keys, drives and the knobs of a
// recipe or subnet that point at a slot stay with the name they were for. A name that leaves the code keeps its slot
// (type it back and its value and wires are there again); only a slot that holds nothing is given to another name, and
// only by tidySlots in edit.js, which can see the wires. A name whose number of the code is the same as that of the one
// that left, in the same edit, is the same slider renamed and keeps the slot. A graph from before "slots" has none: its
// sliders have the slots of their order, as they always had, and the first edit of its code writes them down.

export const CODE_SLIDERS = 8, CODE_COLOURS = 4, CODE_CHOICES = 4;
// The node types with such sliders, and the first letter of the slots that hold them.
export const CODED = { volumecode: 'k', kernel: 'n', pointcode: 'n' };
// The code each of them starts with, when its "code" was never written (each node file puts its own here).
export const CODE_DEFAULTS = {};
const FAMILY = { number: ['', CODE_SLIDERS], colour: ['c', CODE_COLOURS], choice: ['s', CODE_CHOICES] };
const SLOT = /^([kn])([cs]?)([1-8])$/;
export const isCodeSlot = (type, k) => {
  const m = SLOT.exec(k), letter = CODED[type];
  if (!m || m[1] !== letter) return false;
  return +m[3] <= (m[2] === 'c' ? CODE_COLOURS : m[2] === 's' ? CODE_CHOICES : CODE_SLIDERS);
};
const kindOf = (slot) => { const m = SLOT.exec(slot); return !m ? null : m[2] === 'c' ? 'colour' : m[2] === 's' ? 'choice' : 'number'; };
const NUM = '-?\\d+(?:\\.\\d+)?', WORD = '[A-Za-z_][\\w-]*';
const TOKEN = new RegExp(`\\{\\s*([A-Za-z_]\\w*)\\s+(?:(${NUM})(?:\\s+(${NUM})\\s+(${NUM}))?|#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})|(on|off)|(${WORD}(?:\\s*\\|\\s*${WORD})+))\\s*\\}`, 'g');
const hexRgb = (h) => { const s = h.length === 3 ? h.replace(/./g, (x) => x + x) : h; return [0, 2, 4].map((i) => +(parseInt(s.slice(i, i + 2), 16) / 255).toFixed(4)); };
const f = (x) => { const s = String(+(+x).toFixed(4)); return /[.e]/.test(s) ? s : s + '.0'; };

// The table "radius:n1 tint:nc1" as { radius: 'n1', tint: 'nc1' }, and back.
export const readSlots = (text) => Object.fromEntries(String(text ?? '').split(/[\s,]+/).map((w) => w.split(':')).filter(([n, s]) => n && s && /^[A-Za-z_]\w*$/.test(n) && SLOT.test(s)));
export const writeSlots = (table) => Object.entries(table).map(([n, s]) => `${n}:${s}`).join(' ');

// Every token of a code, in order, once per name: { name, kind, v, min, max, options }.
export function tokensOf(code) {
  const list = [];
  for (const m of String(code ?? '').matchAll(TOKEN)) {
    const [, name, v, lo, hi, hex, onoff, opts] = m;
    if (list.some((s) => s.name === name)) continue;
    if (v !== undefined) { const n = +v, wide = Math.max(Math.abs(n) * 2, 1); list.push({ name, kind: 'number', v: n, min: lo !== undefined ? Math.min(+lo, +hi) : n < 0 ? -wide : 0, max: lo !== undefined ? Math.max(+lo, +hi) : wide }); }
    else if (hex) list.push({ name, kind: 'colour', v: hexRgb(hex) });
    else if (onoff) list.push({ name, kind: 'choice', v: onoff, options: ['on', 'off'], toggle: true });
    else { const options = opts.split('|').map((o) => o.trim()); list.push({ name, kind: 'choice', v: options[0], options }); }
  }
  return list;
}
// The slot of every name: those the table has keep theirs, a new one takes the lowest slot of its kind that no name has
// (also no name that left the code). What finds no slot stays the number it is written as.
export function assignSlots(list, table = {}, letter = 'k') {
  const out = {};
  for (const s of list) { const t = table[s.name]; if (t && kindOf(t) === s.kind && t[0] === letter) out[s.name] = t; }
  const used = new Set(Object.values(out)), held = new Set(Object.values(table)); // (held: also by a name that left, or that is now of another kind)
  for (const s of list) {
    if (out[s.name]) continue;
    const [mid, most] = FAMILY[s.kind];
    for (let i = 1; i <= most; i++) { const slot = `${letter}${mid}${i}`; if (!used.has(slot) && !held.has(slot)) { out[s.name] = slot; used.add(slot); break; } }
  }
  return out;
}
// The sliders a code names: [{ name, kind, v, min, max, options, slot }], and the code with each one replaced by what of(slot, s)
// gives (by default: the token as it was). slots: the table of the node (its "slots" parameter), or nothing.
export function codeSliders(code, of = null, letter = 'k', slots = '') {
  const tokens = tokensOf(code), at = assignSlots(tokens, readSlots(slots), letter);
  const list = tokens.filter((s) => at[s.name]).map((s) => ({ ...s, slot: at[s.name] }));
  const text = String(code ?? '').replace(TOKEN, (all, name, v, lo, hi, hex, onoff) => {
    const s = list.find((x) => x.name === name);
    if (!s) { const t = tokens.find((x) => x.name === name); return t.kind === 'number' ? (+v).toFixed(4) : t.kind === 'colour' ? `vec3f(${t.v.map(f).join(', ')})` : t.toggle ? String(t.v === 'on') : '0'; } // (one that finds no slot)
    return of ? of(s.slot, s) : all;
  });
  return { list, text };
}
// The table of a node after its code changed from was to now: names that stay keep their slot, a name that left keeps
// its slot too (see above), and a name that came in where one left, with the same number of the code, takes over its slot.
export function reslot(slots, was, now, letter) {
  const table = readSlots(slots), before = tokensOf(was), after = tokensOf(now);
  if (!Object.keys(table).length) Object.assign(table, assignSlots(before, {}, letter)); // (a graph from before "slots": by order)
  const gone = before.filter((s) => !after.some((x) => x.name === s.name)), came = after.filter((s) => !before.some((x) => x.name === s.name));
  if (gone.length === 1 && came.length === 1 && gone[0].kind === came[0].kind && JSON.stringify(gone[0].v) === JSON.stringify(came[0].v) && JSON.stringify(gone[0].options) === JSON.stringify(came[0].options) && table[gone[0].name]) {
    table[came[0].name] = table[gone[0].name]; delete table[gone[0].name];
  }
  // A name that stays but is now of another kind ({radius 40} became {radius on}) keeps its old slot under "radius__number",
  // so what that slot holds is not handed to the next new name; back to that kind, it has that slot again.
  for (const s of after) {
    const t = table[s.name];
    if (!t || kindOf(t) === s.kind || !before.some((x) => x.name === s.name)) continue;
    table[`${s.name}__${kindOf(t)}`] = t; delete table[s.name];
    const back = `${s.name}__${s.kind}`;
    if (table[back]) { table[s.name] = table[back]; delete table[back]; }
  }
  Object.assign(table, assignSlots(after, table, letter));
  return writeSlots(table);
}
// The names of a table that are no longer in the code, with their slots.
export const leftSlots = (slots, code) => { const now = tokensOf(code).map((s) => s.name); return Object.entries(readSlots(slots)).filter(([n]) => !now.includes(n)); };

// The names a code node gives its inputs: "ink, flow" in its slider "names" names the first input ink and the second flow.
// In the code "ink" is then what comes in there at this place and ink_at(q) what it is at another place, as a and A(q) are;
// the letters stay good too. In the studio the name stands on the port. A name that is no word of its own (a letter of an
// input, a word the code has already, a name twice) is left out: the letter stays.
const TAKEN = ['a', 'b', 'c', 'd', 'p', 'q', 'px', 't', 'dt', 'i', 'n', 'row', 'k1', 'k2', 'U', 'P', 'A', 'B', 'C', 'D', 'let', 'var', 'if', 'else', 'for', 'while', 'loop', 'return', 'fn', 'true', 'false', 'from', 'move', 'in', 'out'];
export function inputNames(node, letters) {
  const out = {}, seen = new Set();
  String(node?.params?.names ?? '').split(',').forEach((w, i) => { const name = w.trim(); if (letters[i] && /^[A-Za-z_]\w*$/.test(name) && !TAKEN.includes(name) && !/^(vec|mat|f32|i32|u32|bool)/.test(name) && !seen.has(name)) { out[letters[i]] = name; seen.add(name); } });
  return out;
}
// The code with those names as the letters they stand for.
export function unnamed(code, names) {
  let text = String(code ?? '');
  for (const [letter, name] of Object.entries(names)) text = text.replace(new RegExp(`(^|[^.@\\w])${name}_at\\s*\\(`, 'g'), `$1${letter.toUpperCase()}(`).replace(new RegExp(`(^|[^.@\\w])${name}(?!\\w)`, 'g'), `$1${letter}`);
  return text;
}
// The parameters of one such node on top of those of its type: its sliders, with the names and numbers of its code.
export function codeParams(node, base, letter = 'k') {
  const { list } = codeSliders(node?.params?.code ?? base?.code?.v ?? '', null, letter, node?.params?.slots ?? ''), out = {};
  for (const s of list) {
    if (s.kind === 'number') out[s.slot] = { late: true, label: s.name, v: s.v, min: Math.min(s.min, s.v), max: Math.max(s.max, s.v), help: `"${s.name}" of your code: {${s.name} ${s.v}} there says where it starts` };
    else if (s.kind === 'colour') out[s.slot] = { late: true, label: s.name, v: s.v, help: `the colour "${s.name}" of your code, a vec3f there` };
    else out[s.slot] = { label: s.name, v: s.v, choice: s.options, help: s.toggle ? `"${s.name}" of your code: true or false there` : `"${s.name}" of your code: the number of the one picked there (${s.options.map((o, i) => `${o} ${i}`).join(', ')})` };
  }
  return out;
}

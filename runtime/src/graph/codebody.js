// bbops live — the code of a Kernel, a Point Code or a Volume Code as kernel text: its sliders (codesliders.js), the
// dialect filled in (plaincode.js), its own functions put at the top of the kernel, and a name that is nowhere said
// with its line before any browser sees it.
//
//   codeBody(code, c, { letter, around, given }) -> the body
//   around: kernel text with what the code has around it (the lines the node writes first, ending in "-> <type> {"),
//   given: more names and their types.

import { codeSliders } from './codesliders.js';
import { plainCode } from './plaincode.js';

const KIND = { number: 'f32', colour: 'vec3f' };
// The functions of a code at its top level: fn name(…) -> type { … }, taken out of the text: [{ name, args, type, body }].
export function ownFunctions(text) {
  const fns = []; let out = '', i = 0;
  const re = /\bfn\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:->\s*([\w<>]+)\s*)?\{/g;
  for (let m; (m = re.exec(text));) {
    let depth = 1, j = re.lastIndex;
    for (; j < text.length && depth; j++) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; }
    out += text.slice(i, m.index) + '\n'.repeat((text.slice(m.index, j).match(/\n/g) || []).length); i = j; re.lastIndex = j; // (its lines stay, empty: a line said later is the line of the code)
    fns.push({ name: m[1], args: m[2].trim(), type: m[3] || 'void', body: text.slice(m.index + m[0].length, j - 1) });
  }
  return { fns, rest: out + text.slice(i) };
}

export function codeBody(code, c, { letter, around = '', given = {}, get = (k) => { try { return c.choice(k); } catch { return undefined; } } } = {}) {
  // the sliders as names of their own while the dialect is filled in
  const slots = {};
  const { text: masked } = codeSliders(code, (slot, s) => {
    if (s.kind === 'choice') { const picked = String(get(slot) ?? s.v); return s.toggle ? String(picked === 'on') : String(Math.max(0, s.options.indexOf(picked))); }
    slots[`__slot_${slot}`] = slot; return `__slot_${slot}`;
  }, letter, get('slots') ?? '');
  const types = { ...given }; for (const [n, slot] of Object.entries(slots)) types[n] = /c\d$/.test(slot) ? KIND.colour : KIND.number;
  const plain = plainCode(masked, { around: c.libText() + '\n' + around, given: types });
  if (plain.wrong.length) throw c.fail(plain.wrong.map((w) => w.message).join('; '));
  let text = plain.text.replace(/\b__slot_(\w+)\b/g, (all, slot) => c.u(slot));
  if (!/\bfn\s/.test(text)) return text;
  const { fns, rest } = ownFunctions(text), names = fns.map((f) => f.name), call = new RegExp(`(^|[^.\\w])(${names.join('|')})\\s*\\(`, 'g');
  const renamed = (s) => s.replace(call, (all, before, name) => `${before}${c.helperName(name)}(`);
  fns.forEach((f, k) => c.helper(f.name, f.args, f.type, renamed(f.body), names.slice(0, k).filter((n) => new RegExp(`\\b${n}\\s*\\(`).test(f.body))));
  return renamed(rest);
}

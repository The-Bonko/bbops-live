// bbops live — the table of contents: what there is, in three layers, so that nobody has to read all of it first.
//
//   startPage(library, entries)        how a graph works, the topics, and where to go on
//   topicPage(topic, library, entries) one topic (or "everything"): a line for every node, recipe and example
//   nodePage(type, library, entries)   one node in full: its sliders, what goes in and out, presets, where it is used
//
// Plain text, worked out from the library (describe()) and the catalogue (catalogue.js, with the recipes and examples),
// so there is nothing to keep up by hand: a new node is in it. tools/agent.mjs prints them.

import { TOPICS } from './catalogue.js';

export const topicOf = (word) => Object.keys(TOPICS).find((t) => t.toLowerCase() === String(word).trim().toLowerCase()) || (/^(everything|all)$/i.test(String(word).trim()) ? 'Everything' : null);
// The first sentence, or as much of it as fits on a line.
const short = (text, most = 150) => { const s = String(text || '').split(/(?<=[.!?])\s/)[0]; return s.length > most ? s.slice(0, most - 1).replace(/\s+\S*$/, '') + ' …' : s; };
const typeOf = (d, o) => { const t = d.outs?.[o]?.type; return typeof t === 'string' ? t : 'as its input'; };
const portsOf = (d) => `(${(d.in || []).map((i) => i.name).join(', ') || 'nothing'} -> ${(d.out || []).map((o) => `${o} ${typeOf(d, o)}`).join(', ') || 'the picture'})`;
const sliders = (d) => Object.entries(d.params || {}).filter(([, p]) => !p.hidden);

const HOW = `A graph is plain JSON, and runs from left to right to an Output:

  { "bbopsLive": "0.1", "feature": "graph", "quality": "auto", "graph": { "format": 2,
      "nodes": { "a": { "type": "noise", "x": 40, "y": 40, "params": { "scale": 200 } }, "o": { "type": "output", "x": 280, "y": 40 } },
      "wires": [ { "from": ["a", "out"], "to": ["o", "source"] } ] } }

- A slider can take a wire too: its input is "p:" and its name, such as ["a", "p:scale"].
- Mind the numbers. A signal (pointer, button, key, sound) mostly runs from 0 to 1, and a place is 0 to 100. Put
  "range": [low, high] on the wire: 0 becomes low and 1 becomes high. "delay" (seconds) and "add" are there as well.
- A wire has a type: mono (one number per pixel), vector, color, value (one number), points, curves, volume, camera, light,
  surface, cells or audio. Pictures, values and vectors go into each other by themselves; the others only fit their own kind.
- Places are in % of the canvas from the left top, sizes of a Shape in % of its height, most others in pixels.
- Letters, dots and other things that move by themselves are points: Text gives "points", nodes change them, Render Type
  or Render Points draws them. What has to remember (a simulation) goes between Points Begin and Points End.`;
const WAY = `The way to work:
1. Begin with a recipe or an example that looks like it, not with an empty graph.
2. Change the sliders, then add nodes. The look and the interaction should stay sliders that a person can move.
3. Check it, look at it with the mouse playing, and read a wire when the picture is not what you meant.
4. Code of your own (Kernel, Point Code) is the last thing to try. Say then which node you missed.
5. Fold the work in one node, with the 3 to 6 sliders that matter on the outside.`;

export function startPage(library, entries, commands = '') {
  const count = (t, kind) => entries.filter((e) => e.kind === kind && e.topics.includes(t)).length;
  return `# bbops live: where everything is\n\nA node studio for moving images and interaction in the browser. This page is the first of three layers.\n\n${HOW}\n\n${WAY}\n\n## Topics\n` +
    Object.keys(TOPICS).map((t) => `- ${t}: ${count(t, 'node')} nodes, ${count(t, 'recipe')} recipes, ${count(t, 'example')} examples`).join('\n') +
    `\n- Everything: ${entries.filter((e) => e.kind === 'node').length} nodes by shelf\n` + (commands ? `\n## Commands\n${commands}\n` : '');
}

export function topicPage(topic, library, entries) {
  const mine = topic === 'Everything' ? entries : entries.filter((e) => e.topics.includes(topic)), of = (kind) => mine.filter((e) => e.kind === kind), out = [`# ${topic}`];
  const node = (e) => `- ${e.type}: ${e.title} ${portsOf(library[e.type])}. ${short(e.help)}`, start = (e) => `- "${e.title}": ${e.kind === 'recipe' ? short(e.help) : e.types.filter((t) => t !== 'output').slice(0, 9).join(', ')}`;
  if (topic !== 'Everything' && of('recipe').length) out.push('', '## Recipes (small graphs to begin from)', ...of('recipe').map(start));
  for (const [group, list] of topic === 'Everything' ? Map.groupBy(of('node'), (e) => e.group) : [['Nodes (inputs -> outputs)', of('node')]]) if (list.length) out.push('', `## ${group}`, ...list.map(node));
  if (topic !== 'Everything' && of('example').length) out.push('', '## Examples (larger; the nodes in them)', ...of('example').map(start));
  return out.join('\n') + '\n';
}

export function nodePage(type, library, entries) {
  const d = library[type];
  if (!d) return null;
  const used = entries.filter((e) => e.chain && e.types.includes(type)), kinds = (p) => (p.choice ? `one of ${p.choice.join(' | ')}` : typeof p.v === 'number' ? `${p.min ?? '?'} to ${p.max ?? '?'}` : typeof p.v === 'string' ? 'text' : Array.isArray(p.v) ? `a list of ${p.v.length}` : '');
  const out = [`# ${type}: ${d.title}`, `Shelf: ${d.group}`, '', d.help || ''];
  out.push('', '## In', ...((d.in || []).length ? d.in.map((i) => `- ${i.name} (${i.type || 'any'})${i.label && i.label !== i.name ? ` "${i.label}"` : ''}${i.help ? `: ${i.help}` : ''}`) : ['- nothing']));
  if (sliders(d).length) out.push('- every slider with a number, as "p:<name>"');
  out.push('', '## Out', ...((d.out || []).length ? d.out.map((o) => `- ${o} (${typeOf(d, o)})${d.outs?.[o]?.label ? ` "${d.outs[o].label}"` : ''}${d.outs?.[o]?.help ? `: ${d.outs[o].help}` : ''}`) : ['- the picture']));
  if (sliders(d).length) out.push('', '## Sliders (name = start value, range)', ...sliders(d).map(([k, p]) => `- ${k} = ${JSON.stringify(p.v)}${kinds(p) ? ` (${kinds(p)})` : ''}${p.when ? ` [only when ${Object.entries(p.when).map(([a, b]) => `${a} is ${[].concat(b).join(' or ')}`).join(', ')}]` : ''}${p.help ? `: ${p.help}` : ''}`));
  if (d.presets?.length) out.push('', '## Presets', ...d.presets.map((p) => `- ${p.name}: ${JSON.stringify(p.params)}`));
  if (used.length) out.push('', '## Used in', ...used.slice(0, 12).map((e) => `- ${e.kind} "${e.title}"`));
  return out.join('\n') + '\n';
}

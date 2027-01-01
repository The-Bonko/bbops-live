// bbops live — the table of contents: what there is, in three layers, so that nobody has to read all of it first.
//
//   startPage(library, entries)        how a graph works, the topics, and where to go on
//   aboutPage(words, chains, types, library, entries, full)   for one thing to make: the way of working, where to begin and a
//                                      card for each node it needs (full: their whole pages, as before 23 Dec 2026)
//   nodeCard(type, library)            one node in two lines: what goes in and out, and its sliders with where they start
//   topicPage(topic, library, entries) one topic (or "everything"): a line for every node, recipe and example
//   nodePage(type, library, entries)   one node in full: its sliders, what goes in and out, presets, where it is used
//
// Plain text, worked out from the library (describe()) and the catalogue (catalogue.js, with the recipes and examples),
// so there is nothing to keep up by hand: a new node is in it. tools/agent.mjs prints them.

import { TOPICS } from './catalogue.js';
import { portable } from './types.js';

export const topicOf = (word) => Object.keys(TOPICS).find((t) => t.toLowerCase() === String(word).trim().toLowerCase()) || (/^(everything|all)$/i.test(String(word).trim()) ? 'Everything' : null);
// The first sentence, or as much of it as fits on a line.
const short = (text, most = 150) => { const s = String(text || '').split(/(?<=[.!?])\s/)[0]; return s.length > most ? s.slice(0, most - 1).replace(/\s+\S*$/, '') + ' …' : s; };
const typeOf = (d, o) => { const t = d.outs?.[o]?.type; return typeof t === 'string' ? t : 'as its input'; };
const portsOf = (d) => `(${(d.in || []).map((i) => i.name).join(', ') || 'nothing'} -> ${(d.out || []).map((o) => `${o} ${typeOf(d, o)}`).join(', ') || 'the picture'})`;
const sliders = (d) => Object.entries(d.params || {}).filter(([, p]) => !p.hidden);
// Which sliders with a number take a wire ("p:<name>"), as one line of the page: all of them, all but a few, or the few.
// (A slider that is read when the graph is built, is a part of the HTML of the page or counts in one mode only takes none.)
export function wiredSliders(d) {
  const num = sliders(d).filter(([, p]) => typeof p.v === 'number' && !p.choice), yes = num.filter(([, p]) => portable(p)).map(([k]) => k), no = num.filter(([, p]) => !portable(p)).map(([k]) => k);
  if (!yes.length) return num.length ? '- no slider takes a wire' : '';
  if (!no.length) return '- every slider with a number, as "p:<name>"';
  return no.length <= yes.length ? `- every slider with a number, as "p:<name>", but ${no.join(', ')}` : `- the sliders ${yes.join(', ')}, as "p:<name>"`;
}

const HOW = `A graph is plain JSON, and runs from left to right to an Output:

  { "bbopsLive": "0.1", "feature": "graph", "quality": "auto", "graph": { "format": 2, "detail": "fine",
      "nodes": { "a": { "type": "noise", "version": 2, "x": 40, "y": 40, "params": { "scale": 200 } }, "o": { "type": "output", "x": 280, "y": 40 } },
      "wires": [ { "from": ["a", "out"], "to": ["o", "source"] } ] } }

- A node whose page names a "version" needs it beside its "type"; without it the node works as an older one.
- A slider can take a wire too: its input is "p:" and its name, such as ["a", "p:scale"].
- Mind the numbers. A signal (pointer, button, key, sound) mostly runs from 0 to 1, and a place is 0 to 100. Put
  "range": [low, high] on the wire: 0 becomes low and 1 becomes high. "delay" (seconds) and "add" are there as well.
- A wire has a type: mono (one number per pixel), vector, color, value (one number), points, curves, volume, camera, light,
  surface, cells or audio. Pictures, values and vectors go into each other; the others only fit their own kind.
- Places are in % of the canvas from the left top, sizes of a Shape in % of its height, most others in pixels.
- Letters, dots and other things that move by themselves are points: Text gives "points", nodes change them, Render Type
  or Render Points draws them. Dust, sand, snow and beads are matter: start with Lit Points, for a lit side and
  a shadow. A Glow is for what gives light, such as sparks. What has to remember (a simulation) goes between Points Begin and Points End
  (or Block Begin and Block End, for pictures). They are a pair: the Begin carries "block": "<id of its End>" beside its
  "type". Without that it forgets everything at every step.
- One design many times: a block that is in a Layout more than once (its name on several lines), and a node with that block in "in".
  How the copies differ ("vary", "copies") is on the Layout topic page.
- A Text takes a font file in "file", an address beside the graph.
- "detail": "fine" beside "format" draws the picture as sharp as the screen. Without it: 75% of the pixels,
  blurred letters. "finest" also makes simulations and noise finer, at a cost; "draft" is for a slow device.
- Keep what is sharp sharp: what is drawn after a Trail, a Cache or a simulation is as sharp as the screen, what goes
  through one is as soft as its grid. So put letters and shapes after them, or give them "between": "smooth" and a Sharp Edge
  after: a soft mask from a grid, cut at one screen pixel. check says it when something sharp went through a grid.`;
const WAY = `The way to work:
1. Begin with a recipe or example that looks like it, not an empty graph.
2. Change the sliders, then add nodes. The look and the interaction should stay sliders a person can move.
3. Make a thing once and say a movement once. What comes back is a repeat (a comp in a Layout, a Curve Duplicate, points),
   not copies of its nodes. What goes on by itself is a speed or a Drive; keys are for a moment you choose.
4. Check it, look at it with the mouse playing, and read a wire when the picture is not as meant.
5. What a piece is about may be code of your own, when no node makes it as meant: a Kernel (a picture), a Point
   Code (points) or a Volume Code (a shape). Or
   sketch in code, look, and make nodes of what works, so it can be steered. One thing per node; give it a "title" for what it makes, and
   write every number to tune as {name 40}, a slider with that name; "names": "ink, flow" names the inputs. The rest stays
   nodes: text, light, the pointer, sound, time. Small things are a node, so look first:
   a colour per point from a list is a Ramp on the points ("on": a number, "interpolation": "constant"); every 2nd line or
   word is a Point Attribute ("from": "every", "per": "line"); the colour of a photo at the home of a point is a Point
   Effector ("readat": "home"); Math, Remap and Ramp work on one number of every point ("on", "to"); Transform moves, turns
   and tilts points in % of the canvas, and a Math on points with "on": "y" moves them in pixels; the edges of the canvas
   are walls with Point Collide "edges"; Point Release holds points until a time or a touch; Piece Points keeps one point
   per piece or strand; the size of the canvas as a number is a Canvas; a finger that is stretched out is "stretched" of
   a Hand Tracker on "fingertips" ("bent": "lifts" lifts the brush of a bent finger); a hand that plays while
   nobody touches is an Idle Pointer ("points" into a Brush, "pos" into a Shape, "idle" for a hint).
6. Give it a score. In: from nothing, one thing after another (Stagger, Phases, Point Delay "runup"). Alone: its own
   act every few seconds (Idle Pointer on "every node", Cues). Answer: at once, overshoot, settle (Drag, Follow "spring",
   Render Type "squash"). Large next to small. look says if it comes in and moves alone.
7. Fold the work in one node, with the 3 to 6 sliders that matter on the outside.`;

export function startPage(library, entries, commands = '') {
  const count = (t, kind) => entries.filter((e) => e.kind === kind && e.topics.includes(t)).length;
  return `# bbops live: where everything is\n\nA node studio for moving images and interaction in the browser. This page is the first of three layers.\n\n${HOW}\n\n${WAY}\n\n## Topics\n` +
    Object.keys(TOPICS).map((t) => `- ${t}: ${count(t, 'node')} nodes, ${count(t, 'recipe')} recipes, ${count(t, 'example')} examples`).join('\n') +
    `\n- Everything: ${entries.filter((e) => e.kind === 'node').length} nodes by shelf\n` + (commands ? `\n## Commands\n${commands}\n` : '');
}

// A graph in short: a line for the nodes and one for the wires.
const brief = (chain) => Object.entries(chain.nodes).map(([id, n]) => `  ${id} = ${n.type} ${JSON.stringify(n.params || {})}`).join('\n') + `\n  wires: ${(chain.wires || []).map((w) => `${w.from.join('.')}>${w.to.join('.')}${w.range ? ` ${JSON.stringify(w.range)}` : ''}`).join('  ')}`;
// One node in short: what it is, what goes in and out, and every slider with where it starts. The whole page (what each
// slider does, presets, where it is used) is one call away: an agent reads that for the two or three nodes it has to know well.
const SLIDERS = 14, CHOICES = 8;
// Where a node is used: the recipes and examples with it in them, also inside a subnet of theirs. Recipes first, then the
// smallest graphs: the way in is at the top. Worked out from the catalogue, never kept by hand.
const typesIn = (nodes, into = new Set()) => { for (const n of Object.values(nodes || {})) { if (n?.type) into.add(n.type); if (n?.graph?.nodes) typesIn(n.graph.nodes, into); } return into; };
const sizeOf = (e) => Object.keys(e.chain.nodes || {}).length;
export function usedIn(type, entries) {
  return (entries || []).filter((e) => e.chain && (e.kind === 'recipe' || e.kind === 'example') && (e.types?.includes(type) || typesIn(e.chain.nodes).has(type)))
    .map((e, i) => [e, i]).sort(([a, i], [b, j]) => (a.kind === b.kind ? 0 : a.kind === 'recipe' ? -1 : 1) || sizeOf(a) - sizeOf(b) || i - j).map(([e]) => e);
}
// The line of the card: how many, and the first few by name.
export function usedLine(type, entries, most = 3) {
  const used = usedIn(type, entries);
  return used.length ? `used in ${used.length}: ${used.slice(0, most).map((e) => `${e.kind} "${e.title}"`).join(', ')}${used.length > most ? ', …' : ''}` : '';
}
const start = (p) => (p.choice ? `${JSON.stringify(p.v)} of ${p.choice.slice(0, CHOICES).join('|')}${p.choice.length > CHOICES ? '|…' : ''}` : typeof p.v === 'number' ? `${p.v} (${p.min ?? '?'}..${p.max ?? '?'})` : Array.isArray(p.v) ? JSON.stringify(p.v) : JSON.stringify(String(p.v).length > 24 ? String(p.v).slice(0, 23) + '…' : p.v));
export function nodeCard(type, library, entries = null) {
  const d = library[type];
  if (!d) return null;
  const used = entries ? usedLine(type, entries) : '';
  const all = sliders(d), shown = all.slice(0, SLIDERS);
  return `${type}: ${d.title}${d.version > 1 ? `, "version": ${d.version}` : ''}${d.memory ? ' [memory: plays from the start]' : ''} ${portsOf(d)}. ${short(d.help, 220)}` +
    (shown.length ? `\n  ${shown.map(([k, p]) => `${k}=${start(p)}`).join(', ')}${all.length > shown.length ? `, and ${all.length - shown.length} more` : ''}` : '') +
    (d.fresh ? `\n  in a new graph write ${JSON.stringify(d.fresh)}` : '') +
    (d.begin ? `\n  a pair: "block": "<id of its ${library[d.pair]?.title}>" beside its "type"` : '') +
    (used ? `\n  ${used}` : '');
}
export function aboutPage(words, chains, types, library, entries, full = false, fit = null) {
  // fit: what of the words the first recipe leaves out ({ missing: [{ what, add }], space }), from tools/asking.mjs fitOf
  const lacks = (fit?.missing || []).filter((m) => m.add.some((t) => library[t]));
  types = [...new Set([...lacks.flatMap((m) => m.add.filter((t) => library[t])), ...types])];
  const first = chains[0], own = first ? [...new Set(Object.values(first.nodes).map((n) => n.type))].filter((t) => library[t] && !library[t].sink) : [];
  const more = types.filter((t) => !own.includes(t)), near = own.length > 12 ? own.slice(0, 12) : [...own, ...more].slice(0, Math.max(own.length + 3, 9)), page = (t) => nodePage(t, library, entries).replace(/\n\n/g, '\n').replace(/\n## Used in[\s\S]*$/, '\n').replace(/^- (?:every slider with a number|no slider takes|the sliders ).*\n/m, '');
  return `# To make: ${words}\n\n${HOW}\n\n${WAY}\n\n` + (near.includes('layout') ? `${NOTES.Layout}\n\n` : '') + // what only the Layout needs, where it is at hand
    (first ? `## To begin from: "${first.title}"\n${first.why || ''}\n${brief(first)}\n\n` : '') +
    (first && lacks.length ? `Not in it yet, and asked: ${lacks.map((m) => `${m.what} (${m.add.filter((t) => library[t]).join(', ')})`).join('; ')}. Add those to it, or begin from "empty".\n\n` : '') +
    (first && fit?.space ? 'It is in 3D, and the words ask nothing of space or light: a flat start may be shorter.\n\n' : '') +
    (chains.length > 1 ? `Others: ${chains.slice(1).map((c) => `"${c.title}"`).join(', ')}\n\n` : '') +
    (full ? `## The nodes for it, in full\n\n${near.map(page).join('\n')}\n`
      : `## The nodes for it (name=start value; "node <type> <type>" for what every slider does, about --full for all of them at once)\n\n${near.map((t) => nodeCard(t, library, entries)).join('\n')}\n\n`) +
    (!full ? `## Every other node: find "<words>" (or list everything)\n` : `## Every other node there is (node <type> <type> … for more)\n${[...Map.groupBy(entries.filter((e) => e.kind === 'node' && !near.includes(e.type)), (e) => e.group)].map(([g, l]) => `- ${g}: ${l.map((e) => e.type).join(', ')}`).join('\n')}\n`);
}

// What only one topic needs is said on the page of that topic, so the first page stays short.
const NOTES = { Layout: `Copies of one design (a block that is in a Layout more than once) differ by a rule.
Make the copies differ by a rule, beside "params": "vary": { "<slider>": { "how": "random", "from": 10, "to": 40, "seed": 1 } } (or "how": "order",
or a "list" of colours, words or numbers). A value for one copy: "copies": { "3": { "<slider>": 5 } }. "seed": 12 beside "graph" draws all chance again.
"how": "size", "field" or "age" follows the mask of the copy while it plays: several sliders that follow one of them change together.
The masks of a Layout push and flow by themselves (Motion), and its output "field" is that push as a picture.`,
  // (what stands still: stillness.js; the lines "motion" of check say it of one graph)
  '3D': `What stands still is worked out once. Every node stands still or moves: it moves when it reads the time, a sound, the
pointer, a camera or a film, keeps a memory (a simulation, a block), has keys or a Drive on a slider, or comes after a node that
does. check says which, and why, on its lines "motion". So put what moves last in a chain of mesh nodes:
the still part before it is baked by itself ("bake: auto" on the Render Mesh), only its real triangles kept, and what moves
stays live. A cooked node (Mesh Compact, Boolean, Smooth) freezes what comes in, so wind before it is not seen after it:
check warns. A node with "frozen" gives a mesh that was kept of it in the studio (Freeze), and the nodes before it are not
built; take "frozen" off the node to change what is before it.` };
export function topicPage(topic, library, entries) {
  const mine = topic === 'Everything' ? entries : entries.filter((e) => e.topics.includes(topic)), of = (kind) => mine.filter((e) => e.kind === kind), out = [`# ${topic}`, ...(NOTES[topic] ? ['', NOTES[topic]] : [])];
  const node = (e) => `- ${e.type}: ${e.title} ${portsOf(library[e.type])}. ${short(e.help)}`, start = (e) => `- "${e.title}": ${e.kind === 'recipe' ? short(e.help) : e.types.filter((t) => t !== 'output').slice(0, 9).join(', ')}`;
  if (topic !== 'Everything' && of('recipe').length) out.push('', '## Recipes (small graphs to begin from)', ...of('recipe').map(start));
  for (const [group, list] of topic === 'Everything' ? Map.groupBy(of('node'), (e) => e.group) : [['Nodes (inputs -> outputs)', of('node')]]) if (list.length) out.push('', `## ${group}`, ...list.map(node));
  if (topic !== 'Everything' && of('example').length) out.push('', '## Examples (larger; the nodes in them)', ...of('example').map(start));
  return out.join('\n') + '\n';
}

// lean: the page of one node among several asked at once: every slider and port with the first sentence of its help,
// the presets by name and three places it is used. Every word of it is read again at each later step of an agent.
export function nodePage(type, library, entries, lean = false) {
  const d = library[type];
  if (!d) return null;
  const say = (h, most) => (lean ? short(h, most) : h);
  const used = usedIn(type, entries), kinds = (p) => (p.choice ? `one of ${p.choice.join(' | ')}` : typeof p.v === 'number' ? `${p.min ?? '?'} to ${p.max ?? '?'}` : typeof p.v === 'string' ? 'text' : Array.isArray(p.v) ? `a list of ${p.v.length}` : '');
  const out = [`# ${type}: ${d.title}`, `Shelf: ${d.group}`, ...(d.version > 1 ? [`Write "version": ${d.version} beside its "type"`] : []), '', say(d.help || '', 320), ...(d.begin ? ['', `It is one of a pair: give it "block": "<id of its ${library[d.pair]?.title}>" beside its "type", or it remembers nothing.`] : d.end ? ['', `It is one of a pair: its ${library[d.pair]?.title} says which End it belongs to, with "block": "<id of this node>" beside its "type".`] : [])];
  if (d.memory) out.push('', 'It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).');
  out.push('', '## In', ...((d.in || []).length ? d.in.map((i) => `- ${i.name} (${i.type || 'any'})${i.label && i.label !== i.name ? ` "${i.label}"` : ''}${i.help ? `: ${say(i.help, 90)}` : ''}`) : ['- nothing']));
  const wired = wiredSliders(d); if (wired) out.push(wired);
  out.push('', '## Out', ...((d.out || []).length ? d.out.map((o) => `- ${o} (${typeOf(d, o)})${d.outs?.[o]?.label ? ` "${d.outs[o].label}"` : ''}${d.outs?.[o]?.help ? `: ${say(d.outs[o].help, 110)}` : ''}`) : ['- the picture']));
  if (sliders(d).length) out.push('', '## Sliders (name = start value, range)', ...sliders(d).map(([k, p]) => `- ${k} = ${JSON.stringify(p.v)}${kinds(p) ? ` (${kinds(p)})` : ''}${typeof p.v === 'number' && !p.choice && !portable(p) ? ' [takes no wire]' : ''}${p.when ? ` [only when ${Object.entries(p.when).map(([a, b]) => `${a} is ${[].concat(b).join(' or ')}`).join(', ')}]` : ''}${p.help ? `: ${say(p.help, 90)}` : ''}`));
  if (d.fresh) out.push('', `Always write these in a new graph, as the studio does (the start values above are for older graphs): ${JSON.stringify(d.fresh)}`);
  if (d.presets?.length) out.push('', ...(lean ? [`Presets: ${d.presets.map((p) => p.name).join(', ')}`] : ['## Presets', ...d.presets.map((p) => `- ${p.name}: ${JSON.stringify(p.params)}`)]));
  const shown = lean ? 3 : 12;
  if (used.length) out.push('', `## Used in (${used.length}, the recipes and the smallest first)`, ...used.slice(0, shown).map((e) => `- ${e.kind} "${e.title}"`), ...(used.length > shown ? [`- and ${used.length - shown} more`] : []));
  if (lean) out.push('', `(in short: "node ${type}" alone gives every word)`);
  return out.join('\n') + '\n';
}

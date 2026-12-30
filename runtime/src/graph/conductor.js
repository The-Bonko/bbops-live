// bbops live — the Conductor: one place for the movement and the main sliders of a piece.
//
// A Conductor holds channels. A channel is a slider of this node and an output with the same name:
//
//   c1: { type: 'conductor',
//         channels: [{ name: 'breathe', v: 0, min: 0, max: 1 }, { name: 'size', v: 40, min: 0, max: 200 }],
//         params: { tempo: 120, bar: 4, size: 60 },
//         keys: { … }, drives: { breathe: { source: 'time', shape: 'pingpong', tempo: 'beats', beats: 4 } } }
//
// So everything a slider can do a channel can do: stand still as a knob, have keys, a Drive, a wire into it, or those on
// top of each other. The wires that leave it can each have a range and a delay (delay.js): one movement through many
// sliders, each a little later.
//
// It costs nothing while it runs: folding the graph flat (subnet.js) makes a Value of every channel. With a wire into
// "time" the keys of its channels count on that, as those of a Keys do: one click plays them all.
//
// It also has a tempo. A Drive or a Modulate that counts in beats takes it from the first Conductor of its own level of
// the graph, else from the level around it, else 120. A Drive on a channel takes the tempo of its own Conductor.
// A wire into "tempo" (from the "tempo" of a Beat, or a Value) says where it comes from: the studio keeps the number
// of the tempo equal to it (tempoFrom), because the tempo is used when the graph is built, not while it runs.

import { PORT } from './types.js';

export const TEMPO = 120; // beats in a minute, without a Conductor
export const MOST_CHANNELS = 32;
export const NOT_A_NAME = ['tempo', 'bar', 'time', 'state']; // what a channel cannot be called
const CHANNEL = { v: 0, min: 0, max: 1 };

export const CONDUCTOR = {
  moves: true,
  group: 'Generate', title: 'Conductor', also: ['Master', 'Motion Hub', 'Channels', 'Control panel', 'Tempo', 'BPM', 'Beat', 'Null', 'Master curve', 'Macro'],
  help: 'One place for the movement and the main sliders of a piece. Every channel is a slider here and an output: give it keys, a Drive (~) or just a number, and wire it into as many sliders as you like. ' +
    'Each wire has its own range and its own delay, so one movement goes through them like a wave. The tempo is for everything that counts in beats.',
  in: [{ name: 'time', help: 'what the keys of the channels count on, in seconds: wire the "click" of a Pointer in and a click plays them. The clock when nothing is wired in' }],
  types: { out: 'value' },
  params: {
    tempo: { tab: 'Tempo', v: TEMPO, min: 20, max: 400, soft: [60, 180], help: 'beats in a minute, for every Drive and Modulate that counts in beats. Wire the "tempo" of a Beat into it and they follow the music' },
    bar: { tab: 'Tempo', port: false, v: 4, min: 1, max: 32, soft: [2, 8], step: 1, help: 'beats in a bar: the stronger lines of the Motion view' },
  },
  out: { out: () => '  return vec4f(0.0);' },
  inside: 'conductor', // made when it is asked for (insideOf in subnet.js),
  uses: ['one movement that goes through letters, light and camera, each a little later', 'ten knobs that steer a whole project'],
};

export const channelsOf = (node) => node?.channels || [];
export const freshChannels = () => [{ name: 'move', ...CHANNEL }];
export const freshDrive = () => ({ source: 'time', shape: 'pingpong', from: 0, to: 1, tempo: 'beats', beats: 4 });
export const newChannel = (name, more = {}) => ({ name, ...CHANNEL, ...more });
// The channels as parameters of the node.
export const channelParams = (node) => Object.fromEntries(channelsOf(node).map(({ name, ...p }) => [name, { ...CHANNEL, ...p, help: p.help || 'a channel: a slider here, and an output with the same name' }]));

const made = new Map();
export function conductorInside(node) {
  const list = channelsOf(node), key = JSON.stringify(list);
  if (made.has(key)) return made.get(key);
  if (made.size > 300) made.clear();
  const graph = {
    nodes: {
      in: { type: 'subin', x: 40, y: 60, ports: [{ name: 'time' }], knobs: list.map((c) => ({ ...CHANNEL, ...c })) },
      out: { type: 'subout', x: 560, y: 60, ports: list.map((c) => ({ name: c.name })) },
    },
    wires: list.map((c) => ({ from: ['in', c.name], to: ['out', c.name] })),
  };
  made.set(key, graph);
  return graph;
}
// What the page calls the number of a channel (the curve of one nobody can know ahead).
export const channelName = (flat, name) => `${flat}C${name}`;

export const tempoOf = (node) => { const t = +(node?.params?.tempo ?? TEMPO); return t > 0 ? Math.min(400, Math.max(20, t)) : TEMPO; };
export const barOf = (node) => Math.max(1, Math.round(+(node?.params?.bar ?? 4) || 4));
// The Conductor whose tempo counts on a level: the first one.
export const conductorIn = (g) => Object.keys(g?.nodes || {}).find((id) => g.nodes[id].type === 'conductor') ?? null;
// The Conductor that says the tempo for a node of the level at this path: itself when it is one. Null when there is none.
export function conductorFor(root, path = [], node = null) {
  if (node?.type === 'conductor') return node;
  let g = root, found = null;
  for (const id of [...path, null]) {
    const c = conductorIn(g);
    if (c) found = g.nodes[c];
    if (id === null) break;
    g = g?.nodes?.[id]?.graph;
  }
  return found;
}
export const tempoAt = (root, path, node) => tempoOf(conductorFor(root, path, node));
// The wire into the tempo of a Conductor, if there is one.
export const tempoWire = (g, id) => (g?.wires || []).find((w) => w.to[0] === id && w.to[1] === PORT + 'tempo' && g.nodes[w.from[0]]) || null;

// ------------------------------------------------------------- many delays at once
// The words of Stagger: in which order a row of wires takes its turn, as a number per wire, 0 for the first.
export const ORDERS = ['forward', 'backward', 'centre', 'edges', 'random'];
export function turns(n, order, seed = 1) {
  const list = Array.from({ length: n }, (_, i) => i), mid = (n - 1) / 2;
  if (order === 'backward') return list.map((i) => n - 1 - i);
  if (order === 'centre') return list.map((i) => Math.floor(Math.abs(i - mid)));
  if (order === 'edges') return list.map((i) => Math.min(i, n - 1 - i));
  if (order === 'random') { // each place once, the same every time
    let s = (seed * 2654435761) >>> 0;
    const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  }
  return list;
}
// Is this a wire from a channel (or any other number) into a slider?
export const intoSlider = (w) => w.to[1].startsWith(PORT);

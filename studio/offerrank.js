// bbops live studio: the order of the sliders a wire in the hand is offered on a node (graph.js, offers()).
//
// The first few are shown bright, the rest dimmed: a node with thirty sliders should not make you read thirty names
// to find the one you meant. The order is counted, not guessed: first the sliders whose kind of number fits what the
// wire carries, then the ones the examples and recipes wire most often (portUse in follow.js), then the order of the
// panel. Plain counting, so the same graph gives the same order every time. Nothing is wired by itself.

import { portUse } from './follow.js';
import { PORT } from '../runtime/src/graph/types.js';

export const BRIGHT = 3; // how many offers are shown bright

// What kind of number a value wire carries, from its label or the node it comes from.
const SECONDS = new Set(['time.out', 'button.age', 'pointer.age', 'held.age']);
export function wireKind(from, label, type) {
  if (label === 'event') return 'event';
  if (type === 'mono') return label === 'distance' ? 'px' : 'unit'; // a field: a mask, or a distance in pixels
  if (SECONDS.has(from) || /\.(age|seconds|elapsed)$/.test(from)) return 'seconds';
  if (/^counter\./.test(from)) return 'count';
  return 'unit';
}
// What kind of number a slider takes, from what it says of itself.
export function paramKind(k, p) {
  if (p.label === 'event' || p.event) return 'event';
  if (p.px) return 'px';
  if (/turn|angle|rotat|spin|hue/i.test(k)) return 'angle';
  if (/^(time|delay|start|duration|period|seconds|wait|hold)$/i.test(k)) return 'seconds';
  if (p.step === 1 || /^(count|copies|number|rows|columns|seed)$/i.test(k)) return 'count';
  if (p.min >= 0 && p.max <= 1) return 'unit';
  return 'other';
}
// The keys in the order to show them. keys: the sliders on offer (the order of the panel); d: the definition of the node;
// type: its type; kind: wireKind of the wire; field: is the wire a field (then sliders with "perPixel" take it per pixel and come first).
export function rankOffers(keys, d, type, kind, field = false) {
  const score = (k, i) => {
    const p = d.params[k] || {};
    let s = 0;
    if (field && p.perPixel) s += 400; // takes the field per pixel, not one number
    if (paramKind(k, p) === kind) s += 200;
    s += Math.min(portUse(type, PORT + k), 40) * 4;
    return s - i * 0.01; // (the order of the panel for the rest)
  };
  return keys.map((k, i) => [k, score(k, i)]).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

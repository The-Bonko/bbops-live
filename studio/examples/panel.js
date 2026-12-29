// bbops live studio — a panel for a client on an example graph.
//
// panelOn(g, panel, looks) publishes parameters on the Input of the graph (the arrow beside a parameter), so the Player
// shows them as a small panel over the picture. panel: [[node, param, { label, tab, range }]] in the order of the panel
// (range: where the slider goes, for a number); looks: [[name, { published name: value }]], after "As it came".

import { describe } from '../../runtime/src/graph/nodes.js';
import { levelOf, promote, setShown, savePanelPreset } from '../../runtime/src/graph/edit.js';

let library;

export function panelOn(g, panel, looks = []) {
  library ||= describe();
  const at = levelOf(g, [], library);
  const names = [];
  for (const [id, k, shown] of panel) {
    const before = new Set(names);
    promote(at, id, k);
    const inn = Object.values(g.nodes).find((n) => n.type === 'subin');
    const name = [...(inn.knobs || []).map((x) => x.name), ...(inn.refs || []).map((x) => x.name)].find((x) => !before.has(x));
    names.push(name);
    const { range, ...rest } = shown || {};
    if (shown) setShown(at, name, rest);
    const knob = range && (inn.knobs || []).find((x) => x.name === name);
    if (knob) knob.soft = range; // (the slider of the panel goes from range[0] to range[1])
  }
  Object.values(g.nodes).find((n) => n.type === 'subin').order = names; // (the order of the panel: as listed)
  savePanelPreset(at, 'As it came');
  const inn = Object.values(g.nodes).find((n) => n.type === 'subin');
  for (const [name, set] of looks) inn.presets.push({ name, params: { ...inn.presets[0].params, ...set } });
  return g;
}

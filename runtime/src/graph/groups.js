// bbops live — named groups of the SOP layer (sop.js): which name gets which of the 32 bits of a triangle, and which names
// reach a node. Apart from sop.js, so that the studio reads it without loading the library (and in another order).
//
// A group is a name; the 32 bits of a triangle are the build's. Every name the graph speaks of (what a Mesh Group writes,
// what a node reads with "only" on name, a "within") gets a bit, the names in order of the alphabet from bit 32 down, so a
// group of before (a number, 1 up) stays where it was. Nodes that make faces name them themselves (GROUPS_MADE): a Poly
// Extrude its "top" and "side". Only a name somebody reads is written: a graph without names keeps its kernel text. A Mesh
// Out with "groups" on parts reads them all, so the file has them.
export const GROUPS_MADE = { polyextrude: ['top', 'side'], bevelextrude: ['front', 'back', 'bevel', 'side'], boolean: ['cut'], revolve: ['caps'], sweep: ['caps'], meshmirror: ['mirror'],
  polydivide: ['firstrow', 'lastrow', 'evenrows', 'firstcol', 'lastcol', 'evencols'], branches: ['stem', 'limbs', 'tips'] };
export const MOST_GROUPS = 32;
export const nameOf = (v) => String(v ?? '').trim();
// The groups a node makes have names of their own, a parameter each ("writes_top" of a Poly Extrude, in the section
// Writes groups), as first the name of what they are ("top"): rename one so that a second Poly Extrude writes "top2"; empty
// writes none. madeBy: [what it is, its name] as the parameters stand (get(k): its value, undefined: as first).
export const madeKey = (role) => 'writes_' + role;
export const madeBy = (type, get) => (GROUPS_MADE[type] || []).map((r) => { const v = get(madeKey(r)); return [r, v == null ? r : nameOf(v)]; }).filter(([, n]) => n);
const MADE_HELP = { top: 'the roofs it pushes out', side: 'the walls it makes', front: 'the face towards you', back: 'the face away from you', bevel: 'the round bevel between the faces and the sides', cut: 'the faces made where the solids cut each other', caps: 'the caps on the ends', mirror: 'the mirrored copies',
  firstrow: 'the lowest row of cells of every face', lastrow: 'the highest row of cells', evenrows: 'every second row (the 2nd, 4th… from the bottom)', firstcol: 'the column of cells on the left of every face', lastcol: 'the column on the right', evencols: 'every second column (the 2nd, 4th… from the left)',
  stem: 'the first branch, where it all starts (level 1)', limbs: 'the branches between the first and the last level', tips: 'the branches of the last level, the finest' };
// Their parameters, for the definition of the node.
export const madeParams = (type) => Object.fromEntries((GROUPS_MADE[type] || []).map((r) => [madeKey(r), { label: r, tab: 'Writes groups', v: r, text: true, groups: 'new', port: false,
  help: `the name of the group of ${MADE_HELP[r] || 'what it makes'}, for the nodes after it ("only" on name). Rename it (say "${r}2" for a second one in a chain) or leave it empty to write no group` }]));
// The names a node speaks of, as its parameters stand (get(k): its value).
export function groupNamesOf(type, get) {
  const out = [];
  if (type === 'meshgroup') {
    if ((get('then') ?? 'group') === 'group' && nameOf(get('called'))) out.push(nameOf(get('called')));
    if (nameOf(get('within'))) out.push(nameOf(get('within')));
  } else if (get('only') === 'name' && nameOf(get('named'))) out.push(nameOf(get('named')));
  return out;
}
// name -> bit (32 down) for the nodes of a (flat) graph.
// every: each name that is made gets a bit, also one nobody reads (a Mesh Out that writes parts, a mesh wire that is inspected).
export function groupTable(nodes, NODES, every = false) {
  const names = new Set(), all = every || Object.values(nodes || {}).some((n) => n?.type === 'meshout' && !n.bypass && (n.params?.groups ?? 'parts') === 'parts');
  for (const n of Object.values(nodes || {})) {
    const d = NODES?.[n?.type];
    if (!d?.sop || n.bypass) continue;
    for (const name of groupNamesOf(n.type, (k) => n.params?.[k] ?? d.params?.[k]?.v)) names.add(name);
    if (all) for (const [, name] of madeBy(n.type, (k) => n.params?.[k] ?? d.params?.[k]?.v)) names.add(name);
  }
  return new Map([...names].sort().slice(0, MOST_GROUPS).map((name, k) => [name, MOST_GROUPS - k]));
}
// The names of the groups that reach node `id` (for the list beside "group"): what the nodes before it make and name.
export function groupsUp(graph, id, NODES) {
  const seen = new Set(), names = new Set(), into = new Map();
  for (const w of graph?.wires || []) { if (!into.has(w.to[0])) into.set(w.to[0], []); into.get(w.to[0]).push(w.from[0]); }
  const walk = (at) => {
    for (const from of into.get(at) || []) {
      if (seen.has(from)) continue;
      seen.add(from);
      const n = graph.nodes?.[from], d = NODES?.[n?.type];
      if (d) { for (const [, x] of madeBy(n.type, (k) => n.params?.[k] ?? d.params?.[k]?.v)) names.add(x); if (n.type === 'meshgroup' && (n.params?.then ?? 'group') === 'group' && nameOf(n.params?.called)) names.add(nameOf(n.params.called)); }
      walk(from);
    }
  };
  walk(id);
  return [...names].sort();
}

// bbops live studio: how the wires are drawn. Only the drawing: the graph has every wire as it always had, so a file,
// a kernel and an agent see nothing of this.
//
//   wirePath(a, b, corner)     the line from an output to an input: a curve, or straight with corners
//   wirePoints(a, b, corner)   the same line as points, to find what lies on it or crosses it
//   planWires(wires, how)      which wires are a line, which a name at their input, and which lie together in one cable
//
// Three rules (when "quiet" is on):
//   a knob of the Subnet Input is a name at the slider it sets: it is a number from outside, not a picture that flows
//   a wire over more than four columns is a name at its input, but not when it is all that goes into that node
//   wires between the same two nodes are one cable, when there is room to bring them together
// A wire can say for itself what it is: draw: 'name' or draw: 'line'.

export const FAR_AWAY = 950, ROOM = 140;

const LEAD = 16;
function corners(a, b) {
  if (b[0] - a[0] >= 28) {
    // It turns just before its input, each row a little earlier than the next, so wires side by side stay apart.
    const x = Math.max(a[0] + 12, b[0] - LEAD - (Math.abs(Math.floor(b[1] / 20)) % 5) * 6);
    return [a, [x, a[1]], [x, b[1]], b];
  }
  const y = (a[1] + b[1]) / 2;
  return [a, [a[0] + LEAD, a[1]], [a[0] + LEAD, y], [b[0] - LEAD, y], [b[0] - LEAD, b[1]], b];
}
const bend = (a, b) => Math.max(30, Math.abs(b[0] - a[0]) / 2);

export function wirePath(a, b, corner = false) {
  if (!corner) { const d = bend(a, b); return `M${a[0]} ${a[1]}C${a[0] + d} ${a[1]} ${b[0] - d} ${b[1]} ${b[0]} ${b[1]}`; }
  const p = corners(a, b);
  let s = `M${a[0]} ${a[1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [q, m, n] = [p[i - 1], p[i], p[i + 1]], one = Math.hypot(m[0] - q[0], m[1] - q[1]), two = Math.hypot(n[0] - m[0], n[1] - m[1]), r = Math.min(6, one / 2, two / 2);
    if (r < 0.5) continue; // straight on
    const at = (to, len) => [m[0] + (to[0] - m[0]) * r / len, m[1] + (to[1] - m[1]) * r / len], u = at(q, one), v = at(n, two);
    s += `L${u[0]} ${u[1]}Q${m[0]} ${m[1]} ${v[0]} ${v[1]}`;
  }
  return s + `L${b[0]} ${b[1]}`;
}

export function wirePoints(a, b, corner = false) {
  const pts = [];
  if (corner) {
    const p = corners(a, b);
    for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 20)); for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([0, 1].map((c) => p[i - 1][c] + (p[i][c] - p[i - 1][c]) * k / n)); }
    return pts;
  }
  const d = bend(a, b), p1 = [a[0] + d, a[1]], p2 = [b[0] - d, b[1]];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    pts.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * b[k]));
  }
  return pts;
}

// how: { ends(w): [from, to] or null, knob(w): a number of the Subnet Input?, quiet, open(w): this one is a line now }
// Gives { names: Set of indices, cables: [{ wires: [indices], a, b }] }; every wire in neither is a line of its own.
export function planWires(wires, { ends, knob, quiet, open = () => false }) {
  const names = new Set(), cables = [], at = wires.map((w) => ends(w)), far = [];
  wires.forEach((w, i) => {
    if (!at[i] || w.draw === 'line' || open(w)) return;
    if (w.draw === 'name') names.add(i);
    else if (quiet && knob(w)) names.add(i);
    else if (quiet && at[i][1][0] - at[i][0][0] > FAR_AWAY) far.push(i);
  });
  for (const i of far) if (wires.some((v, j) => j !== i && at[j] && v.to[0] === wires[i].to[0] && !names.has(j) && !far.includes(j))) names.add(i);
  // All that goes into a node comes from afar: the first of them stays a line.
  const kept = new Set();
  for (const i of far) if (!names.has(i)) { if (kept.has(wires[i].to[0])) names.add(i); else kept.add(wires[i].to[0]); }
  if (quiet) {
    const pairs = new Map();
    wires.forEach((w, i) => { if (!at[i] || names.has(i) || at[i][1][0] - at[i][0][0] < ROOM) return; const k = w.from[0] + '\n' + w.to[0]; if (!pairs.has(k)) pairs.set(k, []); pairs.get(k).push(i); });
    const mean = (l, side) => l.reduce((s, i) => s + at[i][side][1], 0) / l.length;
    for (const l of pairs.values()) if (l.length > 1 && !l.some((i) => open(wires[i]))) cables.push({ wires: l, a: [at[l[0]][0][0] + 22, mean(l, 0)], b: [at[l[0]][1][0] - 34, mean(l, 1)] });
  }
  return { names, cables };
}

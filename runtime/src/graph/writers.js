// Which nodes write a number of the point by a name, and with which choice: for the mistake "these points carry no
// number called ..." in compile.js, so it says how to get it ("Point Collide with "hits" on writes it").
// It asks every node's names() with its own sliders, and once more for every value of every choice; a name that
// comes from a text slider of the node (Point Attribute "name") is a name you choose.
const MINE = '\u0001'; // stands for a name you type, to see which names a node takes from its own text sliders
let table = null;

function build(NODES) {
  const fixed = new Map(), own = [];
  for (const [type, d] of Object.entries(NODES)) {
    if (typeof d.names !== 'function' || d.hidden) continue;
    const params = d.params || {}, base = (k) => params[k]?.v;
    const ask = (get) => { try { return (d.names(get, () => true) || []).map((w) => String(w?.name ?? w ?? '')); } catch { return []; } };
    const add = (name, how) => { if (!name || name === MINE) return; if (!fixed.has(name)) fixed.set(name, []); const l = fixed.get(name); if (!l.some((x) => x.type === type)) l.push({ type, title: d.title, how }); };
    for (const n of ask(base)) add(n, '');
    // One choice other than it starts with, then two (Point Release writes "released" only with "stays" and "until").
    const turns = Object.entries(params).flatMap(([k, p]) => (p.choice || []).filter((v) => v !== p.v).map((v) => [k, v]));
    for (const [k, v] of turns) for (const n of ask((x) => (x === k ? v : base(x)))) add(n, `"${k}": ${v}`);
    for (const [k, v] of turns) for (const [k2, v2] of turns) if (k2 > k) for (const n of ask((x) => (x === k ? v : x === k2 ? v2 : base(x)))) add(n, `"${k}": ${v} and "${k2}": ${v2}`);
    // A name that it takes from a text slider: try each one with MINE (and the choices that switch the names on).
    const texts = Object.entries(params).filter(([, p]) => typeof p.v === 'string' && !p.choice).map(([k]) => k);
    for (const k of texts) {
      const onWith = [null, ...Object.entries(params).flatMap(([c, p]) => (p.choice || []).map((v) => [c, v]))];
      for (const sw of onWith) {
        const get = (x) => (x === k ? MINE : sw && x === sw[0] ? sw[1] : base(x));
        if (ask(get).includes(MINE)) { own.push({ type, title: d.title, slider: k, how: sw ? `"${sw[0]}": ${sw[1]}` : '' }); break; }
      }
    }
  }
  return { fixed, own };
}

// A sentence to put after the mistake, or ''.
export function writtenBy(NODES, name) {
  table ||= build(NODES);
  const by = table.fixed.get(name) || [];
  const say = (x) => `${x.title}${x.how ? ` with ${x.how}` : ''}`;
  const named = by.slice(0, 3).map(say);
  const chosen = table.own.filter((x) => x.type === 'pointattribute').concat(table.own.filter((x) => x.type !== 'pointattribute')).slice(0, 3)
    .map((x) => `${x.title} ("${x.slider}"${x.how ? `, ${x.how}` : ''})`);
  return (named.length ? `. ${named.join(', ')} ${named.length > 1 ? 'write' : 'writes'} it: put that before this node` : '')
    + (chosen.length ? `. A number of a name you choose: ${chosen.join(', ')}` : '');
}

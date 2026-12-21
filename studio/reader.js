// bbops live studio — the reader: which outputs of the running graph are read, and for whom.
//
// The page draws one output at a time into a coarse grid of numbers and sends it back (see "inspected" in
// runtime/src/studio.js). More than one is read by taking turns. Whoever wants numbers asks here, by a name of its
// own, and hears only its own output. What nobody asks for is not read.
//
//   const reader = createReader((list) => say('inspect', { list }));
//   reader.read('peek', ['n5', 'out'], (m) => …);   // asks, or asks something else under the same name
//   reader.stop('peek');
//   reader.heard(m);                                // a message "inspected" from the page
//   reader.again();                                 // the page has started anew and knows nothing

export function createReader(send) {
  const asks = new Map(); // who -> { node, out, tell }
  let said = '[]';
  function ask(force = false) {
    const list = [...new Map([...asks.values()].map(({ node, out }) => [`${node}|${out}`, { node, out }])).values()], now = JSON.stringify(list);
    if (now !== said || (force && list.length)) { said = now; send(list); }
  }
  return {
    read(who, [node, out], tell) { asks.set(who, { node, out, tell }); ask(); },
    stop(who) { if (asks.delete(who)) ask(); },
    heard(m) { for (const a of [...asks.values()]) if (a.node === m.node && a.out === m.out) a.tell(m); },
    again: () => ask(true),
  };
}

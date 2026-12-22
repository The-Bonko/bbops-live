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
//
// Outputs that have to be compared are read together instead, all from one step ("together" in runtime/src/studio.js).
// There is one such question at a time:
//
//   reader.together({ list: [{ node, out, full }], at, pair }, (m) => …, (m) => …);   // null: no longer
//   the second function hears "spot": the numbers at another place, from what was read last

export function createReader(send, sendTogether = () => {}) {
  const NOTHING = JSON.stringify({ list: [], at: null, pair: false });
  let set = null, setSaid = NOTHING;
  function askTogether(force = false) {
    const now = set ? JSON.stringify(set.ask) : NOTHING;
    if (now !== setSaid || (force && set)) { setSaid = now; sendTogether(JSON.parse(now)); }
  }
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
    again: () => { ask(true); askTogether(true); },
    together(question, tell, spot) { set = question && { ask: question, tell, spot }; askTogether(); },
    heardTogether(m) { set?.tell(m); },
    heardSpot(m) { set?.spot(m); },
  };
}

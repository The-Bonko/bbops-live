// bbops live — OSC through a bridge: TouchOSC, TouchDesigner, Max, a sensor board, a light desk.
//
// A browser cannot open the UDP sockets OSC goes over, so a small program beside it does: tools/oscbridge.mjs takes OSC
// on a UDP port and hands every message to the page over a WebSocket, and sends on what the page gives it. Here the page
// side: one connection per address, opened only when a graph has an OSC In or an OSC Out, never in a render. It tries
// again every few seconds while the bridge is not there, so the bridge may be started later.
//
//   const osc = connectOsc(url, (address, args) => …)   what comes in
//   osc.send(address, ...args)                           what goes out (numbers and words)
//   osc.state                                            'connecting' | 'open' | 'closed'
//   osc.close()
//
// On the wire both ways: JSON { address: '/fader1', args: [0.5] }.

export const OSC_BRIDGE = 'ws://localhost:9001';
const open = new Map(); // url -> { ws, hear: Set, state, timer, users }

export function connectOsc(url = OSC_BRIDGE, hear) {
  let link = open.get(url);
  if (!link) {
    link = { ws: null, hear: new Set(), state: 'connecting', timer: 0, users: 0 };
    open.set(url, link);
    const go = () => {
      if (!link.users) return;
      let ws;
      try { ws = new WebSocket(url); } catch { link.state = 'closed'; link.timer = setTimeout(go, 3000); return; }
      link.ws = ws; link.state = 'connecting';
      ws.onopen = () => { link.state = 'open'; };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (typeof m?.address !== 'string') return;
        for (const f of link.hear) f(m.address, Array.isArray(m.args) ? m.args : []);
      };
      ws.onclose = () => { link.state = 'closed'; link.ws = null; if (link.users) link.timer = setTimeout(go, 3000); };
      ws.onerror = () => {}; // (onclose follows)
    };
    link.go = go;
  }
  if (hear) link.hear.add(hear);
  if (!link.users++) link.go();
  return {
    get state() { return link.state; },
    send(address, ...args) { if (link.ws?.readyState === 1) link.ws.send(JSON.stringify({ address, args })); },
    close() {
      if (hear) link.hear.delete(hear);
      if (--link.users > 0) return;
      clearTimeout(link.timer); link.ws?.close(); open.delete(url);
    },
  };
}

// The name a message is given by in the log of the Page In: the address, and for a further argument its number.
export const oscName = (address, arg = 0) => `osc:${address}${arg > 0 ? ':' + arg : ''}`;

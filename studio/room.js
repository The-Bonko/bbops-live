// bbops live studio: a live room. Others watch along while one person, the pilot, changes the work; whoever has the
// link to steer can ask for the wheel. Every studio draws the picture itself on the same fixed step: what goes over the
// line is the project after each change, the time, and who is where. Camera and microphone stay on every computer.
//
// Everything is encrypted here, in the browser (AES-GCM), with a key that stands after # in the link; that part of a
// link never goes to a server, so the relay (relay/room.js) passes on noise. The link to steer holds a second key, and
// the relay only passes on the work from those who show it (it keeps a fingerprint of it, not the key).
//
//   #room=<room>.<key>            the link to watch
//   #room=<room>.<key>.<steer>    the link to steer
//   …~<relay>                     when the relay is not the one on the web (an address, encoded)
//
//   const room = createRoom({ button, io });
//   room.start()      a new room, with this studio as the pilot
//   room.join(code)   the part after #room=
//   room.changed()    the work changed here (after every step that can be undone)
//   room.leave()
//
// io: { text(), take(text, first), frame(), playing(), seek(frame), play(on), editor(), graphEl(), say(html), copy() }

import { packBytes, unpackBytes, letters, bytesOf } from './share.js';

export const MARK = 'room=';
const KIND = { WHO: 0, WORK: 1, STEER: 2 };
// The relay on the web (relay/worker.js) once it is deployed; on this computer the one of tools/relay.mjs.
export const RELAY_WEB = 'wss://bbops-live.bbops.workers.dev';
const onThisComputer = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export function usualRelay() {
  try { const own = localStorage.getItem('bbops-relay'); if (own) return own; } catch { /* no storage */ }
  return onThisComputer() ? 'ws://127.0.0.1:8790' : RELAY_WEB;
}
const COLOURS = ['#ff8bd1', '#7fd3ff', '#ffc65c', '#9ef0a8', '#c9a6ff', '#ff9e7a', '#6ee7d8', '#f5f06e'];
const colourOf = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLOURS[h % COLOURS.length]; };
const random = (n) => letters(crypto.getRandomValues(new Uint8Array(n)));
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// Text from the line (a relay, a peer) as text in a note that is HTML.
const plain = (t) => String(t).slice(0, 300).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function roomIn(hash) {
  const h = (hash || '').replace(/^#/, '');
  if (!h.startsWith(MARK)) return null;
  const [keys, relay] = h.slice(MARK.length).split('~');
  const [id, key, steer] = keys.split('.');
  if (!/^[\w-]{16,64}$/.test(id || '') || !/^[\w-]{22}$/.test(key || '')) return null;
  // (a link without ~ is one for the relay on the web, also when it is opened on this computer)
  return { id, key, steer: steer || null, relay: relay ? decodeURIComponent(relay) : RELAY_WEB };
}
export function linkOf(base, { id, key, steer, relay }) {
  const url = new URL(base); url.search = '';
  url.hash = MARK + [id, key, ...(steer ? [steer] : [])].join('.') + (relay && relay !== RELAY_WEB ? '~' + encodeURIComponent(relay) : '');
  return url.href;
}

async function lock(key) { return crypto.subtle.importKey('raw', bytesOf(key), 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function seal(k, kind, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, await packBytes(new TextEncoder().encode(JSON.stringify(value)))));
  const out = new Uint8Array(1 + 12 + body.length); out[0] = kind; out.set(iv, 1); out.set(body, 13);
  return out;
}
async function open(k, bytes) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(1, 13) }, k, bytes.subarray(13));
  return { kind: bytes[0], value: JSON.parse(new TextDecoder().decode(await unpackBytes(new Uint8Array(plain)))) };
}
const fingerprint = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

export function createRoom({ button, io }) {
  const me = random(9);
  let name = ''; try { name = localStorage.getItem('bbops-name') || ''; } catch { /* no storage */ }
  if (!name) name = 'Guest ' + me.slice(0, 3);
  const people = new Map(); // id → { name, colour, at, world, level, sel, asks }
  let ws = null, k = null, room = null, steer = false, pilot = null, state = 'off', tries = 0, sentText = '', workTimer = 0, timeTimer = 0, beat = 0, closing = false, asked = false, lastMove = 0, cursor = null, hadWork = false;

  // ---------------------------------------------------------------- the panel
  const panel = el('div', { className: 'roompanel', hidden: true });
  const layer = el('div', { className: 'roomcursors' });
  const banner = el('div', { className: 'roombanner', hidden: true });
  document.body.append(panel, layer);
  io.graphEl().parentElement.append(banner); // (beside the graph, which draws only itself)
  button.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) { place(); draw(); } };
  addEventListener('resize', place);
  function place() { const r = button.getBoundingClientRect(); panel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 380))}px`; panel.style.top = `${r.bottom + 6}px`; }
  const isPilot = () => pilot === me;
  const pilotName = () => (pilot === me ? 'you' : people.get(pilot)?.name || 'nobody');

  function draw() {
    button.classList.toggle('on', state === 'in');
    button.title = state === 'in' ? `Live room: ${people.size + 1} in it, ${isPilot() ? 'you steer' : `${pilotName()} steers`}` : 'Live room: others watch along, one steers; encrypted, across networks';
    banner.hidden = state !== 'in' || isPilot();
    if (!banner.hidden) banner.replaceChildren(el('span', { textContent: pilot && people.has(pilot) ? `${pilotName()} steers. What you change here is overwritten by the next change there.` : 'Nobody steers right now.' }),
      ...(steer && !asked && pilot && people.has(pilot) ? [el('button', { type: 'button', textContent: 'Ask for the wheel', onclick: ask })] : []),
      ...(steer && !(pilot && people.has(pilot)) ? [el('button', { type: 'button', textContent: 'Take the wheel', onclick: () => give(me) })] : []),
      el('button', { type: 'button', textContent: 'Keep a copy', title: 'Save the work as it is now as a file of your own; it stays yours when the room ends', onclick: () => io.copy() }));
    if (panel.hidden) return;
    const kids = [el('h3', { textContent: 'Live room' })];
    if (state === 'off') {
      kids.push(el('p', { textContent: 'Others watch along while you build, on their own computer and across networks. Everything is encrypted in this browser; the relay passes on only noise. One person steers, and whoever has the link to steer can ask for the wheel.' }),
        el('p', {}, el('label', { textContent: 'Your name ' }, nameField())),
        el('div', { className: 'buttons' }, el('button', { type: 'button', className: 'primary', textContent: 'Start a live room', onclick: () => start() })));
    } else {
      kids.push(el('p', { className: 'state', textContent: state === 'in' ? `In the room · ${isPilot() ? 'you steer' : `${pilotName()} steers`}` : state === 'again' ? 'The connection broke; trying again…' : state === 'gone' ? 'Could not reach the relay.' : 'Connecting…' }));
      if (room) {
        const watch = linkOf(location.href, { ...room, steer: null }), drive = room.steer && linkOf(location.href, room);
        kids.push(linkRow('Link to watch', watch, 'Whoever opens it sees the work move and can keep a copy, but changes nothing in the room.'));
        if (drive) kids.push(linkRow('Link to steer', drive, 'Whoever opens it can ask for the wheel. Give it only to people you work with.'));
      }
      const list = el('ul', { className: 'people' }, person(me, { name, colour: colourOf(me) }, true), ...[...people].map(([id, p]) => person(id, p, false)));
      kids.push(el('p', {}, el('label', { textContent: 'Your name ' }, nameField())), list,
        el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'Leave the room', onclick: () => leave() })));
    }
    panel.replaceChildren(...kids);
  }
  function nameField() {
    const f = el('input', { type: 'text', value: name, maxLength: 32, spellcheck: false, ariaLabel: 'Your name in the room' });
    f.onkeydown = (e) => e.stopPropagation();
    f.onchange = () => { name = f.value.trim().slice(0, 32) || name; try { localStorage.setItem('bbops-name', name); } catch { /* no storage */ } who(true); draw(); };
    return f;
  }
  function linkRow(label, link, hint) {
    const f = el('input', { type: 'text', readOnly: true, value: link, className: 'sharelink', onfocus: () => f.select() });
    const b = el('button', { type: 'button', textContent: 'Copy', onclick: async () => { try { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; } catch { f.focus(); } } });
    return el('div', { className: 'roomlink' }, el('b', { textContent: label }), el('div', { className: 'row' }, f, b), el('span', { className: 'hint', textContent: hint }));
  }
  function person(id, p, mine) {
    const li = el('li', {}, el('i', { style: `background:${p.colour}` }), el('span', { textContent: (mine ? `${name} (you)` : p.name) + (id === pilot ? ' · steers' : '') }));
    if (isPilot() && !mine && p.asks) li.append(el('button', { type: 'button', textContent: 'Give the wheel', onclick: () => give(id) }));
    return li;
  }

  // ---------------------------------------------------------------- the line
  async function connect() {
    state = tries ? 'again' : 'wait'; draw();
    const at = `${room.relay || usualRelay()}/room/${room.id}`;
    let s; try { s = new WebSocket(at); } catch { state = 'gone'; draw(); return; }
    s.binaryType = 'arraybuffer'; ws = s;
    s.onopen = async () => s.send(JSON.stringify({ hello: 1, me, ...(room.steer ? { steer: room.steer, make: room.make ? await fingerprint(room.steer) : undefined } : {}) }));
    s.onmessage = async (e) => {
      if (typeof e.data === 'string') {
        const m = JSON.parse(e.data);
        if (m.no) { state = 'gone'; io.say(`<p><b>The room did not let this studio in.</b> ${plain(m.no)}.</p>`); draw(); return; }
        if (m.ok) {
          state = 'in'; tries = 0; steer = m.steer;
          if (room.make && steer) { room.make = false; pilot = me; sendWork(true); }
          else if (isPilot()) sendWork(true); // (back after a break: the others get the work as it is here)
          who(true); clearInterval(beat); beat = setInterval(() => { who(true); if (isPilot()) sendTime(); prune(); }, 3000);
          draw();
        }
        if (m.came && isPilot()) { sendTime(); who(true); }
        if (m.left) { people.delete(m.left); paint(); draw(); }
        return;
      }
      let got; try { got = await open(k, new Uint8Array(e.data)); } catch { return; } // (not of this room's key: ignore)
      hear(got.kind, got.value);
    };
    s.onclose = () => {
      if (ws !== s) return;
      ws = null; clearInterval(beat);
      if (closing || state === 'gone') { state = 'off'; draw(); return; }
      if (++tries > 6) { state = 'gone'; draw(); return; }
      state = 'again'; draw(); setTimeout(() => room && !closing && connect(), Math.min(8000, 500 * 2 ** tries));
    };
  }
  const send = async (kind, value) => { if (ws?.readyState === 1) ws.send(await seal(k, kind, value)); };

  function hear(kind, v) {
    if (!v || typeof v !== 'object' || typeof v.by !== 'string' || v.by === me) return;
    const p = people.get(v.by) || { name: 'Someone', colour: colourOf(v.by) };
    if (!people.has(v.by)) { people.set(v.by, p); draw(); }
    p.at = Date.now();
    if (kind === KIND.WHO && v.t === 'who') {
      const was = p.name;
      Object.assign(p, { name: String(v.name || 'Someone').slice(0, 32), level: v.level ?? null, world: v.world || null, sel: Array.isArray(v.sel) ? v.sel.slice(0, 64) : [], asks: !!v.asks });
      if (v.pilot && pilot !== v.by && !isPilot()) { pilot = v.by; draw(); }
      if (p.name !== was) draw();
      paint();
      return;
    }
    if (kind === KIND.WORK && v.t === 'work' && typeof v.text === 'string') {
      const was = pilot; pilot = v.by;
      if (was === me) asked = false;
      sentText = v.text;
      try { io.take(v.text, !hadWork); hadWork = true; } catch (e) { io.say(`<p><b>The work from the room did not open here.</b> ${plain(e.message || e)}</p>`); }
      keepTime(v); draw();
      return;
    }
    if (kind === KIND.STEER) {
      if (v.t === 'time' && v.by === pilot) keepTime(v);
      if (v.t === 'ask') { p.asks = true; draw(); if (isPilot()) io.say(`<p><b>${escape(p.name)} asks for the wheel.</b> Give it in the live room (the button with the people).</p>`); }
      if (v.t === 'give') { pilot = v.to; asked = false; for (const q of people.values()) q.asks = false; if (isPilot()) { io.say('<p><b>You steer now.</b> What you change goes to everyone in the room.</p>'); sendWork(); } draw(); }
    }
  }
  const escape = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  function keepTime(v) {
    if (typeof v.frame !== 'number') return;
    if (!!v.playing !== io.playing()) io.play(!!v.playing);
    const late = v.playing ? Math.round((Date.now() - (v.sent || Date.now())) / (1000 / 60)) : 0; // (the clocks of two computers are near enough for this)
    const want = v.frame + Math.max(0, Math.min(30, late));
    if (Math.abs(io.frame() - want) > (v.playing ? 6 : 0)) io.seek(want);
  }
  function prune() { const old = Date.now() - 15000; let gone = false; for (const [id, p] of people) if ((p.at || 0) < old) { people.delete(id); gone = true; } if (gone) { paint(); draw(); } }

  function sendWork(first = false) {
    clearTimeout(workTimer);
    workTimer = setTimeout(() => {
      if (!isPilot()) return;
      const text = io.text();
      if (!first && text === sentText) return;
      sentText = text;
      send(KIND.WORK, { t: 'work', by: me, text, first, frame: io.frame(), playing: io.playing(), sent: Date.now() });
    }, first ? 0 : 150);
  }
  function sendTime() { send(KIND.STEER, { t: 'time', by: me, frame: io.frame(), playing: io.playing(), sent: Date.now() }); }
  function who(now = false) {
    const t = Date.now();
    if (!now && t - lastMove < 80) return;
    lastMove = t;
    const ed = io.editor();
    send(KIND.WHO, { t: 'who', by: me, name, pilot: isPilot(), asks: asked, level: ed ? ed.level.path.join('/') : null, world: cursor, sel: ed ? ed.selection : [] });
  }
  function ask() { asked = true; send(KIND.STEER, { t: 'ask', by: me }); who(true); draw(); }
  function give(to) { pilot = to; asked = false; for (const q of people.values()) q.asks = false; send(KIND.STEER, { t: 'give', by: me, to }); if (to === me) sendWork(true); draw(); }

  // ---------------------------------------------------------------- cursors
  const marks = new Map();
  function paint() {
    const ed = io.editor(), here = ed ? ed.level.path.join('/') : null, box = io.graphEl().getBoundingClientRect();
    const seen = new Set();
    for (const [id, p] of people) {
      seen.add(id);
      let m = marks.get(id);
      if (!m) { m = { arrow: el('div', { className: 'roomcursor' }), rings: [] }; m.arrow.innerHTML = '<svg viewBox="0 0 16 20" width="16" height="20"><path d="M1 1v15l4-4 3 7 3-1-3-7h6z"/></svg><span></span>'; layer.append(m.arrow); marks.set(id, m); }
      m.arrow.style.color = p.colour; m.arrow.lastChild.style.background = p.colour; m.arrow.lastChild.textContent = p.name;
      const at = ed && p.world && p.level === here ? ed.screenAt(p.world[0], p.world[1]) : null;
      const inside = at && at[0] >= box.left && at[0] <= box.right && at[1] >= box.top && at[1] <= box.bottom && !io.graphEl().closest('[hidden]');
      m.arrow.hidden = !inside;
      if (inside) m.arrow.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
      for (const r of m.rings) r.remove();
      m.rings = (ed && p.level === here ? p.sel : []).map((sid) => ed.rectOf(sid)).filter(Boolean).map((r) => {
        const ring = el('div', { className: 'roomring' }); ring.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.right - r.left + 6}px;height:${r.bottom - r.top + 6}px;border-color:${p.colour}`;
        layer.append(ring); return ring;
      });
    }
    for (const [id, m] of marks) if (!seen.has(id)) { m.arrow.remove(); for (const r of m.rings) r.remove(); marks.delete(id); }
  }
  io.graphEl().addEventListener('pointermove', (e) => { if (state !== 'in') return; const ed = io.editor(); if (!ed) return; cursor = ed.worldAt(e.clientX, e.clientY).map((v) => Math.round(v)); who(); });
  io.graphEl().addEventListener('pointerleave', () => { if (state !== 'in') return; cursor = null; who(true); });

  // ---------------------------------------------------------------- outside
  async function start() {
    if (state !== 'off') return;
    room = { id: random(16), key: random(16), steer: random(16), relay: usualRelay(), make: true };
    k = await lock(room.key); closing = false; tries = 0;
    connect(); panel.hidden = false; place(); draw();
  }
  async function join(code) {
    const r = roomIn('#' + MARK + code);
    if (!r) { io.say('<p><b>That link to a live room is not whole.</b></p>'); return; }
    if (state !== 'off') leave();
    room = { ...r, make: false }; k = await lock(room.key); closing = false; tries = 0; pilot = null; hadWork = false;
    connect(); draw();
  }
  function leave() {
    closing = true; clearInterval(beat); clearTimeout(workTimer); clearInterval(timeTimer);
    try { ws?.close(1000, 'left'); } catch { /* gone */ }
    ws = null; room = null; k = null; pilot = null; steer = false; asked = false; state = 'off'; people.clear(); paint(); draw();
  }
  return {
    start, join, leave,
    changed() { if (state === 'in' && isPilot()) sendWork(); },
    timeChanged() { if (state === 'in' && isPilot()) sendTime(); },
    redraw: () => { if (people.size) paint(); },
    get state() { return state; }, get pilot() { return pilot; }, get me() { return me; }, get steer() { return steer; }, get room() { return room && { ...room }; },
    get people() { return [...people].map(([id, p]) => ({ id, name: p.name, asks: !!p.asks })); },
    links: () => room && { watch: linkOf(location.href, { ...room, steer: null }), steer: room.steer ? linkOf(location.href, room) : null },
    ask, give,
  };
}

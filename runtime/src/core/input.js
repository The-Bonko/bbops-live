// bbops live — the visitor: cursor, scroll, triggers and sound.
//
// Everything here is input to the simulation. None of it is required: without
// a cursor, without triggers and without sound a feature simply runs.

import { pane } from './pane.js';
import { MAX_PULSES } from './dialect.js';

const MAX_SPEED = 3000; // CSS px per second
// The keys a graph can ask for, in the order of U.keyAt<n>: "any" is every key.
export const KEYS = ['any', 'space', 'enter', 'left', 'right', 'up', 'down', 'shift', 'w', 'a', 's', 'd'];

// One AudioContext for the page, kept when a graph is mounted again: an <audio> or <video> can only ever be connected
// to one, so the next mount takes over the same element (and the same context).
let SHARED = null, EARS = null; // EARS: the module of the ear (earworklet.js) added to SHARED
const ELEMENT_NODES = new WeakMap();

export function createInput() {
  const off = [];
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); off.push(() => target.removeEventListener(type, fn, o)); };

  // --------------------------------------------------------------- cursor
  // pressure 0..1 (0.5 for a mouse and for anything that cannot tell: the neutral middle) and tiltX, tiltY in degrees, -90..90, of a pen.
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, on: false, down: false, pressure: 0.5, tiltX: 0, tiltY: 0 };
  const pen = (e) => { pointer.pressure = e.pointerType !== 'mouse' && e.pressure > 0 ? e.pressure : 0.5; pointer.tiltX = e.tiltX || 0; pointer.tiltY = e.tiltY || 0; };
  // page: over the page at all. In an element (mount({ into })) "on" is only while it is over that element, so a Pointer
  // there says "inside" as it does over a canvas of the whole window.
  let px = 0, py = 0, seen = false, page = false;
  const over = () => { if (!pane.el) return page; const [x, y] = pane.point(px, py); return page && x >= 0 && y >= 0 && x <= pane.w && y <= pane.h; };
  on(window, 'pointermove', (e) => { px = e.clientX; py = e.clientY; pen(e); if (!seen) { [pointer.x, pointer.y] = pane.point(px, py); seen = true; } page = true; pointer.on = over(); }, { passive: true });
  on(window, 'pointerdown', (e) => { px = e.clientX; py = e.clientY; pen(e); page = true; pointer.on = over(); pointer.down = true; [todo.x, todo.y] = pane.point(px, py); }, { passive: true });
  const up = (e) => { pointer.down = false; pointer.pressure = 0.5; if (e.pointerType !== 'mouse') page = pointer.on = false; };
  on(window, 'pointerup', up, { passive: true });
  on(window, 'pointercancel', up, { passive: true });
  on(document.documentElement, 'pointerleave', () => { page = pointer.on = false; });

  // --------------------------------------------------------------- scroll
  let lastScrollY = scrollY, scrollVel = 0;
  // scrollY (and scrollHeight) make the browser lay out the page when it was changed: read every frame, in a page in a
  // studio, that laid out the whole studio once more each frame. A page that never scrolled is where it began, so it is
  // read only once the page scrolled (from the first scroll event on, as before) or did not begin at the top.
  const began = scrollY;
  let scrolls = began !== 0;
  on(window, 'scroll', () => { scrolls = true; }, { passive: true });
  const scrollNow = () => (scrolls ? scrollY : began);

  // Once per frame. seconds = real time since the last frame.
  // Returns how far the page scrolled, in CSS px.
  function sample(seconds) {
    const s = Math.max(seconds, 1 / 240);
    const clamp = (v) => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
    if (seen) {
      const [x, y] = pane.point(px, py);
      pointer.vx += (clamp((x - pointer.x) / s) - pointer.vx) * 0.5;
      pointer.vy += (clamp((y - pointer.y) / s) - pointer.vy) * 0.5;
      pointer.x = x; pointer.y = y;
      if (pane.el) pointer.on = over(); // (the element can move under a pointer that stands still)
    }
    const y = scrollNow(), dy = (y - lastScrollY) / pane.k;
    lastScrollY = y;
    scrollVel += (clamp(dy / s) - scrollVel) * 0.5;
    return dy;
  }

  // ----------------------------------------------------------------- MIDI
  // Knobs, faders and keys. What comes in is given by name to the log of the page (give), so a MIDI In reads it like a Page In,
  // at the step it came and no other. The browser is asked only when a graph with a MIDI In runs (enable) and never in a render.
  // "midi:cc:7" is a controller on any channel, "midi:cc:2:7" on channel 2, "midi:note:60" a key (its velocity, 0 when let go).
  const midi = { on: false, devices: [], error: '', heard: null };
  let midiAsked = null;
  const keysDown = new Set(); // "channel:key"
  function takeMidi(data) {
    if (!data || data.length < 2) return;
    const type = data[0] & 0xf0, channel = (data[0] & 15) + 1, a = data[1], b = data[2] || 0;
    const both = (name, v, tail = '') => { give(`${name}${tail}`, v); give(`${name}:${channel}${tail}`, v); };
    let heard = null;
    if (type === 0xb0) { both('midi:cc', b / 127, ':' + a); heard = { kind: 'cc', control: a, channel, value: b / 127 }; }
    else if (type === 0x90 || type === 0x80) {
      const on = type === 0x90 && b > 0, v = on ? b / 127 : 0;
      both('midi:note', v, ':' + a); heard = { kind: 'note', control: a, channel, value: v };
      if (on) { keysDown.add(channel + ':' + a); both('midi:last', a / 127); both('midi:velocity', v); } else keysDown.delete(channel + ':' + a);
      give('midi:held', keysDown.size); give(`midi:held:${channel}`, [...keysDown].filter((k) => k.startsWith(channel + ':')).length);
    }
    else if (type === 0xe0) { const v = ((b << 7 | a) - 8192) / 8192; both('midi:bend', v); heard = { kind: 'bend', control: 0, channel, value: v }; }
    else if (type === 0xd0) { both('midi:touch', a / 127); heard = { kind: 'touch', control: 0, channel, value: a / 127 }; }
    else if (type === 0xa0) { both('midi:poly', b / 127, ':' + a); give('midi:touch', b / 127); give(`midi:touch:${channel}`, b / 127); heard = { kind: 'poly', control: a, channel, value: b / 127 }; }
    else return;
    midi.heard = heard;
    document.dispatchEvent(new CustomEvent('bbops-live:midi', { detail: heard }));
  }
  // (the ports and the access are given back with this input: a closed work does not hear notes any more)
  let midiAccess = null, midiGone = false;
  const hear = (e) => takeMidi(e.data);
  function dropMidi() {
    midiGone = true;
    const m = midiAccess; midiAccess = null; if (!m) return;
    if (m.access.onstatechange === m.hook) m.access.onstatechange = null;
    for (const port of m.access.inputs.values()) if (port.onmidimessage === hear) port.onmidimessage = null;
  }
  function enableMidi() {
    if (midiAsked) return midiAsked;
    if (!navigator.requestMIDIAccess) { midi.error = 'this browser has no MIDI (Chrome, Edge and Opera have)'; return (midiAsked = Promise.resolve(false)); }
    midiAsked = navigator.requestMIDIAccess().then((access) => {
      if (midiGone) return false;
      const hook = () => { midi.devices = []; for (const port of access.inputs.values()) { midi.devices.push(port.name || port.id); port.onmidimessage = hear; } };
      hook(); access.onstatechange = hook; midiAccess = { access, hook }; midi.on = true; midi.error = '';
      return true;
    }, (err) => { midi.error = err?.name === 'SecurityError' || err?.name === 'NotAllowedError' ? 'MIDI is blocked for this site' : err?.message || 'no MIDI'; midiAsked = null; return false; });
    return midiAsked;
  }

  // ----------------------------------------------------------------- tilt
  // How far a phone or a tablet leans (deviceorientation), for a Tilt node: { beta, gamma, seen } in degrees, as the
  // screen is turned. Only once a graph asks (wantTilt); iOS asks the visitor first, and only on a tap, so the first
  // tap on the page asks.
  const tilt = { beta: 0, gamma: 0, seen: false };
  let tiltAsked = false;
  function wantTilt() {
    if (tiltAsked || typeof window.DeviceOrientationEvent === 'undefined') return;
    tiltAsked = true;
    const listen = () => on(window, 'deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      const turn = ((screen.orientation?.angle ?? window.orientation ?? 0) % 360 + 360) % 360;
      const [b, g] = turn === 90 ? [-e.gamma, e.beta] : turn === 270 ? [e.gamma, -e.beta] : turn === 180 ? [-e.beta, -e.gamma] : [e.beta, e.gamma];
      tilt.beta = b; tilt.gamma = g; tilt.seen = true;
    });
    // (it listens at once: where the browser asks first, as iOS does, nothing comes until the visitor said yes at a tap)
    listen();
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') return;
    const ask = () => { window.removeEventListener('pointerup', ask); DeviceOrientationEvent.requestPermission().catch(() => {}); };
    window.addEventListener('pointerup', ask);
  }

  // ---------------------------------------------------------------- events
  // A click or a key is a moment, not a number. It is kept as the sim time it
  // happened, so a node can ask "seconds since" (U.time - U.pressAt). Events
  // are noted when they come in and stamped once per frame (stamp), so a run
  // that is stepped by hand sees them at the same step every time.
  const NEVER = -1e6;
  const KEY_OF = Object.fromEntries(KEYS.map((k, i) => [k, i]));
  // pressX, pressY: where the pointer went down last (CSS px of the canvas), NaN before the first press.
  const marks = { press: NEVER, release: NEVER, wheel: 0, page: 0, keys: new Float32Array(KEYS.length).fill(NEVER), held: 0, code: 0, pressX: NaN, pressY: NaN };
  const todo = { press: false, release: false, keys: new Set(), x: 0, y: 0 };
  const keyOf = (e) => (e.key === ' ' ? 'space' : e.key === 'ArrowLeft' ? 'left' : e.key === 'ArrowRight' ? 'right' : e.key === 'ArrowUp' ? 'up'
    : e.key === 'ArrowDown' ? 'down' : e.key === 'Enter' ? 'enter' : e.key === 'Shift' ? 'shift' : e.key.length === 1 ? e.key.toLowerCase() : '');
  const typing = (t) => t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName || '');
  on(window, 'pointerdown', () => { todo.press = true; }, { passive: true });
  on(window, 'pointerup', () => { todo.release = true; }, { passive: true });
  on(window, 'keydown', (e) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEY_OF[keyOf(e)];
    if (k !== undefined) typed |= 1 << k;
    if (!e.repeat) { if (k !== undefined) todo.keys.add(k); todo.keys.add(0); }
    if (e.key.length === 1) marks.code = e.key.toLowerCase().charCodeAt(0); else if (!e.repeat) marks.code = 0;
  });
  on(window, 'keyup', (e) => { const k = KEY_OF[keyOf(e)]; if (k !== undefined) typed &= ~(1 << k); });
  on(window, 'blur', () => { typed = 0; });

  // ------------------------------------------------------------- gamepads
  // Up to two game pads are keys as well, so a Controls, a Key and a take hear them as they hear the keyboard: the first
  // pad is W A S D with A as space, the second the arrows with A as enter (two players, Controls "player 1" and
  // "player 2"). The stick counts past 0.4, the cross always. Read once a frame, only once a pad said it is there.
  let typed = 0, padded = 0, pads = false;
  const PAD_KEYS = [['w', 'a', 's', 'd', 'space'], ['up', 'left', 'down', 'right', 'enter']];
  on(window, 'gamepadconnected', () => { pads = true; });
  function readPads() {
    let bits = 0, n = 0;
    for (const p of (pads && navigator.getGamepads?.()) || []) {
      if (!p?.connected || n > 1) continue;
      const [u, l, d, r, a] = PAD_KEYS[n++].map((k) => 1 << KEY_OF[k]), x = p.axes[0] || 0, y = p.axes[1] || 0, b = (i) => !!p.buttons[i]?.pressed;
      if (y < -0.4 || b(12)) bits |= u; if (y > 0.4 || b(13)) bits |= d; if (x < -0.4 || b(14)) bits |= l; if (x > 0.4 || b(15)) bits |= r; if (b(0)) bits |= a;
    }
    const rose = bits & ~padded;
    for (let k = 1; k < KEYS.length; k++) if (rose & (1 << k)) { todo.keys.add(k); todo.keys.add(0); }
    padded = bits;
  }
  on(window, 'wheel', (e) => { marks.wheel += e.deltaY / Math.max(innerHeight, 1) * (e.deltaMode === 1 ? 16 : 1); }, { passive: true });
  // Two fingers that pinch are the wheel of a phone: spreading them is scrolling up (closer), as far as the fingers go
  // apart (a Math with pow(1.35, -wheel) follows them: ln 1.35 is about 0.3).
  const touches = new Map();
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  let apart = 0, pinched = 0, givePinch = null;
  on(window, 'pointerdown', (e) => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); apart = touches.size === 2 ? spread() : 0; }, { passive: true });
  on(window, 'pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2 || apart < 1) return;
    const now = spread(); if (now < 1) return;
    const by = Math.log(now / apart) / Math.log(1.35); marks.wheel -= by; apart = now;
    pinched -= by; givePinch?.(pinched); // (a View tells two fingers from the wheel by this: view.js)
  }, { passive: true });
  const lift = (e) => { touches.delete(e.pointerId); apart = touches.size === 2 ? spread() : 0; };
  on(window, 'pointerup', lift, { passive: true }); on(window, 'pointercancel', lift, { passive: true });
  // What the page gives to a Page In, by name, with the sim time it came: a run that gets the same at the same steps
  // is the same run. The page calls bbopsLive.input(name, value) or sends the event below.
  const given = new Map(); // name -> [{ at, v }], the oldest first
  let giving = [];
  const give = (name, value) => {
    if (value === undefined || value === null || typeof value === 'object') { console.warn(`bbops live: "${name}" from the page needs a number or a text`); return; }
    const v = typeof value === 'string' && !value.trim() ? NaN : Number(value);
    giving.push([String(name), Number.isFinite(v) ? v : null, String(value)]); // (a word is for the Texts: no Page In counts with it)
  };
  // What the project says to itself (an Event Out a Page In listens to, event.js): at the time of a step, not when it is
  // stamped. It is worked out again the same way when the clock runs back, so one at the same time takes the place of the
  // one that was there.
  const put = (list, q) => { const k = list.findLastIndex((x) => x.at <= q.at); if (q.self && k >= 0 && list[k].at === q.at && list[k].self) list[k] = q; else list.splice(k + 1, 0, q); if (list.length > 1000) list.shift(); };
  const giveAt = (name, value, at) => { if (!given.has(name)) given.set(name, []); put(given.get(name), { at, v: value, s: String(value), self: true }); };
  // A value of the project (graph/vars.js): what a name is before the first step. A new start takes the place of the old one.
  const start = (name, value) => {
    if (!given.has(name)) given.set(name, []);
    const list = given.get(name), n = typeof value === 'number' ? value : String(value).trim() && Number.isFinite(Number(value)) ? Number(value) : null, q = { at: -1, v: n, s: String(value), start: true };
    const k = list.findIndex((x) => x.start);
    if (k >= 0) list[k] = q; else list.unshift(q);
  };
  const unsay = () => { for (const [name, list] of given) { const rest = list.filter((q) => !q.self); if (rest.length) given.set(name, rest); else given.delete(name); } };
  on(document, 'bbops-live:input', (e) => { if (e.detail) give(e.detail.name, e.detail.value); });
  givePinch = (v) => give('bbops-live:pinch', v);
  // What was given last at a time: { at, v, length }, or null. v: the last number, null when only words came. length: of the text.
  const pageAt = (name, time) => { const list = given.get(name), q = list?.findLast((x) => x.at <= time); return q ? { at: q.at, v: q.v ?? list.findLast((x) => x.at <= time && x.v !== null)?.v ?? null, length: [...q.s].length } : null; };
  // The same as a text, for {name} in a Text: undefined while nothing was given.
  const wordAt = (name, time) => given.get(name)?.findLast((q) => q.at <= time)?.s;

  // For a take (core/take.js): what comes in is told as it is stamped, and what every name had last.
  let heard = null;
  const listen = (fn) => { heard = fn; };
  const lastGiven = () => [...given].map(([name, all]) => [name, all.filter((q) => !q.self)]).filter(([, list]) => list.length).map(([name, list]) => [name, list.findLast((q) => q.v !== null)?.v ?? null, list[list.length - 1].s]);

  // Once per frame, with the sim time of the first step of it.
  // What was clicked and typed while nothing ran is not for now.
  const forget = () => { todo.press = todo.release = false; todo.keys.clear(); };
  // A press that came before the first step (while the kernels were built) is stamped one step later, so that what
  // counts events (a Toggle, a Counter) has seen the step before it and sees it happen (waitOne).
  let early = false;
  const waitOne = () => { early = todo.press || todo.release || todo.keys.size > 0; };
  function stamp(time) {
    if (pads) readPads();
    const wait = early; early = false;
    if (!wait && todo.press) { marks.press = time; marks.pressX = todo.x; marks.pressY = todo.y; }
    if (!wait && todo.release) marks.release = time;
    if (!wait) for (const k of todo.keys) marks.keys[k] = time;
    // (the number the page gave last still counts when time runs back, but then it was always there)
    // (what the project said to itself is kept: it is worked out again from the start when the page begins again, unsay)
    for (const [name, list] of given) { const last = list.findLast((q) => !q.self); if (last && last.at > time) given.set(name, [{ at: NEVER, v: list.findLast((q) => q.v !== null && !q.self)?.v ?? null, s: last.s }, ...list.filter((q) => q.self)]); }
    for (const [name, v, s] of giving) { if (!given.has(name)) given.set(name, []); put(given.get(name), { at: time, v, s }); heard?.(name, v, s, time); }
    giving = [];
    if (!wait) { todo.press = todo.release = false; todo.keys.clear(); }
    // Time ran backwards (restart, scrubbing): what lies ahead did not happen yet.
    if (marks.press > time) { marks.press = NEVER; marks.pressX = marks.pressY = NaN; }
    if (marks.release > time) marks.release = NEVER;
    for (let k = 0; k < marks.keys.length; k++) if (marks.keys[k] > Math.fround(time)) marks.keys[k] = NEVER; // (they are kept as 32 bits: rounded up, a press of this very step would count as one that is still to come)
    marks.page = scrolls ? Math.max(0, Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))) : 0;
    marks.held = typed | padded;
    marks.held = (marks.held & ~1) | (marks.held >> 1 ? 1 : 0);
    return marks;
  }

  // -------------------------------------------------------------- triggers
  // A trigger fires a pulse at the place of its element. There are
  // MAX_PULSES at a time; a new one replaces the oldest.
  const pulses = Array.from({ length: MAX_PULSES }, () => ({ el: null, frame: 0, rect: null }));
  let waiting = [], order = 0;
  const fire = (el) => { if (el && !waiting.includes(el)) waiting.push(el); };
  const triggerOf = (t) => t?.closest?.('[data-live~="trigger"]');
  const how = (el) => el.dataset.liveOn || 'click';
  on(document, 'click', (e) => { const el = triggerOf(e.target); if (el && how(el) === 'click') fire(el); });
  on(document, 'pointerover', (e) => {
    const el = triggerOf(e.target);
    if (el && how(el) === 'hover' && !el.contains(e.relatedTarget)) fire(el);
  });
  const seenEls = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) fire(e.target);
  }, { threshold: 0.5 }) : null;
  off.push(() => io?.disconnect());

  // Once per frame, with the roles that were just measured.
  function updatePulses(items, frame, cell) {
    for (const it of items) {
      if (io && it.roles.has('trigger') && how(it.el) === 'visible' && !seenEls.has(it.el)) { seenEls.add(it.el); io.observe(it.el); }
    }
    for (const el of waiting) {
      const slot = pulses.find((q) => q.el === el) || pulses.reduce((a, b) => (a.order <= b.order ? a : b));
      slot.el = el; slot.frame = frame; slot.order = ++order;
    }
    waiting = [];
    for (const q of pulses) {
      const it = q.el && items.find((x) => x.el === q.el);
      q.rect = it ? [it.r.left / cell, it.r.top / cell, it.r.right / cell, it.r.bottom / cell] : null;
      if (q.el && !q.el.isConnected) q.el = null;
    }
    return pulses;
  }
  pulses.forEach((q) => { q.order = 0; });

  // ---------------------------------------------------------------- sound
  // An extra, never a condition. It starts only after the visitor did
  // something: pressed a button (microphone) or played an <audio>/<video>.
  const audio = { level: [0, 0, 0, 0], active: false, source: '', error: '' };
  let ac = null, analyser = null, bins = null, node = null, stream = null, peak = 0.1;
  // For an Audio In that listens live (core/audio.js): the last samples as they are, and a take that is recorded.
  let wide = null, tap = null, recorder = null, parts = [];
  // Every sample, from the ear on the audio thread: a ring of RING samples, got of them so far; read: where the next
  // step of 1/60 s ends.
  const RING = 1 << 16, ring = new Float32Array(RING);
  let ear = null, got = 0, read = 0;
  const elementNodes = ELEMENT_NODES;
  function ensure() {
    if (!ac) {
      if (!SHARED || SHARED.state === 'closed') SHARED = new (window.AudioContext || window.webkitAudioContext)();
      ac = SHARED;
      analyser = ac.createAnalyser();
      analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.6;
      bins = new Uint8Array(analyser.frequencyBinCount);
      // Some browsers only run nodes that lead to the output: a silent path.
      const mute = ac.createGain(); mute.gain.value = 0;
      analyser.connect(mute); mute.connect(ac.destination);
      wide = ac.createAnalyser(); wide.fftSize = 2048; wide.smoothingTimeConstant = 0; wide.connect(mute);
      tap = ac.createMediaStreamDestination();
      if (ac.audioWorklet) {
        if (EARS?.ac !== ac) EARS = { ac, ready: ac.audioWorklet.addModule(new URL('./earworklet.js', import.meta.url)) };
        EARS.ready.then(() => {
          if (ear || !ac) return;
          ear = new AudioWorkletNode(ac, 'bbops-ear', { numberOfOutputs: 0 });
          ear.port.onmessage = (e) => { const p = e.data; for (let i = 0; i < p.length; i++) ring[(got + i) % RING] = p[i]; got += p.length; };
          node?.connect(ear);
        }).catch((e) => console.warn('bbops live: no ear on the audio thread, live sound is looked at per frame:', e.message));
      }
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  // The page hears about it: class live-audio on <html> and the event
  // bbops-live:audio with { active, source, error }.
  function setActive(source, error = '') {
    audio.active = !!source; audio.source = source || ''; audio.error = error;
    document.documentElement.classList.toggle('live-audio', audio.active);
    document.dispatchEvent(new CustomEvent('bbops-live:audio', { detail: { active: audio.active, source: audio.source, error } }));
  }
  let micTurn = 0, audioGone = false;
  function stopAudio() {
    micTurn++;
    try { node?.disconnect(analyser); node?.disconnect(wide); node?.disconnect(tap); if (ear) node?.disconnect(ear); } catch {}
    got = read = 0;
    stream?.getTracks().forEach((t) => t.stop());
    node = stream = null;
    audio.level.fill(0);
    setActive('');
  }
  async function useMic() {
    stopAudio(); ensure();
    const mine = micTurn; // (stopAudio counts up: a stop, another ask, or the end of this input while the browser asks)
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('this page may not use the microphone (it needs https)');
      // Phones clean up a call: echo cancelling and noise suppression remove
      // exactly the room sound this wants to hear.
      const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (mine !== micTurn || audioGone) { got.getTracks().forEach((t) => t.stop()); return false; } // (it came too late: nobody listens)
      stream = got;
    } catch (err) {
      if (mine !== micTurn || audioGone) return false;
      setActive('', err.name === 'NotAllowedError' ? 'the microphone is blocked for this site' : err.message);
      throw err;
    }
    ensure(); // a permission prompt can suspend the context: wake it again
    node = ac.createMediaStreamSource(stream);
    node.connect(analyser); node.connect(wide); node.connect(tap); if (ear) node.connect(ear);
    peak = 0.1;
    setActive('mic');
    return true;
  }
  function useElement(el) {
    stopAudio(); ensure();
    let n = elementNodes.get(el);
    if (!n) { n = ac.createMediaElementSource(el); n.connect(ac.destination); elementNodes.set(el, n); }
    node = n; node.connect(analyser); node.connect(wide); node.connect(tap); if (ear) node.connect(ear);
    setActive('element');
  }
  function readAudio() {
    if (!audio.active) return audio.level;
    analyser.getByteFrequencyData(bins);
    const hz = ac.sampleRate / analyser.fftSize;
    const band = (lo, hi) => {
      const a = Math.max(0, Math.floor(lo / hz)), b = Math.min(bins.length, Math.ceil(hi / hz));
      let s = 0; for (let i = a; i < b; i++) s += bins[i];
      return s / (Math.max(1, b - a) * 255);
    };
    const bass = band(20, 250), mid = band(250, 2000), high = band(2000, 9000);
    // A quiet room and a loud club should both move the feature: levels are
    // relative to the loudest moment of the last half minute or so.
    peak = Math.max(peak * 0.9995, bass, mid, high, 0.1);
    const g = 1 / peak;
    audio.level[0] = (bass + mid + high) / 3 * g; audio.level[1] = bass * g; audio.level[2] = mid * g; audio.level[3] = high * g;
    return audio.level;
  }
  // In the page: data-live-audio on an <audio>/<video> follows that element
  // while it plays; on anything else (a button) a click turns the microphone
  // on and off.
  on(document, 'play', (e) => {
    if (e.target.matches?.('audio[data-live-audio], video[data-live-audio]')) {
      try { useElement(e.target); } catch (err) { console.warn('bbops live: no sound from this element:', err.message); }
    }
  }, true);
  on(document, 'click', (e) => {
    const el = e.target.closest?.('[data-live-audio]');
    if (!el || el.matches('audio, video')) return;
    if (audio.source === 'mic') stopAudio();
    else useMic().catch((err) => console.warn('bbops live: no microphone:', err.message));
  });

  return {
    pointer, pulses, audio, marks, tilt, wantTilt, midi, enableMidi, takeMidi, give, giveAt, start, unsay, pageAt, wordAt, sample, stamp, forget, waitOne, updatePulses, readAudio, fire, listen, lastGiven,
    get scrollVel() { return scrollVel; },
    api: { midi: { enable: enableMidi, send: takeMidi, get devices() { return midi.devices; }, get error() { return midi.error; } }, mic: useMic, element: useElement, stop: stopAudio, get active() { return audio.active; }, get levels() { return audio.level; }, get error() { return audio.error; },
      // The last samples of what it hears, into a Float32Array (2048 of them, or more for a Notes); false when it hears nothing.
      // With the ear: the next 1/60 s of sound in order, every step its own (it waits for nothing: when the steps run
      // ahead of the sound it gives the last again, when they are more than a quarter second behind it catches up).
      samples(into) {
        if (!audio.active || !wide) return false;
        if (ac.state !== 'running') ac.resume().catch(() => {});
        if (!ear || got < into.length) { wide.getFloatTimeDomainData(into.length > 2048 ? into.fill(0).subarray(into.length - 2048) : into); return true; }
        const step = ac.sampleRate / 60;
        read = read ? read + step : got;
        if (read > got) read = got;
        if (got - read > ac.sampleRate / 4) read = got - step;
        const end = Math.round(read);
        for (let i = 0; i < into.length; i++) { const j = end - into.length + i; into[i] = j < 0 || j < got - RING ? 0 : ring[j % RING]; }
        return true;
      },
      get ear() { return !!ear && got > 0; },
      get rate() { return ac?.sampleRate || 44100; },
      // A take: from now on what it hears is kept, until done() gives it as a file (a Blob).
      record() {
        if (!audio.active || !tap || recorder) return false;
        parts = []; recorder = new MediaRecorder(tap.stream);
        recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        recorder.start(250);
        return true;
      },
      get recording() { return !!recorder; },
      done() {
        if (!recorder) return Promise.resolve(null);
        const r = recorder; recorder = null;
        return new Promise((ok) => { r.onstop = () => ok(new Blob(parts, { type: r.mimeType || 'audio/webm' })); r.stop(); });
      },
    },
    destroy() { audioGone = true; stopAudio(); dropMidi(); try { analyser?.disconnect(); wide?.disconnect(); ear?.port.close(); } catch {} ear = null; off.forEach((f) => f()); }, // (the context stays: see SHARED)
  };
}

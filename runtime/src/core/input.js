// bbops live — the visitor: cursor, scroll, triggers and sound.
//
// Everything here is input to the simulation. None of it is required: without
// a cursor, without triggers and without sound a feature simply runs.

import { MAX_PULSES } from './dialect.js';

const MAX_SPEED = 3000; // CSS px per second

export function createInput() {
  const off = [];
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); off.push(() => target.removeEventListener(type, fn, o)); };

  // --------------------------------------------------------------- cursor
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, on: false, down: false };
  let px = 0, py = 0, seen = false;
  on(window, 'pointermove', (e) => { px = e.clientX; py = e.clientY; if (!seen) { pointer.x = px; pointer.y = py; seen = true; } pointer.on = true; }, { passive: true });
  on(window, 'pointerdown', (e) => { px = e.clientX; py = e.clientY; pointer.on = true; pointer.down = true; }, { passive: true });
  const up = (e) => { pointer.down = false; if (e.pointerType !== 'mouse') pointer.on = false; };
  on(window, 'pointerup', up, { passive: true });
  on(window, 'pointercancel', up, { passive: true });
  on(document.documentElement, 'pointerleave', () => { pointer.on = false; });

  // --------------------------------------------------------------- scroll
  let lastScrollY = scrollY, scrollVel = 0;

  // Once per frame. seconds = real time since the last frame.
  // Returns how far the page scrolled, in CSS px.
  function sample(seconds) {
    const s = Math.max(seconds, 1 / 240);
    const clamp = (v) => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
    if (seen) {
      pointer.vx += (clamp((px - pointer.x) / s) - pointer.vx) * 0.5;
      pointer.vy += (clamp((py - pointer.y) / s) - pointer.vy) * 0.5;
      pointer.x = px; pointer.y = py;
    }
    const dy = scrollY - lastScrollY;
    lastScrollY = scrollY;
    scrollVel += (clamp(dy / s) - scrollVel) * 0.5;
    return dy;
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
  const elementNodes = new WeakMap();
  function ensure() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      analyser = ac.createAnalyser();
      analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.6;
      bins = new Uint8Array(analyser.frequencyBinCount);
      // Some browsers only run nodes that lead to the output: a silent path.
      const mute = ac.createGain(); mute.gain.value = 0;
      analyser.connect(mute); mute.connect(ac.destination);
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
  function stopAudio() {
    try { node?.disconnect(analyser); } catch {}
    stream?.getTracks().forEach((t) => t.stop());
    node = stream = null;
    audio.level.fill(0);
    setActive('');
  }
  async function useMic() {
    stopAudio(); ensure();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('this page may not use the microphone (it needs https)');
      // Phones clean up a call: echo cancelling and noise suppression remove
      // exactly the room sound this wants to hear.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (err) {
      setActive('', err.name === 'NotAllowedError' ? 'the microphone is blocked for this site' : err.message);
      throw err;
    }
    ensure(); // a permission prompt can suspend the context: wake it again
    node = ac.createMediaStreamSource(stream);
    node.connect(analyser);
    peak = 0.1;
    setActive('mic');
    return true;
  }
  function useElement(el) {
    stopAudio(); ensure();
    let n = elementNodes.get(el);
    if (!n) { n = ac.createMediaElementSource(el); n.connect(ac.destination); elementNodes.set(el, n); }
    node = n; node.connect(analyser);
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
    pointer, pulses, audio, sample, updatePulses, readAudio, fire,
    get scrollVel() { return scrollVel; },
    api: { mic: useMic, element: useElement, stop: stopAudio, get active() { return audio.active; }, get levels() { return audio.level; }, get error() { return audio.error; } },
    destroy() { stopAudio(); ac?.close(); off.forEach((f) => f()); },
  };
}

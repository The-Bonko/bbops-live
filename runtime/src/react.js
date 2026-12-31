// bbops live — a work in a React app: a small wrapper around embed() (embed.js). It brings no React of its own: you
// give it yours, so it works with any version from 16.8 on and needs no build step.
//
//   import React from 'react';
//   import { liveComponent } from './runtime/src/react.js';
//   const Live = liveComponent(React);
//
//   <Live src="/hop.live.json" values={{ score: 0 }} on={{ caught: (e) => setScore(e.count) }}
//         onReady={(work) => (ref.current = work)} style={{ width: '100%', aspectRatio: '16 / 9' }} />
//
// src         the work: a .live.json (or .live.zip) at an address. A new src builds it again
// values      { name: value }: controls the work publishes, values of the project, Page In names, or a node by its path
//             and a parameter ('Card/Title.size'), in that order (work.set). Set on every change, without building it
//             again where it can
// on          { eventName: f }: f({ name, count, value }) every time an Event Out with that name fires
// onReady     f(work) once it plays: the whole API of embed() (set, get, emit, find, input, on, controls, values)
// onError     f(error) when it cannot be built; the stage then shows one quiet line
// options     what mount() takes besides (quality, format, backend, …); read once, when src changes
// className, style   for the element it draws in (a div; give it a size)

import { embed } from './embed.js';

export function liveComponent(React) {
  const { createElement, useEffect, useRef } = React;
  return function BbopsLive({ src, values, on, onReady, onError, options, className, style }) {
    const host = useRef(null), work = useRef(null), latest = useRef({ values, on, onReady, onError });
    latest.current = { values, on, onReady, onError };
    useEffect(() => {
      let gone = false, stops = [];
      const first = latest.current.values || {};
      embed(host.current, src, { ...(options || {}), values: first }).then((w) => {
        if (gone) { w.destroy(); return; }
        work.current = w;
        // (values that changed while it loaded: the effect below found no work then)
        const now = latest.current.values || {};
        for (const [k, v] of Object.entries(now)) if (JSON.stringify(v) !== JSON.stringify(first[k])) w.set(k, v);
        // (every name that "on" names, also one added later: the newest handler is called)
        stops.push(w.on('*', (e) => latest.current.on?.[e?.name]?.(e)));
        latest.current.onReady?.(w);
      }, (e) => { if (!gone) latest.current.onError?.(e); });
      return () => { gone = true; for (const s of stops) s(); work.current?.destroy(); work.current = null; };
    }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
      const w = work.current;
      if (w && values) for (const [k, v] of Object.entries(values)) w.set(k, v);
    }, [values && JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
    return createElement('div', { ref: host, className, style });
  };
}

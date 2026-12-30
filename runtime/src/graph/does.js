// bbops live — the nodes the runtime hears itself, and what it does then (restart.js, playsound.js, index.js `hear`).
// A file of its own without imports, so event.js and compile.js can read it without a ring of imports.
export const DOES = { restart: 'restart', playsound: 'sound' };

// bbops live — the hidden choice "fieldat" of a node whose sliders can read a field per place (u() in compile.js).
// It imports nothing, so every node file can take it.

// Where a slider with "perPixel" reads a field wired into it (u() in compile.js): "middle" takes the one number at the
// middle of the canvas, as every node made before 27 Dec 2026 does, "each" reads it at every pixel (or point) it works on.
// A new node starts at "each" (fresh); the word on its port in the graph switches it.
export const FIELD_AT = { hidden: true, v: 'middle', choice: ['middle', 'each'], help: 'where a field wired into a slider that can take it per pixel is read: "middle" is one number, the one at the middle of the canvas; "each" reads it at every pixel or point' };

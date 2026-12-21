// bbops live — presets: the places to start from that come with a large node or a recipe (recipes.js).
//
// A preset is a name and the parameters that differ from the defaults:
//
//   { name: 'Fog', help: 'what you see', params: { amount: 1.4, rise: -60 } }
//
// Choosing one writes the sliders once, as a hand would (undo takes it back), and after that it has no hold on the
// node: nothing in a graph says which preset it came from. What a preset does not name goes to its default, so a
// preset always gives the same picture, whatever the node stood at. A parameter with "keep" stays out of it: how light
// becomes a picture ("tone") is a choice for the whole project, not for one look. A state (states.js) is something else: that
// belongs to your project, and you can glide along it.
//
// A node of the library has them here. A Subnet of your own holds them in its Input node ("presets"), so they go
// along when it is copied or saved.
//
// The rule for a large node (CONCEPT.md): 3 to 6 parameters without a section, the rest in one section per
// mechanism, never more than 16 to be seen, and 3 to 5 presets. tools/edit.mjs checks it for every node here.

export const PRESETS = {
  cellstagger: [
    { name: 'There and back', help: 'a wave from the middle, that comes back and starts again', params: { then: 'back and again', length: 2.5, rest: 0.5 } },
    { name: 'Left to right', help: 'a wave over the canvas', params: { order: 'in a direction', mixed: 0.15 } },
    { name: 'One by one', help: 'by chance, each in a moment', params: { order: 'random', overlap: 0.05, length: 4, ease: 'ease out' } },
    { name: 'Mosaic', help: 'every cell takes the brightness of the picture in its middle', params: { gives: 'the picture' } },
  ],
  celltransform: [
    { name: 'Cards', help: 'tip over and show their back', params: { flip: 180, thickness: 10 } },
    { name: 'Blocks', help: 'thick tiles that tip a quarter, each its own way', params: { flip: 90, vary: 1, thickness: 60, perspective: 0.6 } },
    { name: 'Away', help: 'turn and shrink until they are gone', params: { flip: 0, turn: 120, scale: 0 } },
    { name: 'Motif', help: 'the whole picture small in every cell, turning', params: { picture: 'in every cell', flip: 0, turn: 360, fit: 0 } },
  ],
  smoke: [
    { name: 'Wisp', help: 'a thin thread, as from a candle', params: { amount: 0.9, fade: 5, blow: 0.3, rise: 260, curl: 130 } },
    { name: 'Steam', help: 'rises fast and is gone soon', params: { amount: 1.8, fade: 2.2, blow: 1.6, rise: 380, curl: 320 } },
    { name: 'Billow', help: 'thick clouds that roll', params: { amount: 5, fade: 9, blow: 2.6, rise: 190, curl: 520 } },
    { name: 'Fog', help: 'heavy, sinks and stays', params: { amount: 1.6, fade: 16, blow: 0.4, rise: -70, curl: 110, stir: 0.9 } },
  ],
  fluidsurface: [
    { name: 'Water', help: 'clear and bright, bends what is behind it', params: { size: 1.7, smooth: 36, gloss: 1.2, refraction: 70, fresnel: 1, clear: 0.95, reach: 220, haze: 6 } },
    { name: 'Syrup', help: 'thick and dark where it is deep', params: { size: 2, smooth: 50, gloss: 1.4, refraction: 90, fresnel: 0.6, clear: 0.8, reach: 110, haze: 26 } },
    { name: 'Paint', help: 'nothing to see through', params: { size: 1.9, smooth: 44, gloss: 0.9, fresnel: 0.25, clear: 0 } },
    { name: 'Beads', help: 'loose balls that hardly melt', params: { size: 1, smooth: 3, join: 10, gloss: 1.6, fresnel: 1.2, reach: 120, haze: 0 } },
  ],
  audiohub: [
    { name: 'Dance', help: 'a tight bass for the kick, quick to fall, every hit counts', params: { bass: 150, treble: 4000, calm: 0.1, sensitivity: 0.6 } },
    { name: 'Speech', help: 'the voice in the mid, calm, only clear words count as a hit', params: { bass: 300, treble: 3400, calm: 0.35, sensitivity: 0.3 } },
    { name: 'Ambient', help: 'slow swells, hardly a hit', params: { bass: 250, treble: 2000, calm: 1.2, sensitivity: 0.15 } },
  ],
  barchart: [
    { name: 'Report', help: 'square, close together', params: { thick: 0.8, round: 0 } },
    { name: 'Pills', help: 'round, with air around them', params: { thick: 0.5, round: 1, paint: 'a colour each' } },
    { name: 'Long names', help: 'the bars go sideways, the names stand beside them', params: { way: 'sideways', thick: 0.6, width: 80, height: 50 } },
  ],
  linechart: [
    { name: 'Sparkline', help: 'a small, fine line without dots', params: { line: 3, dots: 0, width: 40, height: 14, letters: 2.5 } },
    { name: 'Steps', help: 'straight from dot to dot', params: { between: 'straight', line: 3, dots: 2.5 } },
    { name: 'Bold', help: 'thick and smooth', params: { line: 14, dots: 0 } },
  ],
  ringchart: [
    { name: 'Thin', help: 'a fine ring with the names around it', params: { line: 8, gap: 4 } },
    { name: 'Pie', help: 'almost closed, with the letters on it', params: { line: 120, gap: 3, width: 35, beside: 0 } },
    { name: 'Names inside', help: 'a wide ring around its names', params: { line: 24, width: 70, beside: -24 } },
  ],
  letterwalk: [
    { name: 'Another sentence', help: 'on the way the letters turn into those of the other Text, and later back again', params: { letters: 'become the other text', then: 'back and again' } },
    { name: 'March', help: 'all at once, in step, and whoever is in the way is waited for', params: { apart: 0, patience: 1, speed: 4 } },
    { name: 'Snake', help: 'one after another, in a long row', params: { apart: 1, patience: 1, speed: 10 } },
    { name: 'Shuffle', help: 'by chance, each its own way around the others', params: { order: 'random', apart: 0.5, patience: 0 } },
  ],
};

// Small presets: places to start from for a node that is no large one. They are in the catalogue (catalogue.js) and so
// in the library panel of the studio, but not in the panel of the node. Adding one makes a new node with these
// parameters. Form and movement only, never a colour: what you build from it decides that.
export const SMALL = {
  band: [
    { name: 'Level', help: 'how loud it is as a whole: a Band over every frequency', params: { low: 20, high: 20000 } },
    { name: 'Kick', help: 'the bass drum and the bass', params: { low: 40, high: 150, attack: 0, release: 0.12 } },
    { name: 'Voice', help: 'where a voice and most instruments are', params: { low: 300, high: 3000, release: 0.25 } },
    { name: 'Hi-hats', help: 'the high ticks: cymbals, hi-hats, breath', params: { low: 6000, high: 16000, attack: 0, release: 0.08 } },
  ],
  studiolight: [
    { name: 'Soft box', help: 'one large soft light, as for a product photo', params: { kind: 'soft box' } },
    { name: 'Two strips', help: 'a warm and a cool strip: long, clean highlights on a curve', params: { kind: 'two strips' } },
    { name: 'Ring light', help: 'a ring of light in front of you', params: { kind: 'ring light' } },
    { name: 'Sky and horizon', help: 'a bright sky, a low sun and dark ground', params: { kind: 'sky and horizon' } },
  ],
  quantize: [
    { name: 'Snap to Grid', help: 'for points: every one goes to the nearest crossing of a grid', params: { on: 'place' } },
  ],
  text: [
    { name: 'Headline', help: 'large, heavy and tight', params: { size: 30, weight: 900, tracking: -0.04, leading: 0.9 } },
    { name: 'Wide caption', help: 'small letters, far apart', params: { size: 4, weight: 500, tracking: 0.35 } },
    { name: 'Fills the canvas', help: 'as large as the box allows', params: { fit: 'box', weight: 800 } },
  ],
  stagger: [
    { name: 'Typewriter', help: 'one letter after another, each at once', params: { length: 0.05, overlap: 0, ease: 'linear' } },
    { name: 'Word by word', help: 'the words of a Text come one after another', params: { together: 'word', length: 0.8, overlap: 0.4, ease: 'ease out' } },
    { name: 'From the middle', help: 'starts in the centre and runs to both ends', params: { order: 'centre', length: 1.2, overlap: 0.8 } },
    { name: 'In and out', help: 'comes, waits, goes back and starts again', params: { then: 'back and again', length: 1.5, rest: 1 } },
  ],
  pointarrange: [
    { name: 'Staircase', help: 'every next point a step lower', params: { across: 0, down: 60, unit: 'pixels' } },
    { name: 'Thrown about', help: 'loose on the canvas, each turned its own way', params: { scatter: 160, turns: 90, unit: 'pixels' } },
  ],
  letterswap: [
    { name: 'On the way', help: 'only while a Letter Walk lets it walk', params: { while: 'on the way' } },
    { name: 'Decoder', help: 'all letters keep changing', params: { chance: 1, every: 0.1, hold: 0.1 } },
  ],
  noise: [
    { name: 'Clouds', help: 'large and soft, with fine edges', params: { scale: 320, layers: '6', warp: 'on', warpby: 0.4 } },
    { name: 'Marble', help: 'thin veins that fold', params: { scale: 260, type: 'ridged', warp: 'on', warpby: 1.2, speed: 0 } },
    { name: 'Brushed metal', help: 'fine scratches in one direction', params: { scale: 12, stretch: 40, layers: '4', speed: 0 } },
    { name: 'Mountains', help: 'ridges, smooth in the valleys', params: { scale: 300, type: 'ridged', layers: '7', terrain: 0.8, speed: 0 } },
  ],
  tiles: [
    { name: 'Herringbone', help: 'planks that lock into each other', params: { layout: 'herringbone', width: 180, planks: 4, gap: 4, turn: 45 } },
    { name: 'Honeycomb', help: 'hexagons with soft corners', params: { layout: 'hexagon', width: 90, gap: 8, round: 0.4 } },
    { name: 'Recursive grid', help: 'large tiles and small ones, cut again and again; the cuts swing and are back after ten seconds', params: { layout: 'split', width: 640, height: 640, gap: 4, levels: 8, speed: 0.1 } },
  ],
  cellular: [
    { name: 'Dry earth', help: 'cracks between plates', params: { type: 'F2 - F1', scale: 160 } },
    { name: 'Living cells', help: 'the cells move, without a jump every four seconds', params: { type: 'F2 - F1', scale: 140, speed: 0.25 } },
    { name: 'Circuit', help: 'straight edges and corners', params: { type: 'F2 - F1', metric: 'chebyshev', scale: 110 } },
  ],
  pattern: [
    { name: 'Sunflower', help: 'a full spiral, as seeds lie', params: { pattern: 'spiral', count: 900, turns: 14 } },
    { name: 'Night sky', help: 'small points anywhere', params: { pattern: 'random', count: 1500, width: 100, height: 100, size: 1.5 } },
    { name: 'Honeycomb', help: 'every row moved by half a step', params: { pattern: 'hex', columns: 30, rows: 18, size: 5 } },
    { name: 'Globe', help: 'points on the skin of a ball', params: { pattern: 'sphere', count: 3000, width: 50, height: 50, depth: 50, size: 2 } },
    { name: 'Coil', help: 'a spring in space', params: { pattern: 'helix', count: 1500, turns: 12, width: 30, depth: 30 } },
  ],
  lfo: [
    { name: 'Breathe', help: 'slow, a little around 1', params: { speed: 0.2, min: 0.9, max: 1.1 } },
    { name: 'Blink', help: 'on and off, twice a second', params: { shape: 'square', speed: 2 } },
  ],
  envelope: [
    { name: 'Hit', help: 'at once there, gone slowly', params: { attack: 0, release: 1.2, curve: 'exp' } },
    { name: 'Swell', help: 'comes up and goes down slowly', params: { attack: 1.5, hold: 0.5, release: 2 } },
  ],
  trail: [
    { name: 'Long exposure', help: 'holds what passed for a long time', params: { fade: 10 } },
    { name: 'Short tail', help: 'gone in half a second', params: { fade: 0.5 } },
  ],
  smoke3d: [
    { name: 'Wisp', help: 'a thin thread that curls, as from a candle', params: { amount: 4, rise: 1500, curl: 5, fade: 3, eddies: 300, scale: 6, carry: 'crisp', pressure: 'two sizes' } },
    { name: 'Billow', help: 'large, slow masses that roll and stay', params: { amount: 14, rise: 350, curl: 6, fade: 25, eddies: 500, scale: 30, drag: 0.1, layers: '2', carry: 'crisp', pressure: 'two sizes' } },
    { name: 'Steam', help: 'rises fast and is gone soon', params: { amount: 12, rise: 2600, curl: 4, fade: 1.6, eddies: 1400, scale: 9 } },
    { name: 'Fog', help: 'heavy, sinks and stays', params: { amount: 6, rise: -250, curl: 2, fade: 40, eddies: 250, scale: 35, drag: 0.6 } },
  ],
  fluid3d: [
    { name: 'Splash', help: 'thin water that breaks into drops', params: { viscosity: 0, cohesion: 0.05 } },
    { name: 'Thick syrup', help: 'slow, and it keeps its folds', params: { viscosity: 100 } },
    { name: 'Slow motion', help: 'the same water at a quarter of the speed', params: { speed: 0.25 } },
  ],
};

// The parameters a preset can hold: what a node looks like, not what is in it (a file, a text, code of your own).
export const presetable = (d) => Object.keys(d?.params || {}).filter((k) => { const p = d.params[k]; return !p.hidden && !p.keep && !p.states && !p.file && !p.text && !p.code && !p.out; });
// The default of a parameter in the studio: what a new node starts with ("fresh"), else its "v". An older graph that
// does not name the parameter goes on reading "v".
export const startOf = (d, k) => structuredClone(d.fresh?.[k] ?? d.params[k].v);
// All the values a preset stands for. preset: one of d.presets, or null for the defaults.
export const presetValues = (d, preset) => Object.fromEntries(presetable(d).map((k) => [k, preset ? structuredClone(preset.params?.[k] ?? d.params[k].v) : startOf(d, k)]));
const same = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.every((x, i) => Math.abs(x - b[i]) < 1e-3) : typeof a === 'number' && Math.abs(a - b) < 1e-9 || String(a) === String(b));
// Which preset a node stands at: one of d.presets, null for the defaults, undefined for none of them.
// value(k): what the parameter is now.
export const presetNow = (d, value) => {
  const now = presetable(d).map((k) => [k, value(k)]);
  return [null, ...(d.presets || [])].find((s) => { const v = presetValues(d, s); return now.every(([k, x]) => same(x, v[k])); });
};

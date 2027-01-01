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
  filmfinish: [
    { name: 'Film', help: 'a light grain and dark corners', params: {} },
    { name: 'Old film', help: 'heavy grain, dust, scratches and a flicker', params: { grain: 0.4, grainSize: 2, dust: 0.6, flicker: 0.5, vignette: 0.6, split: 0.5 } },
    { name: 'VHS', help: 'smeared colour, shaking lines and a rolling band', params: { grain: 0.25, split: 3, bleed: 14, wobble: 4, tracking: 0.6, scanlines: 0.2, vignette: 0.3 } },
    { name: 'CRT', help: 'a curved glass with scanlines and stripes', params: { grain: 0.08, scanlines: 0.55, lineSize: 4, curve: 0.5, subpixels: 0.35, vignette: 0.45, split: 2 } },
    { name: 'Close up', help: 'the stripes of a screen seen from very near', params: { grain: 0.05, subpixels: 1, subSize: 30, split: 0, vignette: 0.15 } },
  ],
  pixelsort: [
    { name: 'Falling', help: 'bright parts run down', params: {} },
    { name: 'Sideways', help: 'long rows to the right', params: { angle: 0, length: 600, from: 0.3 } },
    { name: 'Short', help: 'small broken pieces', params: { length: 60, from: 0.2, to: 0.85 } },
    { name: 'Shadows', help: 'the dark parts, upward', params: { angle: -90, from: 0, to: 0.45, order: 'dark last' } },
  ],
  pixelstretch: [
    { name: 'Drips', help: 'bright parts run down', params: {} },
    { name: 'Wind', help: 'pulled to the right and far', params: { angle: 0, length: 500, ragged: 0.6, fade: 0.6 } },
    { name: 'Print', help: 'the lower half is one line pulled out', params: { mode: 'from a line', position: 60, fade: 0, ragged: 0 } },
    { name: 'Melting', help: 'the lower part drips unevenly', params: { mode: 'from a line', position: 55, fade: 0.2, ragged: 0.5 } },
  ],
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
  litpoints: [
    { name: 'Sand', help: 'dry grains in heaps, low light from the side', params: { heap: 0.6, low: 20, shine: 0.1, sky: 0.15 } },
    { name: 'Dust', help: 'fine and soft, with a lot out of focus', params: { size: 0.6, heap: 0.2, shadow: 0.6, blur: 45, sky: 0.4, shine: 0, low: 35 } },
    { name: 'Beads', help: 'loose shining balls', params: { size: 2.4, heap: 0, shine: 2, low: 45, sky: 0.45, blur: 8 } },
    { name: 'Gold', help: 'grains of metal in warm light', params: { size: 1.3, heap: 0.3, metal: 1, shine: 2, sky: 0.7, strength: 6, rim: 1.2, low: 30 } },
  ],
  goop: [
    { name: 'Soft plastic', help: 'glossy balls in the colours of the points', params: {} },
    { name: 'Lava', help: 'melts far, slow and thick', params: { smooth: 24, size: 1.2 } },
    { name: 'Chrome drops', help: 'liquid metal that mirrors the studio', params: { material: 'chrome', color: 'none', smooth: 14 } },
    { name: 'Clay', help: 'matte, as modelled by hand', params: { material: 'clay', smooth: 6, fill: 0.8 } },
  ],
  studiolook: [
    { name: 'Soft box', help: 'one soft lamp, gentle shadows', params: {} },
    { name: 'High key', help: 'bright and flat, hardly a shadow', params: { strength: 2.8, softness: 0.6, fill: 1, occlusion: 0.6 } },
    { name: 'Low key', help: 'dark, with one hard lamp', params: { strength: 3.2, softness: 0.08, fill: 0.08, occlusion: 1.6, bounce: 0.3 } },
    { name: 'Product', help: 'for chrome and glass: strips of light to mirror', params: { studio: 'two strips', mirror: 2, strength: 1.8, fill: 0.5 } },
  ],
  weathering: [
    { name: 'Rust streaks', help: 'rust under the edges that runs down far', params: { from: 'edges', length: 420, speed: 120, amount: 0.3, spots: 14, soft: 4 } },
    { name: 'Old iron', help: 'patches of rust that hardly run', params: { from: 'edges', length: 60, speed: 40, amount: 0.75, spots: 18, soft: 6 } },
    { name: 'Washed down', help: 'from the top, in thin lines, as after years of rain', params: { from: 'top', length: 300, speed: 80, amount: 0.5, spots: 8, soft: 2 } },
    { name: 'In the corners', help: 'rust that starts in the hollows and runs out a little', params: { from: 'hollows', length: 120, speed: 50, amount: 0.7, spots: 40, soft: 8 } },
  ],
  hair: [
    { name: 'Fur', help: 'short and thick, it stands up', params: { length: 90, stiff: 0.45, messy: 0.35, thick: 0.9, hairs: '8', spread: 14, clump: 0.7, gravity: 0.4, shine: 0.4 } },
    { name: 'Long hair', help: 'heavy and smooth, it hangs and swings', params: { length: 420, stiff: 0.06, messy: 0.1, wind: 0.3, thick: 0.8, hairs: '8', points: '32', spread: 12, clump: 0.5, gravity: 1.4, shine: 0.9 } },
    { name: 'Wool', help: 'curled, dull and hardly moving', params: { length: 150, stiff: 0.5, messy: 1, wind: 0.15, thick: 1.3, hairs: '8', points: '32', spread: 18, clump: 0.2, shine: 0.1 } },
    { name: 'Under water', help: 'light and slow, it drifts', params: { length: 380, stiff: 0.03, wind: 0.8, messy: 0.2, thick: 1.4, hairs: '2', points: '32', gravity: 0, calm: 5, shine: 0.7 } },
  ],
  hangingletters: [
    { name: 'Still air', help: 'they hardly move', params: { wind: 0.1, calm: 1.5 } },
    { name: 'Breeze', help: 'every letter swings a little, its own way', params: { wind: 0.5, calm: 1 } },
    { name: 'Storm', help: 'thrown about', params: { wind: 2, calm: 0.4 } },
    { name: 'Balloons', help: 'light on long cords', params: { length: 420, gravity: 0.3, wind: 0.3, calm: 3 } },
  ],
  brush: [
    { name: 'Felt pen', help: 'an even line without hairs', params: { hairs: 0, dry: 0, swift: 0, tip: 0 } },
    { name: 'Signature', help: 'thin where it is fast', params: { size: 14, hairs: 0.1, dry: 0, swift: 1.6, tip: 3, steady: 0.5 } },
    { name: 'Chalk', help: 'dry, with a grain', params: { size: 34, hairs: 0.9, fine: 40, dry: 0.7, reach: 4, swift: 0.1, tip: 0 } },
    { name: 'Wide brush', help: 'coarse hairs that run dry', params: { size: 120, hairs: 0.8, fine: 22, dry: 0.6, reach: 8 } },
  ],
  wetpaint: [
    { name: 'Watercolour', help: 'creeps, dries with a dark edge', params: { wet: 0.7, spread: 0.45, edge: 0.5, dry: 6, thick: 0.05 } },
    { name: 'Ink on wet paper', help: 'runs far in all directions', params: { wet: 1, spread: 0.85, edge: 0.25, dry: 10, thick: 0, rough: 0.7 } },
    { name: 'Gouache', help: 'covers, with a mat edge', params: { wet: 0.4, spread: 0.12, edge: 0.3, dry: 4, thick: 0.6 } },
    { name: 'Oil', help: 'stays where the brush left it, for a Light Cast', params: { wet: 0.4, spread: 0, edge: 0, dry: 20, thick: 0.95, rough: 0.3 } },
    { name: 'Pale stain', help: 'dries and slowly goes', params: { wet: 0.9, spread: 0.6, edge: 0.6, dry: 3, fade: 12, thick: 0 } },
  ],
  growth: [
    { name: 'Coral', help: 'walls that wind', params: { kind: 'coral', size: 0.6, speed: 0.7 } },
    { name: 'Moss', help: 'spots that divide', params: { kind: 'moss', size: 0.35, speed: 0.8 } },
    { name: 'Frost', help: 'ice flowers with six arms', params: { kind: 'frost', speed: 0.6 } },
    { name: 'Veins', help: 'fine branches', params: { kind: 'veins', speed: 0.5 } },
  ],
  livingpaint: [
    { name: 'Oil', help: 'thick paint in the light, with the hairs of the brush in it', params: { size: 90, count: 5, wet: 0.45, colours: 'four', spread: 0, dry: 14, fade: 0, thick: 0.95, grows: 'off' } },
    { name: 'Watercolour', help: 'thin layers with a dark edge that pale again', params: { size: 70, count: 6, wet: 0.8, colours: 'four', spread: 0.45, dry: 5, fade: 25, thick: 0.05, grows: 'off' } },
    { name: 'Ink', help: 'black ink that runs into the paper', params: { size: 34, count: 4, wet: 1, spread: 0.8, dry: 6, fade: 16, thick: 0, grows: 'off', colours: 'only the last' } },
    { name: 'Growing', help: 'pale stains with branches that grow out of them', params: { size: 80, count: 3, wet: 0.9, colours: 'four', spread: 0.6, dry: 4, fade: 14, thick: 0, grows: 'veins', growing: 0.45 } },
  ],
  balloon: [
    { name: 'Foil', help: 'letters as you hang them up at a party, with folds along the seam', params: {} },
    { name: 'Full', help: 'blown up until it is round and tight, as a balloon in Vellum: hardly a fold left', params: { finish: 'rubber', stretch: 0.8, pressure: 6, round: 0.3, stiff: 0.2 } },
    { name: 'Rubber', help: 'soft and rounded, without folds', params: { finish: 'rubber', round: 0.4, stretch: 0.65, pressure: 4, stiff: 0.25 } },
    { name: 'Ball', help: 'for a round Shape of half the canvas high', params: { finish: 'rubber', round: 1, thick: 25, pressure: 5, stretch: 0.3, stiff: 0.2, pieces: 'pass' } },
    { name: 'Letting go', help: 'light, and hardly held: it floats about', params: { stay: 3, wind: 2.6, calm: 1.5 } },
  ],
  cloth: [
    { name: 'Poster', help: 'on four pins against a wall; pull at it and they let go', params: {} },
    { name: 'Flag', help: 'held on the left, in a strong wind, with nothing behind it', params: { shape: 'wide 3:2', pins: 'left', size: 56, x: 45, wind: 4.5, way: 80, weight: 0.3, stiff: 0.12, wall: 'off', breaks: 0 } },
    { name: 'Curtain', help: 'thin and heavy, along the whole top, moving a little', params: { shape: 'wide 3:2', pins: 'top', size: 95, wind: 2.7, way: 30, weight: 1, stiff: 0.05, shine: 0.5, breaks: 0 } },
    { name: 'Banner', help: 'long and narrow, from two corners', params: { shape: 'banner 1:3', pins: 'top corners', size: 94, wind: 2.65, way: 25, weight: 1.4, stiff: 0.45 } },
    { name: 'Over a shape', help: 'falls flat onto the shape in "volume" and lies over it', params: { shape: 'square', pins: 'none', size: 90, y: 20, wind: 0, weight: 1, stiff: 0.1, wall: 'off' } },
  ],
  shapecloner: [
    { name: 'Bloom', help: 'rings of stars that open from the middle', params: { form: 'star', pattern: 'rings', count: 127, width: 90, height: 90, tempo: 2.2, overlap: 0.4, order: 'from the middle', turn: 90, grow: 1.15, ease: 'overshoot' } },
    { name: 'Wave', help: 'a slanting wave over a field of boxes that get round', params: { form: 'box', pattern: 'grid', count: 180, size: 0.95, tempo: 2.5, overlap: 0.3, order: 'in a direction', direction: 25, turn: 90, grow: 0.45 } },
    { name: 'Scatter', help: 'thrown over the canvas, each in its own time', params: { form: 'cross', pattern: 'random', count: 110, size: 0.7, tempo: 3, overlap: 0.25, order: 'random', turn: 180, grow: 1.6, ease: 'overshoot' } },
    { name: 'Marquee', help: 'a row of lamps that light up one after another', params: { form: 'lamp', pattern: 'line', count: 21, size: 0.6, tempo: 1.6, overlap: 0.15, order: 'one by one', wave: 'back and again', turn: 0, grow: 1.8 } },
    { name: 'Only the falloff', help: 'still until something comes near: wire in a Falloff', params: { form: 'star', pattern: 'hex', count: 150, wave: 'off', turn: 180, grow: 0.3 } },
  ],
  trackedlabels: [
    { name: 'Security camera', help: 'thin lines with small words above them', params: {} },
    { name: 'Blocks', help: 'filled blocks with large words in the middle', params: { boxes: 'filled', side: 'on the point', letters: 6 } },
    { name: 'Only words', help: 'the words and nothing else', params: { boxes: 'off', side: 'on the point' } },
    { name: 'Name tags', help: 'round boxes with words under them', params: { side: 'below its box', round: 0.4, line: 4, letters: 3.5 } },
  ],
  sandplate: [
    { name: 'Powder', help: 'fine and dull, in wide soft ridges', params: { size: 0.6, heap: 0.75, shine: 0, wide: 2.2, mellow: 0.85 } },
    { name: 'Wet sand', help: 'smooth ridges that shine', params: { size: 1, heap: 1, shine: 1.5, wide: 1.2 } },
    { name: 'Beads', help: 'large loose balls that glitter', params: { size: 2.4, heap: 0, shine: 2, wide: 1.6 } },
    { name: 'Against the light', help: 'lit from behind, with long shadows towards you', params: { light: -85, heap: 0.7, wide: 1.4, mellow: 0.2 } },
    { name: 'Wild', help: 'thrown high, and slow to find its place', params: { throw: 2.4, settle: 0.45, wide: 1.8 } },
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
  // What BB Falloff of bbops can, on the Falloff.
  falloff: [
    { name: 'Ripples', help: 'rings that run out from a spot and fade', params: { ease: 'smooth', width: 4, height: 4, reach: 500, rings: 'sine', wavelength: 50, speed: 0.6 } },
    { name: 'Ragged spot', help: 'a spot with a torn edge that slowly changes', params: { ease: 'smooth', width: 30, height: 30, reach: 40, edge: 'ragged', amount: 0.6, size: 110, evolve: 0.3 } },
    { name: 'Spreading', help: 'starts as a dot and grows over the canvas', params: { ease: 'smooth', width: 0, height: 0, reach: 80, grow: 120 } },
    { name: 'Soft line', help: 'everything on one side counts, with a soft edge', params: { ease: 'smooth', shape: 'linear', reach: 300 } },
  ],
  // (no colours: a preset is a material, the colour is that of the shape)
  surface: [
    { name: 'Clay', help: 'matte and soft, hardly a shine', params: { gloss: 0.15, rough: 0.9, fresnel: 0.2 } },
    { name: 'Soft plastic', help: 'a wide, friendly shine', params: { gloss: 0.9, rough: 0.3, fresnel: 0.8 } },
    { name: 'Chrome', help: 'a mirror in metal: give it something to mirror', params: { metal: 1, gloss: 1.5, rough: 0.12, fresnel: 1 } },
    { name: 'Glass', help: 'clear, bends what is behind it', params: { clear: 0.95, gloss: 1.4, rough: 0.08, fresnel: 1, refraction: 60, reach: 200 } },
    { name: 'Iridescent', help: 'a pearl: its colours turn with the angle', params: { film: 0.8, gloss: 1.2, rough: 0.2, fresnel: 1 } },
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
    // Two for points (letters) and two for cells (a Cellular or Cells wired into "points").
    { name: 'Typewriter', help: 'one letter after another, each at once', params: { length: 0.05, overlap: 0, ease: 'linear' } },
    { name: 'Word by word', help: 'the words of a Text come one after another', params: { together: 'word', length: 0.8, overlap: 0.4, ease: 'ease out' } },
    { name: 'Left to right', help: 'cells: a wave over the canvas', params: { order: 'in a direction', mixed: 0.15 } },
    { name: 'Mosaic', help: 'cells: every cell takes the brightness of the picture in its middle', params: { gives: 'the picture' } },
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
  stripes: [
    { name: 'Weave', help: 'strands over and under each other; "height" shows it best', params: { type: 'weave', period: 60, width: 0.92 } },
    { name: 'Truchet', help: 'loops of quarter circles', params: { type: 'truchet', period: 90, width: 0.35 } },
    { name: 'Maze', help: 'walls that go one way or the other', params: { type: 'maze', period: 50, width: 0.45 } },
    { name: 'Waves', help: 'lines that swing, slowly', params: { type: 'waves', period: 36, width: 0.5, speed: 0.1 } },
  ],
  cracks: [
    { name: 'Old paint', help: 'rounded pieces, with a net of fine cracks inside them', params: { type: 'craquelure', scale: 200, width: 4, detail: 0.7 } },
    { name: 'Dried mud', help: 'wide cracks between smooth plates', params: { type: 'craquelure', scale: 170, width: 16, detail: 0.15, rough: 0.7 } },
    { name: 'Rock', help: 'long pieces that lie one way', params: { type: 'fracture', scale: 280, width: 6 } },
    { name: 'Hit glass', help: 'rays and rings around a place, with splinters near the middle', params: { type: 'impact', scale: 300, width: 3, rays: 17, detail: 0.6 } },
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
    { name: 'Jelly', help: 'keeps the shape of its source, wobbles and springs back', params: { body: 'jelly', firm: 0.75, viscosity: 3, calm: 2 } },
    { name: 'Pudding', help: 'soft, and it sticks to its plate: it sags and shakes for a long time', params: { body: 'jelly', firm: 0.3, grip: 1, viscosity: 2, calm: 0.5 } },
  ],  // (one node for all that branches: the form, never a colour)
  branches: [
    { name: 'Tree', help: 'a trunk that forks five times, drooping a little, with leaves on its twigs', params: { levels: 5, count: 3, angle: 36, gravity: 0.15, taper: 0.55, length: 34, scale: 0.66, radius: 2.4, wander: 0.25, leaves: 6 } },
    { name: 'Coral', help: 'thick arms that fork in twos and reach up, hardly thinner at their ends', params: { levels: 5, count: 2, angle: 30, gravity: -0.4, taper: 0.2, length: 18, scale: 0.85, radius: 2, wander: 0.35, start: 0.55, leaves: 0 } },
    { name: 'Roots', help: 'downwards from a point, crooked, spreading and hanging', params: { levels: 5, count: 3, angle: 45, gravity: 0.8, taper: 0.7, length: 24, scale: 0.7, radius: 2.5, wander: 0.6, start: 0.2, direction: 'down', y: 30, leaves: 0 } },
    { name: 'Lightning', help: 'a jagged bolt down the canvas, forking, flat', params: { levels: 4, count: 2, angle: 30, gravity: 0.3, taper: 0.9, length: 60, scale: 0.5, radius: 0.5, sides: 4, wander: 1.6, start: 0.3, direction: 'down', plane: 'flat', y: 10, leaves: 0 } },
    { name: 'Veins', help: 'fine lines in the plane of the canvas that fork four times from one stem', params: { levels: 5, count: 4, angle: 50, gravity: 0, taper: 0.8, length: 60, scale: 0.55, radius: 0.6, sides: 4, wander: 0.3, start: 0.1, plane: 'flat', leaves: 0 } },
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

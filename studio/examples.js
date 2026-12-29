// bbops live studio — graphs to start from.
//
// Each group of examples has a file of its own in examples/, so that work on one group does not touch another:
//   kept.js      examples that stay as they are
//   rubber.js    direction A, Rubber         bouwdoos.js  direction B, Bouwdoos
//   solid.js     direction C, solid forms    wet.js       direction C, glass, water and cloth
//   measure.js   direction D, Meetwerk       retired.js   out of the list, kept as test graphs
//   dynamics.js  2D dynamics: discs, threads, walls and pieces
//   goop.js      shapes that melt into each other
//   splats.js    Gaussian splat captures
//   soft.js      soft bodies: balloons that press on each other, and jelly
//   caches.js    simulations worked out somewhere else, played back from a file
//   typeset.js   type in motion, each with a panel for a client
// A file exports EXAMPLES, and after(EXAMPLES) when it needs examples of another file (that runs once all are in).
// EXAMPLES holds every example, the retired ones too (tests and tools use them); SHOWN is what the studio lists.

import * as kept from './examples/kept.js';
import * as rubber from './examples/rubber.js';
import * as bouwdoos from './examples/bouwdoos.js';
import * as solid from './examples/solid.js';
import * as wet from './examples/wet.js';
import * as measure from './examples/measure.js';
import * as retired from './examples/retired.js';
import * as dynamics from './examples/dynamics.js';
import * as goop from './examples/goop.js';
import * as splats from './examples/splats.js';
import * as soft from './examples/soft.js';
import * as caches from './examples/caches.js';
import * as typeset from './examples/typeset.js';
import { noted } from './examples/notes.js';
import { SAVED } from './examples/saved.js';

export const GROUPS = { kept, rubber, bouwdoos, solid, wet, measure, dynamics, goop, splats, soft, caches, typeset, retired };

// The order they had in one file (the list sorts by date; Ask, Tab and the tools keep this order). New ones come after.
const ORDER = ["start", "rings", "waves", "water", "routes", "routemenu", "menubar", "daynight", "menupoints", "scenes", "stream", "plume", "smoke", "feedback", "points", "sine", "bumps", "rough", "swirl", "curlsmoke", "letgo", "crowd", "landscape", "orbit", "spread", "buttons", "lamp", "balls", "liquid", "onelight", "rays", "matte", "gold", "marble", "stonerelief", "rock", "avocado", "rusted", "chipped", "twisted", "worn", "coin", "bounce", "settle", "caustics", "splash", "watersky", "waterfloor", "waterletters", "ember", "flame", "housefire", "beams", "solid", "ramp", "logo", "letterpoints", "kinetic", "stagger", "fit", "layout", "layoutsmoke", "layoutcomps", "planes", "livingpaint", "marbling", "ripples", "cloner", "posters", "cards", "space", "letterwalk", "arrangements", "weights", "focus", "relight", "cloud", "airmouse", "facelines", "tracklabels", "trackpin", "blendworlds", "spacetype", "spacematerial", "spacemotion", "worlds", "charts", "bell", "lottie", "chartsmoke", "guest", "countdown", "menu", "labels", "sandgold", "balloons", "roundballoon", "posterwall", "unveil", "soundscape", "hair", "flowlines", "hanging", "trails", "empty"];

const all = {}, group = {};
for (const [g, file] of Object.entries(GROUPS)) for (const [k, e] of Object.entries(file.EXAMPLES)) {
  if (all[k]) throw new Error(`example ${k} is in two groups`);
  all[k] = e; group[k] = g;
}
// Examples made over in the studio with "Make this the example" (serve.py writes saved.js): their graph, comps and style.
for (const [k, s] of Object.entries(SAVED)) if (all[k]) all[k] = { ...all[k], ...s };
const rank = (k) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length);
export const EXAMPLES = Object.fromEntries(Object.keys(all).sort((a, b) => rank(a) - rank(b)).map((k) => [k, all[k]]));
for (const file of Object.values(GROUPS)) file.after?.(EXAMPLES);
for (const [k, e] of Object.entries(EXAMPLES)) if (!SAVED[k]) noted(k, e); // (a saved one has the notes it was saved with) // (sticky notes beside the nodes that matter: examples/notes.js)

// Which group an example is in, and the examples the studio lists (not the retired ones).
export const groupOf = (k) => group[k];
// Examples taken out of the list on B's demo review (29 Dec 2026, out/demo-review/list.json): each was merged into the
// one it names (its best part went there as a note or a choice) or removed. Their graphs stay here, so tests and old
// files still open them; an address that names one (?open=example/<key>, ?demo=<key>) opens what it names instead:
// an example, a recipe ('recipe/<title>') or a node.
export const MOVED = {
  housefire: 'example/flame', planes: 'example/cards', spacematerial: 'example/spacetype', swarm: 'example/attractor',
  rainonglass: 'example/rainwindow', hologramblocks: 'example/hologram', foilblocks: 'example/foilcard', pondblocks: 'example/ripples',
  selfpaint: 'example/handpaint', paintwindow: 'example/handpaint', layouts: 'example/arrangements', feather: 'example/logo',
  timecube: 'example/timeblock', owncards: 'example/linkmap', lightthrough: 'example/insidesphere', cobbles: 'example/fingerprint',
  meshdrawn: 'example/avocado', mirrored: 'example/tower', twistedtitle: 'example/twisted', beveltitle: 'example/loud',
  forest: 'example/islanddusk', islandwalk: 'example/islanddusk', room: 'example/cornell', froth: 'example/spray',
  shafts: 'example/beams', halfhalf: 'example/paintbox', smoothglass: 'example/settle', stackhome: 'example/mobile',
  chromedrops: 'example/goop', coralblocks: 'example/coral', sponge: 'example/reaction', squeeze: 'example/balloons',
  typecoil: 'example/typedrum', typebands: 'example/weights', typefield: 'recipe/Letters that drift apart',
  typecascade: 'recipe/Letters one after another', typefall: 'example/loosewords', typeburst: 'example/kinetic',
  // removed: the node they showed, or the example that shows the same thing
  shuffle: 'convert', autolevels: 'remap', // (Convert on "shuffle", Remap on "levels": fronts.js)
  gyroidcoral: 'example/hatchedcoral',
};
// The recipes merged on the same review: an address that names one opens the other.
export const MOVED_RECIPES = {
  'recipe/Engraved in lines': 'recipe/A picture engraved in lines', 'recipe/A flock of points': 'recipe/Flock',
  'recipe/A picture that breaks into pieces': 'recipe/Glass that breaks and falls', 'recipe/A wall of words': 'recipe/A wall of words that sways',
};
// What an address that asks for an example or a recipe opens: 'example/<key>', 'recipe/<title>' or a node type.
export const movedTo = (id) => (id?.startsWith('example/') && MOVED[id.slice(8)]) || MOVED_RECIPES[id] || id;
export const SHOWN = Object.fromEntries(Object.entries(EXAMPLES).filter(([k]) => group[k] !== 'retired' && !MOVED[k]));
// The examples made before "detail" are drawn at every pixel of the screen too (B, 23 Dec 2026), with the grids they had
// (the moved ones too, so they draw as they drew):
// the same simulations, sharp edges. The retired ones stay as they were: tests compare them.
for (const [k, e] of Object.entries(EXAMPLES)) if (group[k] !== 'retired') for (const g of [e.graph || e, ...Object.values(e.comps || {}).map((c) => c.graph || c)]) if (g?.nodes && !g.detail) g.draw ??= 'full';

// A name of one or two words per example, for the library panel and the menu: the long title says the rest, on hover.
// An example without one here is shown by the part of its title before the colon.
// The examples the home of bbops.live shows from the start (about thirty); the others come up beside an example you open
// that is like them, and all of them stay in the library
export const ON_HOME = new Set(['hair', 'smoke', 'caustics', 'rings', 'goop', 'waterletters', 'livingpaint', 'gold',
  'louder', 'kinetic', 'countdown', 'flowlines', 'engraved', 'soundscape', 'menubar', 'charts', 'tilewall', 'waterfloor',
  'flame', 'posters', 'balloons', 'ballpit', 'hologram', 'timesculpture', 'rock', 'shatter', 'maze', 'lavalamp', 'meltdown', 'coral',
  'paintbox', 'swatches']);
export const SHORT = {
  rings: 'Rubber rings', water: 'Water', routes: 'Routes', menubar: 'Menu bar', daynight: 'Day and night', smoke: 'Smoke',
  feedback: 'Feedback', letgo: 'Let go', crowd: 'Crowd', lamp: 'Lamp', gold: 'Gold ring', rock: 'Rock', avocado: 'Mesh',
  rusted: 'Rust', chipped: 'Chipped', twisted: 'Twisted', worn: 'Worn', settle: 'Glass', caustics: 'Caustics',
  waterfloor: 'Splash', waterletters: 'Pop', ember: 'Ember', flame: 'Fire', housefire: 'House fire', beams: 'Fog beams', logo: 'SVG logo',
  kinetic: 'Kinetic type', fit: 'Any screen', planes: 'Planes', livingpaint: 'Living paint', marbling: 'Marbling', ripples: 'Ripples', cloner: 'Cloner',
  posters: 'Posters', cards: 'Cards', space: 'Living space', arrangements: 'Arrangements', weights: 'Stretch',
  focus: 'Focus', relight: 'Relight', cloud: 'Depth cloud', airmouse: 'Hand light', facelines: 'Face lines',
  tracklabels: 'Labels', trackpin: 'Corner pin', spacetype: 'Type space', spacematerial: 'Materials', worlds: 'Worlds',
  charts: 'Charts', bell: 'Bell', guest: 'Your name', countdown: 'Countdown', sandgold: 'Sand plate',
  balloons: 'Balloons', roundballoon: 'Balloon', posterwall: 'Poster wall', unveil: 'Cloth', soundscape: 'Soundscape',
  hair: 'Hair', flowlines: 'Flow lines', hanging: 'Hanging', trails: 'Trails', empty: 'Empty', ballpit: 'Ball pit', squeeze: 'Squeeze', heap: 'Heap', pudding: 'Pudding',
  circlepack: 'Circles', neighbours: 'Neighbours', life: 'Life', veins: 'Veins', attractor: 'Attractor', rainwindow: 'Rain', hologram: 'Hologram', foilcard: 'Foil', timeblock: 'Slit-scan',
  timesculpture: 'Time sculpture', louder: 'Louder', tilewall: 'Tile wall', shatter: 'Shatter', room: 'Sunlit room',
  engraved: 'Engraved', grooves: 'Grooves', maze: 'Maze', boxes: 'Boxes', shards: 'Shards', mobile: 'Mobile',
  stackhome: 'Falling graph', letters: 'Falling letters', goop: 'Goop', lavalamp: 'Lava lamp', meltgrid: 'Melt grid',
  wordmorph: 'Word morph', chromedrops: 'Chrome', mushrooms: 'Mushrooms', coral: 'Coral', coralblocks: 'Coral from blocks', trailknot: 'Trail', drift: 'Drift', reaction: 'Reaction', sponge: 'Sponge', meltdown: 'Meltdown', slime: 'Slime',
  spread: 'Page waves', start: 'Text on a shape', waves: 'Waves', stream: 'Ink stream', points: 'Sphere', orbit: 'Orbit', balls: 'Balls', labels: 'Labels',
};
// A new example says these itself (short: 'Neighbours', added: '2026-12-23', tips: [{ at, text }]), so that it does not
// have to touch SHORT here, studio/added.js or examples/notes.js, which every branch changes on the same lines.
export const shortOf = (k) => SHORT[k] || EXAMPLES[k]?.short || (EXAMPLES[k]?.title || k).split(':')[0].trim();

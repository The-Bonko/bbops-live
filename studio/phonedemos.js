// The demos a phone offers (studio/player.html): first the ones that use the camera, then ones that are light enough for
// a phone and answer a finger. The names are those of studio/examples.js; the pictures lie in demos/.
// Names of its own where the studio's is the name of a node.
export const NAMES = { fireworks: 'Fireworks', firebreath: 'Fire breath', handpaint: 'Paint in the air' };
export const CAMERA_DEMOS = ['fireworks', 'firebreath', 'facelines', 'handpaint', 'airmouse']; // (Paint over yourself and Paint yourself in went into Paint in the air: its painting choice)
// These are compositions made for a wide screen, which a phone held upright would cut off: they play in a 16:9 frame.
export const WIDE = new Set(['rings', 'waterletters', 'kinetic', 'louder', 'countdown', 'engraved', 'menubar', 'charts', 'tilewall', 'ballpit', 'lavalamp', 'maze', 'shatter', 'letters', 'circlepack', 'logo', 'foilcard', 'hologram', 'wordmorph']);
// Some of those have a version of their own for a screen that is held upright: the same graph with a few numbers changed
// (the canvas stays 1080 high and is then about 500 wide). They fill the screen, and make a clip that fills it too.
const set = (graph, id, params) => Object.assign((graph.nodes[id].params ||= {}), params);
export const UPRIGHT = {
  rings(g) { set(g, 't', { size: 0.54 }); set(g, 's', { width: 8, height: 8 }); set(g, 'e', { radius: 20, most: 25 }); },
  louder(g) { set(g, 'sw', { k2: 0 }); },
  kinetic(g) { set(g, 'te', { size: 19 }); },
  charts(g) {
    set(g, 'nb', { size: 19, x: 8, y: 17, width: 90 }); set(g, 'lb', { size: 2.6, x: 9, y: 29, width: 90 });
    set(g, 'ba', { x: 50, y: 61, width: 40, height: 48, letters: 2.2 });
  },
  countdown() {}, // (its text already fits the width)
  lavalamp(g) { set(g, 't1', { size: 13 }); },
};
export const TOUCH_DEMOS = ['hair', 'rings', 'goop', 'waterletters', 'livingpaint', 'gold', 'kinetic', 'louder', 'countdown', 'flowlines', 'engraved', 'menubar', 'charts', 'tilewall', 'ballpit', 'lavalamp', 'maze', 'shatter',
  // (more, of all kinds: letters that fall apart, a word packed with circles, the logo, foil, a hologram, a word that morphs, shards, lines and routes)
  'letters', 'circlepack', 'logo', 'foilcard', 'hologram', 'wordmorph', 'shards', 'trails', 'routes'];

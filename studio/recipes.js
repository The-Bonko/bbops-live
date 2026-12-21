// bbops live studio — what Ask (ask.js) can answer by itself: small chains of nodes, and the examples, with the words
// people use for what they make. No network and no model.
//
//   answers(question, { examples, saved, library, selected })   [{ id, chain, score }], the best first
//   starts(library, examples)   the recipes and the examples as entries of the catalogue (catalogue.js)
//
// A recipe: [title, words, what it does, nodes, wires]. nodes: { id: [type, params] }; wires: 'a.out>b.in' with a
// space between them, and [low,high] behind one that needs a range; "o" is the output. Put the words in that someone would type, in English and in Dutch, not the
// names of the nodes: those are found by the search itself. tools/ask.mjs checks and builds every one.

import { freshen, from } from '../runtime/src/graph/chain.js';
import { alike, startEntry, STOP, wordsOf as split } from '../runtime/src/graph/catalogue.js';

const RECIPES = [
  ['Letters that drift apart', 'letters text word title fall apart explode break scatter dissolve loose drift | letters tekst woord titel uit elkaar vallen uiteen los losse drijven ontploffen', 'Every letter is a point, and a stream in space carries it away. "amount" says how far.',
    { t: ['text', { text: 'APART', size: 22 }], n: ['pointnoise', { type: 'curl', amount: 45 }], r: ['rendertype'] }, 't.points>n.points n.out>r.points r.out>o.source'],
  ['Letters one after another', 'letters text title type typewriter appear come in intro reveal one by one order delay | letters tekst titel typen typemachine verschijnen binnenkomen een voor een een na een vertraging', 'The Stagger gives every letter its own moment; the Point Style says where it comes from.',
    { t: ['text', { text: 'one by one', size: 14 }], s: ['stagger', { length: 1.6, overlap: 0.75, ease: 'overshoot', then: 'back and again' }], p: ['pointstyle', { by: 'name', name: 't', low: 1, high: 0, size: 0.4, movey: 120, opacity: 0 }], r: ['rendertype'] }, 't.points>s.points s.out>p.points p.out>r.points r.out>o.source'],
  ['Text that wobbles', 'text letters title wobble wobbly jelly liquid wavy distort warp shake melt | tekst letters titel golven wiebelen wiebel vervormen trillen smelten vloeibaar', 'The flow of a Noise pushes the picture of the text aside. "amount" of the Warp is how much.',
    { t: ['text', { text: 'wobble', size: 22 }], n: ['noise', { scale: 220, speed: 0.5 }], w: ['warp', { amount: 16 }] }, 't.out>w.source n.flow>w.by w.out>o.source'],
  ['Text that glows', 'text letters title glow neon light lamp sign shine | tekst letters titel gloed gloeien neon licht lichtgevend stralen', 'A Glow around the letters, in the colour of "outer".',
    { t: ['text', { text: 'neon', size: 24 }], g: ['glow', { radius: 120, exposure: 1 }] }, 't.out>g.source g.out>o.source'],
  ['Text made of dust', 'text letters logo dust particles sand grains points dots | tekst letters logo stof deeltjes zand korrels punten puntjes stipjes', 'Points lie on the letters, and a noise makes them restless.',
    { t: ['text', { text: 'dust', size: 30 }], s: ['scatter', { count: 9000, size: 2 }], n: ['pointnoise', { type: 'curl', amount: 5, scale: 80 }], r: ['renderpoints'] }, 't.out>s.mask s.out>n.points n.out>r.points r.out>o.source'],
  ['Solid letters in 3D', 'text letters logo 3d solid depth extrude thick block | tekst letters logo 3d diepte massief dik ruimtelijk', 'The Extrude gives the letters a thickness, a Camera looks at them from the side and a lamp lights them.',
    { t: ['text', { text: 'solid', size: 24 }], d: ['monosdf'], e: ['extrude'], c: ['cameraview', { turn: 25, tilt: 12 }], v: ['volumesurface'], l: ['lightsrc', { x: 25, y: 15, height: 300, radius: 900, intensity: 2 }], s: ['shade'] }, 't.out>d.source d.out>e.distance e.out>v.volume c.out>v.camera v.out>s.source v.depth>s.depth v.normal>s.normal l.light>s.light s.out>o.source'],
  ['Marble', 'marble veins stone texture | marmer aderen steen textuur', 'A Noise is pushed aside by its own flow, so veins appear. The Ramp gives the colours.',
    { n: ['noise', { scale: 260, speed: 0.05 }], w: ['warp', { amount: 160 }], r: ['rampgen', { type: 'linear', stops: 4, low: [0.05, 0.06, 0.08], at0: 0.2, colour1: [0.45, 0.46, 0.5], at1: 0.45, colour2: [0.86, 0.85, 0.82], at2: 0.55, high: [0.98, 0.97, 0.95], at3: 0.8 }] }, 'n.out>w.source n.flow>w.by w.out>r.source r.out>o.source'],
  ['Clouds', 'clouds sky fog mist soft drifting background | wolken lucht mist nevel zacht achtergrond', 'A soft Noise that moves slowly, with a Contrast to open the sky.',
    { n: ['noise', { scale: 320, speed: 0.12, layers: 5 }], c: ['contrast'] }, 'n.out>c.source c.out>o.source'],
  ['Cracks', 'cracks cells net dry earth broken glass mosaic voronoi | barsten scheuren cellen net droge aarde gebroken glas mozaiek', 'The borders between the cells of a Cellular Noise.',
    { c: ['cellular', { type: 'F2 - F1' }], k: ['contrast'] }, 'c.out>k.source k.out>o.source'],
  ['Colours that flow', 'colour colours gradient flowing moving background abstract lava | kleur kleuren verloop kleurverloop stromen stromend bewegend bewegende achtergrond abstract lava', 'A slow Noise, mapped to the colours of a Ramp.',
    { n: ['noise', { scale: 420, speed: 0.2, contrast: 2 }], r: ['rampgen', { stops: 3, low: [0.02, 0.03, 0.2], colour1: [0.75, 0.05, 0.35], at1: 0.5, high: [1, 0.65, 0.2] }] }, 'n.out>r.source r.out>o.source'],
  ['Something that follows the mouse', 'follow follows mouse cursor pointer finger touch | volgt volgen volg muis cursor aanwijzer vinger aanraken', 'The place of the Pointer is the place of the Shape, and a Glow lies around it.',
    { p: ['pointer'], s: ['shape', { width: 6, height: 6 }], g: ['glow', { radius: 120 }] }, 'p.pos>s.pos s.out>g.source g.out>o.source'],
  ['A trail behind the mouse', 'trail tail mouse cursor draw paint brush line | spoor staart muis cursor tekenen schilderen kwast lijn', 'A dot at the Pointer, and a Trail that remembers where it was.',
    { p: ['pointer'], s: ['shape', { width: 4, height: 4 }], t: ['trail', { fade: 1.5 }] }, 'p.pos>s.pos s.out>t.source t.out>o.source'],
  ['Moves to the music', 'music sound audio beat bass rhythm microphone react pulse | muziek geluid audio beat bas ritme microfoon reageren pulseren maat', 'The bass the microphone hears makes the Shape grow. Choose a sound file in the Audio Hub instead, and it is exact.',
    { a: ['audiohub', { from: 'mic' }], m: ['math', { op: 'multiply', value: 60 }], b: ['math', { op: 'add', value: 10 }], s: ['shape', { width: 10, height: 10 }], g: ['glow', { radius: 120 }] }, 'a.bass>m.a m.out>b.a b.out>s.p:width b.out>s.p:height s.out>g.source g.out>o.source'],
  ['Something that breathes', 'breathe breathing pulse grow shrink slowly loop heartbeat | ademen ademt pulseren groeien krimpen langzaam hartslag', 'An Oscillator drives the size of a Shape.',
    { l: ['lfo', { speed: 0.2, min: 14, max: 34 }], s: ['shape'] }, 'l.out>s.p:width l.out>s.p:height s.out>o.source'],
  ['A picture in dots', 'photo picture image dots halftone points | foto plaatje beeld afbeelding puntjes stippen punten raster', 'Points lie where the picture is light. Choose your picture in the Image.',
    { i: ['image'], b: ['convert'], s: ['scatter', { count: 20000, size: 1.5 }], r: ['renderpoints'] }, 'i.out>b.source b.out>s.mask s.out>r.points r.out>o.source'],
  ['Outlines', 'outline outlines contour edge lines drawing sketch | omtrek contour rand randen lijnen tekening schets', 'Only the edges of a shape or a text, with a little glow.',
    { t: ['text', { text: 'edge', size: 30 }], e: ['edge'], g: ['glow', { radius: 40 }] }, 't.out>e.source e.out>g.source g.out>o.source'],
  ['Smoke that rises', 'smoke steam fire rise fog wisps | rook stoom vuur stijgen opstijgen slierten damp', 'Smoke wells up from a small Shape.',
    { s: ['shape', { y: 82, width: 12, height: 5 }], k: ['smoke'] }, 's.out>k.source k.smoke>o.source'],
  ['Smoke around a text', 'smoke text letters logo flows around | rook tekst letters logo heen omheen stroomt langs', 'The text is a wall for the smoke, so it has to go around it.',
    { s: ['shape', { y: 88, width: 34, height: 5 }], t: ['text', { text: 'smoke', size: 18 }], k: ['smoke'], b: ['blend', { mode: 'add' }] }, 's.out>k.source t.out>k.walls k.smoke>b.a t.out>b.b b.out>o.source'],
  ['A flock of points', 'particles swarm flock dots points space stars floating | deeltjes zwerm punten puntjes ruimte sterren zwevend zweven', 'Points on a ball in space, carried along by a stream.',
    { p: ['pattern', { pattern: 'sphere' }], n: ['pointnoise', { type: 'curl', amount: 60 }], c: ['cameraview', { turn: 20, tilt: 10 }], r: ['renderpoints'] }, 'p.out>n.points n.out>r.points c.out>r.camera r.out>o.source'],
  ['Rings that travel outwards', 'rings waves ripple pulse circle radar shockwave | ringen golven rimpel cirkel puls radar schokgolf', 'A wave that starts at the edge of a Shape.',
    { s: ['shape', { width: 10, height: 10 }], w: ['wave'] }, 's.distance>w.distance w.front>o.source'],
  ['Kaleidoscope', 'kaleidoscope mirror symmetry mandala pattern | caleidoscoop spiegel spiegelen symmetrie mandala patroon', 'A moving Noise, mirrored, in the colours of a Ramp.',
    { n: ['noise', { scale: 180, speed: 0.3, contrast: 2.5 }], m: ['mirror'], r: ['rampgen', { stops: 3, low: [0, 0.05, 0.12], colour1: [0, 0.45, 0.5], at1: 0.5, high: [1, 0.85, 0.5] }] }, 'n.out>m.source m.out>r.source r.out>o.source'],
  ['Recursive grid', 'recursive grid tiles split subdivide mondrian mosaic layout squares | recursief raster tegels splitsen vakken mozaiek', 'A Tile Pattern that is cut in two again and again, more often where a slow Noise is bright. Every tile takes a colour by its own number.',
    { n: ['noise', { scale: 420, speed: 0.15, basis: 'simplex', contrast: 1.6, balance: 0.6 }], t: ['tiles', { layout: 'split', width: 640, height: 640, levels: 8, chance: 1, gap: 4, speed: 0.1 }], r: ['rampgen', { stops: 4, low: [0.06, 0.08, 0.14], colour1: [0.36, 0.31, 0.84], at1: 0.4, colour2: [1, 0.48, 0.27], at2: 0.7, high: [0.93, 0.92, 0.88] }], m: ['math', { op: 'multiply' }] }, 'n.out>t.density t.id>r.source r.out>m.a t.out>m.b m.out>o.source'],
  ['Tiles that turn over', 'tiles flip turn over cards split flap transition reveal wave picture text thickness 3d back front | tegels omklappen kantelen kaarten overgang onthullen golf beeld tekst dikte achterkant voorkant', 'A picture lies on the tiles of a Tile Pattern. The Cell Stagger says when each one goes, the Cell Transform tips it over, with a thickness, to what is on the back.',
    { x: ['text', { text: 'front', size: 34 }], y: ['text', { text: 'back', size: 34 }], c1: ['colour', { colour: [0.36, 0.31, 0.84] }], c2: ['colour', { colour: [1, 0.48, 0.27] }], a: ['blend'], b: ['blend'], t: ['tiles', { layout: 'grid', width: 110, height: 110, gap: 4 }], s: ['cellstagger', { order: 'in a direction', then: 'back and again', length: 2.5, overlap: 0.35, rest: 1 }], c: ['celltransform', { thickness: 16 }] }, 'c1.out>a.a x.out>a.b c2.out>b.a y.out>b.b t.cells>s.cells t.cells>c.cells a.out>c.source b.out>c.back s.out>c.amount c.out>o.source'],
  ['Tiles that turn over where you click', 'tiles flip turn over click mouse pointer touch interactive hexagon honeycomb ripple | tegels omklappen kantelen klik klikken muis aanraken interactief zeshoek honingraat', 'The click of the Pointer starts the Cell Stagger and its place says where. From there the tiles tip over and come back.',
    { n: ['noise', { scale: 420, speed: 0.1 }], r: ['rampgen', { stops: 4, low: [0.06, 0.08, 0.2], colour1: [0.36, 0.31, 0.84], at1: 0.4, colour2: [1, 0.48, 0.27], at2: 0.65, high: [0.93, 0.92, 0.88] }], p: ['pointer'], t: ['tiles', { layout: 'hexagon', width: 110, gap: 4 }], s: ['cellstagger', { length: 1.6, overlap: 0.4, then: 'back', rest: 0.6, reach: 140 }], c: ['celltransform', { thickness: 24, axis: 30 }] }, 'n.out>r.source r.out>c.source p.click>s.time p.pos>s.place t.cells>s.cells t.cells>c.cells s.out>c.amount c.out>o.source'],
  ['Blocks in the light', 'blocks cubes tiles thickness 3d light lamp shade tip relief wall | blokken kubussen tegels dikte licht lamp kantelen muur relief', 'Thick tiles that each tip their own way. "normal" says where they face, so a Shade with a Light can light them.',
    { t: ['tiles', { layout: 'split', width: 640, height: 640, levels: 6, gap: 4 }], s: ['cellstagger', { order: 'random', then: 'back and again', length: 5, overlap: 0.5, rest: 0.3 }], c: ['celltransform', { flip: 60, vary: 1, thickness: 50, perspective: 0.6, shade: 0 }], l: ['lightsrc', { x: 25, y: 15, height: 300, radius: 900, intensity: 2 }], h: ['shade'] }, 't.cells>s.cells t.cells>c.cells s.out>c.amount c.out>h.source c.normal>h.normal l.light>h.light h.out>o.source'],
  ['A mosaic', 'mosaic pixels tiles colour cells picture photo film low resolution stained glass | mozaiek pixels tegels kleur cellen beeld foto film glas in lood', 'Every cell of a Cellular Noise takes the colour the picture has in its middle. Put your own picture in the place of the Ramp.',
    { n: ['noise', { scale: 420, speed: 0.15 }], r: ['rampgen', { stops: 4, low: [0.06, 0.08, 0.2], colour1: [0.36, 0.31, 0.84], at1: 0.4, colour2: [1, 0.48, 0.27], at2: 0.65, high: [0.93, 0.92, 0.88] }], t: ['cellular', { scale: 60, speed: 0.1 }], c: ['celltransform', { picture: 'one colour', amount: 0, gap: 4, thickness: 0 }] }, 'n.out>r.source r.out>c.source t.cells>c.cells c.out>o.source'],
  ['Tiles that bend', 'tiles grid pattern bend wave floor bricks | tegels raster patroon buigen golven vloer stenen bakstenen', 'A Tiles pattern, pushed aside by a Noise.',
    { t: ['tiles'], n: ['noise', { scale: 500, speed: 0.3 }], w: ['warp', { amount: 25 }] }, 't.out>w.source n.flow>w.by w.out>o.source'],
  ['A drop of liquid', 'liquid water drop blob metaball fluid slime logo | vloeistof water druppel blob vloeibaar slijm', 'A cloud of points becomes one skin of liquid.',
    { p: ['pattern', { pattern: 'ball', count: 2500, width: 45, height: 45, depth: 45, size: 11, colour: [0.25, 0.7, 0.95] }], n: ['pointnoise', { type: 'curl', amount: 45, scale: 300 }], l: ['lightsrc', { x: 25, y: 12, height: 70, radius: 120, intensity: 2 }], f: ['fluidsurface'] }, 'p.out>n.points n.out>f.points l.light>f.light f.out>o.source'],
  ['A button that reacts', 'button click hover press menu interactive lights up reacts | knop klik klikken hover aanwijzen indrukken menu interactief oplichten oplicht reageert', 'The Button knows when the Pointer is on the Shape; the Follow turns that into a glide, and the glow comes up.',
    { s: ['shape', { shape: 'box', width: 24, height: 12, round: 0.4 }], h: ['button', { mode: 'plain' }], f: ['follow', { time: 0.25 }], g: ['glow', { radius: 100 }] }, 's.out>h.area h.hover>f.source f.out>g.p:exposure s.out>g.source g.out>o.source'],
  ['Letters pushed by the mouse', 'letters text word title push pushed pushes away flee avoid part mouse cursor pointer finger touch hover interactive | letters tekst woord titel duwen duwt wegduwen geduwd opzij wijken vluchten muis cursor aanwijzer vinger interactief', 'Every letter is a point, and the Effector moves it away from the Pointer. "radius" of the Pointer says how near, "height" how far.',
    { t: ['text', { text: 'PUSH ME', size: 18 }], p: ['pointer', { radius: 160 }], e: ['effector', { height: 140, along: 'from a place' }], r: ['rendertype'] },
    't.points>e.points p.glow>e.lift p.x>e.p:fx[0,100] p.y>e.p:fy[0,100] e.out>r.points r.out>o.source'],
  ['A grid that makes way for the mouse', 'grid dots points field push repel react flee mouse cursor pointer interactive | raster puntjes punten veld wijken duwen reageren muis cursor aanwijzer interactief', 'A field of points that opens where the Pointer is, and closes again behind it.',
    { g: ['pattern', { pattern: 'grid' }], p: ['pointer', { radius: 200 }], e: ['effector', { height: 90, along: 'from a place' }], r: ['renderpoints'] },
    'g.out>e.points p.glow>e.lift p.x>e.p:fx[0,100] p.y>e.p:fy[0,100] e.out>r.points r.out>o.source'],
  ['Smoke from the mouse', 'smoke ink fog draw paint mouse cursor pointer finger touch interactive | rook inkt mist tekenen verven muis cursor aanwijzer vinger interactief', 'The place of the Pointer is where the smoke comes from.',
    { p: ['pointer'], s: ['shape', { width: 7, height: 7, edge: 30 }], m: ['smoke', { fade: 3, rise: 60 }] }, 'p.pos>s.pos s.out>m.source m.smoke>o.source'],
  ['A text that visitors type', 'text type typing input field form name visitor guest write own words kiosk interactive | tekst typen intypen invoer invoerveld veld formulier naam bezoeker gast schrijven eigen woorden interactief', 'The Text has a name under "field", so it is a field. What is typed stands in every text that says {name}, and its letters are a shape for the graph.',
    { t: ['text', { text: 'your name', field: 'name', size: 20, letters: 'always' }], g: ['glow', { radius: 80 }] }, 't.out>g.source g.out>o.source'],
  ['A countdown', 'countdown count down timer clock time left until date deadline launch hours minutes seconds | aftellen aftelklok teller timer klok tijd over tot datum uren minuten seconden', '"moment" of the Time is when it is zero: a time such as 18:00, or a day and a time. "day" gives the time it is now.',
    { c: ['time', { moment: '18:00' }], t: ['text', { text: '{a:HH:mm:ss}', size: 24 }] }, 'c.left>t.a t.out>o.source'],
  ['A number in a text', 'number counter count up figure value percent live text score statistics | getal nummer cijfer teller optellen oplopen waarde procent tekst score statistiek', 'The number on the wire stands where the text says {a}. {a:0.0} has one digit behind the point, {a: low | high} picks a word.',
    { k: ['keys'], t: ['text', { text: '{a:0}%', size: 30 }] }, 'k.out>t.a[0,100] t.out>o.source'],
  ['The next text at every click', 'text quote list next click slide slideshow carousel row table change words menu | tekst citaat lijst volgende klik dia rij tabel wisselen woorden kaart', 'The Counter counts the clicks, and the Text says that row of the Table. The columns stand between { }.',
    { p: ['pointer'], c: ['counter', { max: 999 }], d: ['table', { rows: 'line\nFirst\nSecond\nThird' }], t: ['text', { text: '{line}', rows: 'one', size: 20 }] }, 'p.click>c.event c.out>t.p:row d.points>t.data t.out>o.source'],
  ['A click that changes it', 'click press tap toggle switch change turn on off open mouse button interactive | klik klikken drukken tikken wisselen omzetten aan uit openen muis interactief', 'A click turns the Toggle over, the Follow makes a glide of it, and the wire says from which size to which.',
    { p: ['pointer'], t: ['toggle'], f: ['follow', { time: 0.4 }], s: ['shape', { shape: 'box', round: 0.3 }] }, 'p.click>t.event t.out>f.source f.out>s.p:width[20,70] f.out>s.p:height[20,50] s.out>o.source'],
  ['Scroll turns it', 'scroll scrolling page wheel turn rotate progress website interactive | scrollen scroll pagina wiel draaien voortgang website interactief', 'How far the page is scrolled, 0 to 1, becomes a turn. Any slider can take the place of "turn".',
    { p: ['scroll'], f: ['follow', { time: 0.2 }], s: ['shape', { shape: 'box', width: 45, height: 12, round: 0.3 }] }, 'p.page>f.source f.out>s.p:turn[0,180] s.out>o.source'],
  ['A key that lights it up', 'key keyboard space press hold light flash glow interactive | toets toetsenbord spatie indrukken licht flits gloed interactief', 'As long as the space bar is down the glow comes up.',
    { k: ['key', { key: 'space' }], f: ['follow', { time: 0.15 }], s: ['shape', { width: 18, height: 18 }], g: ['glow', { radius: 160 }] }, 'k.held>f.source f.out>g.p:exposure[0,2] s.out>g.source g.out>o.source'],
];

// The words for what an example makes. An example that is not here is found by its title.
const WORDS = {
  start: 'text shape light noise | tekst vorm licht ruis', waves: 'waves around text ripple | golven rond tekst', water: 'water waves bounce pool mouse ripples logo | water golven botsen zwembad muis rimpels logo vorm',
  routes: 'lines paths around text network maze | lijnen paden rond tekst netwerk doolhof', routemenu: 'wires cables menu button museum | draden kabels menu knop museum', scenes: 'menu scenes switch transition museum | menu scenes wisselen overgang museum',
  stream: 'ink stream text dissolve | inkt stroom tekst oplossen', smoke: 'smoke fluid text around lamp | rook tekst rond heen lamp', plume: 'smoke collider ball | rook botsen bal', feedback: 'feedback echo tunnel zoom', landscape: 'landscape mountains terrain hills | landschap bergen heuvels',
  letgo: 'picture image lets go falls apart particles | plaatje beeld laat los valt uit elkaar deeltjes', crowd: 'crowd people swarm room avoid | menigte mensen zwerm ruimte ontwijken', curlsmoke: 'smoke points curl around shape | rook punten krullen rond vorm',
  buttons: 'buttons menu click museum | knoppen menu klikken museum', lamp: 'lamp light shadow follows mouse pointer text | lamp licht schaduw volgt muis tekst', balls: 'balls spheres lit | ballen bollen belicht', liquid: 'liquid metal drop | vloeistof vloeibaar metaal druppel',
  rays: 'mirror reflection ring shadow | spiegel reflectie weerspiegeling ring schaduw', settle: 'glass letters transparent | glas glazen letters doorzichtig', caustics: 'caustics glass light bends bright spot lens | caustics glas licht breekt bundel lichtvlek lens', splash: 'water falls splash ball pour | water valt plons spat bal gieten', waterletters: 'water letters glass fall shape logo text pour | water letters glas vallen vorm logo tekst gieten',
  flame: 'fire flame campfire burn | vuur vlam kampvuur branden', ember: 'glowing ember ball cloud lava | gloeiende bal wolk lava', solid: 'solid letters points fall rain snow | massieve letters punten vallen regen sneeuw', logo: 'svg logo curves lines | svg logo lijnen',
  letterpoints: 'letters dots gather | letters puntjes verzamelen', kinetic: 'letters let go come back apart loose kinetic typography | letters laten los komen terug uit elkaar kinetische typografie', letterwalk: 'letters walk sentence becomes another | letters lopen zin wordt andere', arrangements: 'letters arrangement layout kinetic | letters opstelling',
  weights: 'variable font weight bold thin letters | dik dun letters gewicht', focus: 'blur depth of field bokeh camera lens | onscherp scherptediepte camera lens', relight: 'camera webcam lamp face light | camera webcam lamp gezicht licht', cloud: 'camera webcam points depth hologram photo dots | camera webcam punten diepte hologram foto puntjes',
  airmouse: 'hand fingers camera gesture light | hand vingers camera gebaar licht', facelines: 'face mouth camera mask filter | gezicht mond camera masker filter',
  blendworlds: 'blend space worlds joystick mix states morph pointer | werelden joystick mengen states vervormen muis',
  worlds: 'blend space worlds joystick comps mix homepage pointer | werelden joystick comps mengen homepage muis',
};


export const wiresOf = (text) => text.split(' ').map((w) => { const [a, b] = w.split('>'), cut = (s) => [s.slice(0, s.indexOf('.')), s.slice(s.indexOf('.') + 1)], [, end, range] = /^([^[]*)(\[.*\])?$/.exec(b); return { from: cut(a), to: cut(end), ...(range ? { range: JSON.parse(range) } : null) }; });
export const recipes = (library) => RECIPES.map(([title, words, why, nodes, wires]) => ({
  id: 'recipe/' + title, words, chain: freshen({ title, why, nodes: { ...Object.fromEntries(Object.entries(nodes).map(([id, [type, params]]) => [id, { type, params: params || {} }])), o: { type: 'output', params: {} } }, wires: wiresOf(wires) }, library),
}));

// What there is to begin from, as entries of the catalogue: the recipes, and every example that is a graph by itself.
export const starts = (library, examples = {}) => [
  ...recipes(library).map((r) => startEntry({ id: r.id, kind: 'recipe', chain: r.chain, words: r.words })),
  ...Object.entries(examples).filter(([, e]) => !e.page && Object.keys(e.graph.nodes).length > 1).map(([k, e]) => startEntry({ id: 'example/' + k, kind: 'example', words: WORDS[k] || '', format: e.format, comps: !!e.comps,
    chain: { title: e.title, why: `An example: ${Object.keys(e.graph.nodes).length - 1} nodes.`, nodes: e.graph.nodes, wires: e.graph.wires } })),
];

// saved: My nodes, [{ title, help, graph, ... }]: what you kept is found by its name and by the question it answered.
export function answers(question, { examples = {}, saved = [], library, selected = null, most = 6 }) {
  const asked = [...new Set(split(question))], words = asked.filter((w) => !STOP.has(w));
  if (!words.length) return [];
  const all = [
    ...saved.map((e) => ({ id: 'my:' + e.title, saved: e.title, chain: { title: e.title, why: 'You kept this one.' }, text: `${e.title} ${e.help || ''}`, own: 1 })),
    ...starts(library, examples).map((e) => ({ id: e.id, example: e.kind === 'example', chain: e.chain, text: `${e.title} ${e.also.join(' ')}`, own: e.kind === 'example' ? 0 : 0.5 })),
  ];
  for (const a of all) a.has = split(a.text).filter((w) => !STOP.has(w));
  // A rare word says more than one that is everywhere; a word nobody has counts against every answer alike.
  const found = words.map((w) => all.map((a) => Math.max(0, ...a.has.map((h) => alike(w, h)))));
  const weight = found.map((f) => Math.log(1 + all.length / (1 + f.filter(Boolean).length))), total = weight.reduce((a, x) => a + x, 0);
  return all.map((a, i) => {
    const score = found.reduce((sum, f, k) => sum + f[i] * weight[k], 0) / total, chain = a.saved ? a.chain : from(a.chain, a.example ? null : selected);
    return { id: a.id, saved: a.saved, example: a.example, chain, score: score + a.own * 0.02 + (score && chain !== a.chain && !a.saved ? 0.2 : 0) };
  }).filter((a) => a.score >= 0.36).sort((a, b) => b.score - a.score).slice(0, most);
}

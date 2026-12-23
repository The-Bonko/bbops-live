# bbops live

Living features at VFX quality (particles, smoke, waves of light) that run behind an ordinary web page.

The page stays the page. Its text is real HTML: sharp, selectable, responsive. You mark a few elements with a role (`obstacle`, `source`, `target`, `light`, `trigger`), add one script, and a simulation on the GPU flows around your headings, towards your button, lit by your product.

- Three features: `flow` (particles), `smoke` (a lit fluid), `spread` (waves that travel around obstacles).
- Follows the layout every frame: resize, scroll, a layout that jumps.
- Reacts to the visitor: cursor, scroll, clicks, and sound if you offer it.
- WebGPU, with a WebGL2 fallback that runs the same kernels and gives the same image. Without either, the page simply works without it.
- No dependencies, no build step. About 100 kB of plain ES modules.

## Add it to a page

**1. Get the files.** Copy this folder (the one with `package.json`) into your project, for example as `bbops-live/`. It is not on npm yet. In a bundler project you can also import from the folder: `import { mount } from './bbops-live/src/index.js'`. The import path is an ordinary module path: relative to the file that imports it, or absolute from the root of your server (`/bbops-live/src/index.js`).

**2. Give elements a role.**

```html
<nav data-live="source">…</nav>
<h1 data-live="obstacle">Light that flows around your words</h1>
<a class="cta" data-live="target">See the lamp</a>
<figure data-live="obstacle light">…</figure>
<button data-live="trigger">Send a pulse</button>
```

**3. Start it.** Either from the HTML:

```html
<html data-live-feature="flow">
…
<script type="module" src="bbops-live/src/auto.js"></script>
```

or from JavaScript:

```html
<script type="module">
  import { mount } from './bbops-live/src/index.js';
  const live = await mount({ feature: 'smoke' });
</script>
```

or from a preset file that [the studio](#the-studio) saved, so the look can change without touching the code again:

```html
<html data-live-src="hero.live.json">
…
<script type="module" src="bbops-live/src/auto.js"></script>
```

That is all. A complete small page is in [`demo/minimal.html`](demo/minimal.html).

### Three things the page must get right

1. **Serve it over http(s).** ES modules do not load from `file://`, and WebGPU needs a secure context (`https://` or `localhost`).
2. **Put the page background on `<html>`, not on `<body>`.** The canvas sits behind the content (`z-index: -1`) and shows through everything that has no background of its own. If both `<html>` and `<body>` have a background colour, `<body>` covers it; the console then warns. A section with its own solid background also hides the feature there, which is usually what you want. To draw over the content instead, use `layer: 'front'`.
3. **Mark at least a `source`** (or a `trigger`) so there is something to see. See [what each feature does with each role](ROLES.md).

Dark and light pages both work. On a dark page a feature draws as light; on a light page as ink. It decides that from the background colour of the page (`tone` overrides it).

### In a part of the page

`mount({ into: '#stage', … })` runs in one element instead of behind the whole page. The size of that element is the canvas: it scrolls along, and when the element changes size everything in it sets itself out again. Scrolled out of view it stands still, films and sound included, and it goes on where it was when it comes back. Give the element a height of its own. One mount runs at a time. An example is [`demo/part.html`](demo/part.html).

### The same look at every size

A graph is made on a canvas of some size. Give that size, and it looks the same on a phone, a laptop and a wall:

```js
const live = await mount({ src: 'hero.live.json', format: '1920x1080' });
```

The canvas then always is 1080 pixels high in its own pixels, and the page shows it larger or smaller: a blur, a noise and the whirls of smoke keep their size beside the shapes. The width follows the shape of the page. The picture is still drawn in the pixels of the screen, so it stays sharp. A file that was saved in the studio with a format (16:9, 9:16, …) carries it by itself. With `format: 'fit'`, or without any format, lengths are CSS pixels, so the same graph looks different on another size.

It costs the work of the format: a small element with a large format is as heavy as the large canvas. For a small part of a page choose a small format.

## Roles

The full agreement between page and feature is in [ROLES.md](ROLES.md). In short:

| Attribute | Values | Meaning |
|---|---|---|
| `data-live` | `source` `obstacle` `target` `light` `trigger` (several allowed) | what the element is |
| `data-live-shape` | `auto` `box` `text` | obstacle as a box or as its letters; `auto` picks letters for large text |
| `data-live-on` | `click` `hover` `visible` | what fires a trigger |
| `data-live-audio` | (no value) | on `<audio>`/`<video>`: follow its sound. On a button: toggle the microphone |

| | `flow` | `smoke` | `spread` |
|---|---|---|---|
| `source` | particles are born here | blows smoke | a wave leaves every few seconds |
| `obstacle` | they flow around it | a wall | the wave goes around |
| `target` | they flow to it | draws the smoke in | gets the event `bbops-live:arrive` |
| `light` | lights them | lights the smoke | waves are brighter near it |
| `trigger` | a ring pushes them outward | a puff | a wave leaves from here |

## Options

```js
const live = await mount({
  feature: 'flow',      // 'flow' | 'smoke' | 'spread'
  quality: 'auto',      // 'auto' | 'low' | 'high' | 'ultra'
  params: { speed: 200, glow: '#66ffcc' },
  into: undefined,      // an element or a selector: run in that part of the page instead of behind all of it
  format: undefined,    // '1920x1080': the canvas it was made on, for the same look at every size; 'x1080': that height, any width; 'fit': CSS pixels
  layer: 'behind',      // 'behind' | 'front'
  tone: 'auto',         // 'auto' | 'dark' | 'light'
  backend: 'auto',      // 'auto' | 'webgpu' | 'webgl2' | 'none'
  still: false,         // true: one still image, no motion
  urlParams: false,     // true: let the page URL override (?q=low, ?backend=webgl2, ?still=1, ?speed=200)
  models: 'models/',    // a folder with your own copies of the model files (only for a graph with a Live Depth or a tracker)
  src: 'hero.live.json', // a preset file; its feature, quality and params win over the ones above
  head: false,          // true: the graph is the whole page, and its Page node sets the title and the meta tags of the document
});
```

With `auto.js` the same options are attributes on `<html>`: `data-live-feature`, `data-live-quality`, `data-live-into`, `data-live-layer`, `data-live-tone`, `data-live-params="speed: 200; glow: #66ffcc"` and `data-live-src="hero.live.json"`.

A preset file is plain JSON with the same names. It holds only the values that differ from the defaults:

```json
{
  "bbopsLive": "0.1",
  "feature": "smoke",
  "quality": "auto",
  "params": { "rise": -100, "color": "#88aaff" }
}
```

The address in `src` is relative to the page. If the file cannot be loaded, the console warns and the page starts with the options it gave itself.

**Quality** is one parameter, not a separate version. `low` is for phones, `high` for a desktop browser, `ultra` for a strong desktop and for offline rendering. `auto` picks `low` on touch devices and `high` elsewhere.

| | `low` | `high` | `ultra` |
|---|---|---|---|
| `flow` particles | 40 000 | 160 000 | 640 000 |
| grid cell (`flow`, `spread`) | 4 px | 3 px | 2 px |
| grid cell (`smoke`) | 6 px | 4 px | 2 px |
| image scale | 0.5 | 0.75 | 1 |

### Parameters

Lengths are CSS pixels (of the canvas with its `format`, when it has one), speeds pixels per second, times seconds. Colours are `#rrggbb` or `[r, g, b]` from 0 to 1. These are the ones you will reach for; every number in the `look` object at the top of a feature file can be set the same way. A name a feature does not know is skipped with a warning in the console, never an error. Some names exist in more than one feature (`speed`, `turb`, `life`, `color`, `glow`) with a different default in each.

**`flow`**

| Name | Default | |
|---|---|---|
| `speed` | 150 | how fast particles travel |
| `turb` | 90 | how much they wander |
| `life` | 9 | seconds a particle lives |
| `intensity` | 0.55 | brightness |
| `press` | 160 | how hard particles push each other apart: higher is a wider stream |
| `cursorPx`, `cursorPush` | 110, 260 | reach and strength of the cursor |
| `color`, `colorFast`, `glow` | | slow particle, added at full speed, light of the lamp |

**`smoke`**

| Name | Default | |
|---|---|---|
| `emit` | 2.2 | how much smoke a source gives |
| `life` | 7 | seconds before smoke has faded |
| `rise` | 150 | how hard hot smoke rises; negative makes it sink like fog |
| `turb` | 260 | how much it curls |
| `blow`, `pull` | 1.2, 2.5 | how hard a source blows and a target draws |
| `opacity` | 1.1 | how thick it looks |
| `cursorDrag` | 0.6 | how much the cursor stirs |
| `color`, `colorHot`, `glow` | | smoke, fresh smoke, light of the lamp |

**`spread`**

| Name | Default | |
|---|---|---|
| `speed` | 190 | how fast a wave travels |
| `period` | 4.5 | seconds between waves from a source; 0 = only triggers |
| `reach` | 1100 | distance over which a wave fades |
| `rough`, `grainPx` | 0.55, 90 | how uneven the front is (0 = smooth), and the size of that unevenness |
| `slow` | 6 | how much slower a wave is inside an obstacle |
| `bands`, `bandMix` | 3, 0.85 | bands per second behind the front, and how strong they are |
| `gain` | 0.75 | brightness |
| `color`, `glow` | | trail, front |

## What `mount()` returns

```js
live.feature      // 'flow'
live.backend      // 'webgpu' | 'webgl2' | 'none'
live.opt          // the current value of every parameter, by name
live.defaults     // the value each parameter started from, before `params`
live.contract     // version of the roles contract, '0.1'
live.set({ speed: 220 })      // change parameters while it runs
live.setStill(true)           // freeze into a still image; false resumes
live.setPaused(true)          // stop the clock where it is; live.run(1) then steps on
live.input('scene', 2)        // a number for every Page In node with this name (a graph of nodes)
live.input('name', 'Ada')     // … or words, for every Text that says {name}
live.pulse(element)           // fire a trigger by hand (the element needs data-live="trigger")
live.audio.mic()              // start the microphone (call it from a click)
live.audio.element(audioEl)   // follow an <audio> or <video>
live.audio.stop()
live.audio.active, live.audio.error   // is it listening; why not, as a sentence
live.destroy()                // remove everything; mount() again to switch feature
live.st                       // numbers for a test panel: fps, grid size, particles in use …
```

**`mount()` does not fail when there is no GPU.** It resolves with `live.backend === 'none'`, and every method above still exists and does nothing, so the page needs no check before it calls `live.set()`. It only throws for a feature name that does not exist. You can call `live.set()` as soon as `mount()` has resolved. The event `bbops-live:ready` on `document` (with `event.detail` the same object) fires at that same moment; use it when the code that listens did not call `mount()` itself, for example with `auto.js`.

**Switching feature:** call `mount()` again. It removes the running feature first, so you do not call `destroy()` yourself. The old object is dead afterwards: keep the new one. Parameters do not carry over; the new feature starts from its own defaults plus the `params` you pass.

The page can react to the feature. `<html>` gets the class `live-on`, `live-none` (no GPU path: style a fallback), `live-still` or `live-audio`. With `spread`, a target gets the event `bbops-live:arrive` and briefly the class `live-arrived` when a wave reaches it:

```css
.cta.live-arrived { box-shadow: 0 0 60px 10px rgba(255, 180, 92, 0.5); }
```

```js
document.addEventListener('bbops-live:arrive', (e) => {
  console.log(e.target, e.detail.from);   // the target element; 'source' or 'trigger'
});
```

The event bubbles, so one listener on `document` is enough. Only `spread` sends it: `flow` and `smoke` send no events for targets. A wave needs time to get there (distance divided by `speed`), so the first one can take several seconds.

## The studio

The studio is where you build: an empty canvas, a library of nodes on the left, the graph under the canvas, the selected node on the right and the clock at the bottom.

```
python serve.py
```

Then open `http://localhost:8000/studio/`. It starts on an empty canvas with a small example: a shape, noise and a line of text.

- **The canvas.** Pick a format at the top (Fit, 16:9, 9:16, 1:1, Phone); a fixed format is scaled down to fit, so proportions are the real ones. Fit is as large as there is room and always 1080 pixels high in its own pixels, so new work looks the same on every screen. A project made before that keeps "Fit, screen pixels", which stands beside it in the list. **Fullscreen** shows only the canvas (Esc comes back). What you make on the canvas is kept in the browser, so it is still there after a reload.
- **The library** (Shift+Tab, or Library at the top) is a panel that stays open. It starts with what fits after the selected node (a click adds it wired to that node), your favourites, what you used last, and the topics. Inside a topic every node has its presets and kinds under it as small pictures; **Everything** lists all nodes by shelf. The crumbs under the search (Start › Noise › blur) jump back to any step, and the topic itself opens the list of topics to go sideways. Esc goes back one step. The search also looks in the sliders and the descriptions. Click one to add it, or drag it into the graph; dropped on a wire it goes in between. Tab gives the short list at the cursor.
- **Ask**: type a sentence in that search, such as "letters that fall apart" or "colours that flow", and you get small chains of nodes, each with a moving picture. Enter shows where the first one goes, Enter again places it; one undo takes it away. With a node selected a chain can go on from it. Keep puts a chain in My nodes, as one node. Ctrl+Enter asks when the search also finds nodes. The answers come from recipes and the examples, on your own computer.
- **Ask Claude** is there when the studio runs from `serve.py` on your own computer. It sends your sentence, the list of nodes and the selected node with its sliders to Claude, only when you click it, and it costs a few cents each time. Set it up once with `pip install anthropic` and `ant auth login` (a Claude Console account; or set `ANTHROPIC_API_KEY`), then start `serve.py` again.
- **Inspect** is the second view of that panel: the numbers that come out of the selected wire or node. The pin on a card keeps that output there while you select something else, so you can compare a few. With the panel closed or on the library, a click on a wire opens the same card over the graph, and its pin puts it in the panel.
- **The panel on the right** shows one thing: the selected node, or the project (quality, save, open) when nothing is selected.
- **Style** at the top holds the colours, the kinds of type and the space of the project, each with a name. A colour field shows ◇ to follow such a name, a Text picks its kind of type above its font, and the Layout takes its space from it. Change the name and everything that follows it changes, in every comp. What you change by hand on a node lets go, only that field, with a dot and ↺ to follow again. In the file it is `"style": { "colours": { "accent": "#ddff75" }, "type": {…}, "sizes": {…} }` beside the graph or the comps, and on a node `"style": { "colour": "accent" }` or `{ "type": "title", "own": ["size"] }`. **Boxes** (fill, line, corners) are for the node **Box** and the ground of a Menu, **Movement** holds times by name. A **mode**, such as day, holds only what differs from the base; click it to see the project in it and to change it. The node **Style Mode** goes to a mode while the picture runs: with keys on `amount`, or with `chosen` of a Menu wired into it. Save and Load keep the style as a file in the Design Tokens format. A page can begin in a mode with `mount({ style, mode: 'day' })`, and has the same values in its CSS, as `--live-accent` or `--live-card-corners`.
- **Layout** divides the canvas into masks, and you arrange them on the canvas itself. Pull a border, drag a mask beside another one, or click it for its name, a split, a smaller size or a detail that stays in its corner. Drag a node onto a mask from its badge or from the panel of the Layout. Choose a tall format and what you move there counts for tall screens alone. A mask that is there more than once holds copies of one design: **Vary** in the panel of that node (under Copies) gives each its own size, colour or seed by a rule. Under Motion the masks push each other aside and flow through the picture, and always share the space. **Seed** under the picture draws everything that is left to chance again.
- **Menu** (group Input) is a list of choices with real links under it, for a website or a kiosk. In its panel every choice is a block: drag it, add one with `+`, and say where it goes: a scene (wire `scene` into the `pick` of a Scenes), a link or nothing. Every choice is a point as well, with the numbers `hover`, `open` and `on`, so the nodes for points can draw any menu you like; points in `places` say where the choices stand. With `show` at 0 only your own drawing is left, and the links and the keyboard still work.
- **The clock.** Pause really stops time: nothing is computed ahead, and you can still change parameters and see the result. Step goes 1/60 s further, Restart starts again from 0. Space toggles Pause. Keyframes are not there yet.
- **Save** (Ctrl+S) writes a `*.live.json` file. In Chrome and Edge it writes straight to that file; other browsers download it. **Open**, or dropping the file anywhere on the studio, loads it again.
- **Show it without the studio:** `studio/stage.html?src=my.live.json` is the canvas on its own, for a screen. Or use the file on a page of yours with `data-live-src` or `mount({ src })`.

### A page of your own

A page is optional. Click the name at the top left for the start screen and type the address of your page (it can run on any local server, for example `localhost:3000`). The same graph then runs on that page, and the Page shelf of the library (Page Role) ties it to the roles in the page's code. The three built-in features with all their parameters are there as well.

- **It needs nothing extra in the page.** The runtime in the page answers the studio. The part that does so (`src/studio.js`) is only downloaded when a studio asks, so a visitor never gets it.
- **It only answers a studio you trust.** By default that is a studio on this computer (`localhost`) or on the page's own address. Allow another one with `<html data-live-studio="https://studio.example">`; `"off"` allows none.
- **It does not edit your page.** Text, layout, styles and roles belong to the code of the page. The studio lists the roles it finds, outlines an element when you point at it, and can fire a trigger.
- **A preset remembers its page** (the studio writes the address into the file as `"page"`; the runtime ignores it), so dropping the file on the start screen brings the page along.

### Nodes

A graph reads from left to right. On a page of your own, press the "nodes" button under Project to open it.

| | |
|---|---|
| drag the background, or the middle button | move the view |
| wheel | zoom at the cursor |
| Tab, double click or right click | add a node (type to search, also for a kind: "ridged", "manhattan") |
| Shift+Tab | open or close the library, the same list as a panel that stays open |
| Shift+P, or the pin in the head of the parameters | keep the parameters of this node open while you select or add others; drag a wire onto a slider in it |
| drag from a port to a port | wire; drop it on nothing to add a node there |
| drag a wire off an input | unplug it |
| Shift+Y | swap two wires of the selected node (a and b) |
| click, Shift+click, Shift+drag | select |
| Delete | remove what is selected |
| Ctrl+Z, Ctrl+Y | undo, redo |
| Ctrl+D, Ctrl+C, Ctrl+V | duplicate, copy, paste |
| V, the dot on a node, or double click | view that node on the page instead of the Output |
| F | fit the graph in view |

Every wire has a **type**, and shows it in its colour:

| Type | What it carries | Wire |
|---|---|---|
| mono | one number at every place: a mask, a distance | light grey |
| vector | two numbers at every place: a flow, a direction | blue |
| color | a picture: colour times coverage, and the coverage. Always four channels | pink |
| cells | what a pattern knows of its cells: number, middle, size and edge, on one wire. Only into an input that asks for cells | green, dashed |
| curves | lines and bends with their fill and stroke. Only into an input that asks for curves; a Rasterize makes a picture of them | orange |
| value | one number for the whole canvas: time, a level of the sound | thin, green |

Between mono, vector and color everything fits, always with the same conversion: a picture becomes its brightness, a direction its x, a number becomes (x, x) or white with that coverage. A wire that is converted on its way into an input carries a small mark; click the mark to make it a Convert node, where you can choose something else (one channel, the length of a direction). A node that takes any type (Math, Blend, Blur) gives back what it was given.

The first input of a node is its `source`. Every Adjust and Filter node also has a `mask` as its last input: where the mask is 0 the source stays as it was. Blur has a `drive` in front of it, which steers its radius per place.

Lengths are CSS pixels, times seconds; places and sizes of shapes and text are parts of the canvas, so a design keeps its proportions on every screen.

| Shelf | Nodes |
|---|---|
| Generate | Shape (circle, box, ring, line, polygon, star, cross, gear), Text, Image, Film In (a film file, exact to the picture in a render), Camera In (the webcam, live), Gradient, Noise (value, perlin, simplex or worley underneath; types smooth, ridged, billow; a seed; speed, drift and a seamless loop under Motion; stretch, angle and offset; per layer a step sideways, a turn, a stretch and `terrain`; a warp that folds again; contrast, balance, low and high; and a `time` input), Value, Colour, Time, Oscillator (sine, triangle, square, saw, ramp, bounce, ease), Wander, Envelope (the seconds since an event, shaped into a pulse), Position, Checkerboard, Line Pattern (stripes, waves, a weave, Truchet and a maze; a picture can make the lines thicker and thinner), Tile Pattern (nine layouts: brick, grid, herringbone, basket, windmill, hopscotch, hexagon, triangle and `split`, a recursive grid that is cut finer where its `density` input is bright; round corners. Next to the mask it gives per tile an `id`, its `centre` and its `size`, and per place the `distance` to the edge and the `place` inside the tile), Cellular Noise (Voronoi: F1, F2 and F2 - F1; euclidean, manhattan or chebyshev; a seed, and points that move in a loop; also the `distance` to the border and the `centre` of the cell), Cracks (craquelure, fracture or the impact on glass, growing from a place with `progress`; every piece has a number, a middle and a distance). All four patterns give `cells` as well: all of that on one wire. Cell Stagger (every cell its own moment, from 0 to 1, as a Stagger does for points; or the brightness a picture has in its middle) |
| Adjust | Math, Levels, Remap, Clamp, Function, Contrast, Compare, Quantize, HSV Adjust (with a `drive` input: the hue shift per place), Colour ramp (up to 8 stops, each with its own way to the next), Falloff, SDF Adjust, Light, Invert |
| Filter | Transform, Cell Transform (a picture on the cells of a pattern: every cell moves, turns, shrinks, fades or tips over like a card with a thickness and a back), Warp, Slope, Blur, Distance, Mono to SDF, Edge Detect, Sharpen, Dilate Erode, Mirror, Crop, Polar, ASCII (a picture as letters, from a small font in the kernel), Halftone (dots of one, three or four inks), Time Field (every place shows its own moment, from a ring of small pictures), Contour Lines (the lines of a map, as a mask with `level` and `distance`), Surface Smooth (melts the depth of a Render Points into one skin, with its normal and its colour), Live Depth (an AI model sees what is near and far in any picture, film or webcam), Depth to Normal, Depth of Field |
| Combine | Mix, Blend, SDF Blend, Depth Composite (two pictures with a depth: the nearest wins) |
| Light | Fog (air you can see, behind a Shade: `depth` fades what is far, `lit air` shows the light of the lamps in the air, with beams past the shapes in `world` and a glow around a lamp; what the Shade in front of it mirrors fades into the same air), Light (a lamp in space, with a `z`, or a sun; a picture in `gobo` is a stencil in front of it, for a Shade and a Fog: a projector), Light Cast (with `tone` and `exposure`, as Shade, Volume Render and Fluid Surface have them: the same lamp looks the same in all four), Light Spread, Glow, Shade (lights whatever has a depth and a normal, such as the points of a Render Points: diffuse, gloss, fresnel, and a picture seen through it, which takes on more of the colour where the `thickness` is larger. Up to four surfaces on wires of the type `surface`, from a Render Points, a Fluid Surface or a Surface, are lit together: the nearest covers, and you see one through another, blurred where it is thick when it has `haze`. With a volume in `world` it sends rays to it: soft shadows, a mirror, sharp or `matte`, light that shapes throw on each other (`bounce`), and real bending through clear surfaces. With `tone` it adds lamps up as real light and brings the sum back to the screen past a curve of film; a Shade made in the studio starts with that. `metal` makes it gold, copper or steel: a mirror in the colour of the surface), Surface (gives a surface a look of its own, or makes one out of a picture with a depth), Map (lays a texture on a surface, from three sides or one, so it stays where it is when the camera moves: for `roughMap`, `clearMap`, `reliefMap` (a height that bends the light on top of the shape, `relief` pixels high) and colours. With `attach` object it moves and turns with a Shape 3D, with world it stays put in the world), Surface Masks (the edges, the hollows and the top of a volume, as masks for wear, dirt and dust) |
| Curves | SVG In (a file with its own fills and lines), Lottie In (an animation from After Effects, Figma or LottieFiles; it plays, or a slider goes through it), Curve Style, Curve Transform, Curve Duplicate (grid, ring, line, along a curve; the copies change one after the other), Curve Trim, Curve Resample, Curve Morph, Curve Deform (noise, wave, twist, bulge), Curve Hit (feels the pointer on the lines themselves: hover, click, which one), Rasterize (to a picture, a mask or a distance), Curves to Points. A Curve Duplicate also puts a copy on every point (of a Table, a Layout, a Point Pattern), as long as its number or as large as its "width" and "height"; a Curve Trim cuts a path in a piece for every point. An Output that shows only a Rasterize can be rendered to an SVG file. A Shape gives its `curves` too |
| Volume | Shape 3D (a sphere, box, capsule, torus, cylinder or cup), Extrude (letters with a thickness, with a place, a turn and a scale of their own), Volume Combine, Volume Displace (a noise in space, or a picture or pattern in `height`, that pushes the surface in and out: the outline, shadows and mirrors go along), Volume Damage (breaks pieces out of the edges, with a colour for the broken faces), Volume Deform (twists and bends a solid: letters round a ring, a bar that is wrung), Volume Slice, Points to Volume (a solid shape, or with `as: density` how many points are where), Volume Surface (depth and normal for a Shade), Cloud (fills a volume with smoke that stands still), Smoke 3D (smoke that moves: a fluid in a box of cells, that flows around the solid shapes in its input `world`), Volume Render (smoke with light in it). A volume is a shape in space, or the density of smoke; Point Collide takes one too |
| Points | Point Pattern (flat, or a shape in space), Fluid 3D (water made of points: give it points, and they fall, splash around the solid shapes in its input `world` and come to rest), Scatter, Cells to Points (a point per cell of a pattern, as large as the cell, with its `id`), Render Cells (the piece of a picture that belongs to each cell, drawn on its point as a card with a thickness), Points on Edge, Route (the shortest way from every start point over a Distance, as a row of points with `id`, `u` and `cost`; grows with `progress`), Depth to Points (a picture with a depth as points in space), Render Lines (points as lines that run through them: a line per route or path, with a width at the start and the end, and dashes or pulses that run along it. On `blend` depth the nearest line covers; `strands` draws up to 32 lines beside each one; its `surface` goes into a Shade, which lights the lines as threads and, with `pointShadows`, lets them throw shadow on each other), Strands (grows a line out of every point, along its normal, through a noise, with stiffness and droop; no memory), Hold Together (inside a Points block: keeps the points of a strand at their distance, with a fixed root, stiffness and a shape they stay out of, so it swings), Point Trail (the way every point has come in the last seconds, as a line), Hair and Hanging Letters (recipes made of these, with presets), Point Effector (reads pictures at each point; pushes along depth, the normal, the velocity, away from a place, or a direction), Point Normal, Point Attribute (a number with a name on every point), Point Code (your own lines for every point), Point Noise (a noise in space read at x, y and z of every point: soft, curl, turbulent, vortex or warped curl; moves points, or writes a size, a colour or a named number, or by chance for every point), Point Smooth (averages over the rows next to a point), Point Style (size, colour, turn and depth from a number of the point itself: `a` to `d` or a name, its row, a chance, its age), Camera (orbit, or a free camera you sit in), Screen to 3D (the `pos` of a Pointer or a Hand Tracker as a place in space, seen through a Camera: on a plane that faces it, on a floor, or on what is there), Stagger (a time of its own for every point), Render Type (the letters of a Text on their points), Render Points (dots, streaks along the speed of a point, or a picture stamped at every point), Fluid Surface (points as one liquid skin: paint, or water you look through; opens with I), Points to Field (density, velocity and spread as pictures); Points Begin and Points End (a block where points remember: born all at once or at a rate per second, where a mask says so, with the colour of a picture, leaving along a direction or their normal; with Point Force (a steady push, a picture, a pull to a place, with a depth once `pz` is set, and the same noises in space as a force), Point Flow, Point Collide, Point Target (home, the same point of another set, or one place; as a spring, a steer or a force) and Point Kill (on a mask, speed, outside the canvas, by chance or age) in between, each with a mask and a weight): points are a second kind of thing on a wire, next to pictures. Each has a place (x, y, z), a size and a colour |
| Simulate | Block Begin and Block End: memory you build yourself. Trail, Smoke (a source, walls, and six sliders; opens with Enter or I to the small nodes inside it), Pressure (makes a flow a fluid that goes around walls: smoke, ink), Wave (its `mode` is "calculate", worked out from the distance and the clock, or "simulate", a surface like water that goes on from the frame before and bounces). (Distance has memory too, unless its `method` is "fast": then the whole field is solved afresh every picture, at any angle or in 8 or 4 directions). Follow: a number that follows another with a delay or a spring. Time Filter: the same for a picture, with a rise and a fall time and a hold mask. Toggle, Counter and Hold: a click, a key or a Button becomes behaviour (flip, count, keep a number). Wave opens: Enter or I shows the small nodes inside it |
| Input | Point Tracker (points that stick to details of a film or a camera), Blob Tracker (a box and a number for whatever is bright, dark, of a colour or moving), Hand Tracker and Face Tracker (an AI model finds hands or faces in the webcam or any picture, and gives their landmarks as points), Sound, Pointer (x, y, down, speed, the seconds since a click, and a soft dot), Key (held, and the seconds since a press), Scroll (page, wheel, speed), Button (an area of the canvas that feels the pointer, with a glide and a spring, or `plain`), Point Buttons (a button at every point of a pattern: one node for three buttons or thirty) |
| Page | Page Role: the elements of a page with a role (obstacle, source, target, trigger). Event Out: tells the page that something happened. Page In: a number that the page gives |
| Utility | Kernel, Convert, Channel Split, Channel Join, Premultiply, Null, Switch, Scenes (one picture out of up to eight, with a transition; what is not in view is not worked out), Cache (a picture or a volume), Subnet (a graph inside a node: Ctrl+G folds a selection into one), Output |

The **Text** node is real text: an element of the page, drawn by the browser, so it is sharp at every size, can be selected and is read by a screen reader. Its output is the shape of its letters, as a mask to build on (a glow, a flow around the letters, a wipe). The text itself always lies on top of the picture; set `show` to 0 to keep only its shape, at the resolution of the grid. A graph can hold three Text nodes for now (more when they only give points).

Its second output, `points`, gives one point in the middle of every visible letter, in reading order (`per`: letter, word or line). Every node for points works on them. Beside each point stand `word`, `line`, `place` (0 to 1 along its line) and `advance` (its width in pixels); a Point Style or an Adjust node reads them by name. In a block, set `number` of the Points Begin to `as source`: it then holds one point per letter, and follows the text while it runs.

**Render Type** puts the letters of a Text on their points again: wire `points` of the Text in, with any nodes for points in between, and each letter takes the place, the size, the turn and the colour of its point. Points that come from somewhere else carry the letters of the Text wired into `type`. The letters lie on the picture as real text as long as they reach the Output in place; behind a node that smears or moves the picture, and above 1000 letters (300 on a phone), they are part of the picture. `letters` overrules that. While real letters show, the picture waits one frame for their places, so both always show the same step.

**Stagger** gives every point a moment of its own: one after another they go from 0 to 1 (`order`: forward, backward, centre, edges, random, from a place or a picture; `together`: per word or line). It only writes that number, as `t`; a Point Style that reads `t` by name makes a place, a size, a turn, a colour or an opacity of it. `length` is the time all points take together, whatever their number. Wire the seconds since a click into `time` to play it on a click. With `gives: seconds` the points go into the time of a Keys, an Oscillator or an Envelope, which then runs for every point in its own time.

**Any screen, any font.** With `fit` a Text finds its own size: `width` makes its longest line as wide as `width` says, `box` makes it as large as fits in `width` by `height`. It does so again for every format, font and text. Under `file` a Text takes a font of your own (WOFF2, WOFF, TTF or OTF, up to 4 MB from the studio), which travels inside the project; `weight` and `stretch` follow a variable font. Point Style, Point Noise and the Effector can count in `own size` instead of pixels: 100 is once the size of the point, for a letter the size of its font, so a movement keeps its proportion on every screen.

**Arrangements as states.** A Point Arrange puts the points in steps from the first to the last, scatters them by chance, and makes them larger, turned or coloured. Keep every arrangement with "+ State". With `stateby: name` each point reads its own place along the states from a number it carries, so they leave one after another. A Stagger with `then: go on` writes that number: after the rest everyone goes again and it counts on, from the first state to the second, the third, and back to the first. So one Stagger and one Point Arrange do it all, for any text (the studio example "Kinetic type: three arrangements of one text, without keys"). Click a state to stand still there and change it; "Let it move again" lets it go. `stateby` is there on every node that only changes the points that come in, such as a Point Style. Of a Point Noise only the strength can differ per point, not the sliders of the noise itself.

**Point Blend** goes from one set of points to another, point 1 to point 1: their place, size, colour and turn. `amount` says how far for all of them, or with `by: name` a number of each point, such as the `t` of a Stagger. `path: arc` lets them go there in a bend, and a mask says where it counts. Use it when the two sets come from different nodes. For arrangements of the same points, the states of a Point Arrange are simpler.

**Rows.** A lot goes by the row of a point: who starts first in a Stagger, who goes where in a Point Blend, who lies on top. A Point Sort puts the points in another order (from the middle, by chance, left to right, by a number) and leaves them where they are. A Point Match gives the points of one thing in the rows of another: by row, the same letter, the nearest free place, or the same number. Letters keep their shape, word and line.

**Along a curve.** A Follow Curve takes every point along a path of its own: the first point along the first path, by the clock, by a slider or by a number of the point. It can turn them along, and it writes how far each is ("walk"). Ways that bring a time for each corner keep to it.

**Ways over a grid.** A Grid Route gives every point a way from its start to its target without touching another. The ways are curves with their own times: a Follow Curve takes the points along them, a Rasterize draws them. It needs points that are known before the picture (a Text, a Point Pattern, a Curves to Points, also behind a Point Sort or a Point Match).

**Letters that walk.** A Letter Walk takes the letters of one Text to the places of another, over a grid and without touching; with "letters" they become that other text on their way. It is a recipe: a Grid Route, a Follow Curve and a Point Blend, which you find by diving in. A Letter Swap behind it lets a letter show another one for a moment. (An older graph may hold a Point Walk, which did this in one node; it still runs.)

**Live Depth** sees depth in a flat picture: an Image, a Film In, a Camera In or anything else. An AI model does that (Depth Anything V2 Small, Apache 2.0, run by ONNX Runtime Web, MIT), on the video card of the visitor; no picture leaves the computer. `out` is a *nearness*: 1 is the nearest place and 0 the furthest. It knows proportions, not real distances.

- The model is not in this repository and never downloaded by itself. In the studio you press Download in the panel of the node (75 MB, or 46 MB with `weights: light`), once; every file is checked against a fixed fingerprint and then stays in the browser. For a page of your own, put the files next to it and mount with `models: 'models/'`. Their names, versions and addresses are in `src/core/models.js`. Without the files the depth is empty and `live.problems()` says why.
- It needs WebGPU with `shader-f16`. On WebGL2 the depth stays empty, with a message. The three nodes below work everywhere.
- Live it runs beside the picture at its own pace, up to `rate` times a second, and the newest depth counts. With `sync` the output `picture` is the picture that belongs to that depth. In `step()` and in a render every step waits for its own depth, so a render is the same every time on the same computer.
- The depths of a film are kept in the browser, so every picture of it goes through the model once: the second time round, scrubbing, the moments of motion blur and the next render take them from there. It works when films (with keys, and with nodes in between that stand still) are all that moves in the picture, and not behind a camera, a simulation or a Trail. A depth is found by the picture itself, so a moved slider never shows an old one. It holds 1 GB (about 3400 pictures at the normal size); the film that was not used for the longest time goes first. A picture of another size, such as a render at 2x, has depths of its own.
- `live.models()` says how it goes: `[{ node, state, size, ms, perSecond, missing, made, reused, kept }]`. `await live.saved()` waits until every new depth is stored.

**Paint.** A **Brush** draws the way of points, or of the mouse, as strokes with hairs. A **Wet Paint** remembers them: the paint creeps to a border, mixes as pigment (blue and yellow give green) and dries with a darker edge; wet paint goes along with the "push" of a Brush or any "flow", dry paint stays. Its "height" and "wet" go into the "height" and "gloss" of a Light Cast. For a loop of your own, send "loop" through a Transform back into "paint". **Growth** grows coral, moss, frost or veins out of what you wire into it. **Living Paint** is all of these in one node.

**Shape Cloner** puts one shape on many points and lets a wave run through them; wire a Falloff into `falloff` and the copies near it change as well. What it is made of works by itself too. A **Point Value** gives a number of the point a picture is drawn at: put it in the picture that goes into the `stamp` of a Render Points and wire it into a slider of a Shape, or into the `pick` of a Switch, and every copy is another shape. A **Falloff** has a shape of its own that you drag on the canvas, and goes straight into the `drive` of a Point Style. With `maskat` on "its number" a Point Force or Point Target counts for each point as much as a number of that point says, such as the `t` of a Stagger, so points are let go and caught one after another.

**Point Tracker** and **Blob Tracker** hold on to things in a picture, without a model. Select a Point Tracker, press Place points and click on details in the picture; wire `pos` into a Shape or a Light, `points` into a Corner Pin, or `x`, `y`, `turn` and `scale` into a Transform (with `motion` on "hold still" the film stands still). A Blob Tracker gives every thing it finds a point with an `id`, `width`, `height` and `seen`; the recipe Tracked Labels draws boxes with words around them. For a film, Track in the panel goes through it once and keeps the track in the project; of a camera you record a take. **Optical Flow** gives the direction and speed at every place, and a mask of what moves. **Corner Pin** puts a picture on four points, or straightens what lies between them.

**Hand Tracker** and **Face Tracker** find hands and faces in any picture, such as a Camera In, and give their landmarks as points: 21 per hand, 478 per face. Wire `points` into Render Lines for the bones or the contours, into Render Points for dots, or into any other node for points. The models are MediaPipe's (Apache 2.0), and they run on this computer; no picture leaves it.

- A hand: `pos` is the place between thumb and index finger and goes into a Shape, `down` is 1 while the two touch, `click` and `release` are the seconds since, as with a Pointer. Also `tip`, `open`, `fingers` and `seen`.
- A face: `pos` is the tip of the nose. `mouth`, `smile`, `blink` and `brows` go from 0 to 1, `turn`, `tilt` and `roll` are degrees (the nose to the right in the picture, the chin up, clockwise), and `expression` is any one of the 51 the model knows.
- `which` says which hand or face the numbers are about. By side 1 is the left hand and 2 the right one, in a mirrored picture as a Camera In gives it; `swap` is for one that is not mirrored. `smooth` takes the trembling out, `hold` bridges the moments in which the model loses sight.
- The model is downloaded after you press Download in the panel of the node (about 22 MB for hands, 18 MB for faces, of which 14 MB they share), or comes from the folder `models`, as with a Live Depth. It works on WebGPU and WebGL2.
- Live the points come a moment later than the picture. In `step()` and in a render every step waits for its own picture.

**Depth to Normal**, **Depth to Points** and **Depth of Field** work on that nearness, on the depth of a Render Points or a Fluid Surface, and on any grey picture as a height. Depth to Normal gives a normal and a depth for a Shade, so a photo gets new light. For a flat height, such as a Noise, there is **Height to Normal**. Depth to Points puts the picture in space as points. Depth of Field blurs what is out of focus; `focus` 0 is far and 1 is near.

**A weight and a width for every letter.** `vary` on a Render Type gives each letter a weight, a width or both, from a number of its point (`name`): 0 is the first of the two ends you choose, 1 the second. A Stagger, an Oscillator or a Point Attribute can write that number. The other letters of the line make room (`room`). It needs a font that has those weights and widths, such as a variable font in `file` of the Text. These letters are always drawn in the picture, never as HTML (the studio example "A weight for every letter").

The **Image** node shows a picture: type an address, or choose a file. A chosen file is made smaller when it is large (1600 pixels at most) and travels inside the preset, so the preset stays one file. The picture keeps its own sharpness, whatever the quality. A graph can hold one Image node for now; video is not there yet.

A chain of nodes without memory costs nothing by itself: it becomes one kernel. But a node that asks its input at many places (Slope, Warp, Distance) works the whole chain in front of it out every time. A **Cache** node keeps the result of what is before it in a grid of its own, at full, half or quarter resolution, so it is worked out once per cell. **Blur** does that by itself, and blurs in two directions on that grid: its cost does not grow with its radius. For a very wide blur set its grid to half or quarter.

The **Output** shows the picture as it comes in: colour, with its coverage. A **Light** node in front of it draws the picture as light on a dark page and as ink on a light one, with a `gain` for the brightness. A graph saved before this gets that Light node when it is opened, so it looks the same.

A **block** is the one place with memory that you build yourself. A Block Begin gives what its Block End held one step ago (on the very first step its `init` input), and whatever you wire between the two runs once per step of 1/60 s on that: feedback, a reaction, a simulation of your own. In the graph the Begin carries the id of its End (`block: 'n8'` on the node). The End says what the block holds (`type`: color, mono or vector) and how often it runs per step (`iterations`). Mounting a graph with `keep: true` over a running graph takes over what its blocks and solvers held, for every node that is still the same kind.

For a small blur over letters or thin lines set the grid of a Blur (or a Cache) to `fine`: twice as sharp as the canvas grid, four times the work.

A **Text** node is real text, and its letters lie on top of the picture while their shape reaches the picture in place. Behind a node that moves or smears it (a Blur, a Warp, a Trail) the letters are hidden and the picture shows what became of them; `letters` on the node overrules that. Hidden letters stay in the page for a screen reader.

The **Kernel** node holds your own lines of WGSL, like a wrangle. You get `a`, `b`, `c`, `d` (the inputs at this place), `p` (the place in grid cells), `px` (in CSS pixels), `t` (seconds), `k1` and `k2` (two sliders), and `A(q)` … `D(q)` to ask an input at another place. End with `return vec4f(…);`. The kernel dialect applies: every number with a point (`2.0`), every `let` and `var` with a type.

The **Point Code** node is the same for points: lines that run for every point. Change `q` (`q.pos` and `q.size` in cells, `q.col`, `q.turn`, `q.vel`); it goes on by itself. `@name` is a number of the point by its name: `@wave = 0.5 + 0.5 * sin(row * 6.28 + t);` writes one that a Point Style behind it reads (`by: name`), and `@hover` reads one that a Point Buttons wrote. You also get `i` (the row number), `row` (0 to 1), `n`, `t`, `dt`, `px` (its place in pixels), `k1`, `k2`, the pictures `a` and `b` at the point, `A(place)` and `B(place)` somewhere else, and `P(j)`, the point of row j as it came in. Divide pixels by `U.cell` to get cells.

**Is it a node?** A node belongs in the library when it is of use in at least two very different situations; every one of them says which (`uses` in `describe()`, written in `src/graph/uses.js`). An arrangement for one purpose is a Subnet with presets. Something you need once is a Kernel or a Point Code.

A number, a colour or anything of a Text node changes while the simulation runs. A wire, a new node, a choice or a line of code builds the kernels again and starts the simulation over. A wire may go back to an earlier node as long as the loop passes through a solver.

A graph is saved in the same `*.live.json` file and loaded the same way (`data-live-src`, `mount({ src })`, or `mount({ graph })` with the object itself). The page turns the graph into kernels when it loads; the code for that (`src/graph/`) is only downloaded by pages that use a graph. Nothing in the two backends knows about nodes: a graph becomes the same kind of description as the built-in features.

**Interaction** is numbers. Pointer, Key, Scroll, Sound and Button give *values*: wire one into any slider (the dot beside it). A click or a key press is a moment, so it is given as the *seconds since* it happened (`click`, `age`): it falls back to 0 on every new one. Toggle, Counter and Hold watch such an age (or a level, with mode `level`) and turn it into behaviour; a Follow after them turns a jump into a glide or a bounce. Event Out does the opposite: when its source fires, `document` gets the event `bbops-live:event` with `detail: { name, count }`. Page In is its counterpart: `live.input('scene', 2)`, or the event `bbops-live:input` on `document` with `detail: { name: 'scene', value: 2 }`, gives every Page In with that name the number 2 from the next step on. Wired into the `pick` of a Scenes it lets an HTML menu, the back button or a button of a kiosk choose the scene. In the studio switch on **Play** (M) so that the canvas gets the mouse and the keys; the keys the Key node knows are space, enter, the arrows, shift, W, A, S, D, and "any". Input is noted per frame, so a run that is stepped by hand sees it at the same step every time.

**Text from data.** A Text can have holes, and what fills them comes from a wire, a row, the page or a visitor.

| In the text | What stands there |
|---|---|
| `{a}`, `{b}`, `{c}`, `{d}` | the number on the wire into that input |
| `{price}`, `{label}` | a column of the Table in `data`, for the row this text belongs to |
| `{name}`, `{name=guest}` | what the page gave with `live.input('name', …)`; until then `guest` |
| `{a:1}`, `{a:0.00}`, `{a:000}` | one digit behind the point, two, three before it |
| `{a:mm:ss}`, `{a:HH:mm}` | seconds as a time |
| `{a: home \| smoke \| water}` | the word with that number, 0 is the first |

`update` says how often numbers that change are written again (10 times a second). A number the video card worked out arrives four steps later. With `rows: 'one'` the Text says the one row that `row` gives; wire a Counter in for the next one at every click. A Time gives `day` (the time of day) and `left` (seconds until `moment`). With a name in `field` visitors type in the Text itself; what they type goes to every `{name}`, and a Page In with that name gives its `length` and `age`.

A Table reads its rows from an `address` (CSV or JSON, `part` says which part of the JSON) and asks again after `every` seconds. The other site must let pages read it (CORS), and the address is visible to everyone who opens the page: never put a secret key in it. The rows typed in the Table stand there until the answer comes, and when none comes.

A Render Type puts texts on points that move: wire the points into `points` and a Text with `per: 'line'` into `type`. `pick` names a number of the point that chooses its text (below 0 is none), and `stand` says where it stands: on it, right, left, above or below, on the corner, or inside a box as wide as the point says.

**Buttons on points** is the way to make many of the same thing: a Point Pattern says where the buttons are, one Point Buttons feels the pointer on all of them, and one Shape (wired into its `area` and into the `stamp` of a Render Points) is the area and the picture of every button. A point carries two numbers of its own, `a` and `b`; Point Buttons writes hover into `a` and on into `b`, and a Point Style reads either one. `chosen` is the number of the button that was clicked last.

**What a point carries.** Besides place, speed, age, colour, size and turn, a point has a normal (the way it faces outwards: a Point Pattern in space and Points on Edge give one, a Point Normal makes one), a home (where it was made, or born in a block) and four numbers of its own. The node that writes such a number gives it a name (Point Buttons: `hover`, `on`, `press`; a Point Attribute: the name you type), and a Point Style reads it by that name. Outside a block this costs nothing. A block keeps the normal and home only when a node in it or after it reads them: one more pass per step for each.

**A wire that arrives later.** A wire into a slider can have a `delay` in seconds (0 to 10), beside its `range`: `{ from: ['n3', 'out'], to: ['n5', 'p:y'], range: [20, 80], delay: 0.12 }`. One Keys node on twelve sliders, each wire a little later, is one movement that goes through all twelve. What runs on the clock (Keys, Oscillator, Wander, Envelope, a Modulate on Time, an expression with `t`, and the sums behind them) is worked out again for a moment that lies so many steps back, so it needs no memory and scrubbing and rendering are exact. What nobody knows ahead (a click, the pointer, a hover, the sound, a Toggle or a Follow) is late as well: such a wire keeps what came in at every step of the last ten seconds in a small grid of its own (601 cells, the same on WebGPU and WebGL2) and gives what came in so many steps ago. A Keys or an Envelope that counts on a click reads the age of so many steps ago, so a second click starts the late animation again after its delay. Before anything is that old such a wire gives its first number, and it starts again when the graph does. A delay is rounded to steps of 1/60 s. `setTimeline({ late: { 'n5.p:y': 0.2 } })` gives a wire that has a delay another one, without new kernels.

**Conductor.** One place for the movement and the main sliders of a piece: `{ type: 'conductor', channels: [{ name: 'breathe', v: 0, min: 0, max: 1 }], params: { tempo: 120, bar: 4, breathe: 0.3 } }`. A channel is a slider of the node and an output with the same name, so it can be a knob, or have `keys`, a Drive (`drives`) or a wire into it. Wire it into as many sliders as you like, each wire with its own `range` and `delay`. A wire into `time` makes the keys of all channels count on that (a click plays them). It costs nothing: every channel becomes a Value when the graph is folded flat. `addChannel`, `setChannel`, `moveChannel`, `sendToConductor` and `openConductor` in `edit.js` make the same edits as the studio.

**Beats.** A Drive or Modulate on the clock with `tempo: 'beats'` takes `beats` for one round, instead of `every` seconds. The tempo is that of the first Conductor on its level of the graph, else of the level around it, else 120. A Drive on a channel takes the tempo of its own Conductor.

**Repeat while active, and a window.** A Drive or Modulate that listens to a click, hover, sound, scroll or any number has the shape `repeat`: a push up (`attack`) and down (`release`) every so many seconds (`every`), for as long as it lasts; the last push finishes. With `window: 'on'` it only listens between `opens` and `closes`, in seconds on the clock.

**Expressions.** A Math with `op` "expression", and a Drive or Modulate with the shape "expression", take one line of text, such as `sin(t * 2) * 0.5`. `t` is the time in seconds; there are `pi`, `tau`, `+ - * / %`, brackets and `min max abs sin cos floor ceil round fract sign sqrt pow step clamp mix mod smoothstep`. `random(x)` gives a new number from 0 to 1 at every whole x, `noise(x)` glides between those numbers; a second number is a seed. The same line gives the same numbers every time. A Math also has its inputs `a` to `d`.

**Sums on points.** Math, Levels, Remap, Clamp, Function, Contrast, Compare, Quantize, Invert and Ramp work on a picture, and just as well on points: wire Points into their first input and they give Points. `on` picks the number of every point they work on (`a` to `d`, a name, the colour, opacity, size, place, height, speed, turn, age, row or a chance), and `to` says where the answer goes: back where it came from, into another number, or into the colour, size, opacity, turn, place or speed. A length (`size`, `x`, `y`, `height`, `speed`) is divided by `unit` first, so the sliders keep their usual range. What else is wired in (the `b` of a Math, the `mask`) is read at the place of each point. HSV Adjust changes the colour of points.

**Points as a table.** Open the panel at the left on **Inspect** and click a points wire: a row for every point, with its place, speed, age, life, size, turn, colour and the numbers of its own by name. Click a name to sort. Click a row, and a ring stands around that point in the picture; or press the crosshair and click a point in the picture to find its row. **Freeze** keeps the numbers of one moment while the picture plays on. The first 16,384 points are read.

Not there yet: video as input, touch with more than one finger, keyframes, particles and fluid as nodes, groups of nodes, and the event `bbops-live:arrive` from a graph.

A feature tells the studio which parameters matter with a `ui` object: groups, a range for each slider and a line of help (see the top of a feature file). Everything else lands under "More".

## What it does by itself

- **No WebGPU:** WebGL2, same kernels, same image. **No WebGL2 either:** nothing is drawn and `<html>` gets `live-none`.
- **Reduced motion** (`prefers-reduced-motion`): the simulation runs unseen for a moment and shows one still image. When the layout changes, or after `live.set()`, it computes a new one. `live.backend` stays what it was and `<html>` gets `live-still`; you do not pass `still: true` for this.
- **A device that cannot keep up:** `flow` first uses fewer particles, each brighter. Under 30 fps it becomes a still image.
- **A lost GPU context:** it starts again, twice at most.
- **Sound** never starts by itself and nothing depends on it. Levels are relative to the loudest recent moment, so a quiet room also moves the feature. When sound starts, stops or is refused, `document` gets the event `bbops-live:audio` with `detail: { active, source, error }`. Show `error` to the visitor: a browser that has the microphone blocked refuses without asking, and otherwise the button seems to do nothing.

- **More than 16 textures in one kernel:** the graph is cut in two there, and a part of it is kept as a picture.

`live.fallbacks()` says what of this happened, and what the chosen quality leaves out, as `[{ node, what, asked, runs, why, message }]`. `why` is `target`, `backend`, `device` or `limit`; `node` is null when it is about the whole picture.

`live.timing(true)` measures every pass on the video card, and `live.times()` gives `{ pass: ms }` after about half a second. It gives null where the browser cannot say.

## Determinism and offline rendering

The simulation runs at a fixed step of 1/60 second, and nothing in it depends on the order in which the GPU happens to work. Two runs with the same page and the same input give the same state, bit for bit, on the same backend. (With a Live Depth that is tested on one computer: another video card rounds the model differently.) On WebGL2 this is tested in Chrome on Windows; other systems may round differently from one moment to the next.

```js
const live = await mount({ feature: 'flow', paused: true });
await live.run(300);              // 300 steps by hand, no clock involved
console.log(await live.checksum());
```

`run()` is also how you render offline: step one frame, take a screenshot, repeat. The video does not depend on how fast the machine is.

## How it is built

```
src/index.js           mount(): the loop, the fixed time step, the fallbacks
src/auto.js            start from attributes on <html>
src/studio.js          the page's side of the studio, loaded only when a studio asks
src/graph/nodes.js     the node library: each node is a small piece of kernel text
src/graph/compile.js   turns a graph of nodes into a feature
src/graph/edit.js      changing a graph: add, wire, set, remove, fold, check (the studio uses these too)
src/graph/chain.js     a few nodes with their wires as one answer: check it, place it, read it from a language model
src/graph/catalogue.js the nodes and their kinds as one list to search: find(catalogue(describe()), 'ridged')
src/graph/letters.js   the letters of a Text as points: measured on the page, sent to the GPU
src/graph/arrange.js   Point Arrange: another arrangement of the same points, for its states
src/graph/fronts.js       one node of the library for several kernels, and older graphs that named those
src/graph/recipes.js      nodes made of other nodes: Letter Walk, Audio Hub, Bar Chart, Line Chart, Ring Chart, Hair, Hanging Letters, Cloth, Balloon
src/graph/strands.js      Strands: lines that grow out of points
src/graph/holdtogether.js Hold Together: the links of a strand keep their length, in a Points block
src/graph/holdsheet.js    the same for a grid of points, as cloth: pins that let go, stretch, and staying out of itself
src/graph/rendersheet.js  Render Sheet: a grid of points as one surface with a picture on it, and its shadow
src/graph/pointgrab.js    Point Grab: take hold of points with the pointer or a hand
src/graph/near.js         the neighbour grid: which points are near a place, the same on both backends; a block for other nodes
src/graph/pointrelax.js   Point Relax: points keep their distance, alone or as a heap of balls in a Points block
src/graph/cloth.js        the recipe Cloth
src/graph/shapesheet.js   Shape to Sheet: a flat shape as a closed skin of points, a front and a back with a seam
src/graph/balloon.js      the recipe Balloon
src/graph/cloner.js       Shape Cloner: a recipe that puts one shape on many points and lets a wave run through them
src/graph/paint.js        Brush and Wet Paint, and colours that mix as pigment
src/graph/growth.js       Growth: coral, moss, frost and veins
src/graph/livingpaint.js  Living Paint: a recipe of those, with light
src/graph/pointtrail.js   Point Trail: where every point has been, as a line
src/graph/lineslight.js   lines in the light of a Shade, and their shadow (added by resolveLines when a graph is compiled)
src/graph/hair.js         the recipes Hair and Hanging Letters
src/curves/table.js       a Table: rows of numbers as points, and the texts that are filled in with them
src/graph/routeplan.js    the ways of a Grid Route (the node is in curves/nodes.js), made with walkplan.js
src/graph/followcurve.js  Follow Curve; curves/ways.js makes the table of corners with their times
src/graph/order.js     Point Sort and Point Match; orderplan.js works out the rows
src/graph/walk.js      Point Walk and Letter Swap; walkplan.js works out who is in which cell at which beat
src/graph/stagger.js   Stagger: a time of its own for every point
src/graph/textfit.js   the size a Text finds for itself, and its font file (the studio uses it for the frame on the canvas too)
src/graph/type.js      the letters of a Render Type: drawn on their points, and as real text that follows them (loaded when a graph has one)
src/graph/typeaxes.js  a weight and a width per letter: the distance to the edge in fixed steps, and the room on the line
src/graph/depth.js     Live Depth and the nodes that work on a depth
src/graph/trackers.js  Hand Tracker and Face Tracker: the nodes, and the table of landmarks they read
src/graph/pixeltrackers.js  Point Tracker and Blob Tracker: the nodes, and the table they read
src/graph/flow.js      Optical Flow and Corner Pin
src/core/pixeltrack.js  the sums of the two trackers
src/core/pixeltrackers.js  the two trackers while they run: reading pictures, tracks and takes
src/core/trackfile.js  a track as text, for in the project
src/graph/design.js    the Text nodes of a graph as real text on the page
src/core/roles.js      reads the roles, draws them into a mask
src/core/input.js      cursor, scroll, triggers, sound
src/core/dialect.js    the kernel dialect, shared parameters, WGSL to GLSL
src/core/webgpu.js     runs a feature on WebGPU
src/core/models.js     the AI models: versions, addresses and fingerprints of the files, and the copies in this browser
src/core/depths.js     runs the model of a Live Depth beside the frames (loaded when a graph has one)
src/core/depthstore.js the depths of films that were made already, found by the picture (memory and the storage of the browser)
src/core/trackers.js   runs the models of the trackers beside the frames (loaded when a graph has one)
src/core/trackworker.js  the worker in which such a model looks at a picture
src/core/webgl2.js     runs the same feature on WebGL2
src/features/*.js      flow, smoke, spread
```

All the maths is written once, in WGSL. WebGPU uses it directly; for WebGL2 a small converter turns the same text into GLSL. That works because kernels keep to a small dialect of WGSL (the rules are at the top of `dialect.js`).

A feature is a description, not backend code: which grids it has, its kernels, and in which order they run each frame. Four kinds of pass cover everything: one value per grid cell, one step per particle, particles summed into a grid or into the image, and the image itself. `spread.js` is the shortest example (two grids, three kernels) if you want to write your own and pass it as `mount({ feature: myFeature })`.

## Try the demo

From the root of the repository:

```
python serve.py
```

Then open `http://localhost:8000/runtime/demo/`. The panel at the bottom right switches feature, quality and backend. `node tools/test.mjs` runs every feature on both backends in a headless Chrome and checks that two runs give the same checksum.

## Browser support

WebGPU where the browser has it; every other browser with WebGL2 and float render targets (`EXT_color_buffer_float`) gets the fallback. Tested so far in Chrome on Windows, on both backends. Phones, Safari and Firefox are not tested yet with this package.

## Licence

[MIT](LICENSE).

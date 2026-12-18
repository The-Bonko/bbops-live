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

That is all. A complete small page is in [`demo/minimal.html`](demo/minimal.html).

### Three things the page must get right

1. **Serve it over http(s).** ES modules do not load from `file://`, and WebGPU needs a secure context (`https://` or `localhost`).
2. **Put the page background on `<html>`, not on `<body>`.** The canvas sits behind the content (`z-index: -1`) and shows through everything that has no background of its own. If both `<html>` and `<body>` have a background colour, `<body>` covers it; the console then warns. A section with its own solid background also hides the feature there, which is usually what you want. To draw over the content instead, use `layer: 'front'`.
3. **Mark at least a `source`** (or a `trigger`) so there is something to see. See [what each feature does with each role](ROLES.md).

Dark and light pages both work. On a dark page a feature draws as light; on a light page as ink. It decides that from the background colour of the page (`tone` overrides it).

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
  layer: 'behind',      // 'behind' | 'front'
  tone: 'auto',         // 'auto' | 'dark' | 'light'
  backend: 'auto',      // 'auto' | 'webgpu' | 'webgl2' | 'none'
  still: false,         // true: one still image, no motion
  urlParams: false,     // true: let the page URL override (?q=low, ?backend=webgl2, ?still=1, ?speed=200)
});
```

With `auto.js` the same options are attributes on `<html>`: `data-live-feature`, `data-live-quality`, `data-live-layer`, `data-live-tone`, and `data-live-params="speed: 200; glow: #66ffcc"`.

**Quality** is one parameter, not a separate version. `low` is for phones, `high` for a desktop browser, `ultra` for a strong desktop and for offline rendering. `auto` picks `low` on touch devices and `high` elsewhere.

| | `low` | `high` | `ultra` |
|---|---|---|---|
| `flow` particles | 40 000 | 160 000 | 640 000 |
| grid cell (`flow`, `spread`) | 4 px | 3 px | 2 px |
| grid cell (`smoke`) | 6 px | 4 px | 2 px |
| image scale | 0.5 | 0.75 | 1 |

### Parameters

Lengths are CSS pixels, speeds pixels per second, times seconds. Colours are `#rrggbb` or `[r, g, b]` from 0 to 1. These are the ones you will reach for; every number in the `look` object at the top of a feature file can be set the same way. A name a feature does not know is skipped with a warning in the console, never an error. Some names exist in more than one feature (`speed`, `turb`, `life`, `color`, `glow`) with a different default in each.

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
live.contract     // version of the roles contract, '0.1'
live.set({ speed: 220 })      // change parameters while it runs
live.setStill(true)           // freeze into a still image; false resumes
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

## What it does by itself

- **No WebGPU:** WebGL2, same kernels, same image. **No WebGL2 either:** nothing is drawn and `<html>` gets `live-none`.
- **Reduced motion** (`prefers-reduced-motion`): the simulation runs unseen for a moment and shows one still image. When the layout changes, or after `live.set()`, it computes a new one. `live.backend` stays what it was and `<html>` gets `live-still`; you do not pass `still: true` for this.
- **A device that cannot keep up:** `flow` first uses fewer particles, each brighter. Under 30 fps it becomes a still image.
- **A lost GPU context:** it starts again, twice at most.
- **Sound** never starts by itself and nothing depends on it. Levels are relative to the loudest recent moment, so a quiet room also moves the feature. When sound starts, stops or is refused, `document` gets the event `bbops-live:audio` with `detail: { active, source, error }`. Show `error` to the visitor: a browser that has the microphone blocked refuses without asking, and otherwise the button seems to do nothing.

## Determinism and offline rendering

The simulation runs at a fixed step of 1/60 second, and nothing in it depends on the order in which the GPU happens to work. Two runs with the same page and the same input give the same state, bit for bit, on the same backend.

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
src/core/roles.js      reads the roles, draws them into a mask
src/core/input.js      cursor, scroll, triggers, sound
src/core/dialect.js    the kernel dialect, shared parameters, WGSL to GLSL
src/core/webgpu.js     runs a feature on WebGPU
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

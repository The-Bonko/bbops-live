# bbops live

**Node-based live visuals.** Runs in your browser. Ships to web, screens and desktop.

Living web features at VFX quality (particles, light, interaction) that run on top of an ordinary web page. The text stays real HTML. The page gives elements a role as an attribute, and one small script connects those roles to a simulation on the GPU.

## The package

[`runtime/`](runtime/) is the runtime as a package: three features (particles, smoke, waves), cursor, scroll and sound as input, and the agreement about roles written down. Its [README](runtime/README.md) is all you need to add it to a page; the roles are in [ROLES.md](runtime/ROLES.md).

## The studio

[`studio/`](studio/) is the studio: an empty canvas that you build on with nodes (shapes, real text, noise, filters, solvers), with a library on the left and a clock at the bottom. The result is a small preset file that runs on its own, fullscreen, or on a page of yours. A page is optional; when you load one, roles in its code tie it to the graph. How to use it is in the [README of the runtime](runtime/README.md#the-studio).

## See it

[The home](https://bbops.live/): every node and every example as one living register. Click an example to see how it is made, then open it in the studio.

[The studio](https://bbops.live/studio/): an early preview. It opens on a small graph to play with; "Start from" at the top left holds the examples. It installs as an app and works offline.

[The library](https://bbops.live/library/): every node, recipe and example explained, with its graph.

[The player](https://bbops.live/studio/player.html): plays a finished piece fullscreen, for a screen of its own.

[The demo](https://bbops.live/runtime/demo/): one page with roles and all three features of the package.

[Phase 1](https://bbops.live/fase1/): the first proof, one page with roles and one feature.

The panel at the bottom right shows fps and backend, and switches feature, quality and backend.

## How it works

```html
<html data-live-feature="flow">
<nav data-live="source">…</nav>
<h1 data-live="obstacle">Light that flows around your words</h1>
<a data-live="target">See the lamp</a>
<figure data-live="obstacle light">…</figure>
<script type="module" src="live/live.js"></script>
```

- `source`: particles are born here.
- `obstacle`: they flow around this. With large text, around the letters themselves.
- `target`: they flow towards this.
- `light`: this element lights them.

The page names what runs: one of the three built-in features (`data-live-feature`: flow, smoke or spread), or a graph made in the studio (`data-live-src="hero.live.json"`). A page that names neither shows nothing and says so in the console.

The maths is written once, in WGSL. WebGPU uses it directly. For devices without WebGPU, a small converter turns the same text into GLSL and runs it on WebGL2, with the same image. If that fails too, the page simply keeps working. With reduced motion it becomes a still image that follows the layout.

The simulation runs at a fixed time step of 1/60 and is deterministic: two equal runs give the same particles, bit for bit.

## Run it locally

```
python serve.py
```

Then open `http://localhost:8000/studio/` (the studio), `http://localhost:8000/runtime/demo/` (the package, with all three features) or `http://localhost:8000/fase1/` (the first proof). For a phone on the same wifi the script also starts an https port, because WebGPU only works in a secure context.

URL options: `?backend=webgpu|webgl2|none`, `?q=low|high`, `?still=1`.

## Licence

[MIT](LICENSE).

# bbops live

Living web features at VFX quality (particles, light, interaction) that run on top of an ordinary web page. The text stays real HTML. The page gives elements a role as an attribute, and one small script connects those roles to a simulation on the GPU.

This is an early proof, not a package. No licence has been chosen yet.

## See it

[Phase 1](https://the-bonko.github.io/bbops-live/fase1/): one page with roles and one feature.

The panel at the bottom right shows fps and backend, and has a few test buttons.

## How it works

```html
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

The maths is written once, in WGSL, in `fase1/live/kernels.js`. WebGPU uses it directly. For devices without WebGPU, a small converter turns the same text into GLSL and runs it on WebGL2, with the same image. If that fails too, the page simply keeps working. With reduced motion it becomes a still image that follows the layout.

The simulation runs at a fixed time step of 1/60 and is deterministic: two equal runs give the same particles, bit for bit.

## Run it locally

```
python serve.py
```

Then open `http://localhost:8000/fase1/`. For a phone on the same wifi the script also starts an https port, because WebGPU only works in a secure context.

URL options: `?backend=webgpu|webgl2|none`, `?q=low|high`, `?still=1`.

# The roles contract

Version 0.1

This is the agreement between a page and bbops live. The page says what its elements *are*; a feature decides what that looks like. The page never talks about particles or smoke, and a feature never knows about your layout. Swap the feature and the same page still works.

Everything is written in the HTML of the page. The HTML is the truth: nothing is stored anywhere else.

## Roles

A role is a word in the `data-live` attribute. An element can have several, separated by spaces.

```html
<h1 data-live="obstacle">Light that flows around your words</h1>
<figure data-live="obstacle light">…</figure>
```

| Role | What the element is | In practice |
|---|---|---|
| `source` | where the feature starts | a nav bar, an edge, a logo |
| `obstacle` | something it goes around | headings, cards, images |
| `target` | where it is going | the call to action |
| `light` | a lamp that lights it | the product, a hero image |
| `trigger` | something that sends a pulse | a button, a section |

What each feature does with a role:

| | `flow` (particles) | `smoke` (fluid) | `spread` (waves) |
|---|---|---|---|
| `source` | particles are born here | blows smoke | a wave leaves every few seconds |
| `obstacle` | they flow around it | a wall | slow ground: the wave goes around |
| `target` | they flow to it and end there | draws the smoke in | is told when a wave arrives |
| `light` | lights them, obstacles cast shadows | lights the smoke, which shades itself | waves are brighter near it |
| `trigger` | a ring that pushes them outward | a puff | a wave leaves from here |

No role is required. A page with no `source` still runs `flow` (particles come in from the top and bottom edge); `smoke` and `spread` then only react to triggers and to the cursor. Without `target`, `flow` has nowhere to go and drifts. Without `light` there is no lamp.

Limits in this version: 4 sources, 1 light (the last one in the page wins), 2 pulses at a time (a third replaces the oldest). Obstacles and targets are unlimited.

## The shape of an obstacle

By default an obstacle is the box of the element, with one exception: large text without a background becomes its letters, so the feature flows between the words.

`data-live-shape` overrides that:

| Value | Shape |
|---|---|
| `auto` | letters if the text is large and the element has no background, otherwise the box (default) |
| `box` | always the box |
| `text` | always the letters |

Letters are redrawn in the font of the page, so web fonts work. Text smaller than about 24 to 32 px is too fine for the grid and stays a box.

## Triggers

`data-live-on` says what fires a trigger:

| Value | Fires when |
|---|---|
| `click` | the element is clicked, or activated with the keyboard (default) |
| `hover` | the cursor enters it |
| `visible` | it scrolls into view (once per time it enters) |

```html
<button data-live="trigger">Send a pulse</button>
<section data-live="trigger" data-live-on="visible">…</section>
```

## Sound

Sound is an extra. It never starts by itself and nothing depends on it.

```html
<audio src="track.mp3" controls data-live-audio></audio>
<button data-live-audio>Listen to the room</button>
```

- On an `<audio>` or `<video>` element: the feature follows that element while it plays. The file must come from the same site, or be served with CORS headers.
- On anything else: a click turns the microphone on, and the next click turns it off. The browser asks the visitor for permission.

## What the page gets back

Classes on `<html>`, to style with:

| Class | Meaning |
|---|---|
| `live-on` | the feature is running |
| `live-none` | no WebGPU and no WebGL2: the page runs without it |
| `live-still` | a still image instead of motion (reduced motion, or a device that is too slow) |
| `live-audio` | sound is being used |

Events:

| Event | On | When |
|---|---|---|
| `bbops-live:ready` | `document` | the feature has started (or has decided it cannot); `event.detail` is the same object `mount()` returns |
| `bbops-live:arrive` | a `target` element, bubbles | a wave of `spread` reached it; `event.detail.from` is `source` or `trigger`. The element also gets the class `live-arrived` for 0.7 seconds |
| `bbops-live:audio` | `document` | sound started, stopped or was refused; `event.detail` is `{ active, source, error }` |

The canvas itself is `canvas.bbops-live`.

## What the visitor adds

Not part of the HTML, but part of the agreement: every feature also reacts to the cursor (where it is and how fast it moves) and to scrolling (the feature stays attached to the page). A touch counts as a cursor while the finger is down.

## Not in this version

- Per-element strength (a weak source, a soft obstacle).
- More than one light.
- Roles on elements inside an iframe or a shadow root.
- `bbops-live:arrive` for `flow` and `smoke`.

The version of this contract that a running script implements is `live.contract` on the object that `mount()` returns.

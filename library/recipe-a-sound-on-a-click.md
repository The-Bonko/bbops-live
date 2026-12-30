# A sound on a click

Play Sound plays a short sound at every click: a pop made in the browser, a little higher or lower each time ("vary"). Choose "file" for a sound of your own. A browser lets a page sound only after a click in it.

Open it: https://bbops.live/studio/?open=recipe%2FA%20sound%20on%20a%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-a-sound-on-a-click.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- playsound: Play Sound. Plays a short sound every time "source" fires: the click of a Button, a cue of a Director, an Event, the "hit" of Point Hits.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.

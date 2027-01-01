# wave: Wave 2D
Shelf: Simulate
Write "version": 2 beside its "type"

A wave that travels over a distance field, worked out ("calculate") or as a surface that moves like water ("simulate"). Without "age" a new wave leaves every period and the oldest one fades out; with "age" (seconds since it started, for example from Trigger) it is one wave. "front" is the bright edge, "trail" what glows behind it.

## In
- distance (mono): pixels to travel, from Distance
- age (mono): seconds since this wave started
- every slider with a number, as "p:<name>", but gain

## Out
- front (mono)
- trail (mono)

## Sliders (name = start value, range)
- mode = "calculate" (one of calculate | simulate): "calculate" works every moment out from the distance and the clock: exact, also when you jump through the time. "simulate" is a surface like water that goes on from the frame before: waves run through each other and bounce off slow ground and edges. It takes the seed and the cost from the Distance in front of it
- speed = 190 (20 to 800): pixels per second
- period = 4.5 (0 to 15): seconds between waves (without "age"); at 0 it never stops: wave after wave, for as long as it runs
- reach = 1100 (100 to 4000): distance over which a wave fades
- front = 0.16 (0.02 to 2): seconds the bright edge lasts
- trail = 1.6 (0.1 to 8): seconds the glow behind it lasts
- bands = 3 (0 to 10): bands per second behind the front
- bandMix = 0.85 (0 to 1): how strong the bands are
- edges = "open" (one of open | bounce) [only when mode is simulate]: what a wave does at the edge of the canvas: run off it, or come back
- grid = "full" (one of fine | full | half) [only when mode is simulate]: how fine the surface is; "half" is cheaper, for wide waves
- gain = 4 (0.1 to 20) [takes no wire] [only when mode is simulate]: how bright a low wave still is: a wave gets lower as its ring gets wider

## Used in (2, the recipes and the smallest first)
- recipe "Rings that travel outwards"
- example "Water: waves that meet and run through each other"

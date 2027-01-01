# smoke: Smoke 2D
Shelf: Simulate

Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls". The pointer stirs it. "smoke" is how thick it is, from 0 to 1: multiply a colour with it. "heat" is 1 where it is fresh and cools down, for a Ramp. "flow" is the stream itself, for a Trail or a Point Flow. Dive in to see the small nodes it is made of.

## In
- source (mono) "mask": where smoke comes from: a Shape, the letters of a Text. A soft edge leaves no line in the smoke
- walls (mono) "mask": what the smoke goes around
- every slider with a number, as "p:<name>"

## Out
- smoke (mono) "mask"
- heat (mono)
- flow (vector) "flow"

## Sliders (name = start value, range)
- amount = 2.2 (0 to 10): how much smoke the source gives
- fade = 7 (0.2 to 30): seconds before it has faded
- blow = 1.2 (-10 to 10): how hard the source blows; below 0 it draws in
- rise = 150 (-600 to 600): how hard warm smoke rises; below 0 it sinks, like fog
- curl = 260 (0 to 1000): how much it curls
- stir = 0.6 (0 to 3): how hard the pointer drags it along; 0 is not at all

## Presets
- Wisp: {"amount":0.9,"fade":5,"blow":0.3,"rise":260,"curl":130}
- Steam: {"amount":1.8,"fade":2.2,"blow":1.6,"rise":380,"curl":320}
- Billow: {"amount":5,"fade":9,"blow":2.6,"rise":190,"curl":520}
- Fog: {"amount":1.6,"fade":16,"blow":0.4,"rise":-70,"curl":110,"stir":0.9}

## Used in (4, the recipes and the smallest first)
- recipe "Smoke that rises"
- recipe "Smoke from the mouse"
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "Smoke: light smoke that rises around two lime shapes, on deep green"

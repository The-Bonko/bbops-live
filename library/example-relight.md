# Live Depth: a new lamp in the picture of your camera

A new lamp in the picture of your camera. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Frelight
The graph as JSON: https://bbops.live/library/graphs/example-relight.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- livedepth: Live Depth. Sees depth in a flat picture: an Image, a Film In, a Camera In or anything else.
- depthtonormal: Depth to Normal. Works out where a surface faces from how far away it is, so a Shade can light it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.

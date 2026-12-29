# Highpass

The picture minus its Blur keeps only what is finer than the "radius" of the Blur; the Math adds 0.5, so flat is mid grey.

Open it: https://bbops.live/studio/?open=recipe%2FHighpass
The graph as JSON: https://bbops.live/library/graphs/recipe-highpass.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- blur: Blur. Softens the input.
- math: Math. Combines two fields.

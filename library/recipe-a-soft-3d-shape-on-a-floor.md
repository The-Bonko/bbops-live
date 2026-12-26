# A soft 3D shape on a floor

A ball with soft dents (the Volume Displace) turns slowly by the Time into its "turn"; the Studio Look stands it on a light floor under one lamp, with a soft shadow. Another Shape 3D, an Extrude of a Text or a Mesh In goes in the place of the ball.

Open it: https://bbops.live/studio/?open=recipe%2FA%20soft%203D%20shape%20on%20a%20floor
The graph as JSON: https://bbops.live/library/graphs/recipe-a-soft-3d-shape-on-a-floor.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumedisplace: Volume Displace. Pushes the surface of a solid in and out: with a noise in space a ball becomes a rock and letters start to wave, and with a picture or a…
- time: Time. Seconds since the start.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.

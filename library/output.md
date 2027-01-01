# output: Output
Shelf: Utility

What reaches the canvas: the picture as it comes in, colour with its coverage. It is also what gets rendered: Render below writes it to a file. A graph may hold several Outputs, each with a format of its own (landscape and portrait, say); the View menu chooses which one you see.

## In
- source (color): the picture: colour, with its coverage
- no slider takes a wire

## Out
- the picture

## Sliders (name = start value, range)
- social = "own settings" (one of own settings | vertical 9:16 | feed 4:5 | square 1:1 | wide 16:9 | all four) [only when file is mp4]: A film for social media: vertical 9:16 (Reels, TikTok, Shorts) is 1080 x 1920, feed 4:5 is 1080 x 1350, square 1:1 is 1080 x 1080, wide 16:9 (YouTube) is 1920 x 1080; at 30 pictures a second with the sound, from "from" to "to". "all four" puts the four in the queue at once, each with its own name. The format, fps and sound of this Output are then not used.
- format = "canvas" (one of canvas | 1920x1080 | 1080x1920 | 1080x1350 | 1080x1440 | 1080x1080 | 1000x1500 | 1200x628 | custom): The size of the picture, in the units everything is laid out in. "canvas" follows the format in the top bar; any other is this Output's own, and the canvas shows it while this Output is displayed.
- width = 1920 (16 to 7680) [takes no wire] [only when format is custom]: width of the format
- height = 1080 (16 to 7680) [takes no wire] [only when format is custom]: height of the format
- pixels = "1x" (one of 1x | 2x | 3x | 4x) [only when file is png or png sequence or mp4 or webm]: Pixels of the file per unit of the format. 1920 x 1080 at 2x is 3840 x 2160 (4K): the same picture with the same simulation, drawn sharper.
- samples = "1" (one of 1 | 4 | 9 | 16) [only when file is png or png sequence or mp4 or webm]: How many times every pixel of the file is worked out. 1 is the picture as the canvas draws it; more are averaged into one, so edges, thin lines and small dots come out smoother. It does not change the simulation or the size of the file. It takes that many times the pixels, so 16 is slow, and at a large format fewer may fit (the line above the button says how many). With "motion blur" on, every picture in between is shifted by another part of a pixel and counts as a sample too: 16 samples with a blur of 16 cost about as much as the blur alone.
- antialias = "off" (one of off | temporal): Smoother edges while the picture moves. temporal: every picture is made shifted by another part of a pixel and mixed with the pictures before it, kept only where they still look alike. Edges, thin lines and sparkle become calm and smooth; what moves fast leaves a short trail, as nothing tells it where a pixel came from. Best with a camera that stands still. It costs one pass over the picture. Off: every picture is drawn as it is. A picture that rests (paused, or a graph that stands still) is made smooth either way. A render makes its own samples (samples, below) and does not use it.
- denoise = "off" (one of off | on): For a project with target Render: takes the grain out of the light passes, along the surfaces of the Shade. The colour of a surface is taken out, the light that is left is smoothed where it is grainy, not over an edge, a turn or a step in depth, and the colour is put back. Outlines, other paint, glowing surfaces and clear glass keep the plain mean. So 32 passes look about as clean as 128. The grain of every pixel is measured over the passes, so after many passes it does less by itself. Other targets do not use it.
- denoiseStrength = 1 (0 to 4) [takes no wire] [only when denoise is on]: how much light may differ and still be smoothed together, in units of the measured grain: 1 is about right, more is smoother and may lose fine light, 0 is off
- passes = "16" (one of 1 | 4 | 16 | 64 | 256 | 1024) [only when file is png or png sequence or mp4 or webm]: For a project with target Render and a Shade with "bounce" or "matte": how many times the light of every picture is worked out and averaged. Each time follows 8 new paths of light per place, from shape to shape. 4 is a quick look with a soft filter over it; 64 and more is the light as it is, without a filter, and takes that many times as long. The same number gives the same file. Other targets and other projects render as they did.
- file = "png" (one of png | png sequence | mp4 | webm | svg | svg sequence): png: one picture, of the frame the timeline is at. png sequence: a folder with a picture per frame. mp4: a film (H.264). webm: a film (VP9) that can be transparent, for layers in an edit (Premiere, Resolve, After Effects, OBS, a web page). svg: the same frame as lines that stay sharp at every size, for an Output that shows only curves (a Rasterize wired straight into it). svg sequence: a folder with an SVG per frame.
- from = 1 (1 to 36000) [takes no wire] [only when file is png sequence or mp4 or webm or svg sequence]: the first picture, 60 a second: 1 is the start of the timeline (frame 0 there). A render always starts the simulation at time 0
- to = 600 (1 to 36000) [takes no wire] [only when file is png sequence or mp4 or webm or svg sequence]: the last picture: at 600 the film lasts ten seconds
- fps = "60" (one of 60 | 30) [only when file is png sequence or mp4 or webm or svg sequence]: Pictures per second. The simulation always steps 60 times a second; at 30 every second step is kept.
- sound = "on" (one of on | off) [only when file is png sequence or mp4]: The sound the project plays (every Audio In on a file) goes into the film, or beside a sequence as a WAV file. Off: pictures only.
- motionblur = "off" (one of off | 8 | 16 | 32 | 64) [only when file is png or png sequence or mp4 or webm]: Blurs what moves, as a camera does: this many pictures in between are drawn and averaged into one. More is smoother and takes that many times as long; with too few, something fast shows as separate copies. The simulation stays the same. What holds a count or a moment (Counter, Toggle, Distance) does not move in between. It is only in a render, not on the canvas. Streaks of a Render Points are drawn as well, so with both on such points are smeared twice; with its streaks on "blur" the two go together: every picture in between then smears the points over its own part of the time, so 8 are enough for them.
- shutter = 0.5 (0 to 1) [takes no wire]: How long the shutter is open, as a part of the time between two pictures: 0.5 is what film does (180 degrees), 1 blurs all the way to the picture before. The one shutter of the project: "motion blur" below uses it for a film or a sequence, and so does everything that blurs by itself, on the canvas too (a Render Points with streaks on "blur", a Vector Blur). The canvas shows 60 pictures a second, so a film at 30 blurs twice as far.
- exposure = 2 (0 to 60) [takes no wire] [only when file is png, motionblur is 8 or 16 or 32 or 64]: How long the shutter is open for this one picture, in frames of 1/60 s. It closes at the frame the timeline is at.
- quality = "high" (one of high | medium | low) [only when file is mp4 or webm]: How fine every picture of the film is kept. Each picture gets the same fineness, so a film with much movement becomes a larger file.
- background = "canvas" (one of canvas | transparent) [only when file is png or png sequence or webm or svg or svg sequence]: canvas: on the dark canvas, as you see it. transparent: no canvas behind it, the picture with its coverage as alpha (a WebM can, an mp4 cannot). Light that is added without covering, such as a glow, covers as much as it is bright.
- name = "" (text): How the file is called (without the ending). Empty: the name of the project and of this Output.

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"denoise":"on"}

## Used in (290, the recipes and the smallest first)
- recipe "Histogram select"
- recipe "Words that breathe and lean"
- recipe "Cracks"
- recipe "Colours that flow"
- recipe "Something that breathes"
- recipe "Smoke that rises"
- recipe "Rings that travel outwards"
- recipe "Foil balloon letters"
- recipe "A countdown"
- recipe "A number in a text"
- recipe "A picture as letters"
- recipe "A newspaper print"
- and 278 more

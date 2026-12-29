// bbops live — the node library, part "output". runtime/src/graph/nodes.js puts the parts together.



export const OUTPUT = {
  output: {
    group: 'Utility', title: 'Output',
    help: 'What reaches the canvas: the picture as it comes in, colour with its coverage. It is also what gets rendered: Render below writes it to a file. ' +
      'A graph may hold several Outputs, each with a format of its own (landscape and portrait, say); the View menu chooses which one you see.',
    in: [{ name: 'source', type: 'color', help: 'the picture: colour, with its coverage' }],
    sink: true,
    fresh: { denoise: 'on' }, // a new Output takes the grain out of a Render; an older graph keeps its picture
    // Everything here belongs to the render (out: true): no kernel reads it, and changing it builds nothing again.
    params: {
      social: { label: 'for', v: 'own settings', choice: ['own settings', 'vertical 9:16', 'feed 4:5', 'square 1:1', 'wide 16:9', 'all four'], out: true, tab: 'Render', when: { file: ['mp4'] },
        help: 'A film for social media: vertical 9:16 (Reels, TikTok, Shorts) is 1080 x 1920, feed 4:5 is 1080 x 1350, square 1:1 is 1080 x 1080, wide 16:9 (YouTube) is 1920 x 1080; ' +
          'at 30 pictures a second with the sound, from "from" to "to". "all four" puts the four in the queue at once, each with its own name. The format, fps and sound of this Output are then not used.' },
      format: { v: 'canvas', choice: ['canvas', '1920x1080', '1080x1920', '1080x1350', '1080x1440', '1080x1080', '1000x1500', '1200x628', 'custom'], out: true, tab: 'Render',
        help: 'The size of the picture, in the units everything is laid out in. "canvas" follows the format in the top bar; any other is this Output\'s own, and the canvas shows it while this Output is displayed.' },
      width: { v: 1920, min: 16, max: 7680, step: 1, out: true, tab: 'Render', when: { format: ['custom'] }, help: 'width of the format' },
      height: { v: 1080, min: 16, max: 7680, step: 1, out: true, tab: 'Render', when: { format: ['custom'] }, help: 'height of the format' },
      pixels: { v: '1x', choice: ['1x', '2x', '3x', '4x'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'Pixels of the file per unit of the format. 1920 x 1080 at 2x is 3840 x 2160 (4K): the same picture with the same simulation, drawn sharper.' },
      samples: { v: '1', choice: ['1', '4', '9', '16'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'How many times every pixel of the file is worked out. 1 is the picture as the canvas draws it; more are averaged into one, so edges, thin lines and small dots come out smoother. ' +
          'It does not change the simulation or the size of the file. It takes that many times the pixels, so 16 is slow, and at a large format fewer may fit (the line above the button says how many). ' +
          'With "motion blur" on, every picture in between is shifted by another part of a pixel and counts as a sample too: 16 samples with a blur of 16 cost about as much as the blur alone.' },
      antialias: { label: 'anti-alias', v: 'off', choice: ['off', 'temporal'], late: true,
        help: 'Smoother edges while the picture moves. temporal: every picture is made shifted by another part of a pixel and mixed with the pictures before it, ' +
          'kept only where they still look alike. Edges, thin lines and sparkle become calm and smooth; what moves fast leaves a short trail, as nothing tells it where a pixel came from. Best with a camera that stands still. It costs one pass over the picture. Off: every picture is drawn as it is. ' +
          'A picture that rests (paused, or a graph that stands still) is made smooth either way. A render makes its own samples (samples, below) and does not use it.' },
      denoise: { v: 'off', choice: ['off', 'on'], late: true, tab: 'Render',
        help: 'For a project with target Render: takes the grain out of the light passes, along the surfaces of the Shade. The colour of a surface is taken out, the light that is left is smoothed where it is grainy, not over an edge, a turn or a step in depth, and the colour is put back. ' +
          'Outlines, other paint, glowing surfaces and clear glass keep the plain mean. So 32 passes look about as clean as 128. The grain of every pixel is measured over the passes, so after many passes it does less by itself. Other targets do not use it.' },
      denoiseStrength: { label: 'strength', v: 1, min: 0, max: 4, soft: [0, 2], late: true, tab: 'Render', when: { denoise: ['on'] },
        help: 'how much light may differ and still be smoothed together, in units of the measured grain: 1 is about right, more is smoother and may lose fine light, 0 is off' },
      passes: { label: 'light passes', v: '16', choice: ['1', '4', '16', '64', '256', '1024'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'For a project with target Render and a Shade with "bounce" or "matte": how many times the light of every picture is worked out and averaged. Each time follows 8 new paths of light per place, from shape to shape. ' +
          '4 is a quick look with a soft filter over it; 64 and more is the light as it is, without a filter, and takes that many times as long. The same number gives the same file. Other targets and other projects render as they did.' },
      file: { v: 'png', choice: ['png', 'png sequence', 'mp4', 'webm', 'svg', 'svg sequence'], out: true, tab: 'Render',
        help: 'png: one picture, of the frame the timeline is at. png sequence: a folder with a picture per frame. mp4: a film (H.264). webm: a film (VP9) that can be transparent, for layers in an edit (Premiere, Resolve, After Effects, OBS, a web page). ' +
          'svg: the same frame as lines that stay sharp at every size, for an Output that shows only curves (a Rasterize wired straight into it). svg sequence: a folder with an SVG per frame.' },
      from: { v: 1, min: 1, max: 36000, soft: [1, 3600], step: 1, out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'the first picture, 60 a second: 1 is the start of the timeline (frame 0 there). A render always starts the simulation at time 0' },
      to: { v: 600, min: 1, max: 36000, soft: [1, 3600], step: 1, out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'the last picture: at 600 the film lasts ten seconds' },
      fps: { v: '60', choice: ['60', '30'], out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'Pictures per second. The simulation always steps 60 times a second; at 30 every second step is kept.' },
      sound: { v: 'on', choice: ['on', 'off'], out: true, tab: 'Render', when: { file: ['png sequence', 'mp4'] }, help: 'The sound the project plays (every Audio In on a file) goes into the film, or beside a sequence as a WAV file. Off: pictures only.' },
      motionblur: { label: 'motion blur', v: 'off', choice: ['off', '8', '16', '32', '64'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'Blurs what moves, as a camera does: this many pictures in between are drawn and averaged into one. More is smoother and takes that many times as long; with too few, something fast shows as separate copies. ' +
          'The simulation stays the same. What holds a count or a moment (Counter, Toggle, Distance) does not move in between. It is only in a render, not on the canvas. Streaks of a Render Points are drawn as well, so with both on such points are smeared twice; with its streaks on "blur" the two go together: every picture in between then smears the points over its own part of the time, so 8 are enough for them.' },
      shutter: { v: 0.5, min: 0, max: 1, out: true, tab: 'Render',
        help: 'How long the shutter is open, as a part of the time between two pictures: 0.5 is what film does (180 degrees), 1 blurs all the way to the picture before. The one shutter of the project: "motion blur" below uses it for a film or a sequence, and so does everything that blurs by itself, on the canvas too (a Render Points with streaks on "blur", a Vector Blur). The canvas shows 60 pictures a second, so a film at 30 blurs twice as far.' },
      exposure: { v: 2, min: 0, max: 60, out: true, tab: 'Render', when: { file: ['png'], motionblur: ['8', '16', '32', '64'] },
        help: 'How long the shutter is open for this one picture, in frames of 1/60 s. It closes at the frame the timeline is at.' },
      quality: { v: 'high', choice: ['high', 'medium', 'low'], out: true, tab: 'Render', when: { file: ['mp4', 'webm'] }, help: 'How fine every picture of the film is kept. Each picture gets the same fineness, so a film with much movement becomes a larger file.' },
      background: { v: 'canvas', choice: ['canvas', 'transparent'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'webm', 'svg', 'svg sequence'] }, help: 'canvas: on the dark canvas, as you see it. transparent: no canvas behind it, the picture with its coverage as alpha (a WebM can, an mp4 cannot). Light that is added without covering, such as a glow, covers as much as it is bright.' },
      name: { v: '', text: true, out: true, tab: 'Render', help: 'How the file is called (without the ending). Empty: the name of the project and of this Output.' },
    },
  },
};

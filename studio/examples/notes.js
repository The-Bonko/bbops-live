// Notes in the graphs of the demos: a few sticky notes beside the nodes that matter, as in a Houdini scene that
// someone hands you. Each one says what to change there, and what follows. They become graph.notes (edit.js) of the
// example when examples.js reads this file, so the studio shows them where the graph opens, and the library draws
// them on the graph of the page (tools/weblibrary.mjs). A note is placed above its node; `at` is the id of that node.
//
// Write them for someone who opens the demo to learn: name the slider, say what to set it to, say what happens.

export const NOTES = {
  shatter: [
    { at: 'k', text: 'Set type to fracture or craquelure: the glass breaks another way. Raise rays for more pieces.' },
    { at: 'r1', text: 'The five colours of the panes: change a stop, and the next pane has that colour.' },
    { at: 'f', text: 'Gravity for the pieces: set y to 0 and they float off.' },
  ],
  rings: [
    { at: 't', text: 'Write your own lines: one line is one ring.' },
    { at: 'e', text: 'The rubber: raise bounce for more wobble, radius for a wider pull.' },
    { at: 'ramp', text: 'The colour of a letter follows how far it is pulled: change the stops.' },
  ],
  goop: [
    { at: 'p1', text: 'Count is the number of balls; raise it and they crowd into one mass.' },
    { at: 'g1', text: 'Smooth is how far two balls reach for each other before they melt.' },
    { at: 'n5', text: 'The material: gloss and rough. Set metal to 1 for chrome.' },
  ],
  kinetic: [
    { at: 'te', text: 'Type your own words: every letter becomes a point that lets go.' },
    { at: 'fo', text: 'Push is how hard the letters are blown away; the Oscillator turns it on and off.' },
    { at: 'ta', text: 'Stiffness and damping: how the letters come home. Low damping overshoots.' },
  ],
  tilewall: [
    { at: 'fd', text: 'The front picture is made of these shapes: swap the shape, and the wall shows another picture.' },
    { at: 't', text: 'The tiles: set layout to brick or herringbone, and width and height for their size.' },
    { at: 's', text: 'How the wave runs from your click: length is how long a tile turns, reach how far it spreads.' },
  ],
  hair: [
    { at: 'd', text: 'Where the hairs grow: set pattern to another one, and the head changes shape.' },
    { at: 'h', text: 'Length, stiff and gravity make the hair; comb is how much the mouse moves it.' },
  ],
  lamp: [
    { at: 'a3', text: 'Each shape is a cut in the paper: set shape to another one, and its shadow follows.' },
    { at: 'l2', text: 'The lamp follows the pointer: height is how high it hangs, so how long the shadows are.' },
    { at: 'n4', text: 'Depth is how deep the cuts are; bump how much the paper bulges.' },
  ],
  louder: [
    { at: 'au', text: 'Set from to mic, and your own sound swells the letters.' },
    { at: 'te', text: 'Type your own word; keep the lines as long as each other.' },
    { at: 'sw', text: 'The music drives k1: the louder, the taller the rows near the middle. Raise k2 and every row gets wider.' },
  ],
  rainwindow: [
    { at: 'ph', text: 'Give it your own picture: the rain runs over whatever it gets.' },
    { at: 'g', text: 'Rain is how many drops fall, mist how fast the glass fogs over. Wipe the mist with the mouse.' },
  ],
  letters: [
    { at: 't', text: 'Type your own words: every letter falls on its own.' },
    { at: 'f', text: 'Gravity: y is how hard the letters fall. Set it negative, and they fall up.' },
    { at: 'x', text: 'Keeps letters from going through each other; bounce makes them jump when they meet.' },
  ],
  squeeze: [
    { at: 't', text: 'Type your own word: every letter is a balloon, and they stand too close.' },
    { at: 'p', text: 'Room is closed, so the edges of the canvas are walls. For letters that fall in a heap, see the example Heap.' },
    { at: 'l', text: 'The slow wave on pressure: the letters swell until they press on each other.' },
  ],
  heap: [
    { at: 't', text: 'Type your own lines: every letter is a balloon of its own and falls.' },
    { at: 'p', text: 'Stay is 0 and weight pulls, so the letters fall. Room is closed: a floor and walls. Facing is on front: they keep turned to you and carry each other.' },
  ],
  pudding: [
    { at: 't1', text: 'Type your own word: its letters become jelly.' },
    { at: 'n2', text: 'Body is on jelly: firm is how well it keeps its shape, melt lets it run out. Set body to liquid for water.' },
    { at: 'ball', text: 'The ball follows the pointer and pushes the jelly.' },
  ],
  balloons: [
    { at: 't', text: 'Type your own word or number: every letter is blown up as a balloon.' },
    { at: 'p', text: 'Set finish to rubber or matt; pressure is how round the letters swell.' },
  ],
  water: [
    { at: 'wv', text: 'The water: period is the length of a wave, speed how fast it runs. Set edges to open and the waves leave the frame.' },
    { at: 'cl', text: 'Count is the number of lines on every wave; raise width for heavier lines.' },
    { at: 'm', text: 'The drop under the mouse: make width and height larger for bigger rings.' },
  ],
  routes: [
    { at: 'n', text: 'The hills: change seed for another landscape, scale for wider hills.' },
    { at: 'sc', text: 'Count is the number of walkers that look for the shortest way to the mouse.' },
    { at: 'ro', text: 'Gap keeps routes apart; set directions to 4 and every route goes like a city map.' },
  ],
  menubar: [
    { at: 'mn', text: 'Items are the words of the menu, one a line: every word is a scene.' },
    { at: 'sc', text: 'Set transition to fade or cut, and duration for how long the change takes.' },
  ],
  daynight: [
    { at: 'sm', text: 'Glide is how slowly the whole page turns from day to night; every colour follows the style.' },
    { at: 'su', text: 'The sun: the bite at night is a second circle over it. Move x and y.' },
  ],
  smoke: [
    { at: 'smoke', text: 'Rise is how fast the smoke climbs, curl how much it swirls, fade how soon it is gone.' },
    { at: 'disc', text: 'The smoke goes around these shapes: set shape to another one, or move it.' },
  ],
  feedback: [
    { at: 'tr', text: 'Every round the picture is turned and grown a little: change turn and scale for another tunnel.' },
    { at: 'sq', text: 'The square that starts it: set shape to circle or polygon, and the whole tunnel follows.' },
  ],
  letgo: [
    { at: 'im', text: 'Give it your own picture: every point carries one pixel of it.' },
    { at: 'n6', text: 'Value is how much of the picture lets go: lower it and more blows away.' },
    { at: 'n8', text: 'Stiffness is how fast the points come home; low damping makes them overshoot.' },
  ],
  crowd: [
    { at: 'fo', text: 'Strength is how hard the people push each other to keep room.' },
    { at: 'ms', text: 'The room around the mouse: make width and height larger and the crowd parts wider.' },
    { at: 'ta', text: 'Stiffness is how keen everyone is to get back to their place.' },
  ],
  gold: [
    { at: 'n1', text: 'Set shape to sphere or capsule: the studio light gives every form the same gold.' },
    { at: 'k1', text: 'Set kind to ring light or sky and horizon: other reflections in the metal.' },
    { at: 'n5', text: 'Rough is how sharp the reflections are; set metal to 0 for gold paint.' },
  ],
  rock: [
    { at: 'd3', text: 'Amount is how deep the dents go, scale how big they are. Change seed for another rock.' },
    { at: 'g1', text: 'Relief is how deep the small grain in the light is.' },
  ],
  avocado: [
    { at: 'm1', text: 'Give it your own model: a .glb or .gltf file. Size and turn place it.' },
    { at: 'l2', text: 'The lime light from the side: move x and y, or change its colour.' },
  ],
  rusted: [
    { at: 't1', text: 'Type your own letters: they rust in the same way.' },
    { at: 'r1', text: 'Speed is how fast the rust grows, spots how many places it starts. Set from to top for rust that runs down.' },
  ],
  chipped: [
    { at: 'd1', text: 'Amount is how much breaks off, scale how big the chips are. The mouse breaks more where it goes.' },
    { at: 'n2', text: 'Depth is how thick the letters are; round softens their edges.' },
  ],
  twisted: [
    { at: 'd1', text: 'Twist wrings the word, bend curves it. Set axis to y and it turns another way.' },
    { at: 't1', text: 'Type your own word: it is wrung the same way.' },
  ],
  worn: [
    { at: 'n1', text: 'Set shape to another one: the wear finds the new edges by itself.' },
    { at: 'k1', text: 'Width is how far the worn edges reach; cavity is the dust in the hollows.' },
  ],
  settle: [
    { at: 'g1', text: 'The glass: clear is how see-through it is, rough how frosted.' },
    { at: 't1', text: 'Type another letter: it becomes glass in the same way.' },
  ],
  caustics: [
    { at: 'b2', text: 'Set shape to sphere or capsule: the light it bends on the floor changes with it.' },
    { at: 'l1', text: 'Move the lamp with x and y: the bright lines under the glass move along.' },
  ],
  waterfloor: [
    { at: 'n2', text: 'Cohesion is how much the water holds together; viscosity makes it thick like honey.' },
    { at: 'dish', text: 'The dish the water falls into: change width or wall.' },
  ],
  waterletters: [
    { at: 't1', text: 'Type your own word: it falls into the glass as liquid.' },
    { at: 'n3', text: 'Clear is how see-through the liquid is; smooth how round its surface.' },
  ],
  ember: [
    { at: 'l2', text: 'The glow inside: intensity and colour of the light in the ball.' },
    { at: 's2', text: 'The dark cloud: billow is how lumpy it is, change seed for another one.' },
  ],
  flame: [
    { at: 'n2', text: 'Warmth and lift: how hot the fire is and how fast it rises. Curl makes it flicker more.' },
    { at: 'n5', text: 'Density is how thick the smoke looks; colour is the colour of the smoke.' },
  ],
  housefire: [
    { at: 'r1', text: 'The fire is coloured by its brightness here: change the stops of this Ramp for a fire in other colours.' },
    { at: 'n2', text: 'Warmth and lift: how hot the fire is and how fast it rises.' },
  ],
  beams: [
    { at: 'g1', text: 'The light behind the letters: change its colour, or radius for wider beams.' },
    { at: 'f1', text: 'Amount is how thick the air is; more makes the beams stronger.' },
    { at: 't1', text: 'Type your own word: the light falls between its letters.' },
  ],
  logo: [
    { at: 'sv', text: 'Give it an SVG file of your own: every shape in it answers the pointer.' },
    { at: 'hi', text: 'Grow is how much a shape swells under the pointer, time how long it stays big.' },
  ],
  fit: [
    { at: 'te', text: 'Type your own title: fit box makes it fill any format of the canvas.' },
    { at: 'ty', text: 'The letters go from ultra condensed to wide: change width0 and width1.' },
  ],
  livingpaint: [
    { at: 'w1', text: 'Type your own words: the swarm paints them, one after the other.' },
    { at: 'l', text: 'Wet is how long the paint runs, dry how soon it sets. Set grows to moss or frost.' },
  ],
  cloner: [
    { at: 'sh', text: 'Every point is stamped with this shape: set shape to circle or polygon, and the whole poster changes.' },
    { at: 'p', text: 'Set pattern to grid or rings: the poster stands in another order.' },
    { at: 'au', text: 'Set from to mic: the poster opens on your own beat.' },
  ],
  space: [
    { at: 'te', text: 'Type your own words in the big plane.' },
    { at: 'la', text: 'The rows of the Layout are the planes: drag them on the canvas, or change the numbers.' },
  ],
  arrangements: [
    { at: 'te', text: 'Type your own word: the three arrangements take its letters.' },
    { at: 'ar', text: 'Change seed for other arrangements; across and down set how wide they spread.' },
  ],
  weights: [
    { at: 'te', text: 'Type your own lines: every letter gets its own width.' },
    { at: 'ty', text: 'Width0 and width1 are the narrowest and widest a letter goes.' },
  ],
  focus: [
    { at: 't1', text: 'This Oscillator moves the focus down the row: change speed.' },
    { at: 'n4', text: 'Blur is how soft the far things get; sharp is how deep the part in focus is.' },
  ],
  relight: [
    { at: 'n1', text: 'Allow the camera: the lamp lights you, as if you were in the room with it.' },
    { at: 'l1', text: 'Move the lamp with x and y, or change its colour.' },
  ],
  cloud: [
    { at: 'n1', text: 'Allow the camera: you become a cloud of points in space.' },
    { at: 'n3', text: 'Count is the number of points; size how big each one is.' },
  ],
  airmouse: [
    { at: 'n1', text: 'Allow the camera, and hold up your hand: the light sits between your fingers.' },
    { at: 'n4', text: 'Time is how lazily the light follows your hand.' },
  ],
  facelines: [
    { at: 'n1', text: 'Allow the camera: the lines lie on your face.' },
    { at: 'n2', text: 'Set points to all for a finer net, or key points for a few.' },
  ],
  tracklabels: [
    { at: 'n4', text: 'Set looks to bright or what moves: the labels find other things.' },
    { at: 'n5', text: 'Say is what a label writes: {id} its number, {speed} how fast it goes.' },
  ],
  trackpin: [
    { at: 'n7', text: 'Type your own words: the poster sticks to the wall as it moves.' },
    { at: 'n6', text: 'The four places it follows: set them on the corners of what you film.' },
  ],
  spacetype: [
    { at: 'bs', text: 'The five styles of the word are the points of the Blend Space: drag them, or change their looks.' },
    { at: 'te', text: 'Type your own word: it moves between the same five styles.' },
  ],
  spacematerial: [
    { at: 'bs', text: 'Every point here is a material of the ring: drag the points, or set method to nearest for hard steps.' },
    { at: 'kn', text: 'Set shape to sphere or box: the five materials go with it.' },
  ],
  charts: [
    { at: 'ba', text: 'Rows are the bars: change a value, add a day.' },
    { at: 'lb', text: 'Type your own title.' },
  ],
  bell: [
    { at: 'hi', text: 'Reach is how near the pointer must come before the bell feels it.' },
    { at: 'os', text: 'Speed is how fast the bell swings; min and max how far.' },
    { at: 'tx', text: 'Type your own words on the sign.' },
  ],
  guest: [
    { at: 'fi', text: 'A visitor types here: field makes it a box on the page. Try it in the player.' },
    { at: 'ty', text: 'Weight0 and weight1: from how heavy to how light the letters breathe.' },
  ],
  countdown: [
    { at: 'ti', text: 'Moment is what it counts down to: set your own date and time.' },
    { at: 'sg', text: 'Set order to forward or random: the digits stretch in another order.' },
  ],
  sandgold: [
    { at: 'a', text: 'Set from to mic: the sand dances to your own sound.' },
    { at: 'p', text: 'Grains is how much sand; throw how high the music throws it.' },
    { at: 'ring', text: 'Set shape to box or sphere: the sand gathers around another form.' },
  ],
  roundballoon: [
    { at: 'c', text: 'The outline of the balloon: set shape to another one, and it blows up as that.' },
    { at: 'p', text: 'Set finish to foil or matt; pressure is how round it swells.' },
  ],
  posterwall: [
    { at: 'ta', text: 'Type your own words on the first poster.' },
    { at: 'p', text: 'Wind and gusts move the poster; breaks is how easily it tears off.' },
  ],
  unveil: [
    { at: 's', text: 'Set shape to box or torus: the cloth falls over another form.' },
    { at: 'p', text: 'Weight is how heavy the cloth is, stiff how much it keeps its folds.' },
  ],
  soundscape: [
    { at: 'a', text: 'Set from to mic: the landscape is your own sound.' },
    { at: 's', text: 'Length is how many seconds of music the landscape holds, range how high the hills.' },
  ],
  flowlines: [
    { at: 's', text: 'Length is how long a thread is; push how hard the noise bends it.' },
    { at: 't', text: 'The colour along a thread: change colour.' },
  ],
  hanging: [
    { at: 't', text: 'Type your own words: every letter hangs on a cord.' },
    { at: 'h', text: 'Length is how long the cords are, gravity how heavy the letters.' },
  ],
  trails: [
    { at: 'b', text: 'Count is how many points draw at once; life how long each one lives.' },
    { at: 'a', text: 'Seconds is how long a trail is.' },
  ],
  handpaint: [
    { at: 'cam', text: 'Allow the camera and paint in the air with your fingertips. Without a camera, paint with the mouse.' },
    { at: 'lp', text: 'Wet is how long the paint runs, dry how soon it sets, fade how long a stroke stays.' },
    { at: 'area', text: 'The round button changes the palette: click it, or move it with x and y.' },
    { at: 'ip', text: 'While nobody is there, this hand paints by itself: after is how many seconds it waits.' },
  ],
  ballpit: [
    { at: 't', text: 'Type your own word: the balls fill its letters.' },
    { at: 's', text: 'Count is the number of balls; distance on Point Relax is how big each one is.' },
  ],
  life: [
    { at: 'k', text: 'Hold the mouse down on the picture to bring cells to life. Cell is how large they are.' },
    { at: 'n', text: 'The first generation: another seed gives another history.' },
  ],
  veins: [
    { at: 'c', text: 'Look is how far a point looks ahead, turn how sharply it steers, wander how restless it is.' },
    { at: 't', text: 'Fade is how long a trail stays: longer keeps more veins.' },
  ],
  attractor: [
    { at: 'c', text: 'System picks the formulas, damp changes how tangled the orbit is. Lorenz wants size 10.' },
  ],
  neighbours: [
    { at: 't', text: 'Type your own word: every letter gets a piece of the canvas.' },
    { at: 'v', text: 'Reach makes the cells round, as bubbles; gap on the Cell Transform is the line between them.' },
  ],
  circlepack: [
    { at: 't', text: 'Type your own word: it is packed with circles.' },
    { at: 'p', text: 'Largest and smallest are the sizes of the circles; gap is the room between them.' },
  ],
  hologram: [
    { at: 't', text: 'Type your own word: it hangs in the air as light.' },
    { at: 'h', text: 'Lines is how many scan lines run through it; flicker and glitch how unsteady it is.' },
  ],
  foilcard: [
    { at: 't', text: 'Type your own word: it shines like foil.' },
    { at: 'h', text: 'Bands is how many colours run through the foil; glitter adds sparkle.' },
  ],
  timeblock: [
    { at: 'tv', text: 'Every slice of the block is a moment. Cut and slant set where and how steep the block is cut.' },
    { at: 't', text: 'Type your own word: its way through time becomes the block.' },
  ],
  timesculpture: [
    { at: 'tv', text: 'Depth is how long the sculpture is; frames how many moments it holds.' },
    { at: 't', text: 'Set shape to box or ring: the dot leaves another kind of sculpture.' },
  ],
  room: [
    { at: 'l1', text: 'The sun through the slot: change angle and elevation, and the patch of light moves over the floor.' },
    { at: 'ball', text: 'Move the ball or change its shape: the light bounces off it onto the walls.' },
  ],
  engraved: [
    { at: 'im', text: 'Give it your own photo: it is engraved in the same lines.' },
    { at: 'k', text: 'Period is how close the lines are; set type to stripes for straight ones.' },
  ],
  grooves: [
    { at: 'a', text: 'Set from to mic: your own sound cuts the grooves.' },
    { at: 'k', text: 'Period is how close the grooves are.' },
  ],
  maze: [
    { at: 'm', text: 'Rows is how many rings the maze has; set exits to open and the balls fall out.' },
  ],
  boxes: [
    { at: 'b', text: 'Boxes is how many fall; set side to 3 or 6 and they become triangles or hexagons.' },
  ],
  shards: [
    { at: 'ph', text: 'Give it your own photo: it cracks the same way.' },
    { at: 'k', text: 'Set type to fracture or impact for other shards; scale is how big they are.' },
  ],
  mobile: [
    { at: 's', text: 'Rows are the discs: change a label or a colour, add a row. Wind blows them around.' },
  ],
  stackhome: [
    { at: 's', text: 'Rows are the blocks: each row names a group and the one it hangs from.' },
  ],
  whirl: [
    { at: 'n3', text: 'Pull draws the points to the middle; set noise to vortex or curl for another whirl.' },
    { at: 'n6', text: 'Streaks blur each point along its way: set it to off to see the points sharp.' },
  ],
  sweep: [
    { at: 'cv', text: 'Turn the camera: Camera Motion turns the way it moves into blur.' },
    { at: 'b1', text: 'Shutter is how long the blur is.' },
    { at: 't1', text: 'Type your own word.' },
  ],
  lavalamp: [
    { at: 't1', text: 'Type your own word: the goop melts into its letters.' },
    { at: 'p1', text: 'Count is how many blobs float around the word.' },
    { at: 'd1', text: 'Warp is how much the whole lamp wobbles.' },
  ],
  meltgrid: [
    { at: 'b1', text: 'Set shape to box or torus: every copy in the grid follows.' },
    { at: 'r1', text: 'Columns and rows make the grid; smooth is how much the copies melt together.' },
  ],
  wordmorph: [
    { at: 't1', text: 'Type the first word here, and the second word below: one becomes the other.' },
    { at: 'l1', text: 'Speed is how fast the words change.' },
  ],
  chromedrops: [
    { at: 'p1', text: 'Count is how many drops there are.' },
    { at: 'g1', text: 'Set material to glass or clay; smooth is how much the drops flow into each other.' },
  ],
  mushrooms: [
    { at: 'm1', text: 'The shape is written as code: open it and change the numbers in it.' },
    { at: 'r1', text: 'Count is how many stand in the ring; set mode to grid for rows.' },
  ],
  coral: [
    { at: 't1', text: 'Type another letter: the coral grows out of it.' },
    { at: 'g1', text: 'Set mode to branches, mushroom or drip for another kind of growth.' },
  ],
  coralblocks: [
    { at: 'b1', text: 'The same growth as Coral, built from blocks: every round goes once through the nodes between Begin and End.' },
    { at: 'n1', text: 'Scale is how big the branches of the coral are.' },
  ],
  trailknot: [
    { at: 'l1', text: 'Three oscillators move the ball: change their speed for another knot.' },
    { at: 'v1', text: 'Fade is how soon the old part of the trail goes.' },
  ],
  drift: [
    { at: 't1', text: 'Type another letter: it is carried off in the same way.' },
    { at: 'a1', text: 'Strength is how hard the flow pulls at the letter.' },
  ],
  reaction: [
    { at: 'k1', text: 'This value feeds the second substance: a small change gives other shells.' },
    { at: 't1', text: 'Type another letter: the reaction starts from it.' },
  ],
  sponge: [
    { at: 'q1', text: 'The specks the reaction starts from: change scale for more or fewer holes.' },
    { at: 'k1', text: 'This value feeds the second substance: a small change gives another sponge.' },
  ],
  meltdown: [
    { at: 't1', text: 'Type your own word: it runs out into a puddle.' },
    { at: 'g1', text: 'Speed is how fast it melts; runny how thin it flows.' },
  ],
  slime: [
    { at: 'n2', text: 'Cohesion is how much the slime holds together; viscosity how thick it is.' },
    { at: 'g1', text: 'Set material to chrome or glass for another slime.' },
  ],
  galaxies: [
    { at: 'ci', text: 'Set end to loop or hold, or speed to 0.3: the file is played another way, and it still scrubs.' },
    { at: 'rp', text: 'Set shape to glow: every star gets a halo.' },
  ],
  splatmorph: [
    { at: 'st', text: 'Set order to random or from a place: the capture turns into the word another way.' },
    { at: 'pb', text: 'Set path to straight: the splats fly straight instead of in an arc.' },
  ],
  posters: [
    { at: 'la', text: 'The rows of the Layout are the posters: drag them on the canvas, or change the numbers.' },
  ],
  cards: [
    { at: 'la', text: 'Grid 4 is four cards a row; add a row for one more card.' },
  ],
  worlds: [
    { at: 'n2', text: 'Each point of the Blend Space is a world: drag them, or change their names.' },
  ],
};

// Puts the notes of an example in its graph, above their nodes (keeps notes that are there already).
// What an example took over from one merged into it on the demo review (29 Dec 2026, MOVED in examples.js): how to get
// what the other one showed, with a slider or a node of this one.
export const FROM = {
  flame: [{ at: 't1', text: 'House colours: put a Convert to mono and a Ramp after the Tone Map, and the fire takes the stops of the Ramp.' }],
  cards: [{ at: 'c', text: 'Add card lines to the rows of the Layout (24 make a wall) and give the comp stripes: tiles that each vary, push and flow.' }],
  spacetype: [{ at: 'ty', text: 'A Blend Space mixes anything with a number: name its points after materials (chrome, wax, ink, copper) and wire it into a Shade, and one ring moves between them.' }],
  attractor: [{ at: 'e', text: 'Swap the Strange Attractor for a Point Force that attracts to a Shape 3D (a torus): the points are pulled onto a ring and drift over it.' }],
  rainwindow: [{ at: 'pt', text: 'Rain Glass is this same rain made of blocks you can open: drops born on the peaks the rain makes.' }],
  hologram: [{ at: 'gl', text: 'Hologram is this same look made of blocks you can open: swap it in for the Holo to change its parts.' }],
  foilcard: [{ at: 'n', text: 'Hologram with look foil is this same foil made of blocks you can open: swap it in for the Holo.' }],
  ripples: [{ at: 'bg', text: 'Put an Image here instead of the colour: a photo under water that the finger stirs. Pond is the same water made of blocks.' }],
  handpaint: [{ at: 'b1', text: 'Blend multiply at 0.55: the paint lies over your camera picture. Screen at 0.4: windows of you painted onto the paper.' }],
  arrangements: [{ at: 'sh', text: 'Instead of keys: a Pointer click into a Counter and a Point Switch sets the text anew on every tap; a Point Delay lets each letter follow on a spring.' }],
  logo: [{ at: 'ra', text: 'Set edge to feather each and feather to 20: soft edges worked out from the path itself, not blurred.' }],
  timeblock: [{ at: 'vs', text: 'Set show to shell on the Time Volume: a cube of time whose sides are the edges of the picture, kept every step.' }],
  linkmap: [{ at: 'tx', text: 'Give the Text a card html and card css: every name becomes a card of your own HTML, that shows less as it gets small.' }],
  insidesphere: [{ at: 'ra', text: 'The same Falloff works on points: through a Point Style it lights only the points of a cloud that are inside the sphere.' }],
  fingerprint: [{ at: 'g', text: 'Swap the Stripes for a Tile Pattern (layout brick): rows of tiles bend around the word along the same flow.' }],
  avocado: [{ at: 'c1', text: 'A Render Mesh in place of the Volume Surface draws the model as its own triangles: sharp, and fast for big models.' }],
  tower: [{ at: 'block', text: 'Put a Mesh Mirror with x and z on after the block: model one quarter and get four.' }],
  twisted: [{ at: 'n2', text: 'As polygons: a Mesh Deform (twist, axis x) on the extruded title and a Render Mesh give sharp facets instead of a smooth surface.' }],
  loud: [{ at: 'be', text: 'Without the sound this is a bevelled title on its own: bevel is how round the rim is, rows how smooth.' }],
  islanddusk: [
    { at: 'sc', text: 'Count is how many trees stand on the land: at 500 it is a forest.' },
    { at: 'l1', text: 'Daylight: make this lamp a sun at elevation 30 and leave the Glow Lamps out; the boats and houses still answer a click.' },
  ],
  cornell: [{ at: 'all', text: 'Light it through one slot instead: a Light as sun at elevation 65 and a gap in the ceiling; all the rest of the room is lit by the bounce.' }],
  spray: [{ at: 's', text: 'Set noise to worley and fill to walls on the Volume Noise: a ball of bubble skins instead of folded gyroid.' }],
  beams: [{ at: 'g2', text: 'Fog mode screen with shafts 0.5, and the lamp behind the letters: rays found in the picture, cheaper than lit air.' }],
  paintbox: [{ at: 'fo', text: 'A cup (a Shape 3D) in place of the floor: the paints pour into one glass and mix, matte against pearl.' }],
  settle: [{ at: 'c1', text: 'Wire a Pointer into the turn of the camera to turn the glass by hand, and set antialias to temporal on the Output: the edges stay smooth while it moves.' }],
  mobile: [{ at: 'gr', text: 'Rows with a "to" column make a tree: give it the groups of the library and their nodes, and the library falls as a graph.' }],
  goop: [{ at: 'f1', text: 'The Goop node is all of this in one: with material chrome it is liquid metal.' }],
  coral: [{ at: 'c1', text: 'The same growth can be built open: a Block Begin and Block End around two Noises, the step of the growth each frame.' }],
  reaction: [{ at: 'x2', text: 'Start from many specks instead of one shape (a Noise as the start): the shells grow into a sponge.' }],
  balloons: [{ at: 'l', text: 'Set room to closed and pieces to collide on the Balloon: the letters swell, fill the room and press each other out of shape.' }],
  typedrum: [{ at: 'v', text: 'The look "Coil" on the panel (or wind 3 on the Point Pattern): the drum winds up into a ribbon of words in space, with a back of its own colour.' }],
  weights: [{ at: 'sg', text: 'The look "Bands" on the panel (order "in a direction" on the Stagger): the widths travel through the lines as bands, one after another.' }],
  loosewords: [{ at: 'c', text: 'The look "Fall" on the panel: gravity pulls the words down, and the Point Collide (edges all) is the floor they land and bounce on. Click to wake them: cold, the drag lets them sink only slowly.' }],
  kinetic: [{ at: 'lf', text: 'The look "Burst" on the panel (shape square on the Oscillator): the word bursts open on the beat and springs back.' }],
  hatchedcoral: [{ at: 'c', text: 'Take the Hatch away to see the coral lit as it is: gyroid walls of a Volume Noise inside a ball.' }],
};

export function noted(name, example) {
  const own = NOTES[name] || example?.tips || [], list = [...own, ...(FROM[name] || [])], g = example?.graph; // (tips: the notes of an example said in the example itself)
  if (!list.length) return;
  if (!g?.nodes) return;
  g.notes ||= {};
  list.forEach(({ at, text }, i) => {
    const n = g.nodes[at];
    if (!n) throw new Error(`a note of ${name} is at ${at}, which is not a node of it`);
    g.notes[`tip${i + 1}`] = { kind: 'note', x: Math.round(n.x ?? 0), y: Math.round((n.y ?? 0) - 120), w: 210, h: 100, text, colour: 'yellow', at };
  });
}

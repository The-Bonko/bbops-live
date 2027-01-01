# scenes: Scenes
Shelf: Utility

Shows one scene out of up to 8 and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene. Put keys on "pick" for a montage in the timeline, wire the "chosen" of a Point Buttons into it for a menu, or a Page In to let the page choose. A scene that is not in view is not worked out, so it costs nothing and its simulations stand still. When it comes back it starts again, or goes on where it was. Wire an "age" into the "time" of a Keys and that animation plays every time the scene comes in. For a small choice without a transition there is Switch.

## In
- scene0 (color): the picture that shows when "pick" is 0
- scene1 (color): the picture that shows when "pick" is 1
- scene2 (color): the picture that shows when "pick" is 2
- scene3 (color): the picture that shows when "pick" is 3
- scene4 (color): the picture that shows when "pick" is 4
- scene5 (color): the picture that shows when "pick" is 5
- scene6 (color): the picture that shows when "pick" is 6
- scene7 (color): the picture that shows when "pick" is 7
- pattern (mono): a transition of your own: where it is light the new scene comes first. A Gradient wipes, a Noise dissolves. It takes the place of the fade or the wipe
- every slider with a number, as "p:<name>"

## Out
- out (color)
- now (value)
- age0 (value)
- age1 (value)
- age2 (value)
- age3 (value)
- age4 (value)
- age5 (value)
- age6 (value)
- age7 (value)

## Sliders (name = start value, range)
- pick = 0 (0 to 7): the number of the scene to show; the first is 0. Its keys jump: in the timeline they are a row of blocks
- transition = "fade" (one of cut | fade | wipe): how it goes to another scene: at once, through each other, or with an edge that runs over the canvas. In a montage a cut can have its own: click it in the row of scenes above the timeline
- duration = 0.6 (0 to 10): seconds from one scene to the other. Both are worked out for that time. Another number on "pick" waits until it is over
- angle = 0 (-180 to 180): where a wipe goes, in degrees: 0 is to the right, 90 down
- soft = 0.1 (0 to 1): how soft the edge of a wipe or of a "pattern" is
- names = "" (text): names for the scenes, with commas in between (menu, map, film): the timeline shows them
- back0 = "start again" (one of start again | go on): what scene 0 does when it comes back into view: its simulations start again, or go on where they were
- back1 = "start again" (one of start again | go on): what scene 1 does when it comes back into view: its simulations start again, or go on where they were
- back2 = "start again" (one of start again | go on): what scene 2 does when it comes back into view: its simulations start again, or go on where they were
- back3 = "start again" (one of start again | go on): what scene 3 does when it comes back into view: its simulations start again, or go on where they were
- back4 = "start again" (one of start again | go on): what scene 4 does when it comes back into view: its simulations start again, or go on where they were
- back5 = "start again" (one of start again | go on): what scene 5 does when it comes back into view: its simulations start again, or go on where they were
- back6 = "start again" (one of start again | go on): what scene 6 does when it comes back into view: its simulations start again, or go on where they were
- back7 = "start again" (one of start again | go on): what scene 7 does when it comes back into view: its simulations start again, or go on where they were

## Used in (3, the recipes and the smallest first)
- example "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile"
- example "Figure as splats: a modelled figure drawn by a ray through every pixel, or as discs on its skin"
- example "Menu: a bar that goes to three scenes"

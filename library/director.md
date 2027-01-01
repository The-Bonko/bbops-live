# director: Director
Shelf: Utility

Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke on a if b = 0": from home to smoke when a click comes in on a, while b is 0. Wire its "state" into the "pick" of a Scenes and the Scenes shows the scene of that state, with a fade or a wipe that a cue may give ("with wipe 0.8"). "age" is the seconds in this state, "on0" to "on7" are 1 while it is in that state. What makes a cue go: "on a" (a click: an age that starts again, as the "click" of a Button), "when a > 0.5" (the moment that becomes true), "after 3" (seconds in the state) and "at end" (the comp in view has played its length). "any > home ..." goes from every state. The comps of the states one cue away are built in advance, so a click does not wait for them. It is the "decide" of scene logic (feel > decide > move > state): wire its "state" into the "state" of a node with states and that node goes to the state with the same name (by number when no name is the same), on its spring; every node wired so is a follower, and "Save state" in the States view keeps a state on all of them.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- a (value): a number the cues call "a": a click, a "chosen", a Page In, a slider
- b (value): a number the cues call "b": a click, a "chosen", a Page In, a slider
- c (value): a number the cues call "c": a click, a "chosen", a Page In, a slider
- d (value): a number the cues call "d": a click, a "chosen", a Page In, a slider
- e (value): a number the cues call "e": a click, a "chosen", a Page In, a slider
- f (value): a number the cues call "f": a click, a "chosen", a Page In, a slider
- g (value): a number the cues call "g": a click, a "chosen", a Page In, a slider
- h (value): a number the cues call "h": a click, a "chosen", a Page In, a slider
- no slider takes a wire

## Out
- state (value)
- age (value) "event"
- on0 (value)
- on1 (value)
- on2 (value)
- on3 (value)
- on4 (value)
- on5 (value)
- on6 (value)
- on7 (value)

## Sliders (name = start value, range)
- states = "home, one, two" (text): the names of the states, with commas in between; the first is state 0. At most 8
- cues = "home > one on a\none > home on b\ntwo > home after 5" (text): one cue a line: "from > to" and what makes it go: "on a", "when a > 0.5", "after 3" or "at end", then perhaps "if b = 1" and "with fade 0.6" (or cut, or wipe with seconds and an angle). "any" as from is every state. # starts a note
- start = 0 (0 to 7) [takes no wire]: the state it is in at the start; the first is 0
- ahead = "next" (one of next | asked): "next" builds the comps of the states one cue away before the first picture, so a cue never waits for them. "asked" builds only the state it starts in, and the others when a cue goes there (the first picture comes sooner; a cue to a heavy comp then waits for it). For a page with many heavy states

## Used in (7, the recipes and the smallest first)
- recipe "A game round"
- example "Director: hover and click the button, it opens and springs back (a small state machine)"
- example "A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"

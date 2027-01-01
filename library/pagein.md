# pagein: Page In
Shelf: Page

A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk. The page says bbopsLive.input("scene", 2), or sends the event "bbops-live:input" with { name, value }, and every Page In with that name gives 2. Wire it into the "pick" of a Scenes and the page chooses the scene. "age" is the seconds since the page gave something, as the "click" of a Pointer. The page can give words too, for a Text with {name}, and a Text people type in gives them itself: "length" is how many letters there are. An Event Out with the same name anywhere in the project is heard too, one step after it fires. A comp that is out of view keeps only the last message, and hears it the step it is back.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- length (value)
- out (value)
- age (value) "event"

## Sliders (name = start value, range)
- name = "scene" (text): the name the page uses
- value = 0 (-1000 to 1000): what it gives until the page gives something

## Used in (5, the recipes and the smallest first)
- example "HTML: an info panel of your own HTML and CSS, on a living ground"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"

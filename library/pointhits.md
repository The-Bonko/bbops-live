# pointhits: Point Hits
Shelf: Points

Says when points touch a shape, between Points Begin and Points End: the coins a player picks up, the bullets that reach an enemy, the sparks that land on a logo. It keeps nothing out, as a Point Collide does; it only feels the touch. Wire the "distance" of a Shape into "distance" (a point touches when its edge reaches inside) or a picture into "mask" (when its middle lies where the mask is above a half). A visit counts once: a point that stays inside is not counted again until it has left. "then" says what happens to the point: nothing, it dies, or it gets a push away from the shape. Unless it dies it carries a number of its own ("name"): 1 while it touches, fading after it has left, for a Point Style, a Ramp or a Point Value. For the game: "hits" is how many points came in at this step, "count" how many since the start (wire it into the "a" of a Text that says "{a}"), and "hit" is an event, the seconds since the last one: into a Counter, an Event, a Director or the "time" of a Keys.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points that can hit: coins, bullets, sparks
- distance (mono): what they hit, as a distance: how far each place is from the edge, in pixels, negative inside (the "distance" of a Shape that a Controls steers, say). A point touches when its edge, by its size, reaches inside
- mask (mono): what they hit, as a picture: a point touches where the mask is above a half at its middle. With a distance as well: either of the two
- the sliders margin, as "p:<name>"

## Out
- out (points)
- hits (value)
- count (value)
- hit (value) "event"

## Sliders (name = start value, range)
- then = "nothing" (one of nothing | die | push): what happens to a point that comes in. "nothing": it goes on, and only carries its number. "die": its life ends there, as with a Point Kill (a coin that is taken, a bullet that has hit). "push": it gets a kick away from the shape
- margin = 0 (-200 to 400): for a distance: a point touches from this far outside the edge, in pixels (the reach of a hand that picks up). Negative: only when it is that deep inside
- push = 400 (-8000 to 8000) [takes no wire] [only when then is push]: for "push": the speed a point gets at the hit, in pixels per second, away from the shape (along its distance). Negative pulls it in. A mask has no direction: the point is then sent back the way it came
- shrink = 0.15 (0 to 10) [takes no wire] [only when then is die]: for "die": seconds in which the point shrinks away before it is dead
- after = "gone" (one of gone | born again) [only when then is die]: for "die", what comes then: the point is gone for good (a coin), or it is born again at the source (a bullet, an enemy that comes back)
- name = "hit" (text): the name of the number each point carries: 1 while it touches, fading to 0 after it has left. Point Style, Ramp, Point Kill ("its number") and Point Value read it
- fades = 0.5 (0 to 10) [takes no wire] [only when then is nothing or push]: how many seconds that number takes to fade to about a third, once the point has left

## Used in (3, the recipes and the smallest first)
- recipe "Collect with a hit"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"

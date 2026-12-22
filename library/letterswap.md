# letterswap: Letter Swap
Shelf: Points

Now and then a letter shows another letter for a moment. Put it in front of a Render Type, which draws them. Behind a Point Walk, "while: on the way" lets it happen only while a letter walks, so the words are right before and after. The text itself does not change: a screen reader and a search find the real words.

## In
- points (points): the points of a Text, with any nodes for points in between
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- chance = 0.4 (0 to 1): how often it happens: at every moment this part of the letters changes
- every = 1 (0.05 to 60): how many seconds there are between two moments of a letter. Every letter has its own
- hold = 0.35 (0.01 to 60): how many seconds it shows the other letter (as long as "every" at most)
- while = "always" (one of always | on the way): when it may happen: always, or only while a number of the point lies between 0 and 1, as while it walks
- name = "walk" (text): for "on the way": the name of that number. A Point Walk writes "walk", a Stagger "t"
- from = "the text" (one of the text | letters of your own): which letters it takes: those of the text itself, or the ones you type
- letters = "abcdefghijklmnopqrstuvwxyz" (text): the letters it picks from, one after another, without spaces
- seed = 1 (0 to 99): another seed, other letters at other moments

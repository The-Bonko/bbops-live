# sharpen: Sharpen
Shelf: Filter

Makes edges crisper: adds what the input has more than its surroundings. Of a picture it changes the colour and leaves the coverage alone.

## In
- source (any): what to make crisper
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- amount = 1 (0 to 5): how much to add
- reach = 2 (0.5 to 30): how wide a detail is that gets sharper

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

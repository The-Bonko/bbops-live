# blockbegin: Block Begin
Shelf: Simulate

The start of a block. It gives what its Block End held one step ago, so the nodes between the two work on their own result, step after step: feedback. On the very first step it gives "init". Without a Block End it only passes "init" on.

It is one of a pair: give it "block": "<id of its Block End>" beside its "type", or it remembers nothing.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- init (any): what the block starts from; nothing wired is empty

## Out
- out (as its input)

## Used in
- recipe "Datamosh"
- recipe "An ink trail"
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Marbling: drops of ink that push each other into rings, combed by hand"
- example "Life: cells that are born and die by their neighbours"
- example "Coral from blocks: the same growth, built open"
- example "Drift: a letter that is carried off on a flow"
- example "Reaction: two substances that grow shells inside shells"
- example "Sponge: the same reaction from many specks"

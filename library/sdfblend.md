# sdfblend: SDF Blend
Shelf: Combine

Joins two distance fields (a Shape's "distance", or Mono to SDF): "union" is both shapes, "intersect" only where they overlap, "subtract" is a without b. "smooth" is a union that rounds the join over "radius" pixels.

## In
- a (mono) "distance": the first distance field
- b (mono) "distance": the second distance field
- every slider with a number, as "p:<name>"

## Out
- out (mono) "distance"

## Sliders (name = start value, range)
- mode = "union" (one of union | intersect | subtract | smooth): both shapes, only where they overlap, a without b, or both with a rounded join
- radius = 30 (0.5 to 400): smooth: how far from the join it rounds, in pixels

## Used in
- recipe "A bottle from its outline"

# Art prompt: Blunderhelm revamp, step one (ground + Tavern test)

**Goal:** the town must look like an illustration from the same comic book as the characters: a lived-in, slightly dysfunctional kingdom, not a pristine toy village. Keep the camera angle, the map layout, every file name, size and position from `docs/town-art/README.md` and `manifest.json`. Only the art changes. Reference for art direction: Alex's central-square drawing (`docs/town-art/revamp-reference.png`).

## Art direction (applies to everything)

| | Now | Wanted |
|---|---|---|
| Lighting | Bright and uniform | Warm directional sunlight from the **upper left**; forms shaded on their lower-right sides; shadows slightly cool (blue-violet), never black |
| Ground | Repeating peach cobblestones | Worn stone, dirt, weeds, irregular paving |
| Grass | Saturated lime | Muted olive and deeper natural greens |
| Buildings | Clean, regular geometry | Crooked roofs, asymmetry, weathered and patched materials |
| Line | Thin, even | Thick, confident ink lines with weight variation, like the characters |

Still a cheerful daytime scene, just with depth and grime. No text, no UI.

**Do not paint cast shadows of buildings, trees or props onto the terrain.** The game casts those itself from each sprite, so painted ones would double up. Self-shading on the objects themselves (under eaves, inside doorways, the shaded side of walls) is wanted.

## A. Terrain (replace the 6 tiles, same names and sizes: `town_terrain_r{row}_c{col}.png`, 1024 × 1024, seamless across all edges)

- **Base ground:** desaturated, earthy dirt and packed earth with variation in tone. Large areas must not read as a repeating pattern.
- **Paving:** irregular patches of larger, worn cobblestones in the central square and along main routes, broken up by dirt, with missing stones, cracks and puddle stains. No uniform cobble texture.
- **Paths:** dirt tracks between buildings with wheel ruts and footprints.
- **Edges:** moss and weeds where the paving meets grass and where building plots sit (around foundations), scattered pebbles, small rocks, the occasional dropped item (a horseshoe, a turnip).
- **Grass:** muted olive to deep green, with clumps, clover and a few wildflowers. Not lime.
- **River:** keep its course; slightly deeper, less candy turquoise water, muddy banks.
- Keep every building plot clear and flat where it is now.

## B. Tavern (test building: replace `bld_tavern.png`)

Size up to **600 × 520 px**; keep the door and foot line in the same place in the world (world foot y ≈ 826, centred on x ≈ 1225). Tell us the new local foot y.

- Crooked, sagging red-tile roof with missing and patched tiles; a lopsided chimney with a pipe.
- An **oversized hanging beer mug** sign, foaming over.
- Uneven half-timber beams, plaster cracked in places, a window with a broken shutter, warm light glowing inside.
- Outside: a bench and table with two cheerful drunk customers clinking mugs, a tipped-over barrel leaking beer, flower boxes.
- Distinct silhouette: it should be recognisable as "the tavern" from its shape alone at phone size.
- Deliver also **bld_tavern_light.png**: just the warm window/door glow as a transparent overlay at the same size, so the game can pulse it gently in the evening later.

## C. Delivery

- Same folder and names as before (`assets/art/town/layered/`), transparent PNGs except terrain.
- Update `manifest.json` (tavern size and foot y) and the README table.
- Before/after preview of the whole map and of the central square at phone framing (390 × 844 crop around the fountain).

## Next (after we evaluate this step)

Smithy (dark stone, soot, oversized chimney, fiery interior), Market (patched fabric, uneven poles, overflowing baskets, fruit on the ground), Adventurers' Guild (imposing stone, blue banners, cluttered notice board), Town Gate (weathered uneven towers, vegetation, a sleeping guard on the wall), then the rest of the town in the same style. NPC strips at least 25–40% larger in pixels so they stay crisp when the game draws them bigger.

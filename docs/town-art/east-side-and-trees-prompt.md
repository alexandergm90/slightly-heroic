# Town art, next round: east side, trees, top wall

The square, Tavern, Smithy, Market and Guild now match the revamp look (weathered, muted, warm sun from
the upper left, cool shadows to the lower right). The east side and the vegetation still read as the
older, brighter, cleaner style. This round brings them in line. Keep everything in
`assets/art/town/layered/` and update `manifest.json` the same way as before.

## Rules that stay the same
- Same world (3072 x 2048), same camera, same footprints and foot lines unless noted, so the code keeps working.
- Light from the upper left. No cast shadows painted into the sprites: the game bakes cast shadows
  and foundation shadows itself. Soft ambient occlusion at the base is fine.
- Muted, weathered palette: grime at the base of walls, worn edges, moss, sun-bleached roofs.
  No pure saturated colours, no glossy highlights, no thick black cartoon outlines.
- Transparent PNG, same resolution scale as the current sprites.

## 1. East side buildings (restyle, keep size and position)
| Sprite | Box (x, y, w, h) | Notes |
|---|---|---|
| bld_castle | 2260, 0, 780, 560 | Older stone, darker slate roofs, banners faded, a little ivy. Should feel heavy and distant. |
| bld_guildhall | 2085, 490, 560, 460 | Timber and stone hall, a worn crest over the door, notice board by the steps. |
| bld_arena | 2210, 865, 820, 560 | Weathered wooden stands and stone base, patched canvas awnings, sand floor scuffed. |
| bld_house_a..e | 260 x 240 each | Five houses that do not look like copies: vary roof colour, chimneys, a shed, washing line, a broken shutter. |

## 2. Trees: 8 to 10 new variants
Replace the single `trees` sheet with a sheet of 8 to 10 variants so the forest edge stops repeating:
- Deeper, cooler greens (olive and blue-green), darker in the canopy core, sunlit tips upper left.
- At least: 3 broad oaks, 2 tall pines, 1 birch, 1 crooked/leaning tree, 1 dead or half-dead tree,
  1 low bush cluster, 1 stump with mushrooms.
- Sizes from about 140 to 280 px tall. Trunk base clearly visible so depth sorting by foot line works.
- List each in the manifest as a frame of the `trees` sheet (same format as now), and re-place the
  existing tree placements using a mix of variants (no two neighbours the same).

## 3. Break up the top wall
The `walls` placements along y = 237 repeat the same segment 8 times. Provide 3 or 4 wall segment
variants (a cracked segment, one with ivy, one with a small tower or buttress, one partly collapsed
with rubble) and re-place them so no variant repeats next to itself.

## Deliver
Update the PNGs and `manifest.json`, then note the round in `docs/town-art/README.md`.

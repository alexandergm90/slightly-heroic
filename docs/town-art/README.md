# Blunderhelm town art

The world is 3072 × 2048 pixels. The origin is the upper left and y increases downwards. All names in `manifest.json` are PNG filenames without the extension. The sample layout follows the reference drawing approximately. Coordinates are for these sprites and can differ from the original flat map.

## Shared HUD and navigation

Tap the portrait to open the Hero profile. Tap the name, level or XP bar to switch heroes. The five tabs retain their destinations. The crown, potion, book and cog mark the existing More menu.

The HUD reserves 78 logical pixels above the game and the navigation bar reserves 82 below it, plus safe areas. Balances stack below a game width of 418 pixels. Both layouts reserve room for values such as `12.5K`. The accessible currency labels retain the full amounts.

![Earlier HUD on the left and updated HUD with sample progress and mail on the right](hud-update/compare-phone.png)

[Same values on both sides](hud-update/compare-default.png) · [320 px](hud-update/narrow.png) · [430 px](hud-update/wide.png) · [More menu](hud-update/more.png)

The previews are Expo web captures. The filled example uses sample data for level 42, 375 of 600 XP, two balances of 12,500 and three unread letters. The character API exposes saved XP. The game has no level targets, gem balance or mailbox service yet. With those fields absent, the bar stays empty, gems show zero and the envelope stays unsealed.

The HUD reads `xp`, `xpForNextLevel` and `gems` from the selected hero. A positive account `unreadMailCount` places `icon_unread.png` over the plain `icon_inbox.png` and enables the unread count on tap. Both images are 192 × 192. Keep the seal separate so a read inbox has no notification.

## West district, stables and festival grounds

The Alchemist, Barber, watermill and stables now use the east district’s muted roof colours, weathered timber and worn stone. The bridge, horses, haystack and festival decorations share the same treatment. The festival green keeps its six benches, open entrance and clear centre for seasonal props.

![Western shops before and after at 390 × 844](west/compare-shops.png)

[Watermill](west/compare-west.png) · [Bridge and stables](west/compare-stables.png) · [Festival grounds](west/compare-festival.png) · [Full west district](west/compare-district.jpg) · [Festival detail](west/compare-green.jpg) · [Compare maps](west/compare-world.jpg) · [Current full map](blunderhelm.jpg)

The phone comparisons are Expo web captures. The district and map views use fixed poses and simulated game lighting. Earlier art appears on the left, or above in the festival detail.

All placement boxes, foot lines, frame indices and effect attachments are unchanged, so this round uses the existing manifest. The rotating wheel remains a separate 224 × 224 image. Its 185 × 185 placement starts at (43, 208) within the workshop and turns around (135.5, 300.5). Both horses stay separate from the stable.

Only the bridge changed in `walls.png` (frame 6). In `decor.png`, the haystack (5), chicken standard (7) and bunting (8) changed. The standards and bunting remain independent of `fest_ground.png`.

## East district, woodland and north wall

The castle now has weathered masonry, dark slate and faded chicken banners. The timber Guild Hall has a worn lion crest and a notice board beside the steps. Patched awnings shelter the arena stands. The five cottages have distinct roofs and details including a woodshed, washing line and broken shutter.

All eight building PNGs retain their original boxes and foot lines. The world, camera, terrain, effect attachments and placement rectangles are unchanged. The game still casts shadows from the sprites.

![Eastern district at 390 × 844, previous art on the left](east/compare-phone.png)

[Arena and housing on phone](east/compare-housing.png) · [Full east district](east/compare-east.jpg) · [North wall](east/compare-wall.jpg) · [Compare maps](east/compare-world.jpg) · [East round full map](east/world.jpg)

The phone views are Expo web captures. The map comparisons use fixed poses and simulated lighting without the HUD. Earlier art appears on the left, or above in the north wall comparison.

### Sheet frames

Read frame indices from zero in [manifest.json](../../apps/mobile/assets/art/town/layered/manifest.json). Each placement keeps its original center, size and depth. Only its frame index can change.

| Sheet | Grid and cell size | Frames |
| --- | --- | --- |
| [trees.png](../../apps/mobile/assets/art/town/layered/trees.png) | 5 × 2, 242 × 286 px | 0–2 broad, forked and knotted oaks, 3–4 open and dense pines, 5 birch, 6 leaning tree, 7 half-dead tree, 8 bush cluster, 9 mushroom stump |
| [walls.png](../../apps/mobile/assets/art/town/layered/walls.png) | 3 × 4, 384 × 288 px | 0 cracked, 9 ivy, 10 buttress, 11 partial collapse. Frames 1–8 retain their original artwork and indices. |

Vegetation silhouettes range from 140 to 280 px in the source sheet. Their bases sit three pixels above the cell bottom. The 209 placements use all ten frames. The distribution was checked for repeats among neighbors at both trunk and canopy height. The eight north wall sections at y = 237 use frames 10, 0, 9, 0, 11, 10, 9 and 0 from west to east.

## Character visibility and town lighting

The town renderer enlarges the hero and ground characters by 15% around their feet. It inks their silhouettes and draws contact shadows beneath them. The player's gold ring follows the feet and the chevron follows the hero above the head. Scenery casts softer blue-violet shadows. The terrain and building images are unchanged.

Permanent labels mark the Town Gate, Tavern, Smithy, Market and Adventurers’ Guild. The fountain still responds with its joke, and future buildings still open their information screens.

These are Expo web captures with the same sample hero and camera framing. The earlier view is on the left. Walking positions and animation frames vary.

![Town square at 390 × 844 before and after the visibility changes](readability/compare-390.png)

[320 × 690](readability/compare-320.png) · [430 × 932](readability/compare-430.png) · [Full resolution before](readability/before@2x.png) · [Full resolution after](readability/after@2x.png)

## Quieter roads and town square

The six terrain PNGs and their runtime JPEG copies now use larger paving stones, open stretches of packed earth and faint cart tracks. More detail remains near foundations and vegetation. Buildings, characters, shadows, labels, effects and world positions are unchanged.

The web app screenshots use the same sample hero and 390 × 844 camera framing. The previous ground is on the left. Moving characters can differ between captures.

![Town square before and after the ground change](ground/compare-phone.png)

[Before](ground/before-phone.png) · [After](ground/after-phone.png) · [Fixed poses without HUD](ground/compare-fixed.png) · [Square detail](ground/compare-square.jpg) · [Compare maps](ground/compare-world.jpg) · [Ground round full map](ground/world.jpg)

Local ground contrast fell about 68% across five samples around the square and its approaches. This measures the PNG terrain alone. The pooled RMS difference between luminance and its Gaussian blur (9 px sigma) fell from 38.8 to 12.5 on an 8-bit scale. Sample rectangles in world pixels, given as (left, top, width, height), were (1090, 914, 320, 130), (1640, 905, 340, 115), (1430, 1050, 110, 343), (1480, 550, 48, 270) and (1060, 1410, 400, 55).

## HUD, navigation and building labels

These screenshots come from the web app at a 390 × 844 phone viewport. Each pair uses the same sample hero, currency values and camera position. Moving characters can be in different poses. The original interface is on the left.

![Town square HUD before and after](hud/compare-square.png)

[Western district and two-line labels](hud/compare-west.png) · [Narrow phone](hud/after-320.png) · [Wide phone](hud/after-430.png)

The 18 interface PNGs retain their original sizes and filenames. The app still draws the text, positions the controls and handles input. The HUD and navigation artwork is shared across in-game screens.

## Remaining districts, scenery and townspeople

The current town keeps every world placement, building foot line and effect attachment from the previous round. The 16 character and animal strips have approximately 37.5% more pixels along each axis. Their frame counts and displayed sizes are unchanged. The water wheel is a separate rotating sprite. The fountain stream, basin ripple, forge fire, smoke and Tavern light remain separate.

| View | Before | After | Side by side |
| --- | --- | --- | --- |
| Whole town, 3072 × 2048 | [Step two](step-two/world.jpg) | [Step three](step-three/world.jpg) | [Compare maps](step-three/compare-world.jpg) |
| Fountain, 390 × 844 | [Step two](step-two/after-phone.png) | [Step three](step-three/after-phone.png) | [Compare phone views](step-three/compare-phone.png) |

[West and watermill](step-three/compare-west.jpg) · [Castle and arena](step-three/compare-east.jpg) · [Festival and housing](step-three/compare-south.jpg) · [Central square](step-three/compare-square.jpg)

The comparisons use the same PNG terrain, camera, fixed animation poses, colour grading and simulated game shadows on both sides. The previous views reproduce the step-two art preview. The app reads JPEG terrain copies from the sibling `terrain/` folder. Those copies now match the approved PNG terrain. Refresh the JPEG copies whenever the master tiles change.

![Whole town before on the left and after on the right](step-three/compare-world.jpg)

## Smithy, Market, Adventurers’ Guild and Town Gate

The four replacement sprites retain their original dimensions, world positions and foot lines. The Smithy supplies the glowing hearth and chimney. The flames, smoke and hammering smith still animate separately. The sleeping guard belongs to the gate sprite. The two standing guards and the market merchant remain separate.

| View | Before | After | Side by side |
| --- | --- | --- | --- |
| Whole town, 3072 × 2048 | [Ground and Tavern](step-one-world.jpg) | [Step two](step-two/world.jpg) | [Compare maps](step-two/compare-world.jpg) |
| Fountain, 390 × 844 | [Ground and Tavern](after-phone.png) | [Step two](step-two/after-phone.png) | [Compare phone views](step-two/compare-phone.png) |

[Inspect the central square at full size](step-two/compare-square.jpg)

![Central square before on the left and after on the right](step-two/compare-phone.png)

## Ground and Tavern comparison

| View | Before | After |
| --- | --- | --- |
| Whole town, 3072 × 2048 | [Original](before-world.jpg) | [Revised](step-one-world.jpg) |
| Fountain, 390 × 844 | [Original](before-phone.png) | [Revised](after-phone.png) |

[Compare the whole town side by side](compare-world.jpg)

![Fountain before on the left and after on the right](compare-phone.png)

Both stills use the same camera, the app’s colour grading and simulated runtime shadows. They omit the HUD, labels and player puppet. The terrain PNGs contain no cast shadows from buildings, vegetation or props.

The Tavern doorway is centred at world (1225, 826). Its local foot line is 468 px from the top. For an evening pulse, draw `bld_tavern_light.png` over the Tavern at the same origin and scale, using screen blending and varying opacity. The overlay contains only light from the windows and doorway. It is optional and stays off in the daytime previews.

## Assemble the world

1. Place the six opaque terrain tiles at (column × 1024, row × 1024). Both indices start at zero.
2. Draw each building at its listed upper-left position. Merge the buildings and `placements` into one list, sorting from low to high by building `worldFootY` or placement `z`. Sort moving characters by the world y of their feet. Clip scenery at the world edges.
3. For each placement draw cell or frame `i` into (x, y, w, h). Flip horizontally inside that rectangle when `flip` is true. The preview uses still frames. The two gate guards reuse one idle strip.
4. The four stakes are on the terrain. To clear a stake, draw its 44 × 44 cell from `plot_ground.png` at (x − 22, y − 44) using its `futurePlots` entry. The separate stake is the last cell of `decor.png`.

## Building foot lines

Local foot y is measured from the top of the PNG at the front wall or base. For the festival green it follows the front fence. These are visual depth anchors. Add the sprite's current world y to its local foot y after accounting for scale.

| File | Pixels | World top left | Local foot y | World foot y |
| --- | --- | --- | ---: | ---: |
| `bld_gate.png` | 420 × 360 | 1330, 180 | 319 | 499 |
| `bld_tavern.png` | 600 × 520 | 925, 358 | 468 | 826 |
| `bld_smithy.png` | 460 × 400 | 1535, 500 | 361 | 861 |
| `bld_guild.png` | 460 × 400 | 1550, 1010 | 349 | 1359 |
| `bld_market.png` | 400 × 340 | 1015, 1065 | 305 | 1370 |
| `bld_fountain.png` | 220 × 200 | 1405, 840 | 180 | 1020 |
| `bld_alchemist.png` | 360 × 420 | 320, 360 | 377 | 737 |
| `bld_barber.png` | 360 × 300 | 430, 775 | 264 | 1039 |
| `bld_workshop.png` | 540 × 400 | 85, 1010 | 332 | 1342 |
| `bld_stables.png` | 480 × 420 | 490, 1360 | 365 | 1725 |
| `bld_castle.png` | 780 × 560 | 2260, 0 | 457 | 457 |
| `bld_arena.png` | 820 × 560 | 2210, 865 | 496 | 1361 |
| `bld_guildhall.png` | 560 × 460 | 2085, 490 | 368 | 858 |
| `fest_ground.png` | 800 × 420 | 1470, 1430 | 380 | 1810 |
| `bld_house_a.png` | 260 × 240 | 2730, 1570 | 211 | 1781 |
| `bld_house_b.png` | 260 × 240 | 2320, 1600 | 211 | 1811 |
| `bld_house_c.png` | 260 × 240 | 810, 305 | 211 | 516 |
| `bld_house_d.png` | 260 × 240 | 1950, 232 | 211 | 443 |
| `bld_house_e.png` | 260 × 240 | 1260, 1795 | 211 | 2006 |

## Sheets and animation

Read sheet cells left to right, then top to bottom. The manifest lists their names in order. Strips run horizontally from frame zero. Anchors are in frame pixels. Scale them with the destination rectangle. Mirror the right-facing walks for leftward travel. The chase contains both runners. The horses are separate still sprites.

The `attachments` rectangles are relative to each building. The daytime overlays are already included in `placements`. The optional Tavern light appears only in `attachments` and `singles`. Use the relative rectangles when moving a building. Rotate the mill wheel about its centre. The fountain stream includes its splash and the ripple sits beneath it.

| Strip | Frame pixels | Frames |
| --- | --- | ---: |
| `flower_woman_walk.png` | 220 × 220 | 2 |
| `traveller_walk.png` | 220 × 220 | 2 |
| `adventurer_walk.png` | 220 × 220 | 2 |
| `merchant_walk.png` | 220 × 220 | 2 |
| `chicken_walk.png` | 154 × 154 | 2 |
| `chicken_peck.png` | 154 × 154 | 2 |
| `chicken_flap.png` | 154 × 154 | 2 |
| `bird_flap.png` | 154 × 154 | 2 |
| `merchant_chase.png` | 440 × 292 | 3 |
| `fisherman_boot.png` | 330 × 330 | 3 |
| `forge_fire.png` | 112 × 112 | 3 |
| `fountain_stream.png` | 68 × 108 | 3 |
| `river_sparkle.png` | 80 × 80 | 3 |
| `chimney_smoke.png` | 168 × 196 | 4 |
| `basin_ripple.png` | 144 × 80 | 2 |
| `watermill_wheel.png` | 224 × 224 | 1 |
| `flag_blue.png` | 168 × 120 | 3 |
| `flag_red.png` | 168 × 120 | 3 |
| `guard_idle.png` | 220 × 220 | 2 |
| `guard_run.png` | 220 × 220 | 2 |
| `merchant_wave.png` | 220 × 220 | 2 |
| `smith_hammer.png` | 264 × 286 | 3 |
| `adventurer_snore.png` | 264 × 286 | 3 |
| `wizard_fire.png` | 264 × 286 | 3 |

## HUD

Use 40 px insets on all sides of `hud_top.png` and 30 px on `label_plate.png`. Draw labels and values in the app. Place the portrait behind the open ring. Inset the XP fill inside the trough and clip its width to the current fraction. The quest punctuation and map X are intentional pictograms.

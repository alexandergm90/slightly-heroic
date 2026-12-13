# The Tipsy Hen: art brief (for Codex)

Slightly Heroic is a humorous illustrated fantasy mobile RPG. The Tavern, **The Tipsy Hen**, is where players pick adventures, walk to them and come back victorious or (more often) slightly less so. The screen flow is in `docs/tavern-spec.md`, section 11.

**Match the existing art exactly:**
- vintage comic-album ink with thick warm near-black outlines (`#2b1d14`);
- flat cel shading with angular shadows and light pen hatching;
- chunky, readable shapes;
- big heads, short legs;
- funny, never grim.

References:
- `apps/mobile/assets/art/tavern/` (background, sleeping barkeep, cat, fire);
- `apps/mobile/assets/art/mine.webp` (a painted scene background);
- `apps/mobile/assets/art/characters/goblin/` (how a character is cut into parts);
- `apps/mobile/assets/ui/goblin.png` (enemy portrait style);
- `apps/mobile/assets/art/items/icons/` (icon style).

**Rules:**
- Keep every file name and size below exactly. The app will load these paths; dropping files in must be enough.
- Transparent PNG unless the file is a JPG. No baked drop shadows on characters or props (the app draws ground shadows).
- Do not change code, game data or existing assets, unless a section says to.
- **Not needed:** pictures of the hero. The player's hero is always drawn live from the modular character parts, including the walking, victory and defeat poses.

---

## 1. The Tipsy Hen interior (`apps/mobile/assets/art/tavern/`)

The scene reuses `tavern_bg.jpg` (1290×2796, counter on the left, fireplace on the right) plus these layers. All positions are in `tavern_bg.jpg` pixels.

### 1a. Counter front overlay

- `tavern_counter_front.png`: **1290×2796**, transparent everywhere except the front of the bar counter.
- Copy the counter from `tavern_bg.jpg` pixel-for-pixel (roughly x 0–520, y 870–1150, from the counter top edge down to the floor), so that a character placed behind it is hidden from the waist down.
- Feather the cut edge by 1–2 px. Nothing else in the image.

### 1b. Gunther the barkeep, awake (8 files)

- **Character:** the same man as `tavern_barkeep.png`, the one asleep on the bar:
  - bald on top, grey tufts at the sides;
  - a huge ginger handlebar moustache, red nose;
  - cream shirt with rolled sleeves, red waistcoat with gold buttons.
- **Pose:** awake, standing behind the counter, drawn from the hips up and facing three-quarters toward the right of the screen.
- **Format:** each file is **900×900**, character centred horizontally, with his waist at y ≈ 760. The bottom 140 px sits behind the counter overlay, so it can be rough.
- Keep his head, shoulders and outline in **exactly the same place in every file**, so swapping files reads as an expression change, not a jump.

| File | Expression / action |
|---|---|
| `gunther_idle.png` | Friendly, slightly smug half-smile, hands on the counter |
| `gunther_polish_a.png` | Polishing a pewter mug with a rag: mug at chest height, rag on the left side |
| `gunther_polish_b.png` | Same, the rag moved to the right side of the mug (2-frame loop with `_a`) |
| `gunther_laugh.png` | Head thrown back, eyes shut, belly laugh |
| `gunther_unimpressed.png` | One eyebrow raised, flat mouth, arms folded |
| `gunther_surprised.png` | Eyebrows up, moustache flared, mug held mid-air |
| `gunther_point.png` | Pointing with his thumb over his shoulder (toward the door), knowing look |
| `gunther_portrait.png` | **384×384**: his head and shoulders for an offer card (he is also a quest giver; same rules as section 2) |

### 1c. The sign

- `tavern_sign.png`: **640×560**.
- A hanging wooden sign on two short iron chains. It reads **"The Tipsy Hen"** in chunky carved letters.
- Show a cross-eyed hen holding a frothy mug, perched on the lettering.
- The chains' hook points must be at **(320, 0)**, top centre; the app swings it around that point.
- It's placed with its top at y 120, centred at x 645, over the chicken banner.

### 1d. A few regulars (optional, nice to have)

- `tavern_patrons.png`: **1290×700**.
- Three or four seated silhouettes in warm shadow: a dwarf face-down in his soup, two farmers arguing, a hooded "mysterious stranger" who is clearly just shy.
- They are drawn at y 620–1320, between the background and the counter. Keep them darker and lower-contrast than the foreground.

The existing `tavern_cat*.png` and `tavern_fire_*.png` are reused as they are. The chicken that hops onto the counter reuses `art/characters/chicken/`.

---

## 2. Quest givers (`apps/mobile/assets/art/givers/`)

There are seven recurring townsfolk (Gunther is the eighth, done in 1b). Each gets three files:

| File | Size | Use |
|---|---|---|
| `<key>_portrait.png` | 384×384 | Offer card. Head and shoulders, face filling most of the frame, may break slightly out of a rounded frame at the top. |
| `<key>_ask.png` | 1024×1024 | Quest details. From the waist up, asking for help: worried, upset or scheming to match the character. Feet not needed. |
| `<key>_happy.png` | 1024×1024 | Victory screen. Same framing and the same position as `_ask`, now delighted (or in their own odd way pleased). |

Leave about 40 px of empty margin around each character. `_ask` and `_happy` should match in size and placement so the app can crossfade between them.

| key | Who | Look |
|---|---|---|
| `bertram` | Bertram, the increasingly frustrated cheesemaker | Big, round, blond curly moustache, white baker's cap, apron with cheese smears, clutching a wheel of cheese with a bite out of it. *Ask:* outraged, pointing at the bite. *Happy:* hugging the cheese, tearful. |
| `marigold` | Widow Marigold, who has outlived three husbands and a dragon | Tiny old lady, white bun, round spectacles, purple shawl, knitting needles, a basket with a suspicious cloth over it. A dragon-tooth necklace. *Ask:* sweetly menacing. *Happy:* cackling. |
| `pip` | Pip, aged nine, extremely serious | Small child in an oversized detective cap, magnifying glass, notebook, one sock. *Ask:* deadly serious, holding up "evidence". *Happy:* saluting. |
| `clerk` | Clerk Fennimore, Deputy Assistant to the Under-Mayor | A pale, tall, thin human with round glasses, quill behind ear, a stack of forms, a stamp. *Ask:* exasperated, waving a receipt. *Happy:* stamping "APPROVED" with glee. |
| `oswin` | Brother Oswin, of the Order of the Mildly Concerned | Monk, brown robe, tonsure, worried eyebrows, a little bell. *Ask:* wringing hands. *Happy:* relieved, eyes closed, ringing his bell. |
| `hilda` | Hilda, a farmer with opinions about goblins | Broad, sunburnt, straw hat, pitchfork, holding a turnip like a weapon. *Ask:* furious, turnip raised. *Happy:* arms crossed, grudgingly impressed. |
| `zed` | Zed, a man in a cloak who says he is "not a wizard" | Long grey beard tucked into a starry cloak that he insists isn't a wizard's robe, pointy hat held behind his back. *Ask:* shifty, finger to lips. *Happy:* sparks fizzing from his fingers by accident. |

---

## 3. Locations (`apps/mobile/assets/art/locations/<key>/`)

There are six places adventures go. Each gets a **travel road** (parallax layers for the walk there), an **arrival scene** (also used as the combat background) and an **icon**.

### Travel layers

The travel scene is **1290×1180** on screen. The hero walks left to right on the spot while the layers scroll.

| File | Size | Notes |
|---|---|---|
| `travel_sky.jpg` | 1290×1180 | Static sky and far horizon. |
| `travel_far.png` | 2580×1180 | Distant hills, skyline or treeline, low contrast and hazy. **Seamless when tiled horizontally.** Transparent above. |
| `travel_mid.png` | 2580×1180 | Buildings, trees, walls, fences: the main sense of place. Seamless horizontally. Transparent where the sky shows. |
| `travel_near.png` | 2580×1180 | Sparse foreground clumps (grass tufts, a barrel, a signpost, a fence post) along the bottom 25%. Mostly transparent, seamless horizontally. |
| `travel_ground.png` | 2580×260 | The road surface the hero walks on. Seamless horizontally. The walking line (where the feet touch) is **y = 60** of this strip. The strip sits at y 920–1180 of the scene. |

Keep the band from **x 300 to 800 and y 500 to 980** of the visible scene readable and not busy: the hero stands there.

### Arrival scene

- `arrival.jpg`: **1650×1100**, the same format as `art/mine.webp`, with the same floor height and camera.
- Characters stand on the floor in the lower third: the hero on the left third, enemies on the right half. Keep those areas open.
- Moody but warmer and lighter than the characters' outlines, so puppets read clearly on top.

### Icon

- `icon.png`: **256×256**. A small illustrated landmark for the route line (tavern → footprints → destination), readable at 56 px.

Also deliver `apps/mobile/assets/art/locations/tavern_icon.png` (256×256): a tiny timber tavern with a hanging mug sign. It's the start of every route.

| key | Name | Travel road | Arrival scene | Icon |
|---|---|---|---|---|
| `sewers` | Blunderhelm Sewers | Riverside path below the town wall, willow, rooftops and a chicken banner on the wall, a sewer grate with water spilling out | Brick tunnel with arches, green slime, torches, a walkway over murky water, barrels, crates of cheese | Arched sewer grate with a trickle of water |
| `market` | The Market Square | Cobbled street, striped stalls, bunting, a well, crowds as silhouettes | The square at dusk after closing: overturned stall, fruit on the ground, a bell tower behind | Striped market stall |
| `farms` | Turnip Fields | Dirt track between fields, hay bales, a windmill, a scarecrow | Turnip field by a barn at sunset, a scarecrow (dressed oddly), a broken fence | Turnip with leaves |
| `woods` | The Mildly Haunted Woods | Forest path, crooked trees, a few mushrooms, a not-very-scary ghost-shaped cloud | A clearing with a small woodland shrine, fireflies, crooked trees with faces that look mildly concerned | Crooked tree with a face |
| `bridge` | The Toll Bridge | River road, reeds, ducks, a stone bridge ahead | On the stone bridge: a goblin-made toll booth with a striped barrier and a "TOLL" sign with a misspelling | Stone bridge arch |
| `quarry` | The Old Quarry | Rocky road, carts, piles of stone, a crane | Quarry pit: terraced rock, a wooden crane, a mine cart, dust | Pickaxe in a rock |

---

## 4. Road critters (`apps/mobile/assets/art/critters/`)

These animals cross or stand by the road during travel. Each is **two frames** at **320×320**, side view **facing left**, feet on y ≈ 290, with the same outline and style as the combat chicken.

| Files | Critter |
|---|---|
| `duck_a.png`, `duck_b.png` | An overconfident duck, chest puffed: waddle frames |
| `goat_a.png`, `goat_b.png` | A goat chewing a sock: chew frames |
| `snail_a.png`, `snail_b.png` | A snail with a tiny saddle: stretch and contract |
| `pigeon_a.png`, `pigeon_b.png` | A judgemental pigeon: head bob |

The chicken reuses `art/characters/chicken/`.

---

## 5. Rats: two new enemies (`apps/mobile/assets/art/characters/<rig>/`)

Several adventures are fought by rats. Build them like the goblins: **separate parts per body piece** that fit the existing goblin rig.

- **Use each `goblin/*.png` as a template:** same canvas size, same joint positions (where the arm meets the shoulder, the leg meets the hip, the head meets the neck), so the rat parts drop into the goblin rig's pivots.
- Rats stand upright on their back legs, like the goblins.

| Part files (both rigs) | Notes |
|---|---|
| `head.png`, `torso.png`, `armBack.png`, `armFront.png`, `legBack.png`, `legFront.png`, `grip.png` | Same canvases as the goblin's |
| `tail.png` | **New part**, about 420×200: a long pink segmented tail, attached at the left-middle edge (its base at x 0, y 100) |
| `eyes_open.png`, `eyes_happy.png`, `eyes_hurt.png`, `eyes_wide.png`, `eyes_worried.png`, `eyes_dizzy.png`, `eyes_dead.png` | Face overlays at the same canvas sizes as the goblin's |

| Rig | Who | Look |
|---|---|---|
| `giant_rat` | **Giant Rat** | Hero-sized, grey-brown fur, big yellow buck teeth, pink ears and nose, a pot belly, a smug, unbothered face. It holds a chunk of stolen cheese as a club. |
| `sewer_rat` | **Sewer Rat** | Smaller (drawn at the same canvas size; the game scales it to 0.8), scrawny, darker fur, a bandit mask of grime over the eyes, a bent fork as a weapon. |

Also deliver portraits matching `ui/goblin.png`: `apps/mobile/assets/ui/giant_rat.png` and `apps/mobile/assets/ui/sewer_rat.png`, each **192×192**.

### The promotion crown

- `apps/mobile/assets/art/characters/accessories/promotion_crown.png`: **240×170**.
- A small gold paper-ish crown, slightly lopsided, with a little tag hanging off it that reads "EMPLOYEE OF THE MONTH".
- The defeat screen pins it to the head of whichever enemy beat you.
- The base of the crown is the bottom edge; its centre is x 120.

---

## 6. UI pieces (`apps/mobile/assets/ui/tavern/`)

These are made in the style of the existing `assets/ui/` (brass, parchment, teal enamel). Existing frames, banners (`banner_victory.png`, `banner_defeat.png`), buttons and bars are reused, so only these are new:

| File | Size | Subject |
|---|---|---|
| `hourglass.png` | 96×96 | Wooden-frame hourglass with gold sand (Adventure Time) |
| `hourglass_empty.png` | 96×96 | Same, all the sand at the bottom, slightly greyed |
| `clock.png` | 96×96 | Small brass pocket clock (duration) |
| `gear_chance.png` | 96×96 | A brown leather boot with a small sparkle (equipment chance) |
| `pin.png` | 160×180 | A brass map-pin ring with a pointed bottom. The middle 120×120 circle is transparent; the app draws the hero's face inside. |
| `footprints.png` | 128×48 | Two dotted boot prints in dark brown ink, tileable horizontally (the route line) |
| `ribbon_educational.png` | 220×80 | Corner ribbon, blue enamel, with a small book |
| `ribbon_lucrative.png` | 220×80 | Corner ribbon, gold, with a coin |
| `ribbon_equipment.png` | 220×80 | Corner ribbon, leather brown, with a boot |
| `ribbon_dangerous.png` | 220×80 | Corner ribbon, red, with a small skull |
| `tab_story_alert.png` | 64×64 | Red enamel circle with a cream "!" (new-story marker) |
| `nav_badge.png` | 96×64 | Small rounded brass-rimmed teal pill for the countdown on the Quests nav button |

Leave the ribbons' text out; the app writes the labels.

## 7. Fatigue faces (`apps/mobile/assets/ui/tavern/fatigue/`)

One adventurer, the same face in six states of exhaustion: the fatigue meter, the hero lounge and the adventure costs show the one for the hero's current stage. Until these exist the app shows the hero's own face with drawn sweat drops.

Same style as the rest of the UI: thick dark outlines, warm colours, readable at 32 px. A generic, slightly scruffy adventurer with a dented saucepan helmet, head and shoulders, facing three-quarters left, on a transparent background.

| File | Size | Stage (fatigue) | Expression |
|---|---|---|---|
| `fresh.png` | 192×192 | Fresh as a Daisy (0–19) | Big confident grin, chin up |
| `winded.png` | 192×192 | Slightly Winded (20–39) | Still smiling, cheeks puffed, one small breath cloud |
| `sweaty.png` | 192×192 | Getting Sweaty (40–59) | Nervous smile, one sweat drop on the temple |
| `regretting.png` | 192×192 | Regretting Life Choices (60–79) | Drooping eyes, helmet slipping, two sweat drops |
| `spite.png` | 192×192 | Running on Spite (80–99) | Gritted teeth, one eye twitching, steam from the ears |
| `done.png` | 192×192 | Absolutely Done (100) | Eyes spiralled, tongue out, helmet over one eye, a tiny bird circling |

Also a 64×64 `drop.png`: a single blue sweat drop with a dark outline (the fatigue cost marker next to "+5").

---

## Delivery

Deliver the files at the paths above plus a short note listing what was made and anything that didn't fit the specs. If you have to choose, this is the order of importance:

1. Section 1 (the tavern);
2. Section 2 (givers);
3. Section 3, the `sewers` location first;
4. Section 5 (rats);
5. Section 6 (UI);
6. Section 4 (critters);
7. Section 7 (fatigue faces).

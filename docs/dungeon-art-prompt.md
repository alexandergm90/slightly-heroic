# Dungeon art: brief

For the dungeon selection cards and overview headers (docs/dungeon-spec.md §7). The look follows the approved mock-up (right-hand version): an illustrated card per dungeon, the boss or a signature enemy on the right, readable text space on the left.

Same style as the town and the Tipsy Hen: hand-painted, warm outlines, slightly exaggerated, funny rather than grim.

## Cards (one per dungeon)

| | |
|---|---|
| Size | 1500 × 600 px, WebP |
| Layout | left 60%: darker, low-detail scene (title and text sit there); right 40%: the boss or signature enemy, from the waist up, looking at the viewer |
| Mood | each dungeon its own palette: Mine warm amber lanterns, Forest teal-green, Crypt cold violet, etc. |
| Don't | text, logos, frames, UI (the app adds those) |

Files: `apps/mobile/assets/art/dungeons/<key>_card.webp`, e.g. `abandoned_mine_card.webp`.

### Launch order

1. **The Abandoned Mine**: a mine tunnel with rails, lanterns and a cart of gold. On the right, a smug goblin miner with a candle on his helmet, arms folded, pickaxe on his shoulder (the mock-up's goblin). Grubbert appears in the overview header instead.
2. **The Darkwood Forest**: twisted trees, glowing eyes in the hollows, mushrooms. A grey wolf on a mossy rock; the Tax Collector in the overview header.
3. The other eight follow once the Forest has proven the pipeline (spec §9).

## Overview headers (one per dungeon)

| | |
|---|---|
| Size | 1500 × 640 px, WebP |
| Content | the same place, wider, with the boss standing in it (King Grubbert for the Mine: crown, ermine, the Royal Tantrum face) |
| Space | bottom-left third kept calm for the boss name and level line |

Files: `apps/mobile/assets/art/dungeons/<key>_header.webp`.

## King Grubbert, properly (overview banner)

| | |
|---|---|
| Size | 1500 × 640 px, WebP |
| Content | Grubbert slumped on a makeshift throne (a mine cart on bricks, a pickaxe for a sceptre), surrounded by stolen mining equipment: helmets with candles, a stack of lanterns, a "MINE" sign with "MINE" crossed out and "MINE" painted over it. Crown slightly too big, royal scowl. |
| Space | left half calm for the boss name; the app adds a gradient there |
| Background | more than rock: timber props, a rail line running off into the dark, the payroll safe, lantern light, so the banner reads as a place and not a close-up of a wall |

Until it exists, the banner and the selection card stand Grubbert's puppet in the mine painting.

## Selection backdrop

- **Wood background** (1080 × 1920, WebP, tileable vertically): dark planks for the dungeon list, so cards sit on wood rather than on the plain dark backdrop they use now.

## Small pieces

Painted from SVG for now (`apps/mobile/scripts/export-dungeon-icons.mjs`): key, chest (closed and glowing), campfire node, event "?" node, elite badge. Each can be swapped for a painted version under the same file name in `assets/ui/dungeon/`.


- **Key icon** (64 px, PNG, transparent): an old iron dungeon key with a little gold, to replace the 🗝️ emoji on the key bar and Enter buttons.
- **Chest icon** (64 px): the boss's daily chest, closed and open.
- **Locked card overlay** (1500 × 600, PNG): chains and a padlock across the right side, for locked dungeons.
- **Event vignettes** (512 × 512, PNG, for the event panel in place of the ⛏️): the payroll safe, Honest Gerald's cart, the breathing chest, the sleeping guard on his stool, the fountain with its sign, the intern with a sling and a form.

## The Mine's own enemies

They wear goblin rigs for now. Each needs a rig (same part layout as the goblin) and a portrait:
- **Goblin Miner**: stocky, a helmet with a candle, a pickaxe held in both hands, dirty overalls. The Overtime Swing is a big overhead wind-up.
- **Dynamite Intern**: the intern, smaller and twitchier, goggles pushed up, a bandolier of dynamite, one stick lit. Throws it underarm.

## Elite and mini-boss looks

Elites reuse their base rig (spec §5). Per elite, one extra accessory sprite layered on the base:
- Head of Security (Goblin Guard): a peaked cap and a whistle.
- Rat Monarch (Giant Rat): a tiny crown and a cape.
- Night Supervisor (Goblin): a hard hat with a lamp and a clipboard.
- Foreman Grit (Goblin, mini-boss): a hard hat, a big moustache and a sledgehammer.
- Grubbert's Bodyguard (Goblin Guard, intro boss): sunglasses and an earpiece.

## Grubbert's fight (phase 5)

- **Royal Guard** (rig + 192 px portrait): a Goblin Guard in the King's livery: a purple tabard with a gold crown patch over the armour, a too-tall plumed helmet, a ceremonial halberd held like a broom, a lanyard reading "STAFF". Bored, on the clock. Same part layout as `goblin_guard` (it wears that rig until then).
- **Special icons** (102 × 102 PNG, transparent, same frame and style as `assets/ui/special_royal_tantrum.png`):
  - `special_royal_decree`: a scroll unrolling with a wax seal, a pointing royal finger, a little "OBEY" stamp.
  - `special_call_the_guards`: a brass handbell mid-ring, with two tiny guard helmets popping up behind it.
- **Crown toss** (a puppet part, 256 px): Grubbert's crown spinning in the air, for the enrage moment; his head without it (bald spot, two hairs standing up in rage).

## Portraits for first meetings

192 × 192 PNG, round-crop friendly, same style as `assets/ui/giant_rat.png`: **Goblin Miner**, **Dynamite Intern**, **Royal Guard** (the first-meeting card shows a portrait beside the enemy's line; these three have none yet).

## The Mine's collection (phase 6)

Item icons: 192 × 192 PNG, transparent, same lighting and outline as `assets/art/items/icons/`, the item alone at a slight angle. File name = item id. Until each lands, the slot outline stands in.

| Id | Look |
|---|---|
| rusty_shortsword | a short, pitted sword, orange rust, a bandaged grip |
| cracked_mining_helmet | a dented miner's helmet with a long crack and a dead candle |
| dusty_work_boots | scuffed work boots, one lace replaced by string, a puff of dust |
| lantern_of_mild_illumination | a small tin lantern giving off a disappointing glow |
| rat_hide_boots | furry grey boots with a little tail on each heel |
| reinforced_overalls | blue overalls patched with mismatched squares of other overalls |
| ring_of_cheese_rind | a ring of hardened yellow cheese rind, a nibble missing |
| candle_hard_hat | a yellow hard hat with three candles stuck on top, wax dripping |
| foremans_gloves | clean leather gloves, one finger pointing |
| union_pin | an enamel pin: a pickaxe and "LOCAL 404" |
| pickaxe_of_mild_industry | a sturdy pickaxe with a coffee mug tied to the handle |
| fuse_snipper | a pair of shears, one blade blackened by fuse |
| sling_of_questionable_aim | a leather sling with a rock, the strap knotted twice |
| unlit_dynamite_wand | a stick of dynamite with a wizard's star on the wrapper, fuse unlit |
| backup_backup_dagger | a little dagger in a sheath tied to another little dagger |
| quiver_of_mostly_dynamite | a quiver of arrows and red dynamite sticks, labelled "ARROWS" |
| foremans_clipboard | a clipboard with an overflowing stack of forms and a pencil on a string |
| night_shift_signet | a dark signet ring with a moon and a pickaxe |
| union_approved_pickaxe | a polished pickaxe with a gold "APPROVED" stamp and a little rule book |
| rat_monarchs_toothpick | a slender, jewel-tipped rapier the size of a toothpick, a tiny crown on the hilt |
| divining_rod | a forked hazel rod with gold tips, quivering towards something shiny |
| dynamite_tipped_longbow | a longbow with a nocked arrow ending in a lit stick of dynamite |
| mine_cart_lid | a round riveted iron lid with a handle, used as a shield |
| hi_vis_vest | a bright orange vest with reflective stripes over chainmail |
| lamp_helmet_of_foresight | a helmet with a bright lamp and a small crystal ball in front |
| blast_proof_mittens | huge padded mittens, singed at the tips |
| steel_toe_boots | heavy boots with shiny steel toecaps, a rock bouncing off one |
| grubberts_lunchbox | a dented tin lunchbox with a crown on it, labelled "THE KING'S. DO NOT EAT." |
| grubberts_golden_tooth | a single gold tooth on a chain, gleaming |
| grubberts_ermine_cloak | a short royal cloak in white ermine with black spots, slightly grubby |

## Phase banner (optional)

The enrage banner uses the boss panel's nine-slice today. A dedicated plate would help: 720 × 160 PNG nine-slice, a red-and-gold torn banner with a crack through it.

## Worn art (the Mine's gear on the hero)

The inventory icons above show an item in the bag. This section is the item **on the hero**. Until it is drawn, 20 of these items borrow a stand-in drawing (the `visual` in `packages/game-data/src/items.ts`, listed in `WORN_STAND_INS`). Six show nothing at all (`AWAITING_WORN_ART`). The game-data test `items.test.ts` fails if a new head, chest, feet or hand item has neither.

**How it is built** (same as `docs/class-art-prompt.md`):
- SVG in `apps/mobile/art-src/items/`, drawn in **rig units**: the hero is about 118 units tall, feet at y = 0, facing right. Export to `apps/mobile/assets/art/items/` as PNG at 8× and register the part in `src/combat/art/manifest.ts` (the export script does both).
- **Main hand**: drawn in front-arm space, grip at the front fist, about **(-6, -49)**. Copy the framing of `rusty_work_sword.svg` (blades) or `crooked_staff.svg` (staffs). Make it slightly oversized so it reads on a phone.
- **Off hand**: drawn in back-arm space, grip at the back fist, about **(31, -55)**. See `chicken_shield.svg` and `rusty_dagger_off.svg`. It must still read when the arm swings by about ±1.7 rad.
- **Head**: one image sitting on the head, top of head about y = -113. See `goblin_supervisor_helmet.svg` (about 57×36 units).
- **Chest**: three overlays, `torso`, `armFront` and `armBack`, each in its body part's own space. See `starter_tunic/`.
- **Feet**: the legs layer draws trousers and boots together: `legFront` and `legBack` overlays. See `starter_boots/`.
- **Wiring each finished item**: add its id and slot to `WORN_ART` in game-data, add the matching entry to `ITEMS` in `apps/mobile/src/combat/equipment.ts` (the typecheck fails until both lists agree), point the item's `visual` at it, and take it out of `WORN_STAND_INS` or `AWAITING_WORN_ART`.

### Main hand (9)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `rusty_shortsword.svg` | Rusty Shortsword (Warrior) | Short pitted blade, bandaged grip, shorter than the work sword | rusty_work_sword |
| `pickaxe_of_mild_industry.svg` | Pickaxe of Mild Industry (Warrior) | Sturdy pickaxe, a coffee mug tied to the haft with string. Held near the end of the haft, head forward | goblin_club |
| `union_approved_pickaxe.svg` | Union-Approved Pickaxe (Warrior) | Polished pickaxe, gold APPROVED stamp on the head, safety-yellow grip | management_stick |
| `fuse_snipper.svg` | Fuse Snipper (Rogue) | Shears held like a dagger, one blade blackened by fuse | rusty_dagger |
| `rat_monarchs_toothpick.svg` | Rat Monarch's Toothpick (Rogue) | Thin rapier with a jewel tip and a tiny crown on the guard | kitchen_knife |
| `sling_of_questionable_aim.svg` | Sling of Questionable Aim (Ranger) | Leather sling, strap knotted twice, a rock in the pouch. It uses the bow pose: hang the pouch where the string would be drawn | bent_bow |
| `dynamite_tipped_longbow.svg` | Dynamite-Tipped Longbow (Ranger) | Tall longbow, upright like `hunters_bow.svg`, a lit dynamite arrow nocked | hunters_bow |
| `unlit_dynamite_wand.svg` | Unlit Dynamite Wand (Wizard) | A dynamite stick with a wizard's star on the wrapper, held upright like the staff but half its length | crooked_staff |
| `divining_rod.svg` | Divining Rod (Wizard) | Forked hazel rod with gold tips, held upright by the single end | crooked_staff |

### Off hand (8)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `backup_backup_dagger.svg` | Backup Backup Dagger (Rogue) | A dagger in its sheath tied to a second dagger, gripped like `rusty_dagger_off` | rusty_dagger_off |
| `mine_cart_lid.svg` | Mine Cart Lid (Warrior) | Round riveted iron lid with a handle, used as a shield. Bigger than the pot lid | pot_lid_shield |
| `dog_eared_spellbook.svg` | Dog-Eared Spellbook (Wizard) | Fat book held open in the back fist, pages bookmarked with toast | none |
| `lantern_of_mild_illumination.svg` | Lantern of Mild Illumination (Wizard) | Small tin lantern hanging from the back fist, weak warm glow | none |
| `foremans_clipboard.svg` | Foreman's Clipboard (Wizard) | Overflowing clipboard, pencil swinging on a string | none |
| `quiver_of_mostly_arrows.svg` | Quiver of Mostly Arrows (Ranger) | Quiver worn **on the back**, some arrows clearly sticks. Rangers pull the bowstring with the back hand, so quivers can't be held | none |
| `quiver_of_mostly_dynamite.svg` | Quiver of Mostly Dynamite (Ranger) | Same quiver on the back, labelled ARROWS, full of dynamite | none |
| `grubberts_lunchbox.svg` | Grubbert's Lunchbox (any class) | Dented crown-decorated tin lunchbox labelled THE KING'S. DO NOT EAT. Strapped **on the back** so it works with bows and staffs | none |

The two quivers and the lunchbox go on the back. The hero rig already has a `back` layer (anchor about y = -40), but the game maps off-hand items to the hand. A developer needs to map these three to `back` when they land.

### Head (3)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `cracked_mining_helmet.svg` | Cracked Mining Helmet | Dented miner's helmet, crack across the dome, dead candle stub on the front | cooking_pot_helmet |
| `candle_hard_hat.svg` | Candle Hard Hat | Yellow hard hat with three dripping lit candles | bucket_helmet |
| `lamp_helmet_of_foresight.svg` | Lamp Helmet of Foresight | Hard hat with a bright brass lamp, a small crystal ball set in the lamp | goblin_supervisor_helmet |

### Chest (3): torso, armFront, armBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `reinforced_overalls/` | Reinforced Overalls | Denim overall bib with mismatched patches. Sleeves are a rolled-up work shirt | patched_leather_jerkin |
| `hi_vis_vest/` | Hi-Vis Vest | Orange reflective vest over chainmail. Chainmail sleeves | tin_can_cuirass |
| `grubberts_ermine_cloak/` | Grubbert's Ermine Cloak | Short white ermine royal cloak with black spots, slightly grubby, clasped at the chest. Put the cloak's back on the torso overlay. Plain purple sleeves | apprentice_robe |

### Feet (3): legFront, legBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `dusty_work_boots/` | Dusty Work Boots | Scuffed brown boots, one lace replaced by string, grey work trousers | starter_boots |
| `rat_hide_boots/` | Rat-Hide Boots | Furry grey boots with a little tail on each heel, dark trousers | soft_boots |
| `steel_toe_boots/` | Steel-Toe Boots | Heavy boots with shiny steel toecaps, thick canvas trousers | tin_greaves |

Gloves, rings and amulets are not drawn on the hero, and that is by design for now: Foreman's Gloves, Blast-Proof Mittens, the Night Shift Signet, the Union Pin, the Ring of Cheese Rind and Grubbert's Golden Tooth need only their icons.

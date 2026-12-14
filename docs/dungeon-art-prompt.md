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

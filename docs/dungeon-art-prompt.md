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

## Small pieces

- **Key icon** (64 px, PNG, transparent): an old iron dungeon key with a little gold, to replace the 🗝️ emoji on the key bar and Enter buttons.
- **Chest icon** (64 px): the boss's daily chest, closed and open.
- **Locked card overlay** (1500 × 600, PNG): chains and a padlock across the right side, for locked dungeons.
- **Treasure room** (scene, 2048 × 1024, like the combat backgrounds): the Mine's payroll office: a desk, an open safe, a sad goblin accountant's chair.

## Elite and mini-boss looks

Elites reuse their base rig (spec §5). Per elite, one extra accessory sprite layered on the base:
- Head of Security (Goblin Guard): a peaked cap and a whistle.
- Rat Monarch (Giant Rat): a tiny crown and a cape.
- Night Supervisor (Goblin): a hard hat with a lamp and a clipboard.
- Foreman Grit (Goblin, mini-boss): a hard hat, a big moustache and a sledgehammer.
- Grubbert's Bodyguard (Goblin Guard, intro boss): sunglasses and an earpiece.

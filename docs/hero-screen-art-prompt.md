# Hero screen art brief (for Codex)

Slightly Heroic is a humorous illustrated fantasy mobile RPG. Match the existing art exactly: thick dark-brown ink outlines (#170f14), warm painterly cel shading, chunky readable shapes, slightly silly tone. Reference the new gear icons in `apps/mobile/assets/art/items/icons/` and the tavern in `apps/mobile/assets/art/tavern/tavern_bg.jpg`.

Keep every file name below. The app already loads them, so dropping in new PNGs is enough. Do not change code, layout, item names or stats.

## 1. Combat stat and attribute icons (15 files)

- Folder: `apps/mobile/assets/ui/hero/`
- Format: 96×96 PNG, transparent background, about 6 px padding.
- They must read clearly at 24–52 pt on parchment and on a dark bar.
- The current files are flat placeholders made by `scripts/export-hero-icons.mjs`. Replace the PNGs and leave that script as it is.

| File | Subject |
|---|---|
| `stat_hp.png` | Glossy red heart |
| `stat_damage.png` | Two crossed swords, steel blades with brown grips |
| `stat_defense.png` | Blue kite shield with steel rim |
| `stat_reduction.png` | Grey dented shield with a small down-arrow or a bounced-off arrow (damage reduction) |
| `stat_crit.png` | Orange and yellow impact burst (critical hits) |
| `stat_interval.png` | Hourglass with a wooden frame and gold sand (attack interval) |
| `stat_dodge.png` | Pale blue wind swoosh / motion streak (dodge) |
| `stat_block.png` | Round wooden buckler with a steel boss (block) |
| `stat_cooldown.png` | Small pocket stopwatch, cream face (ability cooldowns) |
| `stat_xp.png` | Gold star (bonus XP) |
| `attr_str.png` | Flexed arm with a little sparkle (Strength) |
| `attr_dex.png` | Leather boot with a small white wing (Dexterity) |
| `attr_int.png` | Purple spellbook with a gold rune on the cover (Intelligence) |
| `attr_vit.png` | Red heart with a white cross (Vitality) |
| `attr_luk.png` | Four-leaf clover, a bit lopsided (Luck) |

`stat_crit.png` is used for both critical chance and critical damage.

## 2. The hero's room (background)

- File: `apps/mobile/assets/art/hero_rooms/room_default.jpg`. It is a new file; I'll wire it up once it exists. Until then the Hero screen reuses the tavern.
- Size: 1290×2796, portrait, the same as `tavern_bg.jpg`.
- Subject: a small, cosy rented room above the tavern that belongs to a not-very-successful adventurer. Include:
  - a lumpy bed;
  - a wonky weapon rack;
  - a chest with a sock hanging out;
  - a "Hero of the Month" certificate with no name filled in;
  - a candle;
  - a window with night sky.
- Layout rules (the app crops it at different heights):
  - Put the floor and the centre of a round rug at about **44% from the top**. The hero stands there.
  - Keep a **clear central column**, about 40% of the width, free of detail from about 12% to 44% height. The character and the title text sit there.
  - Put furniture along the left and right edges, at about 10–25% of the width each. Equipment slot buttons cover those edges in the normal view.
  - The band from 0% to 25% height shows on its own when the panel is expanded. Make it interesting by itself: hanging lantern, banner, shelf.
  - Everything below 60% height is mostly hidden. Simple floorboards fading darker are enough.
- Lighting: warm candle and lantern light, darker towards the edges. Medium contrast, so cream text with a dark shadow stays readable on top.

Later, unlockable cosmetic rooms should follow the same layout rules, for example a wizard's tower nook, a hunter's lodge, a thieves' attic or a royal guest room.

## 3. Optional polish

- `apps/mobile/assets/ui/hero/ability_frame.png`:
  - 240×240 PNG, transparent centre;
  - a brass square frame with rounded corners for ability icons, in the same family as the rarity frames in `assets/ui/gear/`.
- `apps/mobile/assets/ui/hero/btn_close.png`:
  - 120×120 PNG;
  - a small red enamel square button with a cream ✕ and a brass rim.

Deliver the PNG/JPG files plus a short note listing what changed.

## 4. Empty bag illustration

- File: `apps/mobile/assets/ui/hero/empty_bag.png`. Replace the flat placeholder.
- Size: 240×180 PNG, transparent background.
- Subject: a worn leather adventurer's satchel lying upside down and empty, flap open, with a small moth fluttering out of it (dotted flight trail, two or three tiny "dust" sparkle strokes). A soft oval shadow underneath.
- It sits on the parchment above "Nothing spare in the bag. / Go hit some goblins." Keep it warm browns and gold, same ink outline as the gear icons.

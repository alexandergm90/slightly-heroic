# Character creation art pass 1: brief for Codex

We're building character creation: four playable races (Human, Dwarf, Elf, Goblin), two body types, four classes. Read `docs/character-creation.md` (the spec) and `docs/graphics-spec.md` §1, §3, §8 and §10 first. Same comic-ink look as everything else: bold, slightly irregular `#201516` outlines, cel shading, light hatching, warm lantern highlights.

Try the prototype: home screen → **Race & body prototype** (`apps/mobile/src/character/CharacterLab.tsx`). Every race and body type there uses the **same human body**, stretched per limb (`apps/mobile/src/character/races.ts`, `Build` in `rigs.ts`). The heads are placeholders: elf ears and the dwarf beard are flat vector shapes, and the goblin borrows the enemy goblin head. Your job is the real art. Don't change gameplay, layout, rigs, pivots or component props. Claude wires new files into the code; you only add the art and register items.

## Ground rules (important)

- **No per-race bodies or armour.** Races differ only by **head art** and skin tint. Never draw a dwarf torso or an elf tunic.
- **Every race head shares the human head contract** so all hats, eyes and animations fit:
  - drawn in `characters/hero/head.svg` space: neck pivot at **(0, -79)**, facing right, top of skull at about y = -113 (where hats sit);
  - **eyes at the human position** (eye centre about (9, -97)) so the existing `characters/hero/eyes_*` sets (open, wide, hurt, dizzy, happy, worried, dead) work on Human, Dwarf and Elf without new eye art. Leave the eye area blank skin, as `hero/head.svg` does;
  - skin drawn in the **same skin colour as the human** (`#ffbd85` base, `#df7250` shade). The game tints it per skin tone, so don't paint other skin tones.
- Hair and beards: draw in the **same orange as `hero/hair.svg`**. Hair colour is a tint applied later.
- SVG in rig units, 8 px per unit at export. `node apps/mobile/scripts/export-art.mjs` must run cleanly (it fails if the viewBox clips a drawing: widen the viewBox, never crop).

## 1. Race heads

Each race gets a folder in `apps/mobile/art-src/characters/`:

| Folder | Files | Look |
|---|---|---|
| `hero_dwarf/` | `head.svg`, `face.svg`, `beard.svg` | Wide, square, heavy brow, big nose, ruddy cheeks. The beard is the star: huge, braided, down to about y = -60 so it covers the upper chest. Bald top is fine; hair is a separate layer. Expression: excessively confident. |
| `hero_elf/` | `head.svg`, `face.svg`, `ears.svg` | Narrow, high cheekbones, pointed chin, thin raised eyebrow. Expression: smug and unnecessarily elegant. `ears.svg`: one long pointed ear sweeping up and back, a **separate layer** because it's drawn over hats. |
| `hero_goblin/` | `head.svg`, `face.svg` | A player goblin: based on `characters/goblin/head.svg` but friendlier and more mischievous, with crooked teeth, big ears (part of the head), a wart. Skin in the human skin colour, **not green**: the game tints it green. Eyes must still sit at the human eye position. |

- `face.svg` is the nose, mouth and brows layer, like `hero/face.svg`. Keep it a separate file so we can offer alternative noses later.
- Check each head with the cooking pot, wizard hat, bandana, hood and Grubbert's crown on: hats must sit on the skull, not float or sink.

## 2. Hair under hats

`characters/hero/hair_hat.svg`: the human hair trimmed to what shows under a hat (sideburns and a bit at the back, nothing above y = -108). The game swaps it in when headgear is worn so big hair no longer pokes through hats. Do the same for the dwarf if his hair layer is tall: `hero_dwarf/hair_hat.svg` is optional.

## 3. Split skin from underclothes

Today the hero body parts have the cream underclothes painted in, so tinting skin (e.g. green goblins) tints the underclothes too.

- Redraw `characters/hero/torso.svg`, `armFront.svg`, `armBack.svg`, `legFront.svg`, `legBack.svg` as **bare skin only** (keep the exact silhouette, outlines and pivots).
- Move the underclothes into new untinted layers in the same spaces: `characters/hero/under_torso.svg`, `under_armFront.svg`, `under_armBack.svg`, `under_legFront.svg`, `under_legBack.svg` (simple cream vest and shorts; modest, comic).
- Claude will draw the `under_*` layers between the skin and the armour.

## 4. New starter equipment

Register each in `ITEMS` (`apps/mobile/src/combat/equipment.ts`), `drawnFor: 'hero'`. Front fist (main hand) grips at about **(-6, -49)**; back fist (off hand) grips at about **(31, -55)** in `armBack` space (see `plank_shield.svg`).

| File | Slot | Name | Look |
|---|---|---|---|
| `items/saucepan_helmet.svg` | head | Saucepan | Replaces the cooking pot for the Warrior: a dented saucepan worn upside down, long handle sticking out the back. |
| `items/chicken_shield.svg` | offHand | Chicken Shield | A round wooden shield with a badly painted chicken on it. Proud. |
| `items/kitchen_knife.svg` | mainHand | Kitchen Knife | A big chef's knife, slightly oversized so it reads at phone size. |
| `items/kitchen_knife_small.svg` | offHand | Smaller Kitchen Knife | A paring knife. Visibly smaller. In back-arm space, blade forward. |
| `items/bent_bow.svg` | mainHand | Bent Bow | A crooked, unevenly bent bow with a knotted string, held vertically in the front fist. Same size as `hunters_bow`. |

Then update `CLASS_KITS`: Warrior → `saucepan_helmet`, `rusty_work_sword`, `chicken_shield`; Rogue → `kitchen_knife`, `kitchen_knife_small`; Ranger → `bent_bow`. Keep the old items in `ITEMS` (they become loot and wardrobe items).

## 5. The guild scene (character creation background)

Portrait, painted like `mine.webp`. Deliver to `apps/mobile/assets/art/guild/`:

| File | Size | Content |
|---|---|---|
| `square.webp` | 1290×2796 | Blunderhelm's town square at midday: timber houses, bunting, a well, a notice board with "HEROES WANTED (LOW STANDARDS)". The top 55% is the scene; the bottom 45% can fade to a dark wood texture because UI tabs cover it. |
| `platform.png` | about 900×260, transparent | A wooden registration platform the hero stands on, seen from the side, slightly creaky. The hero's feet stand at its top surface, about 60% across. |
| `desk.png` | about 700×500, transparent | The guild clerk's desk: stacks of forms, an inkpot, a rubber stamp, a "NEXT" sign. Sits behind and to the right of the platform. |
| `clerk_idle.png`, `clerk_talk.png`, `clerk_unimpressed.png`, `clerk_blink.png` | about 600×700, transparent, identical framing | A bored middle-aged clerk (a human, half-moon glasses, sleeve garters, quill) seated behind the desk, seen from the waist up. Idle: chin on hand. Talk: mouth open, mid-sentence. Unimpressed: eyebrow raised, looking at the hero. Blink: eyes closed. Same pose so they can swap without moving. |

## 6. Checks before you hand back

1. `node apps/mobile/scripts/export-art.mjs` runs cleanly.
2. `node --experimental-strip-types --test apps/mobile/scripts/equipment.test.mjs` passes.
3. `cd apps/mobile && npx tsc --noEmit` is clean.
4. Put each race head next to `hero/head.svg` at the same scale: neck, eyes and the skull top must line up.
5. Send Claude a screenshot of the Race & body prototype with all outfits once the art is in; Claude will switch the prototype from the placeholders to your heads.

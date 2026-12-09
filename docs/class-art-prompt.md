# Class art pass: brief for Codex

All four starter classes (Warrior, Rogue, Wizard, Ranger) are now playable in the combat playground. Tap the class chip in the bottom-left corner of the scene, or use **Pause → Class**, to switch. Everything for the three new classes uses **placeholder art** that Claude drew quickly. Your job is to replace it with finished art in the same style as the hero, the goblins and `mine.webp`. Don't change gameplay, layout or component props.

Read `docs/graphics-spec.md` first, especially §1 (style), §3 (rigs), §5 (equipment) and §8 (technical rules). Use the same comic-ink look throughout: bold, slightly irregular `#201516` outlines, cel shading, light hatching and warm lantern highlights.

## How the art is wired

- Character and item art is SVG in `apps/mobile/art-src/`, drawn in **rig units**: the hero is about 118 units tall, with his feet at y = 0 and facing right.
- `node apps/mobile/scripts/export-art.mjs` rasterises it to `assets/art/` and regenerates the manifest. The script fails if the viewBox clips the drawing; widen the viewBox rather than cropping.
- Held items are drawn in the space of the arm that holds them. The front fist (main hand) grips at about **(-6, -49)** (see `rusty_work_sword.svg`). The back fist (off hand) grips at about **(31, -55)**, in `armBack` space (see `characters/hero/armBack.svg`).
- Item registry and class kits: `apps/mobile/src/combat/equipment.ts` (`ITEMS`, `CLASS_KITS`). Ability icons: `ABILITY_ICONS` in `CombatPlayground.tsx`.
- Ability icons are built by `node apps/mobile/scripts/export-icons.mjs`, which turns `art-src/icons/*.svg` into `assets/art/icons/*@3x.png` at 384 px. You can drop in painted PNGs at the same paths instead and skip the script.

## What to replace

### 1. Rogue

- **`items/rusty_dagger.svg`** (main hand): a short, chipped dagger with a leather-wrapped grip. It should read clearly at phone size, so make it a little oversized, like the sword.
- **`items/rusty_dagger_off.svg`** (off hand): the matching second dagger, drawn in back-arm space so the grip sits in the back fist and the blade points forward. The Rogue alternates hands on basic attacks, and Twin Strike stabs with the main hand and then the off hand, so both daggers must stay visible when the arm rotates by about ±1.7 rad.
- **New head item: `items/rogue_bandana.svg`** (head slot, drawn for the hero). It's a tied cloth bandana or a low hood. Add it to `ITEMS` and set it as `CLASS_KITS.rogue.hat` (that value is `null` today).

### 2. Wizard

- **`items/crooked_staff.svg`** (main hand): a gnarled staff with a glowing purple orb. The hero holds it upright while he casts, so the grip must stay at the front fist.
- **`items/wizard_hat.svg`** (head): a slightly too-tall, slightly bent pointy hat with stars and a band. Keep the comedic, cheap look.

### 3. Ranger

- **`items/hunters_bow.svg`** (new main-hand item, drawn **for the hero**). Today the Ranger borrows the goblin archer's `worn_bow`, which is too small. The bow is held vertically in the front fist, with the string drawn back towards the face. Register it in `ITEMS` and use it in `CLASS_KITS.ranger.weapons`.
- **`items/ranger_hood.svg`** (new head item, drawn for the hero), to replace the borrowed goblin `green_hood`.

### 4. The Distracting Chicken

- **`characters/chicken/body.svg`**: a furious white hen, about 45 rig units tall, facing right, with a red comb, angry brows, puffed feathers and orange legs. It is drawn as **one image**. The code bobs it, tilts it when it pecks and fades it out in a puff, so no rig is needed.
- Optional: `characters/chicken/flap.svg`, the same hen mid-flap with wings out. If you make it, tell Claude and it will swap it in on pecks.

### 5. Ability icons (9 new)

Paint these to match `assets/art/heavy_swing.png`, `shield_bash.png` and `second_wind.png`: a square card, a dark warm background with a strong central symbol, and the same ink and lighting. Export at 384×384 px to `apps/mobile/assets/art/icons/`:

| File | Ability | Idea |
|---|---|---|
| `twin_strike@3x.png` | Twin Strike | Two crossed rusty daggers, motion lines |
| `dirty_trick@3x.png` | Dirty Trick | A handful of sand flung at a goblin's eyes |
| `evasion@3x.png` | Evasion | A ghostly afterimage sidestepping a club |
| `fireball@3x.png` | Fireball | A lumpy, enthusiastic fireball |
| `frost_nova@3x.png` | Frost Nova | An icy starburst ring on the cave floor |
| `arcane_barrier@3x.png` | Arcane Barrier | A purple bubble shield with runes |
| `piercing_shot@3x.png` | Piercing Shot | An arrow punching through two shields |
| `arrow_volley@3x.png` | Arrow Volley | Arrows raining down in an arc |
| `distracting_chicken@3x.png` | Distracting Chicken | The angry hen mid-charge, feathers flying |

### 6. Player-panel portraits

Paint these to match `assets/ui/hero.png`, `hero_leather.png` and `hero_royal.png` (192×192 px busts):

- `assets/ui/hero_rogue.png` (with the bandana)
- `assets/ui/hero_wizard.png` (pointy hat)
- `assets/ui/hero_ranger.png` (hood)

Add them to `art/ui.ts` and to `HERO_PORTRAITS` in `CombatPlayground.tsx`, keyed by the head item's id.

### 7. Optional: spell sprites

Projectiles and status effects are drawn in Skia code today, and they work:

- `Projectile.tsx`: magic bolt and fireball
- `Effects.tsx` (`ElementBurst`): fire, frost, sand, feathers and arcane impacts
- `Puppet.tsx` (`StatusFx`): burning flames, blind dust swirl, barrier bubble

If you'd rather paint them, deliver small PNG sprites, for example `fx/fireball.png` and `fx/frost_shard.png`, and Claude will wire them in. Don't restructure those files.

## Checks before you hand back

1. `node apps/mobile/scripts/export-art.mjs` runs cleanly.
2. `node --experimental-strip-types --test apps/mobile/scripts/equipment.test.mjs` passes.
3. `cd apps/mobile && npx tsc --noEmit` is clean.
4. In the playground, cycle all four classes with the class chip and all three outfits with Pause → Outfit. Weapons must stay in the hands during swings, casts and the bow draw, and hats must sit on the head in every outfit.

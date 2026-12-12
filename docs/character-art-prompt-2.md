# Character creation art pass 2: female heads and layered hair (brief for Codex)

Follows `docs/character-art-prompt.md` (pass 1), which you delivered. Read `docs/character-creation.md` §3 and §5 first. Same rules as pass 1: comic-ink style, `#201516` outlines, SVG in rig units in `apps/mobile/art-src/`, `node apps/mobile/scripts/export-art.mjs` must pass. Don't change code; Claude wires everything.

The character creator now has **gender** (male/female) separate from **body type** (slim/broad). Try it: home → **Race & body prototype** → Hero: Male/Female. Female currently shows placeholders (the male heads without beards).

## Ground rules

- **No gendered armour.** Every chest/legs/held/head item stays one drawing for everyone. Women and men differ by head, face, hair and the bare torso only.
- **Everyone is equally questionable.** Female heroes get the same exaggerated noses, brows, teeth and attitude as the men. Not conventionally pretty; just as ridiculous.
- **Same head contract as pass 1:** neck pivot (0, -79), eye centre about (9, -97), skull top near y = -113 so every hat fits. Leave the eye area blank: all races reuse `characters/hero/eyes_*` (all 7 expressions).
- **Skin** in the human skin colours (`#ffbd85` base, `#df7250` shade) on every race including goblins (the game tints it). **Hair** in the same orange as `hero/hair.svg` (hair colour is a tint).

## 1. Female heads

| Folder | Files | Direction |
|---|---|---|
| `characters/hero_f/` | `head.svg`, `face.svg` | Human. Expressive eyebrows, prominent nose, confident grin. |
| `characters/hero_dwarf_f/` | `head.svg`, `face.svg` | Broad face, thick eyebrows, intimidating expression. (Hair below.) |
| `characters/hero_elf_f/` | `head.svg`, `face.svg`, `ears.svg` | Angular features, permanently unimpressed. `ears.svg` = long pointed ear, separate layer drawn over hats (like `hero_elf/ears`). |
| `characters/hero_goblin_f/` | `head.svg`, `face.svg` | Large ears (part of the head), sharp teeth, mischievous grin. |

`face.svg` = nose, mouth and brows, as in pass 1.

## 2. Layered hairstyles

Hair is now up to five layers, all in **head space** (they move with the head), all tintable orange. Each style lives in `characters/hair/<style>/`:

| File | Drawn | Use |
|---|---|---|
| `back.svg` | **behind the whole body** | Ponytails, long hair, braids hanging down the back. Stays visible under hats. Keep it within about 45 units below the neck so it doesn't drag on the floor for dwarves. |
| `cap.svg` | on the head, under the face | The hair on the skull. |
| `cap_hat.svg` | replaces `cap` when a hat is worn | What shows under a hat: nothing above y = -108. |
| `front.svg` | over the eyes, under the hat | Fringe/bangs. Optional. |
| `side.svg` | **over the hat** | Side locks or braids that must stay visible with a helmet. Optional. |

Styles to draw now (these are each race's female default):

| Style folder | For | Layers |
|---|---|---|
| `messy_ponytail` | Human F | back (ponytail), cap, cap_hat, front |
| `ginger_braids` | Dwarf F | back (two thick braids), cap, cap_hat, side (braid fronts over the hat) |
| `elegant_long` | Elf F | back (long, straight, smug), cap, cap_hat |
| `wild_ponytail` | Goblin F | back (oversized ponytail), cap, cap_hat |

**Test every style with all six hats** (saucepan, bandana, ranger hood, wizard hat, crown, goblin supervisor helmet). Nobody should go bald under a hat, and nothing should poke through the hood or the brim of the wizard hat. If the hood needs the back hair hidden, tell Claude rather than redrawing the hood.

## 3. Female bare torso and default clothing

- `characters/hero/torso_f.svg`: a slightly different bare torso for women. **It must stay inside the outline of `hero/torso.svg`** (same pivot, same shoulders, same belt line), so every chest overlay still covers it completely.
- `characters/hero/under_torso_f.svg`: the female default top (a plain cream vest/tunic matching the shorts), untinted, same space.
- Arms and legs stay shared.

## 4. Goblin variety (optional, if time allows)

Two extra player goblin faces, `characters/hero_goblin/face_2.svg` and `face_3.svg` (e.g. one-tooth grin, squint with a scar), so playable goblins look less like the enemy goblins. Same position as `hero_goblin/face.svg`.

## 5. Fix from pass 1

`items/bent_bow.svg`: the grip sits too high on the bow, so on dwarves and goblins (shorter legs) the lower tip pokes through the floor. Move the grip about a third of the way up so the lower limb is shorter, keeping the overall size.

## Checks

1. `node apps/mobile/scripts/export-art.mjs` runs cleanly.
2. `node --experimental-strip-types --test apps/mobile/scripts/equipment.test.mjs` passes.
3. A same-scale review sheet like last time: each female head with each hairstyle, bare and with all six hats; plus the male goblin faces if done. Put it in `docs/character-art-review/` with a short handoff note for Claude.

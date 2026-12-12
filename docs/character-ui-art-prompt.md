# Character creation UI art: brief for Codex

The character creation screen is built and works: `apps/mobile/src/character/CharacterCreation.tsx`, route `/create-hero` (home → **Create your hero**). Its layout follows Alex's mock-up: a header banner, the stage with the hero on the platform and the clerk at the left, three tabs (**Hero · Class · Looks**), choice cards with **live hero portraits** (rendered in code, don't paint those), a name plate with a dice button and a big **Begin adventure** button.

All the chrome is placeholder: flat teal/gold/parchment `View`s and emoji glyphs. Replace it with painted UI, and replace the clerk. Don't change layout logic, state or props; Claude swaps the art in. Deliver PNGs at **3×** (sizes below are points), registered through `node apps/mobile/scripts/export-ui.mjs` / `apps/mobile/src/combat/art/ui.ts` like the existing HUD assets, with 9-slice insets in `frames` where marked.

**Style:** match the mock-up and the combat HUD: teal-green enamel buttons with dark outlines, gold/brass trim for selected states, aged parchment panels, dark wood frames, `#201516` ink outlines, slightly wobbly hand-drawn edges. Palette in code today: teal `#1f5a55` / `#123b38`, gold `#f2c14e` / `#c98a1c`, parchment `#f3e4c2` / `#e4cf9f`, wood `#5a3a22`, ink `#2b1d14`.

## 1. A new clerk, in our character style (priority)

The current `assets/art/guild/clerk_*.png` is a painterly illustration and doesn't match the heroes. Redraw the clerk **as one of our characters**: same flat cel shading, thick `#201516` outlines, exaggerated nose and brows as `characters/hero/*`. A bored, elderly guild clerk (grey bun or comb-over, half-moon glasses, sleeve garters, quill) sitting behind a small desk, seen from the waist up, facing right towards the hero.

Deliver as layers so the code can animate him cheaply (same framing for all, about 260×300 pt, transparent):

| File | Content |
|---|---|
| `guild/clerk_body.png` | Body, arms and quill hand, without the head. |
| `guild/clerk_head.png` | Head without eyes or mouth. |
| `guild/clerk_eyes_open.png`, `clerk_eyes_blink.png`, `clerk_eyes_roll.png` | Eye states (rolling = unimpressed). |
| `guild/clerk_mouth_closed.png`, `clerk_mouth_talk.png` | Mouth states. |
| `guild/clerk_desk.png` | His desk front with a ledger, ink pot and a tiny "NEXT" sign, in the same flat style. |
| `guild/banner.png` | The red "Adventurers' Guild" banner from the mock-up (crossed swords), about 120×150 pt. |

Also check `guild/square.webp` and `guild/platform.png` against the heroes: if they read as too painterly next to the new clerk, flatten them a little (stronger outlines, fewer gradients). Keep their sizes and the platform's foot point (local pixel 540, 30).

## 2. Frames and buttons (9-slice)

| File | Size (pt) | Slices | Use |
|---|---|---|---|
| `cc_title.png` | 300×50 | 24 | Wooden header banner behind "Create your hero". |
| `cc_icon_btn.png` / `cc_icon_btn_on.png` | 44×44 | 12 | Square teal button with a dark rim (back, helmet, zoom, dice, undo). `_on` = pressed/active with gold rim. |
| `cc_tab.png` / `cc_tab_on.png` | 120×42 | 14 | Folder tabs. Unselected teal; selected parchment with a gold edge, merging into the panel below. |
| `cc_panel.png` | 360×240 | 26 | Parchment panel under the tabs (coffee ring and a faint "DENIED" stamp welcome). |
| `cc_portrait.png` / `cc_portrait_on.png` | 78×78 | 12 | Frame around a live portrait. Inner area dark teal; selected has a glowing gold frame. The centre is **transparent** (code draws the hero inside). |
| `cc_label.png` | 82×38 | 12 | Small parchment label plate ("Gender", "Build"). |
| `cc_toggle.png` / `cc_toggle_on.png` | 150×40 | 14 | Two-way toggles (Male/Female, Slim/Broad). `_on` is gold with a tick. |
| `cc_subtab.png` / `cc_subtab_on.png` | 86×32 | 10 | Looks sub-tabs (Face / Hair / Beard / Extras). |
| `cc_class_card.png` | 360×120 | 20 | Parchment card behind the class name, pitch and abilities. |
| `cc_swatch_tray.png` | 360×52 | 16 | Recessed tray behind the colour swatches. |
| `cc_nameplate.png` | 300×46 | 18 | Name field: a long parchment plate. |
| `cc_try_attack.png` | 160×40 | 14 | Teal "Try attack" plate floating on the stage. |
| `cc_begin.png` / `cc_begin_down.png` | 360×54 | 22 | The big gold **Begin adventure** button. |

## 3. Icons (single images, transparent, 3×)

| File | Size (pt) | Idea |
|---|---|---|
| `icon_back.png` | 24×24 | Exists in HUD; reuse if it matches. |
| `icon_helmet.png` / `icon_helmet_off.png` | 26×26 | A knight's helm, and the same crossed out. |
| `icon_zoom.png` | 26×26 | Magnifying glass. |
| `icon_dice.png` | 26×26 | Chunky die (random name). |
| `icon_undo.png` | 26×26 | Curling arrow. |
| `icon_shuffle.png` | 22×22 | Crossed shuffle arrows (Shuffle looks). |
| `icon_male.png`, `icon_female.png` | 18×18 | Simple silhouettes for the gender toggles. |
| `icon_slim.png`, `icon_broad.png` | 18×18 | Thin and wide silhouettes for Build. |
| `icon_face.png`, `icon_hair.png`, `icon_beard.png`, `icon_extras.png` | 18×18 | Looks sub-tab icons: smiley, a lock of hair, a beard, sparkles. |
| `icon_play.png` | 16×16 | ▶ for "Try attack". |
| `icon_tick.png` | 16×16 | Gold tick for selected toggles and swatches. |
| `cc_swatch_ring.png` / `cc_swatch_ring_on.png` | 34×34 | Ring around a colour dot; transparent centre; `_on` gold. |

## Checks

1. `node apps/mobile/scripts/export-ui.mjs` runs; `art/ui.ts` lists every new file and its `frames`.
2. 9-slice assets stretch from 1× to 3× without seams.
3. Put a mock-up of all three tabs with your assets in `docs/character-art-review/ui-mock.webp`, plus a short handoff note for Claude listing every file and the clerk layer framing.

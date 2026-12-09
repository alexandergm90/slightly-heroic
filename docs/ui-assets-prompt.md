# Combat UI art pass: brief for Codex

The combat screen's **layout and behaviour now match the concept mockup**. Every frame, plate and button is still drawn with plain React Native views (flat colours plus borders). Your job is to paint the art that replaces them, so the screen looks like the mockup. Don't change the layout, the information shown or the component props.

Read `docs/graphics-spec.md` first, especially §1 (style), §7 (UI) and §8 (technical rules). The style is the same vintage comic-ink look as `mine.webp` and the ability icons: bold, slightly irregular dark contours (`#170f14`), cel shading, light hatching, and warm lantern highlights.

## Where the UI lives

| Piece | Component | File |
|---|---|---|
| Header: back button, title, room track, pause button | `FramedButton`, `RoomTrack` | `apps/mobile/src/combat/CombatHud.tsx` |
| Boss panel (name, HP with numbers, portrait) | `BossPanel`, `Portrait` | `CombatHud.tsx` |
| Cast panel (special's icon, name, seconds left, bar) | `CastPanel` | `CombatHud.tsx` |
| Player panel (portrait, name, level, HP) | `PlayerPanel` | `CombatHud.tsx` |
| Pause menu, battle log (parchment sheets) | `PauseMenu`, `BattleLog`, `MenuButton` | `CombatHud.tsx` |
| HP bars (label in the bar) | `HealthBar` | `CombatOverlay.tsx` |
| Ability cards | `AbilityButton` | `CombatOverlay.tsx` |
| Victory/defeat banner with Replay / Next room | `OutcomeBanner` | `CombatOverlay.tsx` |
| Speech bubbles, floating numbers | `SpeechBubble`, `FloatingText` | `CombatOverlay.tsx` |
| Bottom bar (Auto, Speed, Battle Log), screen colours | `styles.controls`, `styles.btn`, `ButtonTrim` | `CombatPlayground.tsx` |

## Assets to make

Put new files in `apps/mobile/assets/ui/`. Export PNGs at @3x of the point size given. Anything that stretches must be a **9-slice**: keep the corners and the edge decoration inside the insets listed, and keep the stretchable middle plain. Apply it with `ImageBackground` + `capInsets`, or with a small `NineSlice` helper made of 9 `Image`s if `capInsets` misbehaves on web.

### Missing (new art)

1. **`header_bar.png`** (9-slice, 390×72 pt, insets 20): teal panel (`#0f3a3e`) with a carved wood rim along the bottom edge. Goes behind the whole header.
2. **`btn_square.png`** (fixed 46×46 pt): an octagonal wood-and-teal button frame with a gold inner bevel, plus a pressed variant **`btn_square_down.png`**. Icons on top: **`icon_back.png`** (a fat gold arrow) and **`icon_pause.png`** (two gold bars), 24 pt each.
3. **Room track** (fixed sizes):
   - `node_locked.png` (26 pt, dark iron disc)
   - `node_cleared.png` (26 pt, gold disc with an inked check mark)
   - `node_current.png` (30 pt, gold disc with a soft glow ring)
   - `node_boss.png` (30 pt, gold disc with a crown)
   - `track_link.png` (a tileable rope or rail segment, 22×6 pt)
   - `tag_boss.png` (9-slice parchment tag, slightly torn, insets 6)
4. **Boss panel**:
   - `panel_boss.png` (9-slice, 340×74 pt, insets 18): teal plate with gold trim and riveted corners.
   - `portrait_ring.png` (fixed, 72 and 58 pt): a thick gold ring with a dark inner rim and a small jewel at the bottom.
5. **Portraits** (square busts, painted, 192×192 px). These replace the auto-cropped ones in `assets/art/portraits/` and `assets/art/portrait.png`:
   - `king_grubbert.png` (smug, crown tilted, with his ermine collar)
   - `goblin.png`
   - `goblin_archer.png`
   - `goblin_brute.png`
   - `goblin_intern.png`
   - `hero.png` (Sir Placeholder, matching his restyled look; pot helmet on)
6. **Cast panel**:
   - `banner_cast.png` (9-slice parchment scroll with torn ends, 300×52 pt, insets 16)
   - `medallion_cast.png` (fixed 48 pt round purple medallion with a gold rim)
   - Special icons, 34 pt: `special_royal_tantrum.png` (crown with an impact burst) and `special_overconfident_wallop.png` (club with motion lines)
7. **HP bar**:
   - `bar_frame.png` (9-slice, height 20 pt, insets 10): a dark iron frame with a gold edge.
   - `bar_fill_red.png` and `bar_fill_green.png` (horizontally tileable fills with a highlight band on top).
   - Keep the pale chip-drain layer as a flat colour.
8. **Player panel**: `panel_player.png` (9-slice teal strip with a wood rim top and bottom, 390×64 pt, insets 18).
9. **Bottom bar**:
   - `bar_bottom.png` (9-slice wood plank strip, 390×64 pt, insets 16)
   - `btn_toggle_on.png` (teal) and `btn_plate.png` (parchment), both 9-slice at 116×44 pt with insets 14
   - Icons, 22 pt: `icon_check.png` (gold check in a box, both on and off states), `icon_speed.png` (a little winged boot or double chevron), `icon_book.png` (open book)
10. **Sheets**:
    - `sheet_parchment.png` (9-slice, insets 28, with a wood frame and nail heads in the corners), used by the pause menu and battle log
    - `btn_menu.png` and `btn_menu_primary.png` (9-slice parchment and gold buttons, insets 14)
11. **Outcome banner**: `banner_victory.png` and `banner_defeat.png` (a ribbon or stamped plaque, 300×150 pt, 9-slice-friendly). Keep the existing text and the two buttons on top.
12. **Speech bubble**: `bubble.png` (9-slice comic bubble, hand-inked rim, insets 22) plus separate tail pieces `bubble_tail_down.png` and `bubble_tail_right.png`.

### Existing art to fix

- **Ability cards** (`heavy_swing@3x.png`, `shield_bash@3x.png`, `second_wind@3x.png`): add a card frame, `card_frame.png` (9-slice, an ornate gold-and-wood frame with a parchment label plate at the bottom), so the icon and label sit inside one framed card like in the mockup. Add `card_glow.png`, a gold sunburst behind the icon used for the "ready" and "urgent" states (urgent = Shield Bash while an enemy charges; pulse it). Keep the dark cooldown curtain and the big countdown number.
- **`title.png`** is no longer used (the title now sits directly on the header bar). Delete it once `header_bar.png` is in.
- **`trim.png`** (the bottom button trim) becomes `btn_plate.png` and `btn_toggle_on.png`. Delete it once they're wired.
- **Floating numbers**: make them closer to the mockup's "-31": chunky yellow-orange with a thick dark outline and a slight tilt. Keep the colours per kind as in `FLOATER_STYLE`.

## Rules

- Replace view-drawn frames in the components above with the images. **Keep every prop, text label, size and the flex layout** (header 12, scene 52, player 10, abilities 13, controls 8). Text stays live text (Bree Serif), never baked into images, except the icon glyphs.
- Keep the 4 status colours: boss HP red `#c9302a`, hero HP green `#6cc035`, cast bar orange `#f07a1a`, gold `#f2c14e`.
- Total new UI PNGs should stay under **3 MiB on disk**. Prefer 9-slices over large fixed images.
- Don't touch `packages/combat`, `layout.ts`, the store, or the event handling in `CombatPlayground.tsx`.
- When done, run `npx tsc --noEmit` and `npx expo lint` in `apps/mobile`. Check at 400×860 and 360×740 in: the 1v1 room, the boss while Royal Tantrum is charging, the pause menu, the battle log, and the victory banner.

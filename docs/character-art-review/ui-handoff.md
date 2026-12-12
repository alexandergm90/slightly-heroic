# Character creation art handoff

[Registration and clerk poses](registration.webp) · [Class crests](class-crests.png) · [Original three-tab mock-up](ui-mock.webp) · [Clerk expressions](ui-clerk.webp)

The screen uses these assets in `apps/mobile/src/character/CharacterCreation.tsx`. The original mock-up predates the class crests, rating meters and registration sequence.

## Ratings and registration

The following keys are in `src/combat/art/ui.ts`. Each maps to a PNG of the same name. The first three rows live in `assets/ui/` and the clerk layers live in `assets/art/guild/`.

| Keys on `ui` | Pixels | Use |
| --- | --- | --- |
| `icon_damage`, `icon_durability`, `icon_control` | 54 × 54 | Render at 18 pt through `RATING_ICON`. Ability buttons retain their own icons. |
| `cc_form` | 780 × 480 | Scale the whole 260 × 160 pt form proportionally. The heading, hero name and title remain live. |
| `cc_stamp_approved` | 480 × 210 | Transparent red impression with both lines baked in. The component supplies the rotation. |
| `clerk_eyes_down`, `clerk_eyes_up` | 780 × 900 | Writing and impatient glances. Blinks temporarily override either gaze. |
| `clerk_arm_write_a`, `clerk_arm_write_b` | 780 × 900 | Alternate every 145 ms during writing. |
| `clerk_stamp_arm` | 780 × 900 | Raise, strike and retract on the same timeline as the impression. |
| `clerk_arm_idle` | 780 × 900 | Original quill hand, separated from `clerk_body`. Show exactly one arm pose. |

The form enters over 260 ms. At 520 ms the stamp starts shrinking from 2.4× to 1×. The arm and impression land together at 690 ms. After a 240 ms hold the arm retracts over 260 ms and the impression stays on the page.

The form sits to the right of the clerk. At 1,600 ms it clears and the clerk delivers his farewell as the hero walks away. This keeps the speech bubble clear of the stamp arm on short screens.

Edit `apps/mobile/scripts/paint-registration.mjs` for the icons, form and stamp. The stamp uses the bundled Bree Serif and a fixed seed for the ink wear.

Run `node apps/mobile/scripts/export-ui.mjs` from the repo root. Edit `apps/mobile/scripts/paint-creation.mjs` and `apps/mobile/art-src/guild/*.svg`. The exporter writes static requires to `src/combat/art/ui.ts` under the mobile app. Each PNG basename is its `ui` key. Dimensions below are points at 3× export unless marked px.

## Guild and clerk

In `assets/art/guild/`, stack the transparent clerk layers back to front in one 260 × 300 pt wrapper. Give each 780 × 900 px layer the full wrapper bounds and the same top-left origin. Keep the transparent padding. He already faces right.

1. `clerk_body.png`
2. `clerk_head.png`
3. One of `clerk_eyes_open.png`, `clerk_eyes_blink.png`, `clerk_eyes_roll.png`, `clerk_eyes_down.png`, `clerk_eyes_up.png`
4. One of `clerk_mouth_closed.png`, `clerk_mouth_talk.png`
5. One of `clerk_arm_idle.png`, `clerk_arm_write_a.png`, `clerk_arm_write_b.png`, `clerk_stamp_arm.png`
6. `clerk_desk.png` with the ledger, ink and sign

| Existing state | Eyes | Mouth |
| --- | --- | --- |
| idle | open | closed |
| blink | blink | closed |
| talk | open | talk |
| unimpressed | roll | closed |

For speech, alternate the mouths. For a nod, move head, eyes and mouth together around (116, 143) pt. The legacy `desk.png` and whole-clerk PNGs are unused here.

The mock places the group at about 40% of stage width, slightly off the left edge, with its bottom 19 pt above the stage floor. Keep the NEXT sign above the platform. Hang `banner.png` (120 × 150) below the header behind the clerk and bubble. I kept `square.webp` as detailed scenery and simplified the foreground `platform.png` to match the desk. Its 900 × 260 px canvas and foot point (540, 30) are unchanged.

## Nine-slice files in assets/ui

Use `NineSlice` with the generated `frames` entries. Insets are equal on all sides. Keep text and controls live above each frame.

| Files | Size | Inset |
| --- | --- | --- |
| cc_title.png | 300 × 50 | 24 |
| cc_icon_btn.png, cc_icon_btn_on.png | 44 × 44 | 12 |
| cc_tab.png, cc_tab_on.png | 120 × 42 | 14 |
| cc_panel.png | 360 × 240 | 26 |
| cc_portrait.png, cc_portrait_on.png | 78 × 78 | 12 |
| cc_label.png | 82 × 38 | 12 |
| cc_toggle.png, cc_toggle_on.png | 150 × 40 | 14 |
| cc_subtab.png, cc_subtab_on.png | 86 × 32 | 10 |
| cc_class_card.png | 360 × 120 | 20 |
| cc_swatch_tray.png | 360 × 52 | 16 |
| cc_nameplate.png | 300 × 46 | 18 |
| cc_try_attack.png | 160 × 40 | 14 |
| cc_begin.png, cc_begin_down.png | 360 × 54 | 22 |

Overlap the selected tab about 6 pt onto the panel rim. Clip the live portrait over dark teal inside the opening and draw its frame last. The selected toggle includes its tick. Reuse the Try attack plate for Shuffle looks. The pressed Begin plate already has a shorter bevel.

## Single images in assets/ui

| Size | Files |
| --- | --- |
| 34 | cc_swatch_ring.png, cc_swatch_ring_on.png |
| 26 | icon_helmet.png, icon_helmet_off.png, icon_zoom.png, icon_dice.png, icon_undo.png |
| 24 | icon_back.png (existing HUD art) |
| 22 | icon_shuffle.png |
| 18 | icon_male.png, icon_female.png, icon_slim.png, icon_broad.png, icon_face.png, icon_hair.png, icon_beard.png, icon_extras.png |
| 16 | icon_play.png, icon_tick.png |

Draw the colour dot behind the transparent ring and centre the loose tick on the selected swatch.

## Verification and remaining work

The exporter passed at 2.62 MiB in `assets/ui`. TypeScript and lint passed. The review sheet includes Chrome captures from the live route at 390 × 844 and 360 × 740. Both runs reached the home screen after approval. For native QA, check long names, the two writing poses and the approval impact on a short screen.

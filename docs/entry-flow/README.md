# Intro and tavern artwork

[Animated scene preview](entry-loop.webp) · [Sprites and controls](entry-parts.webp)

The pack contains 29 PNGs. The two backgrounds are opaque. The remaining files have transparent backgrounds. The optional studio wordmark is a horizontal adaptation of the existing Charged Games site logo. It is the only lettering in the pack.

The full two-panel mock-up was unavailable in the checkout. The chase follows the crop in `assets/art/intro/intro_placeholder.jpg`. The tavern follows the written brief. Both screens still use their previous rendering code.

## Placement

Paths below are relative to `apps/mobile`. Import `entryArt`, `entryLayout` and `entryStrips` from `src/intro/entryArt.ts`. All positions refer to the 1290 × 2796 background. Apply one scale and offset to the entire scene so the bar, hearth and foot point stay aligned on other aspect ratios. Keep the existing logo, controls and live hero on separate layers.

### Intro

Files live in `assets/art/intro/`. Draw in this order.

| PNG | Pixels | Placement and motion |
| --- | --- | --- |
| intro_bg | 1290 × 2796 | Leave the sky available for the logo and the foreground road for buttons. |
| intro_clouds | 2600 × 700 | Four clouds. Repeat the strip horizontally and wrap by its displayed width. The outer edges are clear. |
| intro_banners | 880 × 920 | Two 440 × 920 cells. Separate copies are intro_banner_a and intro_banner_b. Sway around each pole base, approximately (80, 897) in its cell. |
| intro_dust | 768 × 224 | Three 256 × 224 cells. Spawn behind the feet and fade. |
| intro_feathers | 896 × 224 | Four 224 × 224 cells. Scatter and rotate independently. |
| intro_chicken, intro_chicken_b, intro_chicken_squawk | 420 × 420 each | Alternate raised and lowered wings. Temporarily override with squawk on tap. |
| intro_warrior, intro_warrior_b | 900 × 1100 each | Swap the leading foot every 150 ms. Preserve the full canvas. |
| charged_games | 600 × 120 | Optional footer wordmark. |

All sheets are single rows, left to right. Clip each cell at its exact width. The preview adds subtle ground shadows at runtime.

### Tavern

Files live in `assets/art/tavern/`. The background includes a rug and a small lit hearth so it also works as a still. The separate platform sits over the rug and the animated flames sit above the logs.

| PNG | Pixels | Placement and motion |
| --- | --- | --- |
| tavern_bg | 1290 × 2796 | Full canvas |
| tavern_barkeep, tavern_barkeep_b | 720 × 480 each | Alternate slowly, about 1.8 s per pose. The mug rests on the counter. |
| tavern_fire | 960 × 288 | Three 320 × 288 cells, also supplied as tavern_fire_a, tavern_fire_b and tavern_fire_c. Cycle every 150 ms. |
| tavern_stage | 900 × 300 | Place at (195, 1140). Draw the selected hero above it with feet at (645, 1258), 45% down the screen. |
| tavern_cat, tavern_cat_b | 540 × 540 each | Briefly flick the tail every few seconds. Keep the stool fixed. |

The manifest references individual banners and flames so Metro can omit their duplicate sheets.

### Controls

The six files in `assets/ui/` are registered in `src/combat/art/ui.ts`. Their source is `scripts/paint-entry.mjs`. Rebuild them with `node apps/mobile/scripts/export-ui.mjs` from the repository root. The painted scene PNGs are standalone assets.

| PNG | Pixels | Use |
| --- | --- | --- |
| portrait_frame | 160 × 160 | Overlay the transparent opening on a circular live portrait. |
| card_hero, card_hero_on | 560 × 120 each | Use NineSlice with 24 px fixed borders on each side, recorded as 8 pt at 3×. |
| icon_plus, icon_settings, icon_account | 96 × 96 each | Display at 32 pt. The plus includes its teal disc. |

The animated preview is an art composite. Screen integration, tap handling and device checks remain with the entry-flow implementation.

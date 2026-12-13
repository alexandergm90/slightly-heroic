# The Tipsy Hen art delivery

## Section 7 · Fatigue faces

The [fatigue folder](../apps/mobile/assets/ui/tavern/fatigue/) contains seven new transparent PNGs (117 KB). Built-in ImageGen produced the six expressions on one sheet to keep the adventurer consistent.

- The 192 × 192 portraits are `fresh.png`, `winded.png`, `sweaty.png`, `regretting.png`, `spite.png` and `done.png`.
- The 64 × 64 cost marker is `drop.png`.

All seven match the requested sizes. The portraits were checked at 32 and 72 px and the drop at 12 px on light and dark backgrounds. The app shows them through `FATIGUE_ART` and `FATIGUE_DROP` in `src/tavern/art.ts`: the stage face on the fatigue meter and in the hero lounge, the drop beside every fatigue cost.

## Sections 1–6 · Original delivery

The original [art brief](tavern-art-prompt.md) delivery included 128 files under `apps/mobile/assets/` (34.3 MB).

| Set | Files | Contents |
| --- | ---: | --- |
| Tavern | 11 | Counter cutout, seven Gunther poses, portrait, sign and optional patrons |
| Quest givers | 21 | Seven pairs of asking and happy poses with matching portraits |
| Locations | 43 | Six roads with five layers each, six arrivals and seven route icons |
| Rats and crown | 33 | Two 15-part rigs, two portraits and one promotion crown |
| Tavern UI | 12 | Time and reward icons, pin, footprints, four ribbons and two badges |
| Road critters | 8 | Two frames each for duck, goat, snail and pigeon |

Built-in ImageGen supplied the painted artwork. The counter uses the original JPG pixels with a feathered mask. The rats and critters use the project's vector style, with the goblin view boxes for matching parts. Each rat carries its prop in `armBack.png` so it fits the requested file list. The tail starts at (0, 100) and extends right. Flip it horizontally behind a right-facing rat.

All paths, dimensions and formats were checked. Static composites covered the tavern, both assembled rigs and all six roads. All 24 scrolling strips passed a horizontal edge check. The poses share framing but have small outline changes, especially around moving arms. Live animation and device rendering remain unverified.

The original preview placed Gunther at (12, 465) in a 446 × 446 box behind the counter. With the sign anchored at (645, 120), the preview cropped the chains and part of the hen on shorter screens. The app now imports Gunther, the sign and the WebP version of the counter in `src/tavern/art.ts`.

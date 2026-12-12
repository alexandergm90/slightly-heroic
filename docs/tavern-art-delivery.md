# The Tipsy Hen art delivery

The [art brief](tavern-art-prompt.md) now has 128 new files under `apps/mobile/assets/` (34.3 MB).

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

The current `src/tavern/art.ts` still binds placeholder art. The new files need explicit imports and placement before they appear in play. The preview places Gunther at (12, 465) in a 446 × 446 box behind the counter. With the sign anchored at (645, 120), the current stage crop can cut off the chains and part of the hen on shorter screens. No app code, game data or existing assets were changed for this delivery.

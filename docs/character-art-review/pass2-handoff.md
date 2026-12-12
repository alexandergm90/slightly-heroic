# Character art pass 2 · Claude handoff

**Update.** Use the [facial refinement handoff](pass3-handoff.md) for the current female eyes, brows, hairstyles and colour defaults. The images here show the earlier designs. The torso and body instructions still apply.

The [second brief](../character-art-prompt-2.md) is drawn and exported. The new female art still needs selection in [races.ts](../../apps/mobile/src/character/races.ts). The existing [Puppet renderer](../../apps/mobile/src/combat/Puppet.tsx) already supports the layer order in these previews. Only the generated manifest changed under `src` for this pass.

![Female defaults, first in the vest and then in class equipment](pass2-lineup.webp)

## Replace the female placeholders

Use the extensionless IDs below, relative to `characters/`. In `RACE_HEADS`, take `head` and `face` from the indicated folder. Keep the hero pivots, all seven eye channels and race skin tints. Leave the default beard unset.

| Same-scale hat review | Head folder | Default hair folder | Additional layers |
|---|---|---|---|
| [Human](pass2-human.webp) | `hero_f` | `hair/messy_ponytail` | `hairFront` uses `front` |
| [Dwarf](pass2-dwarf.webp) | `hero_dwarf_f` | `hair/ginger_braids` | `hairSide` uses `side` |
| [Elf](pass2-elf.webp) | `hero_elf_f` | `hair/elegant_long` | `ears` uses `hero_elf_f/ears` above hats |
| [Goblin](pass2-goblin.webp) | `hero_goblin_f` | `hair/wild_ponytail` | Ears are part of the head |

For every hairstyle, map `back → hairBack`, `cap → hair` and `cap_hat → hatHair`. Apply the same hair tint to all layers. Clear unused fringe and side slots on style changes. Keep elf ears tied to race. **Keep back hair visible with the ranger hood.** The ponytails emerge below its rear edge in the static review. No hood-specific hide rule was needed.

In `raceRig`, copy `HERO_RIG.torso` for female characters, preserving its pivot. Set `shapes` to `[{ kind: 'image', part: 'characters/hero/torso_f' }]` and `under` to `characters/hero/under_torso_f`. The vest uses the existing untinted underclothes path. Arms, legs, armour and build presets stay shared.

Two optional [male goblin faces](pass2-goblins.webp) swap directly into `appearance.face` on the player goblin. Keep `hero_goblin/face` as default. Offer `face_2` for the single tooth and `face_3` for the scar. Both reuse the animated eyes.

## Checks and next steps

- The four linked sheets cover 112 static combinations, including bare heads and six hats. See also [shared expressions](pass2-expressions.webp) and [bow clearance](pass2-bows.webp). These are composites made before wiring.
- The female torso fits inside the original exported alpha mask. All hat caps stay below the height cutoff and all back layers end within 45 units of the neck.
- The existing `items/bent_bow` sprite keeps its height and fist anchor. Its lower tip now ends near y = −26. Clearance on the broad dwarf required placing the grip closer to a quarter of the height from the bottom. All eight builds cleared the floor in sampled idle transforms.
- Export, equipment tests, TypeScript and lint passed. The full manifest now contains 136 parts, approximately 59.2 MiB decoded. Profile mobile loading before expanding the wardrobe.
- After wiring, check the lab and portrait crops, hairstyle swaps, skin and hair tints, hat detachment and the bow during attacks. Check the broad dwarf first. Save live screenshots for comparison.

# Facial refinement · Claude handoff

Use this with the [pass 2 integration notes](pass2-handoff.md). The SVGs, PNGs and generated manifest are ready. The prototype still needs the female presets wired in [races.ts](../../apps/mobile/src/character/races.ts). Keep the shared bodies, armour, equipment and pivots unchanged.

## Check the silhouettes first

The [wizard comparison](pass3-changes.webp) shows the male, previous female and revised female faces. The [six-hat comparison](pass3-helmets.webp) and [gameplay-scale sheet](pass3-phone.webp) give both characters the same hair and colour and remove beards and accessories. View the latter at 100%. These are static composites.

The Elf's upturned nose, shorter chin and narrow lid now read even below the wizard brim. The Goblin has an off-centre pupil and a wider toothy grin. Low brims obscure some of the Dwarf's brow, so her jutting jaw and clenched teeth matter at small sizes. The Human keeps her freckles and grin.

## Suggested defaults

All IDs below are relative to `characters/`. Use the race folder's `head`, `face` and new `eyes_open`. The Elf also uses `hero_elf_f/ears`. Keep face and ears skin-tinted. Apply the RGB multipliers to every hair layer via `appearance.tints.hair`. The source art stays orange for recolouring.

| Folder | Hair under `hair/` | RGB multiplier | Brow under `brows/` | Optional accessory shown |
|---|---|---|---|---|
| `hero_f` | `messy_ponytail` | Chestnut `[0.77, 0.67, 0.91]` | `arched` | `gold_hoop` |
| `hero_dwarf_f` | `ginger_braids` | Copper `[1, 1, 1]` | `bristling` | `nose_ring` |
| `hero_elf_f` | `elegant_long` | Honey blond `[1.09, 1.66, 2.1]` | `aloof` | `teal_drop` |
| `hero_goblin_f` | `wild_ponytail` | Plum `[0.43, 0.34, 1.38]` | `kinked` | `ear_cuffs` |

![Suggested colours with optional jewellery enabled](pass3-lineup.webp)

## Layer changes

1. **Eyes and brows.** Female face sprites now leave the brows out. Set `rig.eyes` to two image shapes, the selected brow and the race's open eye. Pass `tint: null` for both. Also prepend the brow to the shared `hurt`, `dizzy` and `deadEyes` arrays. Keep the existing `wide`, `happy` and `worried` arrays as supplied because those sprites already contain expression brows. Copy the arrays per rig. Leave male and enemy eye sets intact. Check [all seven states](pass3-expressions.webp), especially brow movement during eye scaling.
2. **Choices.** Offer `blunt` and `split` alongside the four default brows. The two new [hairstyles](pass3-styles.webp), `blunt_bob` and `short_curls`, only need `cap` and `cap_hat`. Clear stale back, front and side slots on switching. Preserve the existing four long styles.
3. **Accessories.** Use an optional untinted head layer in both the puppet and portrait. IDs live under `accessories/`. The jewellery is positioned for the race in the table. The `cheek_patch` fits all four. Keep nose and cheek details beneath headgear. Attach earrings to the head, above visible ears. Hide pieces where the hood covers the attachment point. Check offsets before sharing jewellery across races. See [brows and accessories](pass3-options.webp).

## Verification

Reviewed six hairstyles on four female heads with six hats and bare heads, plus the paired comparisons. Export, equipment tests, TypeScript and lint passed. The manifest now totals 155 sprites and an estimated 61.2 MiB decoded. After wiring, check the 52 px portrait, idle and attack animations, hat removal and device memory. The colour choices and accessories shown here are suggestions for the creator.

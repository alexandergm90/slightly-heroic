# Gear art brief: item icons, rarity frames and gloves (for Codex)

## Context

Slightly Heroic now has equipment, an inventory and loot. The catalog is in `packages/game-data/src/items.ts` (51 items, each with an `id`, `slot`, `rarity`, `icon` and an optional `visual`). The Hero screen, bag, item panel and victory screen show every item as an **icon inside a rarity frame**.

What's in place now:

- **Items with a drawn part** (hats, weapons, shields, chest and legs armour) use that part as their icon. Chest items show their `torso` overlay, and feet items show `legFront`. This works, but the armour icons look like loose body parts.
- **Items without art** (gloves, rings, amulets, the spellbook and the quiver) use flat placeholder icons from `apps/mobile/scripts/export-gear.mjs`, saved in `apps/mobile/assets/art/items/icons/<id>.png`.
- **Rarity frames and empty-slot glyphs** are also generated placeholders, in `apps/mobile/assets/ui/gear/frame_<rarity>.png` and `slot_<slot>.png`.

Match the existing painted look: bold dark outline (#170f14), warm flat colours with one soft highlight, slightly goofy proportions, readable at 48 px. Use the town HUD icons, the class crests and the painted ability icons as the style reference.

## 1. Item icons (highest priority)

Produce one square, transparent PNG per item at **192×192**, with about 12 px of padding and the object centred. Use the item's own drawing where one exists: an icon must look like the same object the hero wears (see "fixed item identities" in `docs/graphics-spec.md`). Save each as `apps/mobile/assets/art/items/icons/<item id>.png`.

`ICONS` in `apps/mobile/src/gear/art.ts` maps icon ids to files. Add every new file there. The code already prefers an entry in `ICONS` over the fallback part art, so nothing else needs to change.

Needed first, because they currently show body-part fallbacks:

| Item id | What it is |
| --- | --- |
| `starter_tunic` | Quilted tunic, folded or on a hanger |
| `scoundrel_leathers` | Dark leather vest with lots of pockets |
| `apprentice_robe` | Robe with a scorch mark |
| `woodland_jerkin` | Green jerkin |
| `patched_leather_jerkin` | Visibly patched leather |
| `tin_can_cuirass` | Breastplate made of flattened bean tins, with the labels still visible |
| `starter_boots` | Work trousers and boots, shown as a pair of boots |
| `soft_boots` | Soft boots |
| `robe_hem` | Robe skirt |
| `trail_breeches` | Muddy breeches |
| `questionable_leather_boots` | Leather boots of uncertain origin |
| `tin_greaves` | Tin shin guards plus boots |

Redraw the placeholders in the house style:

| Item id | Rarity | Notes |
| --- | --- | --- |
| `suspiciously_clean_gloves` | common | Spotless white gloves with a tiny sparkle |
| `oven_mitts_of_warding` | uncommon | Red quilted oven mitt with faint runes |
| `gloves_of_firm_handshakes` | rare | Sturdy brown gauntlets with a brass knuckle plate |
| `copper_ring_probably` | common | Greenish copper band |
| `band_of_mild_competence` | uncommon | Plain silver band with a small blue stone |
| `ring_of_poor_decisions` | rare | Purple band with a red gem and a question mark |
| `signet_of_middle_management` | epic, boss | Gold signet stamped with a tick ("Approved") |
| `lucky_rat_tooth` | common | One tooth on a string |
| `amulet_of_mild_inconvenience` | uncommon | Teal medallion with a mildly annoyed face |
| `pendant_of_unearned_confidence` | epic | Purple crystal, a bit too shiny |
| `grubberts_poultry_whistle` | epic, boss | Gold whistle with a chicken head |
| `dog_eared_spellbook` | uncommon | Purple tome, toast used as a bookmark |
| `quiver_of_mostly_arrows` | uncommon | Leather quiver; two of the "arrows" are sticks |

Items that reuse another item's look for now, so each needs its own icon and in-hand art later:

| Item id | Currently looks like | Wanted |
| --- | --- | --- |
| `royal_letter_opener` (Rogue, epic) | Kitchen knife | Ornate gold letter opener with a wax seal |
| `staff_of_occasional_sparks` (Wizard, rare) | Crooked staff | Staff with a cracked crystal throwing sparks |
| `sceptre_of_delegation` (Wizard, epic) | The Management Stick | Gold sceptre topped with a pointing hand |
| `slightly_dented_helmet` (common) | Cooking pot | Fine as it is. Optionally add a visible dent. |

## 2. Rarity frames

Five 192×192 PNGs, same file names as now (`frame_common` … `frame_legendary`). Use an octagonal brass-and-teal frame in the family of `btn_square` / `cc_icon_btn`, tinted by rarity:

- Common: grey
- Uncommon: green
- Rare: blue
- Epic: purple
- Legendary: gold/orange

Higher rarities get slightly more ornament: corner rivets, then gems, then a small crown motif on legendary. Keep it subtle, with no glow bloom. The middle stays dark so icons read clearly.

## 3. Empty slot glyphs

Eight 144×144 cream silhouettes at about 40% opacity: `slot_head`, `slot_chest`, `slot_hands`, `slot_feet`, `slot_mainHand`, `slot_offHand`, `slot_ring`, `slot_amulet`.

## 4. Optional: a gloves layer on the puppet

The hands slot has no visual layer yet. `VISUAL_LAYER` in `apps/mobile/src/combat/equipment.ts` maps `hands: null`.

To support gloves, draw a hand overlay per glove item (`items/<id>/handFront` and `handBack`) in the fist's own space. Then add a `hands` layer to `dress()`, drawn after the held item and before the grip, and point `VISUAL_LAYER.hands` at it.

Stay inside the 15-layer budget in `docs/graphics-spec.md` §10.

## Don't touch

- `packages/combat` and `packages/game-data` stats
- Item ids and names
- The layout code

Art only.

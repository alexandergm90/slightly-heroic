# Character creation art handoff for Claude

9 December 2026 · [Art brief](character-art-prompt.md) · [Character creation spec](character-creation.md) · [Graphics spec](graphics-spec.md)

**Start with the Bare outfit in `/character-lab`.** The body sprites now contain skin alone, but the renderer still skips the new clothing layers. Restore those layers first, replace the placeholder heads, then check hats and portraits. The starter equipment is already wired.

Keep the lab as a comparison screen. The guild scene belongs on the registration screen described in the spec. Preserve the shared hero frame, pivots, build presets, animation channels and enemy rigs.

## Review images

These are static composites of the artwork. The running prototype still uses placeholder race features. Capture fresh in-app screenshots after integration.

- [Same-scale heads and hats](character-art-review/heads.webp) · [All seven eye states](character-art-review/eyes.webp)
- [Class starters](character-art-review/starter.webp) · [Leather](character-art-review/leather.webp) · [Royal loot](character-art-review/royal.webp) · [Bare with underclothes](character-art-review/bare.webp)

Each outfit sheet shows four classes across the page, with slim and broad side by side for each race. The sheets use suggested appearance defaults. They omit animation and some intermediate layers hidden by armour. Check sleeve edges in motion in the app.

## What is already in the project

Paths below are relative to [apps/mobile](../apps/mobile/). The SVG sources live in [art-src](../apps/mobile/art-src/). The exporter writes matching PNGs in [assets/art](../apps/mobile/assets/art/) at 8 pixels per rig unit and regenerates [manifest.ts](../apps/mobile/src/combat/art/manifest.ts). Use extensionless manifest IDs for puppet parts. Keep the sources, exports and generated manifest together.

| Delivered | Files or IDs |
|---|---|
| Dwarf | `characters/hero_dwarf/{head,face,beard}`. Square jaw, large nose and a separate orange braid reaching the upper chest. Bald by default. |
| Elf | `characters/hero_elf/{head,face,ears}`. Pointed chin and a separate swept ear that must stay visible over hats. |
| Player goblin | `characters/hero_goblin/{head,face}`. Ears are part of the head. The wart, nose and crooked grin are on the face. Both use human skin colours for tinting. |
| Hat hair | `characters/hero/hair_hat` for the existing orange hairstyle. No separate dwarf hair was needed for the bald default. |
| Shared body | Removed clothes from `hero/torso`, `hero/legFront` and `hero/legBack`. Both arms were already bare. Added `characters/hero/under_torso`, `under_armFront`, `under_armBack`, `under_legFront` and `under_legBack`. |
| Starter items | Five new `items/*` sprites registered for the hero in [equipment.ts](../apps/mobile/src/combat/equipment.ts). Updated `CLASS_KITS` and the Warrior assertions in [equipment.test.mjs](../apps/mobile/scripts/equipment.test.mjs). Previous items remain in `ITEMS`. |
| Guild | Seven standalone files in [assets/art/guild](../apps/mobile/assets/art/guild/). These sit outside the puppet exporter. The painted assets used built-in ImageGen. [Generation prompts](character-art-review/guild-prompts.json) are included for revisions. |

| Class | Head | Main hand | Off hand |
|---|---|---|---|
| Warrior | `saucepan_helmet` | `rusty_work_sword` | `chicken_shield` |
| Rogue | `rogue_bandana` | `kitchen_knife` | `kitchen_knife_small` |
| Ranger | `ranger_hood` | `bent_bow` | Empty |
| Wizard | `wizard_hat` | `crooked_staff` | Empty |

Reuse `classLoadout`, `heroLoadout` and `dress(..., 'hero', ...)` for every player race. Keep the existing chest and leg choices. Registration here covers visuals only. Check game-data separately when implementing starting inventory, unlocks and loot.

## Wire the prototype

### 1. Restore untinted clothes on the shared body

In [rigs.ts](../apps/mobile/src/combat/rigs.ts), one option is an optional `under?: PartId` on `Part`. Assign the five IDs to the corresponding illustrated `HERO_RIG` parts. This also covers callers that use the base hero directly. Leave the fallback and enemy parts alone. Keep each layer on its original limb so `buildPlacement` and rotation apply once.

In [Puppet.tsx](../apps/mobile/src/combat/Puppet.tsx), update `BodyArt` to draw skin, then underclothes, then armour. Keep held items and grip in their current groups. For example, inside the existing fragment use

```tsx
{!part.armour?.coversBase && <Shapes shapes={part.shapes} />}
{!part.armour?.coversBase && part.under && <Sprite id={part.under} tint={null} />}
{part.armour && <Sprite id={part.armour.part} />}
```

`Sprite` inherits skin tint for most `characters/*` IDs when tint is undefined. Explicit `null` keeps the vest and shorts cream. If a sleeve peeks through a partial arm overlay, hide just that undersleeve when covered. Keep the exposed arm visible. Verify that stripping and re-equipping armour preserves the underlayer ID.

### 2. Replace the race placeholders

In [races.ts](../apps/mobile/src/character/races.ts), keep `raceRig` based on `HERO_RIG`. Copy the head part and replace only its `shapes` with the appropriate image. Build a fresh appearance for each race so the human moustache cannot leak into other faces. Remove the vector ear, vector beard, borrowed enemy head helper and obsolete prototype comments.

| Race | Head and face folder | Suggested hair | Beard | Above hat |
|---|---|---|---|---|
| Human | `characters/hero` | Human | Existing human moustache | None |
| Dwarf | `characters/hero_dwarf` | None | Dwarf braid | None |
| Elf | `characters/hero_elf` | Human | None | Elf ears |
| Goblin | `characters/hero_goblin` | None | None | None |

Every folder supplies `head` and `face`. Use the existing hero neck pivot `(0, -79)`, eye centre `(9, -97)` and hat anchor near `y = -113`. Drop the prototype goblin's `dy: -8`, enemy eyes and eye-centre override. All four races inherit the hero open, wide, hurt, dizzy, happy, worried and dead channels. Keep `SKIN_TONES`, `buildFor`, overall scale and class ranged behaviour.

Let head, face and elf ear inherit skin tint. Keep hair and beard on their own colour multipliers, defaulting to `null`. The goblin teeth share the face sprite, so inspect their colour at the darkest tint. Separate them later if they need to stay ivory.

### 3. Handle hats in both render paths

- Choose hair from the **resolved** headgear after dressing. For the existing human hairstyle, use `hero/hair_hat` with a hat and restore `hero/hair` when hidden. Preserve bald choices. Check the hood before deciding whether it needs full hair suppression. The per-item hair policy in the spec is still pending.
- `Features` currently draws `appearance.extras` before hats. Add a dedicated foreground ear slot or equivalent. Draw it after headgear in **both** `Puppet` and `HeroPortrait`. Keep it inside the head transform and outside the detachable hat transform so the ear stays attached during knockouts.
- Share the hair decision with the portrait and regular combat paths. [CombatPlayground.tsx](../apps/mobile/src/combat/CombatPlayground.tsx) currently dresses `HERO_RIG` directly. Editing only `dressedHero` would leave that path unchanged. Check the 52×52 portrait crop and any painted portrait override.
- [CharacterLab.tsx](../apps/mobile/src/character/CharacterLab.tsx) already calls `dressedHero` and loads the manifest. No new race-specific bodies, armour, pivots or lab controls are needed for this pass.

## Assemble the guild screen

![Suggested guild composition](character-art-review/stage.webp)

The composition is a placement reference. Load these files separately with static asset references and preload all clerk frames before swapping them.

| File in `assets/art/guild/` | Dimensions | Placement |
|---|---|---|
| `square.webp` | 1290 × 2796 | Top-align the portrait background. Keep the notice and well visible above the tabs. The lower wood area sits behind the controls. |
| `platform.png` | 900 × 260 | Place at lower left. Start the hero's feet near local pixel `(540, 30)` on the top plank. Scale that point with the displayed platform and account for transparent padding. |
| `desk.png` | 700 × 500 | Place to the right, in front of the clerk. The tabletop starts around local y = 212 at the centre. Tuck the clerk's elbows behind it. |
| `clerk_idle.png`, `clerk_talk.png`, `clerk_unimpressed.png`, `clerk_blink.png` | 600 × 700 each | Draw every frame in the same rectangle behind the desk. The silhouettes match. Swap expressions in place and return to idle after dialogue or a blink. |

Suggested back-to-front order is square, clerk, desk, platform, hero, speech bubble and controls. Keep the hero's feet fixed when switching builds. Check narrow phones, safe areas, zoom, the tall wizard hat and the saucepan handle.

## Verification and remaining work

**Already checked during art production.** Export, equipment tests, mobile typecheck, Expo lint and root tests passed. The web lab loaded the new equipment in all outfit modes with the old race placeholders. Static sheets covered all eight builds, four classes, four outfit modes, six hats and seven eye states. The four final clerk PNGs have matching alpha masks.

**Still needed after wiring**

- [ ] Add regression coverage for race part IDs, shared eye anchors, hat toggles, clothing persistence and old equipment availability. Confirm enemies retain their original art.
- [ ] In `/character-lab`, check all builds with Class starter, Leather, Royal loot and Bare. Cycle skin tones, toggle hats and zoom. Verify neutral clothing, visible ears, clean shoulder seams, beard clearance, hand alignment and bow clearance on shorter builds.
- [ ] Exercise attack, hit, cheer and reset. Check death and hat detachment in combat, plus portrait framing on web and native. Save actual screenshots of each outfit for review.
- [ ] Profile memory on a device. The exporter reports **48.3 MiB decoded for 109 puppet parts** against the approximate 25 MiB target. This excludes guild images and is an estimate, not a measured runtime peak. The current manifest loads every part. Consider loading only the required sets before reducing art resolution.
- [ ] Build the registration screen and connect clerk dialogue, class previews, name entry, appearance controls and persistence per the spec. Additional hairstyles, beards, noses, brows, markings and eye sets belong to the later art pass. The current face sprite combines nose, mouth and brow details.

Run from the repository root after changes. Regenerate the manifest whenever SVGs change.

```sh
node apps/mobile/scripts/export-art.mjs
node --experimental-strip-types --test apps/mobile/scripts/equipment.test.mjs
npm test
cd apps/mobile
npx tsc --noEmit
npx expo lint
```

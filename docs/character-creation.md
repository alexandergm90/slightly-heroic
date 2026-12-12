# Slightly Heroic: Character Creation Spec

Status: draft, 2026-12-09. Built from Alex's brief and the race/body prototype (`/character-lab`).

> Goal: players get attached to their ridiculous little hero before they've fought their first goblin.
> Sensible defaults let someone start in seconds, or spend ten minutes customising.

## 1. Screen: registering at Blunderhelm's Adventurers' Guild

One portrait screen. The hero stays visible the whole time.

- **Stage (top ~50%)**: the hero on a wooden platform in the medieval town square. Behind a desk, a bored **guild clerk** inspects the applicant and comments on choices (speech bubble, same style as the boss bubble).
- **Tabs (below the stage)**: **Hero** (race, gender, body type) · **Class** · **Appearance**.
- **Footer (always visible)**: name field with a 🎲 random name button, and **Begin Adventure**.
- **Stage tools**: 🎲 randomise appearance, helmet on/off, zoom to face (auto-zooms on the Appearance tab), undo, reset.

Defaults: Human, male or female at random, slim, Warrior, default face, random name. Begin Adventure works immediately.

### Clerk lines (starter set; trigger → line)
| Trigger | Line |
|---|---|
| Pick Warrior | "Previous combat experience? Never mind. Next." |
| Pick Wizard | "Please sign the fire damage waiver." |
| Pick Goblin | "Didn't we arrest you yesterday?" |
| Randomise | "Oh dear." |
Need ~3 lines per race, per class, plus idle, randomise, name entered, and Begin Adventure. Lines live in game-data so they're easy to add. At most one line every few seconds; never block input.

## 2. Races (cosmetic only, every race can play every class)

| Race | Personality | Look |
|---|---|---|
| Human | Questionably competent | Standard proportions, exaggerated features |
| Dwarf | Stubborn and excessively confident | Shorter, broader, impressive beards |
| Elf | Smug and unnecessarily elegant | Pointed ears, slender |
| Goblin | Morally flexible | Green skin, large ears, crooked teeth |

No racial bonuses: they'd create optimal combinations and push players away from the look they like.

## 3. Technical approach: one frame, one set of armour (prototype result)

**Decision: every player hero uses the human body frame.** Races and body types are *build presets* that stretch each limb around its pivot; pivots move with the parent part, so armour overlays, held items and hats follow automatically. One set of chest/legs art fits all 8 race × body combinations.

Implemented in `apps/mobile/src/combat/Puppet.tsx` (`buildPlacement`) and `rigs.ts` (`Build`). Presets in `apps/mobile/src/character/races.ts`.

| Preset | legLength | legWidth | torsoWidth | torsoLength | armScale | headScale | overall |
|---|---|---|---|---|---|---|---|
| Human | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Dwarf | 0.74 | 1.15 | 1.2 | 0.9 | 1.05 | 1.06 | 1 |
| Elf | 1.1 | 0.9 | 0.88 | 1.06 | 0.97 | 0.95 | 1 |
| Goblin | 0.86 | 0.95 | 0.95 | 0.92 | 1 | 1 | 0.9 |
| × Slim | ×1.04 | ×0.9 | ×0.88 | | ×0.97 | | |
| × Broad | ×0.96 | ×1.14 | ×1.24 | ×0.96 | ×1.08 | ×1.03 | |

Slim and broad were widened on 9 Dec after the first pass read as too subtle under armour. Dwarf × Broad (torso ×1.49) still holds up.

**Prototype findings** (preview sheet: all 8 combos in Warrior starter, Wizard starter without hat, Royal loot):
- Starter tunic, robe and tin armour all hold up, including Dwarf × Broad (torso ×1.44). Outline thickening is noticeable only on close zoom. No extra "stout" armour frame needed for now.
- Held items scale with `armScale`; keep it within ±6% so weapons don't visibly change size.
- Skin tint multiplies the whole body sprite, so underclothes get tinted too (green goblin underwear). **Fix:** split the base body into skin and underclothes layers, or make the underclothes an always-on `chest`/`legs` item.
- Hats cover elf ears and big hair. Needs a per-hat rule (see §5).

**Rules for the art pass**
- Race differences come from **heads** (and skin tint). Bodies stay the shared human frame.
- Every race head must fit the same neck point and the same hat anchor, so all headgear fits every race.
- The goblin player head may reuse the enemy goblin head, moved up 8 units to the hero neck (what the prototype does).

## 3b. Gender (separate from body type)

Race (4) × gender (2) × body type (2) × class (4) = 64 base combinations.

- **No gendered armour.** Same skeleton, pivots, attachment points, animations and equipment for everyone.
- Gender changes: head and face (one male and one female base head per race), default hairstyle, and the bare torso plus default underclothes (`torso_f` must stay inside the male torso outline so all chest armour still covers it).
- Everyone is equally questionable: female heroes keep the exaggerated noses, brows and attitude.

| Race | Female direction |
|---|---|
| Human | Expressive eyebrows, prominent nose, messy ponytail, confident grin |
| Dwarf | Broad face, thick eyebrows, braided ginger hair, intimidating |
| Elf | Angular features, long pointed ears, elegant hair, permanently unimpressed |
| Goblin | Large ears, sharp teeth, mischievous grin, wild hair or oversized ponytail |

Playable goblins also get extra face options later so they read differently from enemy goblins.

### Hair layers

Implemented in `Appearance` (`rigs.ts`) and `Puppet.tsx`. All in head space and tinted with the hair colour:

| Layer | Drawn | Purpose |
|---|---|---|
| `hairBack` | behind the whole body | ponytails, long hair; kept under hats |
| `hair` / `hatHair` | on the head | the hair on the skull; `hatHair` replaces it while headgear is worn |
| `hairFront` | over the eyes, under the hat | fringe |
| `hairSide` | over the hat | braids and side locks that stay visible with a helmet |
| `ears` | over the hat (skin-tinted) | elf ears |

So equipping a helmet never makes a character bald. Ranger hood and wizard hat are the hard cases to test.

## 4. Classes (all four free at launch, fixed after creation)

| Class | Difficulty | Pitch |
|---|---|---|
| Warrior | Easy | Solves problems by hitting them. Surprisingly effective. |
| Rogue | Medium | Believes every fight should be unfair. |
| Ranger | Easy | Skilled with a bow. Occasionally delegates to poultry. |
| Wizard | Medium | Academically qualified to cause property damage. |

The Class tab shows: the hero in that class's starter kit, the pitch, the three starting ability icons (already painted), and three bars for **damage / survivability / utility**. Selecting a class plays a short demo from existing combat animations (swing, bow draw, cast) and a clerk line.

## 5. Appearance

| Feature | Initial options | Notes |
|---|---|---|
| Body type | 2 | slim / broad build presets |
| Skin tone | 5–8 per race | tints, no new art |
| Hairstyle | 8–12 | separate art, tintable (draw in neutral grey-orange) |
| Hair colour | 10–12 | tints |
| Beard | 8–10 incl. none | tintable; dwarves get the big ones |
| Eyes | **3** shapes | see cost note |
| Nose | 5–6 | single image each, cheap |
| Eyebrows | 4–6 | could also carry expressions |
| Facial markings | 5–6 | scars, freckles, warpaint |

**Cost note on eyes:** the face animates 7 eye states (open, wide, hurt, dizzy, happy, worried, dead). Each eye style needs all 7, so 6 styles = 42 drawings. Start with 3 eye shapes, or redesign expressions as eyelid/brow overlays on a shared eye.

**Hats vs hair:** each headgear item gets `hidesHair: 'none' | 'top' | 'all'`; each hairstyle supplies a short "under a hat" variant. Elf ears are drawn above the hat.

**Per race:** hair, beard, nose, eyebrows and markings are drawn for the human head and positioned for each race head with per-race offsets. Goblins and elves may lock or swap some options (e.g. goblin noses).

**Layer budget:** about 15 per character. Head currently: head, hair, face, nose, brows, beard, markings, eyes, hat = 9. Fine, but don't add more head slots.

Later (unlockable cosmetics): more hair, beards, scars, tattoos, accessories. Changing appearance after creation: town barber.

## 6. Starter equipment

| Slot | Warrior | Rogue | Ranger | Wizard |
|---|---|---|---|---|
| Head | Saucepan | Bandana | Green Hood | Crooked Hat |
| Chest | Quilted Tunic | Worn Leathers | Hunter's Tunic | Patched Robe |
| Main hand | Rusty Sword | Kitchen Knife | Bent Bow | Apprentice's Staff |
| Offhand | Chicken Shield | Smaller Kitchen Knife | — | — |
| Legs/feet | Worn Boots | Worn Boots | Worn Boots | Worn Boots |

Mapping to existing art: Saucepan ← cooking pot (repaint or rename), Bandana/Green Hood/Crooked Hat/robe/leathers/tunic exist. **New art:** Chicken Shield, Kitchen Knife, Smaller Kitchen Knife, Bent Bow. Keep legs + boots as one `legs` item for now (a separate `feet` slot adds 2 layers).

Starter items are unlocked in the **wardrobe** forever, so a level 100 Warrior can still wear the saucepan.

## 7. Names and titles

- Unique name (case-insensitive), 3–16 characters, letters plus one space, apostrophe or hyphen. Profanity filter. No surname.
- 🎲 random name generator: first names per race from game-data.
- Titles are earned later and shown as "Bram the Slightly Heroic", "Bram the Inconvenient", "Bram Chicken Whisperer"… Titles become an achievement/collection system.

## 8. Accounts and persistence

- **Guest first**: the app creates a guest account silently on first launch (device token). The player links email or a platform login later.
- One account → many characters. **1 slot** at start, more unlockable later.
- Per character: progression, equipment, skills, appearance. Per account: purchased cosmetics, wardrobe unlocks that are account-wide, and account benefits.
- Class fixed after creation. Appearance changes go through the barber.

**Schema changes** (Prisma already has `Account` and `Character`):
- `Account`: `email` optional, add `isGuest`, `guestToken` (unique, hashed), `characterSlots` (default 1).
- `Character`: add `race`, `gender`, `bodyType`, `classKey`, `appearance` (JSON: skin, hair, hairColor, beard, eyes, nose, brows, markings, helmetHidden), `title`; `name` unique (citext or lower-case index). `template` is replaced by `classKey`.
- Appearance JSON is validated against option ids from game-data, so the client can't save options that don't exist.

**API:** `POST /auth/guest` · `GET /characters` · `POST /characters` (validates name, race, class, appearance, slot count) · `GET /names/random?race=` · `GET /names/available?name=`.

## 9. Build order

1. ✅ Race/body prototype (this doc's §3).
2. Data: races, classes, appearance options, clerk lines, name lists in `game-data`; option ids shared with the API.
3. Art pass 1 (Codex prompts, delivered 9 Dec): dwarf, elf and goblin player heads; base-body split (skin vs underclothes); 4 new starter items; town square + platform + clerk.
3b. Art pass 2 (`docs/character-art-prompt-2.md`): female heads, layered hairstyles, female torso, goblin faces.
4. Character creation screen with the existing art, then appearance options as they arrive.
5. API: guest accounts, character create/list, name check. Client stores the guest token.
6. Art pass 2: hair, beards, noses, brows, markings, 3 eye sets.
7. Polish: clerk lines, class demo animations, randomise, undo.

## 10. Open questions

- Do the clerk's comments need voice/sound, or are text bubbles enough?
- Should goblins be able to pick from the human hair list, or get their own (fewer) styles?
- Unique names: globally unique, or unique with a #1234 tag like many online games?

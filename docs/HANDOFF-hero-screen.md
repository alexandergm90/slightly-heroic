# Hero screen / inventory / abilities: handoff

Context for a local Claude Code session picking up this work. Nothing here is committed yet.

## What is done (all in this repo)
- Hero screen redesign: `apps/mobile/src/app/(game)/hero.tsx`.
  - Room background with flickering lights, puppet idle, blinking, poke reactions (speech bubble), equip sparkle.
  - Expandable parchment panel with Bag / Stats / Abilities tabs (swipe or chevron).
  - Tapping a slot filters the bag.
- `apps/mobile/src/gear/`
  - `Bag.tsx`: 5 columns, category filter, equipped items hidden, empty state uses `assets/ui/hero/empty_bag.png`.
  - `StatsPanel.tsx`: attribute rows with gear badge, tap a combat stat for its breakdown, abilities panel with the breathing cat.
  - `ItemSheet.tsx`: item details, Equip/Unequip, Sell with price.
  - `HeroFx.tsx`: RoomLights, Sparkles, useBreathing.
  - `art.ts`: all art lookups (STAT_ICON, ATTRIBUTE_ICON, HERO_ROOM, ICON_DIAGONAL…).
  - `format.ts`: stat labels.
- `apps/mobile/src/game/GameChrome.tsx` (CRLF line endings): XP numbers inside the HUD bar, animated XP fill.
- `apps/mobile/src/combat/Puppet.tsx`: blinking.
- `packages/game-data/src/stats.ts`: simpler attribute descriptions. After editing game-data src, run `npm run build:packages`; the app reads the dist build.
- Art brief: `docs/hero-screen-art-prompt.md`. All 19 hero assets are delivered.

## Running it
- `npm run db:up`, then `npm run api:dev` (API), then the Expo web app on localhost:8093.
- Checks: in `apps/mobile`, run `npx tsc --noEmit -p .` and `npx eslint "src/app/(game)/hero.tsx" src/gear`. In `packages/game-data`, run the tests.
- Code style: single quotes, print width 140. There is no prettier config, so pass `--single-quote --print-width 140`.

## Ability system (done 2026-12-12, not committed)
- Each class has 7 abilities. The 3 starters unlock at Lv1, and the rest at Lv 3, 5 and 8 (`ABILITY_UNLOCKS` in `packages/game-data/src/combatants.ts`). They are built only from existing engine effects:
  - Warrior: Cleave, Battle Cry, Unreasonable Shove.
  - Rogue: Shiv Flurry, Pocket Sand, Hidden Blade.
  - Wizard: Arc Spark, Ignite Everything, Small Meteor.
  - Ranger: Pinning Shot, Fire Arrow, Second Chicken. It uses the same summon id as Fowl Play, so it replaces that chicken; the renderer draws only one chicken.
- The rules live in game-data: `loadoutProblem` (1–3 distinct, unlocked abilities of the class), `activeLoadout` (a saved loadout, with invalid ids dropped, falling back to the first 3), and `classAbilities` (all 6 with cooldown and gear tweaks applied). `heroStats` takes `build.abilities`. Tests: `packages/game-data/src/loadout.test.ts`.
- Server: `Character.abilities String[]` (migration `20261212170000_ability_loadout`; empty = default). `POST /characters/:id/abilities { abilities }` returns an InventoryDto, or 400 `bad_loadout` / 403 `locked`. `HeroDto.abilities` is the active loadout. A battle start snapshots it, so the replay and the HUD use it. Spec: `apps/api/src/equipment/abilities.spec.ts`.
- App: `src/gear/AbilitiesPanel.tsx` shows 3 slots and the unlocked list (tap a slot then an ability, or the reverse; a free slot fills on tap), plus the next locked ability with "Unlocks at Lv X". It saves on every change through `useHero().setAbilities`. The level-up popup (`LevelUp.tsx`) lists newly unlocked abilities. `CombatPlayground.tsx` knows the new ids (interrupt highlight, throw for summons, heavy hits, fire/dust puffs).
- Verified in the web app: swapping and saving, the server rules, the battle HUD using the loadout, and the level-up popup at Lv 8.
- Icons: painted and wired (brief in `docs/ability-icons-art-prompt.md`).
- Balance numbers are first guesses: tune them after playtesting.
- Priority and buffs (2026-12-12):
  - Loadout order is the auto-cast priority: when several abilities are ready, the first wins.
  - `ABILITY_GAP_MS` (750 ms) is a shared ability cooldown after an ability's last hit. It applies to both auto and pressed abilities, and basic attacks continue in between.
  - New timed buffs `empowered` / `hasted` / `fortified` (`StatusSpec.percent`). `selfStatus` can now be a list, and an attacking ability applies its self-buffs on the first hit.
  - Placeholder HUD badges are in `art-src/status/`.
  - Battle Cry is now a self-buff (+30% damage and +20% attack speed for 6s, 18s cooldown) instead of an area stun. Iron Skin is new, at Warrior Lv 6: it cuts damage taken by 45% for 5s on a 16s cooldown, and auto casts it below 85% HP.
  - Every other class also got a Lv 6 buff ability:
    - Rogue, Sugar Rush: +60% attack speed for 5s, 16s cooldown.
    - Wizard, Read the Manual: +40% damage for 6s, 18s cooldown.
    - Ranger, Trail Mix: +40% attack speed and +15% damage for 6s, 18s cooldown.
  - They already had a defensive self-buff (Evasion, Arcane Barrier, the chicken), so none of them got an Iron Skin equivalent.
  - Tests: `packages/combat/src/buffs.test.ts`.

## 12 abilities, passives and new mechanics (done 2026-12-12, not committed)
- The design is in `docs/ability-roadmap.md`. The XP curve is deliberately left alone for now: it gets very steep past Lv 50 and will be redone later.
- Unlock levels are the same for every class: abilities at 1, 1, 1, 3, 6, 10, 20, 35, 50, 65, 80, 95 (`ABILITY_LEVELS`), and passives at 15, 30, 45, 60, 75, 90 (`PASSIVE_LEVELS`). The old Lv 5/6/8 abilities moved to 6/10/20.
- Engine (`packages/combat`):
  - New statuses:
    - `bleed` and `poison`: damage over time scaled to the attacker via `tickPercent`; poison stacks up to 5.
    - `vulnerable` and `weakened` (debuffs), and `focused` (crit), `lifesteal` and `grudge` (buffs).
  - New ability fields:
    - `alwaysCrit` and `armorPierce`.
    - `bonusVs`: execute or bonus-versus-status. With `autoForBonus`, auto only casts when a target qualifies, and the ability aims at one.
    - `detonate`: deals the rest of a damage-over-time at once and ends it with reason `consumed`.
    - `cooldownCutMs`: emits a `COOLDOWNS` event.
    - `trigger: 'fatal'`: cheat death. It can't be pressed or auto-cast and fires once; `readyAt` becomes `SPENT_AT`.
  - Counters use attack kind `counter` and never chain. Bosses can have `stunResist`; King Grubbert has 0.5.
  - Passives: `CombatantSpec.passives` (`PassiveSpec`) with triggers on start, on low HP (once), every Nth basic attack, on crit, on block, on dodge and on kill, plus a cooldown refund chance, damage bonuses, DoT boosts and ability crit.
  - Tests: `packages/combat/src/mechanics.test.ts`, which also covers determinism.
- Game data:
  - The 20 new abilities are in `combatants.ts`, rare or epic.
  - `packages/game-data/src/passives.ts` has 24 passives:
    - Stat passives fold into `heroStats` like gear. The rest become engine passives on `spec.passives`.
    - Chicken Whisperer tweaks summons.
    - Rules: `passiveProblem`, and `activePassive`, which falls back to the first unlocked passive and returns none below Lv 15.
- Server:
  - `Character.passive String?` (migration `20261212190000_passive`).
  - `POST /characters/:id/passive { passive }` returns 400 `bad_passive` or 403 `locked`.
  - `HeroDto.passive`. The battle snapshot includes the passive.
- App:
  - The Abilities tab has a Passive section: locked until Lv 15, then tap one to equip.
  - The level-up popup announces passives.
  - The combat log, floaters and badges cover the 7 new statuses. Badge placeholders are in `art-src/status/`.
  - Counters swing back. Poison and bleed ticks get their own puffs.
  - A spent "Absolutely Not" shows USED.
  - `describeAbility` covers all the new fields.
- Icons: all 36 ability icons, 24 passive icons and 7 status badges are painted (2026-12-12) and wired in `src/combat/art/abilityIcons.ts` and `src/combat/art/passiveIcons.ts`. The brief is in `docs/ability-icons-art-prompt.md`.

## Still open (art / polish)
- Taller or 3/4 icons for saucepan_helmet, slightly_dented_helmet and bucket_of_courage. They fill only the top half of the slot.
- A glove layer on the paper-doll character, so equipped gloves show.

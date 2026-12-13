# Dungeons: design spec

Dungeons are the PvE backbone from level 1 to 100: ten dungeons, one per 10-level bracket, each with its own place, enemy family, gear collection and boss. They're where the gear that defines a build comes from.

Status: **phases 1–3 built** (keys, runs, checkpoints and retries on the server; game data in `dungeons.ts`; API in `apps/api/src/dungeons/`; screens in `apps/mobile/src/dungeons/`, the World tab and `dungeon/[key]`). Card and boss art: `docs/dungeon-art-prompt.md`.

Decided on 2026-12-13:
- **Dungeons cost no fatigue.** They're limited by keys instead. This replaces economy spec §3 ("Dungeons join the fatigue budget").
- **Keys are shared by every dungeon**, so there's one timer, not ten.
- **Dungeons and Tavern adventures run side by side.** A run doesn't block an adventure, and the other way round.
- **Dungeon selection uses illustrated cards** (the right-hand mock-up). The illustrated map is kept for the World Map (gathering spots, world bosses, towns, events).

---

## 1. Rules

| Rule | Value | Config |
|---|---|---|
| Fatigue | none | |
| Keys stored | 3 | `DUNGEON_KEYS.max` |
| Key regeneration | 1 every 2 hours, only while below 3 | `DUNGEON_KEYS.regenMinutes` |
| Spent | 1 key when a run starts | |
| First run ever | free (no key), and shorter: the intro layout | `INTRO_ROOMS` |
| Room cooldowns | none | |
| Runs at once | one per hero, in any dungeon | |
| Defeat | one free retry per run; a second defeat ends the run | `DUNGEON_RUN.freeRetries` |
| Leaving | the run stays where it was (close the app, come back tomorrow) | |
| Abandoning | ends the run; the key isn't refunded | |
| Rewards | paid room by room, so a failed or abandoned run keeps what it earned | |
| Boss's daily chest | the first boss kill of the game day, per dungeon, also opens a chest with a guaranteed boss item | |
| Later boss kills | the normal boss table | |
| Old dungeons | always replayable | |
| Premium skips | postponed | |

Keys work like fatigue on the server: the count and the moment it was true are stored, and the current count is derived (`keysNow`), so regeneration needs no background job and part-finished time isn't lost. New heroes start with 3.

**Run level.** On entering, the run's level is the hero's level clamped to the dungeon's bracket (`runLevel`), and it's frozen for the run. A level 7 hero meets level 6–8 goblins in the Mine; a level 25 hero replaying the Mine meets its level 10 version and earns level 10 rewards. Old dungeons stay playable without becoming a farm.

**Unlocks.** A dungeon opens at the first level of its bracket. Locked cards show the lock and the bracket.

## 2. The roadmap

Ten launch dungeons. Names are working titles; the humour is not.

| Levels | Dungeon | Enemies | Boss |
|---|---|---|---|
| 1–10 | ⛏️ The Abandoned Mine | rats, goblins, miners | King Grubbert |
| 11–20 | 🌲 The Darkwood Forest | wolves, boars, bandits | The Tax Collector |
| 21–30 | 🪦 The Forgotten Crypt | skeletons, zombies, ghosts | Sir Restin Pieces |
| 31–40 | 🐊 The Murky Marshes | slimes, frogs, swamp creatures | King Croak the Moist |
| 41–50 | 🏰 The Ruined Keep | deserters, knights, gargoyles | Baron von Bonk |
| 51–60 | ❄️ The Frostbite Peaks | yetis, trolls, ice elementals | Björn the Unbearable |
| 61–70 | 🏜️ The Sunken Pyramid | mummies, scarabs, guardians | Pharaoh Nuff |
| 71–80 | 🌋 The Molten Depths | imps, golems, fire elementals | Lord Overheat |
| 81–90 | 🔮 The Wizard's Mistake | mimics, constructs, experiments | Professor Oops |
| 91–100 | 👑 The Dread Citadel | fallen heroes, demons, dark knights | The Extremely Dark Lord |

All ten are in `DUNGEON_ROADMAP` now, so the selection screen, level unlocks and later systems (Market stock, Smithy materials, achievements) can be written against the full list. Only the Mine has rooms; the rest are `planned`.

The Old Mine and Night Shift (two 5-room dungeons) merged into the Abandoned Mine; their encounters and the unlimited `POST /battles` route were removed in phase 3.

## 3. Room layout

Every dungeon uses the same ten-room rhythm, so each one is data, not code:

| Room | Kind | Reward weight |
|---|---|---|
| 1 | normal | 0.8 |
| 2 | normal | 0.8 |
| 3 | elite | 1.2 |
| 4 | random encounter (one of several, picked per run) | 1.0 |
| 5 | mini-boss (checkpoint) | 1.8 |
| 6 | normal | 0.8 |
| 7 | elite | 1.2 |
| 8 | treasure (later: a decision event) | 1.0 |
| 9 | elite | 1.2 |
| 10 | boss | 3.0 |

Room levels: rooms 1–2 at run level − 1, the rest at run level (never below 1). Every room is tested to be beatable by an at-level hero in sensible gear, at run levels 1, 3, 5, 7 and 10 (`progression.test.ts`); King Grubbert wants a level 3 hero.

**Checkpoints.** Progress is saved after every room, so every room is a checkpoint; "checkpoint" on the progression screen marks the mini-boss, the halfway point.

**The intro run** (a hero's first ever run): rooms 1, 2, 3, 5 and a gentler boss room (`introBoss`: Grubbert is out to lunch, his bodyguard isn't). Free.

**Enemy ranks.** Elites and mini-bosses reuse a base enemy with more health and damage (`RANK_SCALING`: elite ×1.35 HP, ×1.15 damage; mini-boss ×2 HP, ×1.25 damage), their own name, and stand a little taller. The art reuses the base rig with extra gear and colours.

**Treasure rooms** have no fight: open the chest, take the loot. Phase 4 swaps some of them for decision events on the Tavern's scene system (`scenes.ts`): a suspicious merchant, a chest that might be a Mimic, a guard who takes bribes, a fountain buff, a goblin demanding compensation for workplace injuries.

## 4. Rewards

No fatigue means keys are the budget. Rewards use the Tavern's per-point formulas at the room's level, with each room worth a few "points":

```
roomXp   = xpPerFatigue(room level)   × weight × DUNGEON_REWARD.xpShare   (1.0)
roomGold = goldPerFatigue(room level) × weight × DUNGEON_REWARD.goldShare (0.8), ±15%
```

A full run is worth 12.8 points. Realistic play (4–6 runs a day) is 50–80 points next to the Tavern's 116; the theoretical maximum (3 stored + 12 regenerated) is about 190. **Check in phase 9:** if that ceiling is too generous, shorten the regeneration or lower the weights, not the drops.

Dungeons pay a bit less gold than the Tavern per point and make up for it with **gear**: each room kind has its own rolls from the dungeon's pools, and only dungeons drop their boss items.

**The daily chest**: a guaranteed roll from the boss's own pool, plus a rare chance, on the first kill of the boss that game day.

**Loot collection.** Each dungeon lists its collection (every item in its pools). Every item a hero gets in a dungeon is recorded (`Character.dungeonLoot`), so the card can show "8/12 discovered" and the overview can show undiscovered items as silhouettes. Selling an item doesn't undiscover it.

## 5. Enemies without an asset explosion

Per dungeon: 3 standard enemies, 2 elite variants (re-dressed standards), 1 mini-boss, 1 boss, 1–2 backgrounds. About 30 base enemies and 10 bosses for the whole game.

Encounters are built from reusable mechanics. What the engine has today:

| Mechanic | Engine | Notes |
|---|---|---|
| Melee / ranged attacks | ✓ | `style` |
| Poison, bleeding, burning | ✓ | statuses with ticks, poison stacks |
| Shield | ✓ | `barrier` status, `blockChance` |
| Healing | ✓ | `healPercent` |
| Stun | ✓ | interrupts charges |
| Dodge | ✓ | `dodgeChance`, `evasive` |
| Charged attack | ✓ | enemy `special` with `chargeMs` |
| Enrage | partly | `empowered` exists; needs a below-X%-HP trigger |
| Damage reflection | partly | `grudge` counter-attacks; true reflect needs adding |
| Summoning | partly | `SummonSpec` exists for heroes; enemies need to use it |
| More than one enemy special | no | phase 5 |

Phase 5 adds the missing triggers to `packages/combat` as data (no per-enemy code). **Every boss gets at least one signature mechanic** (Grubbert's Royal Tantrum is the model).

## 6. Gear is designed with the dungeon

Every dungeon ships with its own collection, designed at the same time as its enemies, with each item tied to a source:

| Item | Rarity | Source |
|---|---|---|
| Rusty Shortsword | common | Goblin |
| Cracked Mining Helmet | common | Miner |
| Rat-Hide Boots | uncommon | Giant Rat |
| Foreman's Gloves | uncommon | elite Miner |
| Union-Approved Pickaxe | rare | mini-boss |
| Grubbert's Lunchbox | rare | Grubbert |
| Grubbert's Golden Tooth | epic | Grubbert |

The memorable items get a unique effect, e.g. *Grubbert's Golden Tooth* ("Apparently, dental insurance was part of the benefits package."): +3 Luck, +2 Constitution, the first critical hit in a fight restores 5% HP. A level 25 hero still wearing the tooth because it suits their build is the goal.

Today the Mine uses the existing Old Mine pools. Phase 6 replaces them with the designed collection, and per-enemy sources.

## 7. Screens (phase 3)

| Screen | Contents |
|---|---|
| Entrance | the dungeon building in town, and World → Dungeons |
| Selection | illustrated cards: art, name, bracket, lock, loot x/12, Enter with key cost; keys and "next in 48m" pinned on top |
| Overview | boss portrait and description, recommended level, enemies, loot (found and silhouettes), room track, completion history, daily chest ready, Enter (1 key) |
| Progression | the 10-room track: done, current, checkpoint, boss; Fight / Open / Abandon |
| Combat | enemy introductions (first meeting), ability call-outs, effects, health bars |
| Victory | XP, gold, gear, Next room |
| Defeat | retry (if left), change gear, back to town |
| Boss victory | special presentation, the daily chest opening, dungeon complete |
| Keys | stored keys and next regeneration, on the selection screen and the town HUD |
| Collection | discovered and undiscovered items per dungeon |

## 8. Server

### Data

- `Character.dungeonKeys` (default 3) and `dungeonKeysAt`.
- `Character.dungeonLoot String[]`: item ids discovered in dungeons.
- `DungeonRun`: hero, dungeon, `status` (active → cleared | failed | abandoned), frozen `level`, `intro`, `free`, `seed`, `rooms` (the room ids picked at entry), `room` (index of the current room), `defeats`, `battleId`, `chestDay` (game day the chest was opened, set on a boss kill that opened it).

### API (`/characters/:id/dungeons`)

| Route | Does |
|---|---|
| `GET` | keys and next key time, every dungeon's card (lock, clears, chest ready, loot found/total), the active run |
| `POST enter { dungeon }` | spends a key (or the free intro), starts a run; 409 if a run is active or no key |
| `POST fight` | the current room's battle: seed and frozen hero; an unfinished battle is resumed, not rerolled |
| `POST fight/:battleId/finish { actions, autoAbilities }` | replayed on the server: won → rewards and next room (or cleared); lost → retry or failed |
| `POST open` | a treasure room: its loot, and on to the next room |
| `POST abandon` | ends the run |

Every change locks the hero row (same as the Tavern), and a finish pays exactly once.

## 9. Build order

| Phase | Deliverable | Status |
|---|---|---|
| 1 | keys: regeneration, persistence, server checks | built |
| 2 | run lifecycle, checkpoints, retries, daily chest, loot discovery | built |
| 3 | selection cards, overview, progression and result screens; retire `POST /battles` and the old encounters | built (placeholder art) |
| 4 | the full Abandoned Mine: miners and the mine's own enemies, room 4 variants, decision events | |
| 5 | reusable enemy mechanics (enrage, reflect, summons, multiple specials) and Grubbert's signature | |
| 6 | the item catalog per dungeon and its loot tables | |
| 7 | the Darkwood Forest, as the reusability test; then the other eight | |
| 8 | automated combat and progression sims for all four classes, Lv 1–100 | |
| 9 | reward balance and the economy (Market, Smithy) | |

Finish the Mine and build the Forest before mass-producing the other eight. The Forest will show whether anything about the Mine leaked into the engine. Once a dungeon is only config, enemies, art, loot and dialogue, the rest can follow.

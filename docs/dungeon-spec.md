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

**Fixed levels.** Every room has a fixed level, the same for every hero: the bracket's first level plus `ROOM_LEVELS` = 0, 1, 2, 2, 3, 4, 5, 5, 6, 7 by room. The Mine runs 1, 2, 3, 3, 4, 5, 6, 6, 7, 8 (Orientation 1 … Grubbert 8), and its recommended level is the boss's. Nothing scales to the hero: a level 20 hero obliterates the place, and earns level 1–8 rewards for it. The intro run keeps every room at the bracket's first level. Harder versions, if they come, will be a difficulty the player picks, not scaling.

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

### The master plan (decided 2026-12-14)

Each dungeon teaches a different thing, has its own gear identity and its own joke, so the game isn't ten versions of the same office gag.

| Dungeon | Main mechanic | Gear identity | Comedy | Rig families it adds |
|---|---|---|---|---|
| Abandoned Mine | interrupts, basic combat | foundational stats | corporate exploitation, unpaid interns | humanoid, small humanoid |
| Darkwood Forest | buff removal, summons | economy, cooldowns | bureaucracy in the wilderness | **quadruped** |
| Forgotten Crypt | resurrection, curses | lifesteal, regeneration | death as an administrative inconvenience: skeletons working past retirement, a necromancer's employment agency, a ghost whose haunting contract hasn't expired | **flying** |
| Murky Marshes | poison, stacking effects | damage over time, resistance | a deeply dysfunctional ecosystem: a frog monarchy, slimes with career ambitions, inspectors investigating excessive swampiness | **blob** |
| Ruined Keep | armour, blocking, formations | defence, counterattacks | nobility and incompetence: bought knighthoods, permanent renovations, a king who says the damage is intentional | |
| Frostbite Peaks | slow, freeze, endurance | haste, crowd control | | **large humanoid** |
| Sunken Pyramid | traps, illusions, curses | crits, evasion | | **crawler** |
| Molten Depths | burning, escalating danger | raw damage, risk and reward | | |
| Wizard's Mistake | unpredictable magic | ability modifications | | |
| Dread Citadel | everything combined, multi-phase bosses | endgame builds and synergies | | |

**Comedy.** The Mine, the Forest and the Crypt all lean on workplace and bureaucracy jokes. From the Marshes on, the humour spreads out: incompetent royalty, absurd religions, terrible wizards, questionable science, dysfunctional ecosystems and ridiculous military traditions. Otherwise the game becomes an RPG about middle management.

**Rig families.** Every family implements the same animation interface (`darkwood-spec.md` §8.3) and attachment points, so the combat view never knows how an enemy is built. Frogs, scarabs and yetis get their own families or variants, not a stretched quadruped. Serpentine (snakes, worms, tentacles) is optional.

**Honest Gerald** turns up in every dungeon's events with worse stock and a more elaborate story for how he got there:

| Dungeon | Gerald's shop |
|---|---|
| Abandoned Mine | Honest Gerald's Discount Gear |
| Darkwood Forest | Honest Gerald's Forest Outlet |
| Forgotten Crypt | Previously Owned Burial Goods |
| Murky Marshes | Gerald's Waterproof Emporium |
| Ruined Keep | Royal Liquidation Sale |
| Frostbite Peaks | Gerald's Slightly Used Winterwear |
| Sunken Pyramid | Definitely Not Stolen Antiquities |
| Molten Depths | Fire Sale |
| Wizard's Mistake | Gerald's Magical Mystery Merchandise |
| Dread Citadel | Gerald's Going Out of Business Sale |

**Event consequences**, one or two per dungeon, through run flags (`darkwood-spec.md` §5):

| Dungeon | Consequence |
|---|---|
| Mine | helping the intern means one fewer Royal Guard |
| Forest | tax exemption makes the first Audit fail |
| Crypt | blessing a grave prevents a resurrection |
| Marshes | finding an antidote reduces poison |
| Keep | rescuing a knight gives a temporary ally |
| Peaks | finding a torch reduces freezing |
| Pyramid | reading an inscription reveals a boss weakness |

**The rules every dungeon follows**, set by the Forest: the combat design rule (two answers per boss mechanic, a route for every class), real drop sources, a legendary with its own mechanic and bad-luck protection, the economy caps, the balance targets, and the content validator (`darkwood-spec.md` §3, §6–8).

**Scale at the Mine's and Forest's density:** 100 rooms (150–200 room set-ups), 40–50 standard enemies, 30 elites, 10 mini-bosses, 10 bosses, 15–25 summons and special NPCs, about 300 items (10+ legendaries), about 60 events with 200–250 choices. Art: about 300 item icons, 220 worn designs, 60 event pictures, 100 portraits and 10 fight backgrounds.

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
| 8 | decision event (one of several, picked per run) | 1.0 |
| 9 | elite | 1.2 |
| 10 | boss | 3.0 |

Every room is tested to be beatable by a hero of its level in sensible gear, the intro run by a level 1 hero, and the whole Mine by a level 20 hero without trouble (`progression.test.ts`).

**Clear-chance targets.** A whole run (random rooms, the free retry) by an ordinarily equipped hero (the best common and uncommon gear for their level), averaged over the four classes:

| Hero level | Target | Simulated (Grubbert 720 HP, 11–15, all four mechanics) |
|---|---|---|
| 3 | < 5% | 0% |
| 4 | ~10% | 0% |
| 5 | 20–30% | 1% |
| 6 | 40–55% | 49% (warrior 3, rogue 88, wizard 100, ranger 6) |
| 7 | 65–80% | 70% (38 / 100 / 100 / 44) |
| 8 | 85–95% | 95% (97 / 97 / 100 / 84) |
| 10 | ~99% | 100% |

`progression.test.ts` keeps levels 3–4 (≤ 10%), 6 (30–70%) and 8 (≥ 80%) in band. Grubbert decides almost every failed run, so his own numbers are the main dial.

**What the curve is, and isn't.** With his signature fight (§5) the run is a step, not a slope: below level 6 he wins, from level 6 the classes with an answer to his wind-ups (rogue's Evasion, wizard's Frost Nova) mostly beat him, and by level 8 everyone does. Underdog clears at levels 4–5 are out of reach on auto-play; a player stunning by hand does better. Softening the step means making the fight less binary (fewer things that snowball), not smaller numbers, which only move it.

**Class fixes made for bosses (phase 5):**
- Auto-play keeps the answers to a telegraphed special for one, while any enemy in the fight has one: stuns fire as a charge starts, and Evasion as a charge aimed at the hero does. Without such an enemy they fire on cooldown as before.
- Hero summons grow with the hero's level at the enemies' rate (a level 1 chicken couldn't hold off a level 8 king).
- Arcane Barrier absorbs 40% (was 35%) every 12 s (was 13 s; since the Forest, 35% every 13.5 s, darkwood-spec §11); Fowl Play every 11 s (was 13 s) for 8 s (was 7 s).

**Checkpoints.** Progress is saved after every room, so every room is a checkpoint; "checkpoint" on the progression screen marks the mini-boss, the halfway point.

**The intro run** (a hero's first ever run): rooms 1, 2, 3, 5 and a gentler boss room (`introBoss`: Grubbert is out to lunch, his bodyguard isn't). Free.

**Enemy ranks.** Elites and mini-bosses reuse a base enemy with more health and damage (`RANK_SCALING`: elite ×1.35 HP, ×1.15 damage; mini-boss ×2 HP, ×1.25 damage), their own name, and stand a little taller. The art reuses the base rig with extra gear and colours.

**Variety.** A slot can hold a list of rooms; each run picks one per slot. The Mine has two for rooms 2 and 6, five for room 4 and six events for room 8. The intro run always takes the first of each list.

**Decision events** (room 8) run on the Tavern's scene system (`scenes.ts`): moments with choices, stat checks (odds shown), gold prices, and an always-available safe way on (a plain choice, or drawing your weapon where there's someone to fight). An event ends one of three ways:
- **peace**: the room's XP, gold and loot chances times the ending's share (0.4–1.3);
- **a fight** with the room's foes, possibly a level angrier (or off guard), paid like a normal room;
- either way, **finds** on the way add gold (a share of the room's gold) and gear chance, and a **blessing** (a `buff`: attributes and stats) lasts the rest of the run and goes into every later fight's hero.

The Mine's events: the Payroll Office (a safe), Honest Gerald's Discount Gear (a merchant and a helmet with teeth), A Chest. Definitely a Chest. (rats with a lid), the Night Watch (a sleeping guard, bribes welcome), the Fountain of Mild Refreshment (the blessings), and Workers' Compensation (the intern from room 1, with a form). Event fights are tested at their angriest in `progression.test.ts`.

## 4. Rewards

No fatigue means keys are the budget. Rewards use the Tavern's per-point formulas at the room's level, with each room worth a few "points":

```
roomXp   = xpPerFatigue(room level)   × weight × DUNGEON_REWARD.xpShare   (1.5)
roomGold = goldPerFatigue(room level) × weight × DUNGEON_REWARD.goldShare (0.8), ±15%
```

A full run is worth 12.8 points (123 XP at the Mine's levels, the intro 20). Realistic play (4–6 runs a day) is 50–80 points next to the Tavern's 116; the theoretical maximum (3 stored + 12 regenerated) is about 190. **Check in phase 9:** if that ceiling is too generous, shorten the regeneration or lower the weights, not the drops.

**XP pacing** (simulated, from level 1, Mine runs at the clear rates above):

| Play | Level 6 | Level 8 | Level 10 |
|---|---|---|---|
| Tavern only | 2.7 days | 4.0 | ~5.5 |
| Tavern + 5 runs a day | 1.9 | 2.8 | 3.7 |
| Half the Tavern + 5 runs | 3.0 | 4.2 | ~5.6 |
| Runs only (8 a day) | 4.7 | 6.1 | ~8 |

XP share was 1.0: a room paid about a sixth of a Tavern fight (room 1, 1 XP; the intro, 12 XP in all) and a dungeon-first player spent four days getting to level 4. At 1.5 dungeons still add to the Tavern rather than replace it.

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
| Enrage / phases | ✓ | passive `onLowHp` with a `name`: a `PHASE` event, statuses for the rest of the fight |
| Damage reflection | ✓ | passive `reflect` (share of every direct hit taken); `grudge` counter-attacks |
| Summoning | ✓ | special `summon` with `count` and `rig`; adds leave when their owner dies |
| More than one enemy special | ✓ | `specials`: a rotation, each with its own cooldown |
| Phase specials | ✓ | `belowHp` (only below a health share), `once`, `targetSelf` |

Everything is data on the enemy (no per-enemy code); `bosses.test.ts` covers each. An interrupted special waits 60% of its cooldown; a once-special interrupted is tried again. **Every boss gets at least one signature mechanic.**

**King Grubbert's fight:** Royal Tantrum (3 s wind-up, ×3; stun it), Royal Decree (1.8 s, ×0.8 and *weakened* 25% for 6 s), at 60% "Guards! GUARDS?!" calls two Royal Guards (once; a stun cancels it and he tries again), below 30% he throws his crown (+25% damage, +20% attack speed). The overview's encounter card lists each, and the fight shows the guards as fighters, his enrage as a banner, and each special in the cast panel.

**First meetings.** The first time a device sees an enemy in a real fight, a card introduces it (one line, one tip) and the fight waits for "Got it" (`ENEMY_INTROS`, `sh.metEnemies`).

**The Mine's own enemies** (phase 4), wearing goblin rigs until their art lands (`dungeon-art-prompt.md`):
- **Goblin Miner**: slow and tough; Overtime Swing, a long wind-up for a 2.6× hit (stun it).
- **Dynamite Intern**: ranged and fragile; Short Fuse throws a lit stick that leaves you burning (stun him to put it out).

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

**The Mine's collection** (phase 6): the old pools plus 30 items of its own, levels 2–9, so every level of the bracket has something new (commons to 3, uncommons 3–6, rares 4–9, Grubbert's epics 5–9 and his crown). New: Rusty Shortsword, Cracked Mining Helmet, Dusty Work Boots, Lantern of Mild Illumination; Rat-Hide Boots, Reinforced Overalls, Ring of Cheese Rind, Candle Hard Hat, Foreman's Gloves, Union Pin, and a mine weapon per class; Union-Approved Pickaxe, Rat Monarch's Toothpick, Divining Rod, Dynamite-Tipped Longbow, Mine Cart Lid, Hi-Vis Vest, Lamp Helmet of Foresight, Blast-Proof Mittens, Steel-Toe Boots, Backup Backup Dagger, Quiver of Mostly Dynamite, Foreman's Clipboard, Night Shift Signet; and from Grubbert, his Lunchbox, Golden Tooth (+6% max HP) and Ermine Cloak (+10% gold). Drops still roll by room kind; per-enemy sources wait for the collection book. Items without art show their slot's outline until it lands.

## 7. Screens

| Screen | Contents |
|---|---|
| Entrance | the dungeon building in town, and World → Dungeons |
| Selection | cards straight on the dark backdrop: dungeon art with the boss standing in it (partly cropped), a soft gradient behind the text, gold border on open dungeons, collection and daily-chest icons, "View dungeon" (the key is spent on the next screen); keys pinned on top |
| Overview | a banner (art + boss + name), then tabs that stick under the title once the banner scrolls away; Enter pinned at the bottom with its cost (key icon, or "free first run") |
| · Overview tab | description, enemy levels, recommended level (coloured by the verdict), clears, the level verdict in the region's voice (`verdicts` on the dungeon, `levelVerdict`: for the Mine 1–3 "Your funeral. Possibly literally.", 4–6 "Getting there…", 7–8 "A fair fight. Grubbert hates those.", 9–12 "…additional security.", 13+ "…workplace harassment."), daily chest (glowing while ready) |
| · Encounters tab | every enemy and variant: portrait, rank, rooms and levels, a stat strip with the hero screen's icons (HP, damage, block, dodge, melee/ranged), special and how to stop it; normal enemies on plain parchment, elites framed in reddish bronze, mini-bosses in silver, the boss in gold with a larger portrait |
| · Loot tab | collection progress, the grid by rarity with ×count; tap a found item for its full sheet, drop sources, times found and how many you own; tap an undiscovered one for its rarity, slot and where it drops, name and look hidden |
| Active run | the next room as a scene (its enemies standing in the dungeon art), room name, kind, description, enemies with levels and ranks, a big Fight / Face the boss (an event room shows its panel instead); the run's track: cleared rooms ticked green, the current one lit gold, the rest with their first enemy's portrait, elites badged red, the checkpoint a campfire, events a question mark, the boss a crown; "Give up this run…" behind a confirmation; the leave/retry note shown once |
| Combat | a room intro plate ("Room 3 of 10 · Security Desk"), the room track in its own strip, thicker enemy bars, elite (red) and mini-boss (violet) framed bars, a bouncing target arrow, the boss's named bar with a "Dungeon boss" ribbon; embers and falling dust; 2× speed by default after the intro run unless the player picked a speed |
| Victory / defeat | XP, gold, gear, Next room; retry or change gear |
| Dungeon cleared | the beaten boss's portrait crossed out, the daily chest (icon) opening, rewards, then the run: clears, collection x/y with a bar, new finds |

Collection milestones (10/33 gold, 20/33 Smithy materials, 30/33 a goblin portrait, 33/33 an exclusive title such as "Honorary Goblin") wait for titles, portraits and crafting materials to exist; later, a collection book for every dungeon under More.

## 8. Server

### Data

- `Character.dungeonKeys` (default 3) and `dungeonKeysAt`.
- `Character.dungeonLoot String[]`: item ids discovered in dungeons.
- `DungeonRun`: hero, dungeon, `status` (active → cleared | failed | abandoned), frozen `level`, `intro`, `free`, `seed`, `rooms` (the room ids picked at entry), `room` (index of the current room), `defeats`, `battleId`, `chestDay` (game day the chest was opened, set on a boss kill that opened it), and for events: `scene` (the moment; `!fight` once it came to blows), `sceneLog`, `foeLevels`, and `buffs` (refs to the blessings won, `room:moment:choice:ok`).

### API (`/characters/:id/dungeons`)

| Route | Does |
|---|---|
| `GET` | keys and next key time, every dungeon's card (lock, clears, chest ready, loot found/total), the active run |
| `POST enter { dungeon }` | spends a key (or the free intro), starts a run; 409 if a run is active or no key |
| `POST fight` | the current room's battle: seed and frozen hero; an unfinished battle is resumed, not rerolled |
| `POST fight/:battleId/finish { actions, autoAbilities }` | replayed on the server: won → rewards and next room (or cleared); lost → retry or failed |
| `POST choose { choice }` | an event room: rolls the check (deterministic per run and room), takes any price; → the next moment, a fight (then `fight` as usual), or a peaceful ending with its rewards |
| `POST abandon` | ends the run |

Every change locks the hero row (same as the Tavern), and a finish pays exactly once.

## 9. Build order

| Phase | Deliverable | Status |
|---|---|---|
| 1 | keys: regeneration, persistence, server checks | built |
| 2 | run lifecycle, checkpoints, retries, daily chest, loot discovery | built |
| 3 | selection cards, overview, progression and result screens; retire `POST /battles` and the old encounters | built (placeholder art) |
| 4 | the full Abandoned Mine: miners and the mine's own enemies, room 4 variants, decision events | built (miners on goblin rigs) |
| 5 | reusable enemy mechanics (enrage, reflect, summons, multiple specials) and Grubbert's signature | built |
| 6 | the item catalog per dungeon and its loot tables | built for the Mine (new icons pending) |
| 7 | the Darkwood Forest, as the reusability test; then the other eight | |
| 8 | automated combat and progression sims for all four classes, Lv 1–100 | |
| 9 | reward balance and the economy (Market, Smithy) | |

Finish the Mine and build the Forest before mass-producing the other eight. The Forest will show whether anything about the Mine leaked into the engine. Once a dungeon is only config, enemies, art, loot and dialogue, the rest can follow.

**Decided 2026-12-14: all ten dungeons get built now, in three stages.**
1. **Infrastructure, with the Forest** (`darkwood-spec.md`): per-dungeon scenes, loot by source, rig families and the quadruped, humanoid enemy outfits, casting priority, dispel, run flags, new item effects, the content validator, the economy caps, legendary protection, and the balance simulations with the stricter targets (the Mine rebalanced to match).
2. **Prove it with the Crypt**: flying enemies, undead, resurrection and healing reduction. If it's mostly config and art, the architecture works. Spec: `crypt-spec.md` (approved; built).
3. **The other seven**, each in the same order: design document, enemies and abilities, rooms, events, items, simulations on placeholder art, art, visual integration, final balance. The full progression simulation runs after every new bracket.

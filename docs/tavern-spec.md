# The Tavern: design spec

The Tavern is where you go when you actually want to play. Three people in need of a hero, a short walk, a fight, a punchline. It is the main source of daily progression.

Status: **reward formula and server engine built** (game-data `tavern.ts`, API `tavern/`). Client screens, story quests, random events and the Adventurers' Guild come next.

---

## 1. Pillars

- **Active first.** About 70% of progression comes from playing (adventures, dungeons, later arena), 30% from passive play (expeditions).
- **A daily budget, not a stamina wall.** One predictable allowance a day. Nothing to buy at launch.
- **Respect the player's time.** Leave during travel, come back to a fight. Losing is cheap. No waiting before the player is invested.
- **Funny every time.** Givers, travel lines, victories and defeats all carry jokes; variety lives in the cheap layers.

## 2. Activities and where they live

| Building | Activity | Uses Adventure Time | Unlock |
|---|---|---|---|
| Tavern | Adventures (1/3/5 min, a fight on arrival) | Yes | Lv 1 (Lv 2 once the intro story exists) |
| Tavern | Story quests (handcrafted, one-time) | No | Lv 1 |
| Adventurers' Guild | Expeditions (30 min to 8 h, auto-resolved) | No | Lv 10 |

Only one adventure runs at a time. An expedition runs independently of adventures.

## 3. Adventure Time (the hourglass)

| Rule | Value | Config |
|---|---|---|
| Daily allowance | 60 min | `TAVERN.dailyMinutes` |
| Carry-over cap | 30 min of unused time | `TAVERN.carryOverMinutes` |
| Daily reset | 00:00 UTC | `TAVERN.resetHourUtc` |
| Cost | the tier's minutes (1/3/5), paid on accept | `TIERS` |
| Not charged | story quests, combat time, retries | |

On the first visit after a reset, the balance becomes `min(left, 30) + 60`, so at most 90. Skipped days don't stack. Nothing is refunded on retreat.

**Open decision:** reset at a fixed UTC hour (current choice, can't be gamed by changing the phone's time zone) or at the player's local midnight.

## 4. Tiers

| | Short | Medium | Long |
|---|---|---|---|
| Travel | 1 min | 3 min | 5 min |
| Cost | 1 | 3 | 5 |
| Reward per minute | ×1.10 | ×1.05 | ×1.00 |
| Equipment chance (Lv 1, standard) | 5% | 14% | 22% |

Short adventures are a little more efficient. Long ones need less tapping.

**New players don't wait.** The first 3 adventures travel for 10 seconds. Up to level 4, travel is 20/40/60 s, while there's still little to do in town during travel. The cost and rewards stay at full tier value; only the wait is shorter.

## 5. Reward formula

Everything is derived from one tuning table, so balance doesn't drift as content grows.

**XP.** Spending a full day's allowance on long adventures pays `ALLOWANCE_LEVELS(level)` levels at the current level:

```
xpPerMinute(level) = xpToNext(level) × ALLOWANCE_LEVELS(level) / 60
adventureXp       = xpPerMinute × tier minutes × tier efficiency × specialization
```

| Hero level | 1–4 | 5–9 | 10–14 | 15–19 | 20–29 | 30+ |
|---|---|---|---|---|---|---|
| Levels per full allowance | 2.0 | 1.5 | 1.0 | 0.75 | 0.5 | 0.35 |

This gives, for example:

| Lv | xpToNext | Short | Medium | Long |
|---|---|---|---|---|
| 1 | 100 | 4 | 11 | 17 |
| 5 | 400 | 11 | 32 | 50 |
| 10 | 1200 | 22 | 63 | 100 |
| 20 | 7430 | 68 | 195 | 310 |

**Why not the original level-1 table (22/63/100 XP):** with the current curve (100 XP for level 1→2), that table pays about 12 levels for one day at level 1. It reappears almost exactly at level 10, which shows the shape was right and only the anchor was off.

**Gold** is anchored to the original level-1 numbers (7/20/32) and grows 15% per level:

```
goldPerMinute(level) = 6.4 × (1 + 0.15 × (level − 1))
```

**Equipment.** The base is 4.4% per minute for long adventures (22% at 5 min), and short/medium get their efficiency bonus on top. Drops come from catalog items within the hero's level band (item level from `level − 3` to `level + 1`, never starter or boss items, only usable by the hero's class), weighted toward common: common 60, uncommon 30, rare 9, epic 1.

**Daily share targets** (how the activities are meant to compare, used when tuning expeditions and dungeons):

| Activity | Share of daily XP |
|---|---|
| Adventures | 55% |
| Expeditions | 25% |
| Dungeons | 10% |
| Other recurring | 10% |

Story quests and first clears are one-time extras on top.

**Open issue: dungeons.** Dungeon rooms currently pay 25–320 XP with no daily limit, which was tuned when dungeons were the only activity. At the 10% target they need either a daily limit on rewards or a new loot table. That's the next balance pass.

## 6. Specializations

Each offer rolls one specialization (standard is twice as likely as each of the others):

| Specialization | Effect |
|---|---|
| Standard | Balanced |
| Experience | +25% XP |
| Treasure | +30% gold |
| Equipment | Gear chance ×1.75 |
| Dangerous | Enemies +2 levels, all rewards ×1.4 |

## 7. Offers and rerolls

- There are always exactly three offers: one short, one medium and one long, each with its own template and specialization.
- Offers persist across sessions. Their rewards are shown at the hero's current level and frozen when one is accepted.
- Completing or retreating from an adventure replaces all three offers.
- Templates don't repeat within the hero's last 15 adventures (or as few as the pool allows).
- **Rerolls:** the first each day is free. After that a reroll costs `10 + 5 × level` gold. Rerolling replaces all three offers.
- All offers refresh at the daily reset.

## 8. Adventure flow

```
offered ──accept──▶ travelling ──(arrivesAt passes)──▶ arrived ──fight──▶ fighting
                                                          ▲                  │
                                                          │ defeat, retry     ├─ victory ─▶ won (full rewards)
                                                          └───────────────────┤
                                                                              └─ defeat, no retry ─▶ retreated (30%)
arrived ──retreat──▶ retreated (30% XP and gold, no gear)
```

- **Travel** is timed on the server (`departedAt` and `arrivesAt`). The client only shows a countdown.
- **The fight** uses the same server-replayed battle as dungeons: the server picks the seed and snapshots the hero; the client sends its inputs; only a replayed victory pays, and only once.
- **One free retry** after a defeat. The player may change gear, abilities and passive first (the new fight snapshots the hero again). It costs no extra travel or Adventure Time.
- A second defeat counts as a **retreat**: 30% of the XP and gold, no gear.
- No durability loss, no injury timer.
- Story quests (later) allow unlimited retries.

## 9. Content

A template is handwritten: a giver, a location, a title, a description, a victory line, a defeat line, an enemy group, the tiers it fits and a level band. Each tier gives the enemies a level offset (short −1, medium ±0, long +1), and Dangerous adds 2.

| | Launch target | Built now |
|---|---|---|
| Recurring quest givers | 8 | 8 |
| Locations | 6 | 6 |
| Enemy types | 15 | 5 (the goblin family; rats and others need art) |
| Templates | 30–40 | 14 |
| Travel lines | 100 | 40 |

Travel lines use `{hero}` for the hero's name.

## 10. Server API

All routes are under `/characters/:id/tavern` and return the full `TavernDto` (or a fight start, or a fight result).

| Route | What it does |
|---|---|
| `GET /tavern` | Hourglass, three offers, the active adventure, reroll price |
| `POST /tavern/accept { offerId }` | Pays the cost and starts travel |
| `POST /tavern/reroll` | New offers (free once a day, then gold) |
| `POST /tavern/fight` | Once arrived: battle seed and hero snapshot |
| `POST /tavern/fight/:battleId/finish { actions, autoAbilities }` | Replayed result: rewards, retry or retreat |
| `POST /tavern/retreat` | Gives up after arriving: 30% |

## 11. Travel screen (client, next)

The screen shows a layered Skia landscape for the location, the equipped hero walking, a destination marker, a progress bar with countdown, and a travel line about every 10–15 seconds. A badge on the Quests button shows the remaining time. The player doesn't have to stay on this screen.

## 12. Later

- **Random events** (Lv 7): 10–15% of adventures. Shown live on the travel screen if the player is watching, otherwise resolved on arrival. Examples: the goblin investor, the suspicious chest (possibly a mimic).
- **Story chapter 1, "The Hero Nobody Asked For":** built as fixed adventures on the same engine, gated by level, each unlocking a feature (merchant, blacksmith, mine).
- **Adventurers' Guild:** longer expeditions pay more per minute, so the 30-minute patrol is the least efficient. One expedition at a time. Balanced so that two realistic expeditions a day reach the 25% share.
- **Empty hourglass state:** a funny message that points at an uncapped activity.
- **Feature unlocks:** Lv 2 adventures, Lv 3 merchant, Lv 4 blacksmith, Lv 5 second ability and the mine, Lv 7 events, Lv 10 guild, Lv 12 arena, Lv 15 guilds, Lv 20 new region.

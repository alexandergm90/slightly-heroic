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

| Building | Activity | Adds fatigue | Unlock |
|---|---|---|---|
| Tavern | Adventures (1/3/5 min, a fight on arrival) | Yes | Lv 1 (Lv 2 once the intro story exists) |
| Tavern | Story quests (handcrafted, one-time) | No | Lv 1 |
| Adventurers' Guild | Expeditions (30 min to 8 h, auto-resolved) | No | Lv 10 |

Only one adventure runs at a time. An expedition runs independently of adventures.

## 3. Fatigue

*Replaced Adventure Time (a daily hourglass of minutes) on 2026-12-13: a refilling daily bar read as a copy of other games, and two time numbers per adventure (travel and cost) confused players.*

The hero gets tired. Adventures add fatigue, rest and food take it away, and a hero at the limit won't go out. It's the only limiting resource: food doesn't introduce a second one, it restores this one.

| Rule | Value | Config |
|---|---|---|
| Range | 0 (fresh) to 100 (done) | `FATIGUE.max` |
| New heroes | 0 | |
| Recovery | 1 point every 15 min, always (about 96 a day) | `FATIGUE.recoverEveryMinutes` |
| Cost | short +2, medium +5, long +8, paid on accept | `TIER_INFO[tier].fatigue` |
| Limit | an adventure can start only if `fatigue + cost ≤ 100` | |
| Level-up | −10 per level gained, from any source | `FATIGUE.levelUpRecovery` |
| Gunther's stew | −20, free once per game day (00:00 UTC), in the hero lounge | `FATIGUE.mealRecovery` |
| Not charged | story quests, dungeons, the arena, retries | |

Nothing is refunded on retreat. The server stores the value and the moment it was true; the current value is derived (`fatigueNow`), so recovery needs no background job and the leftover minutes of a part-finished point are kept.

**Stages are cosmetic only.** No damage, XP or loot penalties, ever. They change the hero's idle in the Tavern and what Gunther says:

| Fatigue | Stage | Hero on the rug |
|---|---|---|
| 0–19 | Fresh as a Daisy | confident idle |
| 20–39 | Slightly Winded | the odd deep breath |
| 40–59 | Getting Sweaty | sweat drops |
| 60–79 | Regretting Life Choices | slouched |
| 80–98 | Running on Spite | slouched, heavy breathing |
| 99–100 | Absolutely Done | slumped, dizzy (no adventure fits) |

The gear must stay readable in every stage: players look at the hero to admire their equipment.

**Shown** only in the Tavern and on adventure screens: a bar that fills left to right (green, yellow, orange, red) with the number and the stage. Tapping it explains recovery and when the hero is fully rested. Each adventure shows its travel time and its fatigue cost separately.

**Phase 2 (later):** food as inventory items (stale bread −3, suspicious cheese −5, roasted chicken −10, Granny's stew −15, royal feast −25, liquid motivation −40) from adventures, the Market and crafting, with controlled supply. Paid recovery, if any, belongs to the shop design and gets a daily limit. **Not planned:** gear that reduces fatigue or speeds recovery: efficiency bonuses become mandatory equipment.

## 4. Tiers

| | Short | Medium | Long |
|---|---|---|---|
| Travel | 1 min | 3 min | 5 min |
| Fatigue | +2 | +5 | +8 |
| Reward per fatigue point | ×1.10 | ×1.05 | ×1.00 |
| Equipment chance (Lv 1, standard) | 5% | 12% | 18% |

Short adventures are a little more efficient. Long ones need less tapping.

**New players don't wait.** The first 3 adventures travel for 10 seconds. Up to level 4, travel is 20/40/60 s, while there's still little to do in town during travel. The fatigue cost and rewards stay at full tier value; only the wait is shorter.

## 5. Reward formula

Everything is derived from one tuning table, so balance doesn't drift as content grows.

**XP.** A day's fatigue budget spent on long adventures pays `ALLOWANCE_LEVELS(level)` levels at the current level. The budget is a day's recovery plus the free stew: `FATIGUE.dailyBudget` = 96 + 20 = 116 points.

```
xpPerFatigue(level) = xpToNext(level) × ALLOWANCE_LEVELS(level) / 116
adventureXp         = xpPerFatigue × tier fatigue × tier efficiency × specialization
```

| Hero level | 1–4 | 5–9 | 10–14 | 15–19 | 20–29 | 30+ |
|---|---|---|---|---|---|---|
| Levels per full allowance | 2.0 | 1.5 | 1.0 | 0.75 | 0.5 | 0.35 |

This gives, for example:

| Lv | xpToNext | Short | Medium | Long |
|---|---|---|---|---|
| 1 | 100 | 4 | 9 | 14 |
| 5 | 400 | 11 | 27 | 41 |
| 10 | 1340 | 25 | 61 | 92 |
| 20 | 8990 | 85 | 203 | 310 |

**Why not the original level-1 table (22/63/100 XP):** with the current curve (100 XP for level 1→2), that table pays about 12 levels for one day at level 1. It reappears almost exactly at level 10, which shows the shape was right and only the anchor was off.

**Gold** keeps the daily total of the old hourglass (384 a day at level 1) and grows 15% per level:

```
goldPerFatigue(level) = 3.31 × (1 + 0.15 × (level − 1))
```

**Equipment.** The base is 2.28% per fatigue point for long adventures (18% for a long one), and short/medium get their efficiency bonus on top: the same expected 2.6 items a day as before. Drops come from catalog items within the hero's level band (item level from `level − 3` to `level + 1`, never starter or boss items, only usable by the hero's class), weighted toward common: common 60, uncommon 30, rare 9, epic 1.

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
- **Variety:** every set has at least one fight, and at least one scene (a negotiation or an exploration) whenever one fits the hero's level.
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
- **One free retry** after a defeat. The player may change gear, abilities and passive first (the new fight snapshots the hero again). It costs no extra travel or fatigue.
- A second defeat counts as a **retreat**: 30% of the XP and gold, no gear.
- No durability loss, no injury timer.
- Story quests (later) allow unlimited retries.

### Negotiations (scenes)

A negotiation template (`kind: 'negotiation'`) has a scene in `packages/game-data/src/scenes.ts`, played on arrival before any fight:

- **A scene** is a short chain of moments (usually two). Each moment has a line from the foe or the narrator, and three or four choices.
- **A choice** may have a stat check (STR, DEX, INT, VIT or LUK; easy, normal or hard) or a gold price (a share of the adventure's gold, paid up front). It leads to the next moment, a peaceful ending, or a fight.
- **The odds** are shown before choosing: `0.5 + 0.5 × (stat ÷ target − 1)`, clamped to 10–95% in steps of 5, where the target is an ordinary hero's stat at that level (`4.5 + 1.1 × (level − 1)`) times 0.75, 1 or 1.3 for the difficulty. A class's best stat is likely to pass at any level; its worst is a long shot, never hopeless. Attributes are totals, so gear counts. Every opening offers at least three different stats and a price, so every class has a way through.
- **The server rolls** each check, seeded by adventure, moment and choice, so asking again gives the same answer.
- **Failing doesn't always mean a fight.** A failure can lead to a worse ending, or back to the same moment with that choice gone ("This is a recipe for onion soup."). Every negotiation has at least one failure like that.
- **Hints** on each choice, worked out from the script: ⭐ pays extra, 🪙 might find gold, 🎁 might find treasure, ⚔️ risk of a fight. A choice with no check and no price says ✓ Safe.
- **A peaceful ending** pays XP, gold and the gear chance times its pay share (0.5–1.2; clever solutions pay more than the plain fight, giving up pays less). The result screen says SORTED.
- **A fight** is the ordinary adventure fight with `foeLevels` added to the enemy level: +1 or +2 when the talking made things worse, −1 when it left them off guard. Retries and retreat work as usual.
- **Drawing your weapon** is always on offer, as a quieter dark-red button below the choices so nobody skips the talking by reflex, and starts an ordinary fight. Walking away is a retreat (30%).

### Explorations (scenes)

An exploration template (`kind: 'exploration'`) is a scene too, with the same odds and rolls, but you are finding your way, not talking anyone round:

- **Picking a path:** two to four moments, all narrated (the place speaks; the stage is empty until it comes to a fight).
- **A sure way on:** every moment has a choice with no check, which never fights and pays a little less. The checks are the gambles: a better ending, or a find.
- **Finds** are paid only if it ends well, on top of the ending or the victory. Gold is a share of the adventure's gold (0.1–0.3); gear adds 10–15 points to the gear chance. The panel shows "Found: …" as they happen.
- **No weapon to draw:** there's nobody to fight until a check fails (+1 or +2 foe levels) or the hero picks a fight (−1, caught off guard). Turning back is a retreat (30%).
- **A peaceful ending** says EXPLORED.

For launch the game has three quest types: fights, negotiations and explorations.

## 9. Content

A template is handwritten: a giver, a location, a title, a description, a victory line, a defeat line, an enemy group, the tiers it fits and a level band. Each tier gives the enemies a level offset (short −1, medium ±0, long +1), and Dangerous adds 2.

| | Launch target | Built now |
|---|---|---|
| Recurring quest givers | 8 | 8 |
| Locations | 6 | 6 |
| Enemy types | 15 | 5 (the goblin family; rats and others need art) |
| Templates | 30–40 | 24 (14 fights, 5 negotiations, 5 explorations) |
| Travel lines | 100 | 40 |

Travel lines use `{hero}` for the hero's name.

## 10. Server API

All routes are under `/characters/:id/tavern` and return the full `TavernDto` (or a fight start, or a fight result).

| Route | What it does |
|---|---|
| `GET /tavern` | Fatigue, three offers, the active adventure, reroll price |
| `POST /tavern/accept { offerId }` | Adds the fatigue and starts travel (`too_tired` if it doesn't fit) |
| `POST /tavern/meal` | Gunther's stew: −20 fatigue, once a game day (`meal_eaten` after that) |
| `POST /tavern/reroll` | New offers (free once a day, then gold) |
| `POST /tavern/fight` | Once arrived: battle seed and hero snapshot |
| `POST /tavern/fight/:battleId/finish { actions, autoAbilities }` | Replayed result: rewards, retry or retreat |
| `POST /tavern/scene { choice }` | A scene's choice (negotiation or exploration): the next moment, a fight (`foeLevels` set), or peace with rewards (`talk_first` refuses a fight before then) |
| `POST /tavern/retreat` | Gives up after arriving: 30% |

## 11. Screens: The Tipsy Hen

The Tavern is called **The Tipsy Hen**. The six concept screens (selection, details, travel, arrival, victory, defeat) are the target. The notes below record what we keep and what we change. Art comes from `docs/tavern-art-prompt.md`.

### Ground rules for every screen

- **Same frame as the Hero screen:** the top bar (portrait, level, XP, gold, gems, mail) and the bottom nav stay put. The top ~42% is an illustrated scene, and the bottom is a parchment panel. Opening a quest's details or the travel view swaps what's in the scene and panel; it never opens a new full-screen page.
- **Real data only.** XP bars, rewards, level and abilities always come from the server's answer. The concepts' numbers (45/200 vs 45/120, 63 XP at Lv 2) were only for illustration.
- **The hero is always the live puppet:** the existing modular character (`Puppet` with the hero's real gear), never painted art. Walking, victory and defeat are rig animations, not illustrations. The same goes for enemies: the arrival, combat and defeat scenes draw the real enemy rigs.
- **Where you enter:** the Quests nav button opens The Tipsy Hen. The Tipsy Hen building in town opens the same screen. While an adventure runs, the Quests button shows a small badge with the countdown. When the hero arrives, the badge becomes a red "!" with a bounce.

### Screen 1: The Tipsy Hen (choosing an adventure)

- **Scene:** the existing `tavern_bg` (counter left, fireplace right) with live layers:
  - Gunther behind the counter (awake art, 5 expressions);
  - the hero standing on the rug;
  - the sleeping cat and fire (existing flip-books);
  - the hanging sign "The Tipsy Hen" with a slow swing;
  - the combat chicken (existing parts) hopping onto the counter now and then.

  Each ambient effect runs on its own randomised timer of 8–20 s, at most one at a time, so the room feels alive but calm.
- **Gunther's speech bubble** appears on entering and after each adventure, with a line chosen by context: first visit, last adventure won, retreated, won a Dangerous one, tired (60+), absolutely done, just ate, idle. The lines live in game-data (`BARKEEP_LINES`), and his expression follows the line.
- **Fatigue bar** (section 3): value, stage and colour. Tapping it explains recovery and when the hero is fully rested. Adventures that don't fit are dimmed with "Too tired".
- **Scene markers:** the hero lounge by the fire (stew, switch hero), and Contracts and Dice marked "soon".
- **Tabs:** Adventures | Story. **Change from the concept:** the Story tab is hidden until story quests exist, and its red "!" only appears when a story step is actually available.
- **Offer cards (three: short, medium, long).** Each card shows:
  - the giver's portrait, title and duration;
  - XP and gold;
  - a boot icon with the gear chance (new: the concept left it off the card);
  - **a specialization ribbon** in the corner (new): Educational (blue), Lucrative (gold), Well-equipped (brown), Dangerous (red, with a skull).

  Standard offers get no ribbon. If travel is shortened for a new hero, the card shows the real wait ("10 s") with the cost underneath.
- **Reroll button:** "Reroll · Free" or "Reroll · 25 gold", greyed out when you can't afford it.
- **While an adventure runs,** a highlighted "On the road" card sits above the offers. It shows the progress bar and countdown, and tapping it opens the travel view. The offers stay readable but their Start buttons are disabled: "One adventure at a time."

### Screen 2: Quest details

- **Scene:** the giver's full illustration in its "asking" pose, on a blurred `tavern_bg`, with a name plate. That's one illustration per giver, reused for every template they give.
- **Panel:**
  - title and the giver's description;
  - location chip and duration chip;
  - **foes**: one row per enemy type with its portrait and a count ("Goblin Intern ×2"). The concept showed a single foe; templates have groups;
  - a difficulty chip: Normal, or Dangerous with the enemy level;
  - rewards (XP, gold, gear %);
  - **Start Adventure | ⌛ N min**.
- A close ✕ returns to the list. Starting goes straight to the travel view.

### Screen 3: Travel

- **Scene:** a Skia side-scroller with 3 parallax layers (far, mid, near) plus a tiling ground strip for the destination's road. The hero puppet walks in place while the layers scroll at 0.15×, 0.4×, 1× and 1×.
  - One **critter** at a time crosses or stands by the road (duck, goat, snail, pigeon, chicken).
  - A travel line that names a critter brings that critter on screen; that's what the `{critter}` tag on a line is for. Otherwise a random one appears every 20–30 s.
- **Panel:**
  - location name;
  - the route: tavern icon, then dotted footprints, then the destination icon, with a pin showing the hero's head moving along it as time passes;
  - the countdown;
  - the current travel line (a new one every 12 s, no repeats in a trip);
  - **Back to Town**.

  The player may leave at any time; travel runs on the server clock.
- **On arrival:**
  - If the player is watching, the hero walks off the right edge, the screen fades and the arrival scene loads.
  - If the player is elsewhere, the nav badge turns to "!". A local notification follows later (`expo-notifications`, after the screens).

### Screen 4: Arrival

- **Scene:** the location's arrival backdrop (also the combat background). The hero puppet stands left and the real enemy puppets idle on the right.
- **Panel:**
  - the foe name, or "Goblin Guard & friends" for a group;
  - the difficulty chip;
  - a one-line taunt from the template (`arrival` text);
  - the three equipped ability icons plus an edit button, which opens the Hero screen's ability picker and comes back;
  - **Fight!**
  - a small text link: **Retreat (keep 30%)**.

### Screen 5: Combat

This is the existing combat screen, started in "adventure" mode: `combatStore` calls `/tavern/fight` and `/finish`, not the dungeon routes. The background is the location's arrival art, not the mine. There's no room track; the header shows the adventure's title instead.

### Screen 6a: Victory

- **Scene:** a victory banner. The giver's "happy" illustration stands right, the hero puppet plays the victory hop on the left, and the location backdrop is warmed and blurred.
- **Panel:**
  - the title and the template's victory line;
  - reward tiles: XP, gold and an item if one dropped. The item tile uses its rarity frame and a NEW tag;
  - tapping the item opens the existing item panel (compare with what's worn, **Equip** or keep). Equipping updates the hero puppet in the scene right away;
  - the XP bar fills from the old value to the new one. A level-up turns the bar gold and shows "Level 3!";
  - **Back to Tavern** (Gunther greets you with a "won" line).

### Screen 6b: Defeat

- **Banner:** a random title from `DEFEAT_TITLES` ("A Slight Setback", …).
- **Scene:** the hero puppet slumped (the rig's sitting pose, dizzy eyes), with the lead enemy puppet standing smugly. That enemy wears a **promotion crown**: one generic accessory pinned to its head.
- **Text:** "You were defeated by a {lead enemy}." plus the template's defeat line ("The rat has been promoted.").
- **Buttons:**
  - **Retry for Free** ("1 retry left · No travel time");
  - ability icons with **Change Loadout**;
  - **Retreat** ("Keep 19 XP and 6 gold", using the real 30% numbers).
- After the second defeat there's no retry. The same screen shows "Tactical Retreat" with the partial rewards and **Back to Tavern**.

### Data this adds to game-data

- `BARKEEP_LINES`, keyed by context, each with Gunther's expression.
- Per template: an `arrival` line. Per travel line: an optional `critter` tag.
- **Rats.** The concept's Cheese Heist is fought by rats, and so are several sewer and farm stories. That needs two new enemy types, `giant_rat` and `sewer_rat` (stats in `combatants.ts`, rigs from the art brief). Once their art lands, sewer and farm templates switch from goblins to rats.

### Build order for the client

1. API client and store (`tavernStore`); the Tipsy Hen screen with offers, reroll, hourglass and details, using placeholder art.
2. Combat in adventure mode, arrival, victory and defeat.
3. Travel view (Skia parallax, critters, route).
4. Ambient tavern life, Gunther's lines, nav badge, local notification.
5. Swap placeholders for Codex art as it arrives. File names are fixed by the brief, so swapping is just dropping files in.

## 12. Later

- **Random events** (Lv 7): 10–15% of adventures. Shown live on the travel screen if the player is watching, otherwise resolved on arrival. Examples: the goblin investor, the suspicious chest (possibly a mimic).
- **Story chapter 1, "The Hero Nobody Asked For":** built as fixed adventures on the same engine, gated by level, each unlocking a feature (merchant, blacksmith, mine).
- **Adventurers' Guild:** longer expeditions pay more per minute, so the 30-minute patrol is the least efficient. One expedition at a time. Balanced so that two realistic expeditions a day reach the 25% share.
- **Absolutely Done state:** a funny message that points at an uncapped activity.
- **Feature unlocks:** Lv 2 adventures, Lv 3 merchant, Lv 4 blacksmith, Lv 5 second ability and the mine, Lv 7 events, Lv 10 guild, Lv 12 arena, Lv 15 guilds, Lv 20 new region.

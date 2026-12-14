# The Darkwood Forest: design spec

The second dungeon, for levels 11–20, and the reusability test from `dungeon-spec.md` §9 (phase 7). Its job is to prove that a dungeon is config, enemies, art, loot and dialogue. Anything the Forest needs that the Mine didn't is engine work, listed in §8, so the eight dungeons after it get it for free.

Status: **approved for build, 2026-12-14**, with the revisions below. Numbers are starting points for the simulations (§9), not final.

Decided on 2026-12-14:
- **The four-legged rig gets built properly now.** Wolves and boars stay.
- **Bandits don't steal gold mid-fight.** The joke lives in the events.
- **Thirty items.** No cut unless art becomes a real bottleneck.
- **Stuns must not be the only answer** (§3). Every major boss mechanic has at least two answers across the classes, and every class has a route through every fight.
- **Event choices can change the boss fight** through run flags set in config (§5).
- **Drop sources are real** (§6): the collection book's source is where the item actually drops.
- **Legendaries get bad-luck protection** (§6), per hero and per dungeon, the Mine's crown included.
- **Economy bonuses get global caps** (§6) before the other 270 items are written.
- **Stricter balance targets** (§7), simulated on auto and on smart timing, across gear profiles.
- **Content is validated automatically** (§8.9) for every dungeon.

Everything in `dungeon-spec.md` §1 and §3–4 applies unchanged: shared keys, one free retry, rewards room by room, the boss's daily chest, the ten-room rhythm and its reward weights, and fixed room levels.

---

## 1. The place

The Darkwood is the forest past the Mine, where the King's road goes to die. Wolves own the north side, boars own the mud, and the bandits own everything else, including a toll on a bridge that isn't there. The bandits pay their taxes, though. Everyone does. The Tax Collector sees to that.

The joke is **bureaucracy in the wilderness**: wolves have a pecking order, boars don't care, bandits run a business, and the Tax Collector bills you for everything, including the fight.

| | |
|---|---|
| Levels | 11–20; rooms 11, 12, 13, 13, 14, 15, 16, 16, 17, 18 |
| Recommended level | 18 (the boss's) |
| Main mechanic | buff removal and summons: *when* to use abilities, not just *whether* |
| Equipment identity | economy and cooldowns, within the caps (§6) |
| Rig families | quadruped (new), humanoid |
| Boss | The Tax Collector |
| Card and header art | done: `darkwood_forest_card.webp` and `darkwood_forest_header.webp` |

## 2. Enemies

Four standard enemies, three elites, a mini-boss, the boss and his staff. Stats are written at level 1, like every enemy, and grow with `ENEMY_SCALING` to the room's level.

### Standard enemies

| Enemy | Rig | Base stats | What it does | Answers | First-meeting tip |
|---|---|---|---|---|---|
| **Darkwood Wolf** | quadruped | 120 HP, 5–8, every 1.4 s, 12% crit, 8% dodge | Fast and fragile, comes in pairs. **Go for the Ankles** (passive): its critical hits make you *bleed*. | area damage, burst, armour | "Kill them fast. Area attacks love a pack." |
| **Wild Boar** | quadruped | 250 HP, 9–13, every 2.7 s, 10% damage reduction | **Charge**: a 2.6 s wind-up, then a 2.2× hit that stuns you for 1 s. | stun, dodge, barrier, block | "Stun it, dodge it, or brace for it." |
| **Bandit Cutpurse** | humanoid | 110 HP, 6–9, every 1.6 s, 15% dodge | **Pocket Flurry**: a 1.6 s wind-up, then three quick 0.6× stabs. | stun, block, area damage | "Hard to hit. Every swing counts." |
| **Bandit Crossbowman** | humanoid | 90 HP, 8–12, every 2.6 s, ranged | **Pinning Bolt**: a 2.2 s wind-up, then a 1.5× bolt that *chills* you (slower attacks) for 4 s. | kill first, dodge, stun | "Kill the crossbow first." |

### Elites

Re-dressed standards, with the usual elite scaling (×1.35 HP, ×1.15 damage) and one twist each:

| Elite | Base | Twist | Answers |
|---|---|---|---|
| **The Alpha** | Darkwood Wolf | **Howl** (once, below 50% HP, *can't be interrupted*): two wolf pups join (40 HP, 3–5, every 1.2 s). | area damage; or burst him so the pups leave with him |
| **Bandit Lieutenant** | Bandit Cutpurse | **Showboating** (passive): each dodge makes him *empowered* (+20% damage) for 4 s. | area or never-miss attacks, crit build, wait out the buff |
| **The Razorback** | Wild Boar | **Bristles** (passive): reflects 12% of every direct hit back at you. | damage over time (doesn't reflect), armour, lifesteal |

### Mini-boss (room 5): Old Tusk

A grey boar the size of a cart, with one tusk broken off in something he won't talk about. Wild Boar ×2 HP and ×1.25 damage, 15% damage reduction, stun resistance 0.3.

| Mechanic | What happens | Answers |
|---|---|---|
| **Unstoppable Charge** | a 3 s wind-up, then a 2.8× hit that stuns you for 1.5 s | stun, dodge, barrier, block |
| **Mud Wallow** | once, below 50% HP: a 2.5 s wind-up, then he heals 15%. Interrupted, it's **used up** (§8.6). | stun; or burst him through it |
| **Old Grudge** | below 30% HP: *hasted* +25% for the rest of the fight. Banner: "Old Tusk remembers something." | defensive abilities, burst before 30% |

### The boss: The Tax Collector

A round man in a red-and-gold doublet, a feathered hat and a scroll that never ends. He doesn't fight you. He *invoices* you, and the invoices hurt. Humanoid rig, size 1.5, about 700 HP at level 1 scaling (tuned with all four mechanics, §9), stun resistance 0.5.

Grubbert teaches players to answer a dangerous attack. The Tax Collector teaches them **when to use their abilities**. His fight is attrition with answers: no single hit decides it, but every mechanic punishes ignoring it.

| Mechanic | Kind | What happens | Answers |
|---|---|---|---|
| **Itemised Bill** | special, 2.4 s wind-up, every 9 s | Six 0.5× hits, one per line item, each with its own floater: *Road tax*, *Equipment tax*, *Breathing tax*, *Administrative fee*, *Processing fee*, *Fee processing fee*. Each hit can crit and can be blocked or dodged on its own. The scroll unrolls through the wind-up. | stun; Evasion (each line dodged); barrier; block (each line halved) |
| **Audit** | special, 2 s wind-up, every 12 s | Removes every **temporary combat buff** you have (§8.5), then makes you *vulnerable* (+20% damage taken) for **4 s**. | stun; timing: use buffs just after it lands; the Ring of Absolute Exemption; the Tax Exempt run flag (§5) |
| **Debt Collectors** | once, at 50% HP, **can't be interrupted** (a phase transition) | Two Debt Collectors join: matching uniforms, completely miserable faces (humanoid, 110 HP, 7–10, every 2 s, 8% block). They leave when he falls. | area damage; or ignore them and burst him |
| **Writes Off Losses** | once, below 25% HP | A 3 s wind-up, then he heals 15%. Interrupted, it's **used up**: a saved stun is rewarded. | stun; burst him from 25% to 0 inside the wind-up |

**Casting order** (§8.4): the Debt Collectors (a phase transition) come first, then Writes Off Losses, then Itemised Bill and Audit in turn, with at least 3 s between any two specials so Audit and the Bill can't land back to back.

**Intro card:** "He doesn't fight. He invoices." Tip: "Save something for when he's almost dead."

### Room-4 cameo: the Junior Tax Assessor

A nervous trainee on his first field day, sent ahead to "do a preliminary assessment". He uses the Cutpurse's stats without the dodge, plus **Preliminary Audit** (the buff removal, no vulnerable). He teaches the boss's main idea at a level where it's cheap to learn.

## 3. The combat design rule

Applies to every dungeon from here on, and the Mine gets checked against it in the balance pass:
1. **Every major boss mechanic has at least two viable answers** available across the classes, and the answer table lists them (as in §2).
2. **Every class has a viable route** through every encounter, on auto, at the recommended level (§7).
3. **Phase transitions can't be interrupted.** Summons and enrages happen; the answer is what you do next.
4. **An interrupted heal is used up.** Stunning it was a decision and it should pay.
5. **A stun is one answer, never the only one.** Shield Bash mustn't make the Warrior the dungeon class.

What answers exist today, and what's missing:

| Enemy mechanic | Answers in the game now | Missing, to add when a dungeon needs it |
|---|---|---|
| Charged attack | stun, dodge (Evasion), barrier, block | — |
| Healing | stun, burst | healing reduction (Crypt) |
| Summoning | area damage, kill the summoner | — |
| Damage reflection | damage over time, armour, lifesteal | — |
| Buff removal | timing, the Exempt ring, run flags | — |
| Enrage | burst, defensive abilities | — |
| Bleeding and poison | sustain, burst | cleanse, resistance (Marshes) |
| Armour | crits, damage over time | armour penetration, magic damage (Keep) |

## 4. Rooms

The same ten-room rhythm. Lists mean one is picked per run.

| Room | Level | Kind | Room |
|---|---|---|---|
| 1 | 11 | normal | **Into the Woods**: 2 Darkwood Wolves. "Two wolves, one path, and you." |
| 2 | 12 | normal | **The Toll Road**: Cutpurse + Crossbowman / **Truffle Season**: Wild Boar ("Somebody else found the truffles first.") |
| 3 | 13 | elite | **The Pack**: The Alpha + Darkwood Wolf |
| 4 | 13 | random | **Boar Crossing**: 2 Wild Boars / **Roadside Robbery**: 2 Cutpurses + Crossbowman / **Something in the Bushes**: Wild Boar + Darkwood Wolf / **Hunting Party**: 2 Crossbowmen + Darkwood Wolf / **A Preliminary Assessment**: Junior Tax Assessor + Cutpurse |
| 5 | 14 | mini-boss | **The Wallow**: Old Tusk |
| 6 | 15 | normal | **The Lookout Tree**: 2 Crossbowmen / **The Den**: 3 Darkwood Wolves |
| 7 | 16 | elite | **Bandit Checkpoint**: Bandit Lieutenant + Crossbowman |
| 8 | 16 | event | one of six (§5) |
| 9 | 17 | elite | **Muddy Hollow**: The Razorback + Darkwood Wolf |
| 10 | 18 | boss | **The Counting House**: The Tax Collector (+ Debt Collectors) |

There's no intro run: a hero's first-ever run is always the Mine.

## 5. Events (room 8)

Same system as the Mine's: choices, stat checks with odds shown, gold prices, a safe way on, and three kinds of ending. **Every check has an explicit failure** (the validator, §8.9, refuses one without).

1. **The Toll Bridge.** A bandit with a cashbox and a sign: TOLL. There's no bridge.
   - *Pay the toll* (price 0.4): peace 1.0.
   - *Point out there's no bridge* (INT, normal): he concedes and refunds someone else's toll (finds gold 0.3, peace 1.0). Failure: he gets defensive (fight).
   - *Wade across* (VIT, easy): **Bracing Swim** (+2 VIT, +30 HP), peace 0.8. Failure: you come out the same side, wet (peace 0.6).
   - *Draw your weapon*: fight (Cutpurse + Crossbowman).
2. **Definitely Not a Witch's Cottage.** Gingerbread walls, a sign reading DEFINITELY NOT A WITCH, a kind old lady with soup.
   - *Eat the soup* (VIT, hard): **Hearty** (+3 VIT, +40 HP), peace 0.7. Failure: "You feel gingerbread-adjacent." (peace 0.5).
   - *Break off a bit of wall* (LUK, normal): finds gear 0.5, peace 0.8. Failure: her "pets" come round (fight: 2 Darkwood Wolves).
   - *Thank her and leave*: peace 1.0.
3. **The Fairy Ring.** Mushrooms in a perfect circle, and tiny voices that sound like they're judging you.
   - *Step in and dance* (DEX, normal): **Fae-Footed** (+3 DEX, +5% dodge), peace 0.6. Failure: you tread on a mushroom and the ring is offended (peace 0.5, no blessing).
   - *Eat one mushroom* (VIT, hard): **Enlightened** (+4 INT, +5% crit), peace 0.6. Failure: "The trees are talking. They're boring." (peace 0.4).
   - *Leave a coin* (price 0.2): **Fair Folk's Favour** (+4 LUK), peace 0.8.
   - *Walk round it*: peace 1.0.
4. **The Bandit Camp, After Dark.** Snoring bandits and a pile of very clearly stolen goods.
   - *Sneak in and help yourself* (DEX, hard): finds gear 0.8 and gold 0.5, peace 1.2. Failure: they wake up angry (fight, +1 level).
   - *Join them for supper* (LUK, normal): **Well Fed** (+20 HP, +2 damage), peace 1.0. Failure: the stew was mostly boot (peace 0.6).
   - *Leave quietly*: peace 0.7.
   - *Wake them up* (weapon): fight, off guard (−1 level).
5. **Honest Gerald's Forest Outlet.** Gerald from the Mine, now selling "gently pre-owned" wolf pelts from a handcart.
   - *Buy the mystery sack* (price 0.6): finds gear 0.6, peace 1.0.
   - *Haggle* (INT, normal): the same sack at price 0.3. Failure: he's deeply hurt, and the price is now 0.8 (back to the choices).
   - *Mention the Tax Collector is nearby*: Gerald leaves very fast and forgets his cashbox (finds gold 0.6, peace 0.8).
   - *Browse and leave*: peace 1.0.
6. **The Lost Tax Inspector.** A junior inspector, a clipboard and a compass he holds upside down. He'd like to audit you, but first he'd like directions.
   - *Help him find the way* (INT, normal): he stamps your papers EXEMPT. **Tax Exempt** (+4 LUK, +5% crit) and the run flag `taxExempt`, peace 1.2. Failure: you're both lost now (peace 0.6).
   - *Slip him something* (price 0.3): peace 1.0.
   - *Send him towards the wolves* (LUK, normal): finds gold 0.4, peace 1.0. Failure: he comes back with "consultants" (fight: Junior Tax Assessor + 2 Cutpurses).
   - *Draw your weapon*: the same fight.

### Event consequences: `taxExempt`

With the flag, the Tax Collector opens the boss fight with:
> "Your paperwork appears to be… in order?"
> "Disgusting."

and **his first Audit fails** (the floater reads EXEMPT, nothing is removed, no vulnerable). The overview's boss card shows "Your papers are in order" for the rest of the run.

This is built generally (§8.7): an event outcome sets a flag from the dungeon's config, and an enemy lists what a flag changes. One or two such links per dungeon. The Mine gets one in the same pass: helping the intern in Workers' Compensation means **one fewer Royal Guard** answers Grubbert's call.

### Honest Gerald, recurring

Gerald appears in every dungeon's event list, with worse stock and a more elaborate story for how he got there. The full line-up is in `dungeon-spec.md` §2.

## 6. Loot: the Forest's collection

Thirty items, **levels 11–19**, so every level of the bracket has something new: commons 11–12, uncommons 12–15 with a weapon per class, rares 15–19, the Tax Collector's 17–19. Stat numbers come from the stat budget for the level and rarity at build time; the tables give each item's lean.

**Commons (4)**

| Item | Slot | Class | Level | Lean | Source | Flavour |
|---|---|---|---|---|---|---|
| Bandit's Bandana | head | all | 11 | DEX, dodge | Cutpurse | Hides your face. Not your accent. |
| Moth-Eaten Wolf Pelt | chest | all | 11 | HP, armour | Wolf | The moths got there first. Then the wolf. Then you. |
| Muddy Hunting Boots | feet | all | 11 | armour, dodge | Crossbowman | Half of the forest floor comes with them. |
| Forager's Hatchet | main hand | Warrior | 12 | weapon | Wild Boar | For kindling. And disagreements. |

**Uncommons (10)**

| Item | Slot | Class | Level | Lean | Source | Flavour |
|---|---|---|---|---|---|---|
| Boar-Tusk Buckler | off hand | Warrior | 13 | block, armour | Wild Boar | The boar wants it back. |
| Cutpurse's Gloves | hands | all | 12 | DEX, crit | Cutpurse | Several of the fingers are someone else's. |
| Spare Dagger (Not Yours) | off hand | Rogue | 12 | crit, attack speed | Cutpurse | Found in your boot. You don't own that boot. |
| Ring of Questionable Ownership | ring | all | 13 | crit, gold | Bandit Camp | It was like this when I found it. |
| Leather Brigandine | chest | all | 14 | armour, HP | Bandit Lieutenant | Rivets, leather, and somebody's initials. |
| Mushroom Cap Hood | head | all | 14 | INT, HP | Fairy Ring | Smells earthy. Hums at night. |
| Woodcutter's Axe | main hand | Warrior | 14 | weapon, STR | Something in the Bushes | Cuts trees. Mostly trees. |
| Bandit's Shiv | main hand | Rogue | 13 | weapon, crit | Cutpurse | Sharpened on a tax receipt. |
| Staff of Overgrowth | main hand | Wizard | 14 | weapon, INT | Witch's Cottage | It keeps growing leaves. Nobody asked. |
| Crossbow of Making a Point | main hand | Ranger | 14 | weapon, DEX | Crossbowman | It makes it very quickly. |

**Rares (11)**

| Item | Slot | Class | Level | Lean and effect | Source | Flavour |
|---|---|---|---|---|---|---|
| Alpha's Fang Necklace | amulet | all | 15 | crit; **Top Dog**: +6% damage | The Alpha | Still slightly growly. |
| Old Tusk's Tusk | main hand | Warrior | 15 | weapon; **Grudge Match**: Heavy Swing hits 30% harder | Old Tusk | The other half. He wants this one too. |
| Razorback Greaves | feet | all | 16 | armour, HP | The Razorback | Bristly on the inside, sadly. |
| Staff of Eminent Domain | main hand | Wizard | 16 | weapon; **Compulsory Purchase**: Fireball hits 30% harder | Junior Tax Assessor | Everything it points at now belongs to the Crown. |
| Poacher's Longbow | main hand | Ranger | 16 | weapon; **Clean Shot**: Piercing Shot hits 30% harder | The Lookout Tree | Licensed. Probably. |
| Dagger of Plausible Deniability | main hand | Rogue | 16 | weapon; **Wasn't Me**: Dirty Trick hits 40% harder | Bandit Lieutenant | Whose dagger? |
| Druid's Moss Robe | chest | all | 17 | INT, HP | Fairy Ring | Waterproof, if you're a frog. |
| Tome of Forest Law | off hand | Wizard | 17 | INT; **By the Book**: Frost Nova freezes 0.5 s longer | Lost Tax Inspector | Every page just says "no". |
| Quiver of Borrowed Arrows | off hand (back) | Ranger | 17 | attack speed, DEX | Bandit Camp | Each arrow is signed by someone else. |
| Gauntlets of Firm Repossession | hands | all | 18 | STR, armour | Debt Collectors | They come for what's owed. |
| Helm of the Unpaid Hedge Knight | head | all | 19 | armour, HP, VIT | Muddy Hollow | He'll be back for it once he's paid. |

**The Tax Collector's (4 + his legendary)**

| Item | Rarity | Slot | Level | Effect | Flavour |
|---|---|---|---|---|---|
| Ink-Stained Gloves | rare | hands | 17 | **Paper Cuts**: +8% gold | Every finger has signed something regrettable. |
| Pendant of Compound Interest | epic | amulet | 18 | **It Adds Up**: +10% XP | It grows slowly. Then all at once. |
| The Collector's Feathered Hat | epic | head | 18 | **Paperwork, Faster**: abilities recharge 8% faster | The feather is from a very expensive bird. |
| Coat of Many Pockets | epic | chest | 19 | HP, armour; **Deep Pockets**: start every fight with a barrier of 10% max HP | Most of the pockets are full of other people's money. |
| The Ring of Absolute Exemption | legendary | ring | 19 | **Exempt**: the first harmful status in each fight doesn't apply | Whoever wears it pays nothing. Ever. |

The Coat and the Ring need two new item effects (§8.8). Every legendary from here on gets a recognisable mechanic, not just bigger numbers.

**Per class**, computed from the catalog (the validator keeps the book's counts honest): 17 items for everyone plus Warrior 4, Rogue 3, Wizard 3, Ranger 3. That's **Warrior 21, Rogue 20, Wizard 20, Ranger 20**, and every class has an uncommon and a rare weapon.

**Art.** 22 of the 30 show on the hero and need worn art; the other 8 (gloves, rings, amulets) need only icons.

### Drop sources are real

The Mine rolls loot by room kind, and the book's sources are only flavour. From the Forest on, and retrofitted to the Mine, the **source is the rule**:
- An item drops from rooms where its source is: an enemy in the room's roster (summons included, whether or not they died first), the event that lists it, or a named room.
- A room's loot table is the room kind's chances, rolled over the items its sources give. Rooms with no source-tagged item for a kind fall back to the dungeon's general pool for that rarity, so no room is left empty.
- The boss's items drop from the boss room and the daily chest only.
- The book shows each item's sources; if it says the Druid's Moss Robe comes from the Fairy Ring, you can farm the Fairy Ring for it.

So the Gauntlets of Firm Repossession can't be missed by killing the Tax Collector before his Debt Collectors: the Collectors are in the boss room's roster.

### Legendaries and bad luck

Each dungeon has one legendary from its boss, at 2% per boss kill. Without help, 35 kills is a coin flip, and 1 in 20 players would still be without it after 150. With **bad-luck protection**, per hero and per dungeon:
- 2% per kill for the first 40 kills without it;
- after that, +0.25 percentage points per further kill (12% at kill 80);
- guaranteed by kill 100;
- the counter resets when it drops.

It's stored on the hero (`Character.legendaryPity`, by dungeon) and applies to the Mine's crown from the same release.

### Caps on economy bonuses

Gold and XP bonuses never stop being useful, so level 18 economy gear could be worn at level 50. Global caps on the sum of all such bonuses from gear (blessings and events excluded):

| Bonus | Cap |
|---|---|
| Gold | +50% |
| XP | +30% |
| Cooldown reduction | 25% |

The stat sheet shows the capped total and greys out what's over. The caps apply to the Mine's gear too: Grubbert's crown already gives +15% gold.

## 7. Rewards and difficulty

**Rewards** use the same formulas at levels 11–18 (`dungeon-spec.md` §4). No new rules.

**Clear-chance targets** (a whole run, random rooms, the free retry):

| Hero level | Average over classes | Spread between classes |
|---|---|---|
| 14 (four below) | 10–25% | ≤ 25 points |
| 16 (two below) | 40–60% | ≤ 20 points |
| 18 (recommended) | 85–95% | ≤ 10 points |
| 20+ | 98%+ | |

These replace the Mine's looser targets. **The Mine fails them today**: at its recommended level 8 the spread is 84–100%, and at level 6 it's 3–100%. It's rebalanced in the same pass (§9).

**Profiles simulated.** Every target is checked across gear and play:
- gear: poorly equipped, average (the best common and uncommon for the level), optimised, the previous dungeon's best-in-slot, and with Smithy upgrades once the Smithy exists;
- play: **auto** (today's rules) and **smart** (holds buffs for after Audit, saves a stun for heals, focuses the summoner). Targets are met on auto at the recommended level; smart play should beat them by a clear margin, not by a mile.

**How each class gets through:**
- **Warrior**: Shield Bash for the charges, armour for the wolves, block for the Bill. The Razorback's reflect is his problem.
- **Rogue**: Evasion dodges the Bill line by line and the charges whole. Audit strips Evasion, so timing matters.
- **Wizard**: Frost Nova on packs and summons, Arcane Barrier for the Bill. Audit strips the barrier.
- **Ranger**: the chicken soaks pups and Debt Collectors, and burst kills the Crossbowmen first.

## 8. What the Forest needs built

The engine work, in order. Each item stays general, so the next eight dungeons use it as data. Afterwards there's no dungeon-specific code in the combat engine.

1. **Per-dungeon fight scenes.** Every dungeon fight draws `mine.webp` and says "Entering the mine…" (`CombatPlayground.tsx`). The fix is a scene and a loading line per dungeon in its data, with lanterns as a scene option (`CaveBackground`). The forest gets fireflies.
2. **Loot by source, per dungeon.** The Mine's named pools in `rewards.ts` become per-dungeon item lists with sources (§6), and rooms roll from their sources.
3. **Rig families behind one animation interface.** The combat view asks a rig for an animation and never knows how it's built:
   ```ts
   type EnemyAnimation = 'idle' | 'move' | 'attack' | 'windup' | 'special' | 'hit' | 'stunned' | 'death' | 'victory';
   ```
   Every rig has **attachment points**: head accessory, armour, back, special prop, eyes and face variant, status anchor, elite decoration. A wolf, an armoured wolf, an undead wolf and a frost wolf then share one skeleton. Grubbert's crown toss and tantrum pose move to his rig's data (a phase prop and a pose per special).
   - **Quadruped** (new): body, head, jaw, tail, four legs. Prototyped with plain shapes and tested in a fight before any art is ordered.
   - **Humanoid enemies on the hero body**: bandits, the Assessor, Debt Collectors and the Tax Collector, built with `dress()`, outfits and the hero's face options.
   - The Tax Collector's props: the unrolling scroll, a magnifying glass (Audit), a whistle (Debt Collectors), an eraser (Writes Off Losses).
4. **Casting priority.** Enemy specials resolve in order: phase transitions, then health-triggered specials, then the rotation, then basic attacks. Each enemy has a minimum gap between specials (`specialGapMs`, default 3 s).
5. **Buff removal (`dispel`).** A special can remove the target's **temporary combat buffs**: statuses its abilities or items applied during the fight (barrier, evasive, empowered, hasted, fortified, focused, lifesteal). It keeps gear bonuses, passives, statuses from passives (`onStart`, `onLowHp`), and dungeon blessings (those are attributes, not statuses). Floater "Audited!", a log line, tests in `bosses.test.ts`.
6. **Special flags:** `uninterruptible` (phase transitions) and `consumedOnInterrupt` (heals); `hitLabels` for named floaters per hit (the Bill).
7. **Run flags.** An event outcome can set a flag named in the dungeon's config; it's saved on the run. An enemy can list flag effects in data, starting with: skip its first cast of a special (with a line to say), remove one summon, or a status at the start of the fight. The overview shows active flags.
8. **Two new item effects:** start every fight with a barrier (a share of max HP), and ignore the first harmful status. Item effects so far are percentages and ability tweaks.
9. **Content validation**, run as tests for every dungeon:
   - all item, enemy, room and event ids are unique;
   - every collectible has a reachable source, and the book's per-class counts match the catalog;
   - every enemy has a rig, a portrait and an intro; every special has an animation and an icon;
   - every drawn-slot item has worn art, and every item an icon (`items.test.ts` already covers worn art);
   - every event has a safe way on, and every check has an explicit failure (today a missing failure silently reuses the success);
   - every class has a weapon at uncommon and rare in each dungeon;
   - every asset reference exists;
   - every boss mechanic has a test, and every listed answer has a test showing it works;
   - nothing in `packages/combat` names a dungeon, enemy or rig.
10. **The data**: enemies, intros, portraits, rooms, events, items, sources, the art registry.

The Mine's fights must look and play the same afterwards, apart from the deliberate changes: the intern flag, the drop sources, the caps, the crown's protection and its rebalance.

## 9. Simulations

Extend the simulators to the Forest and to the gear and play profiles in §7, then tune:
- the Tax Collector's mechanics first, his HP and damage last. If one mechanic decides most losses, it's too strong;
- class spreads before averages: fix the outlier class's route, not the boss's numbers;
- XP pacing from level 10 to 20, Tavern plus runs, staying about where the Mine is per level;
- `progression.test.ts` gets Forest bands at levels 14, 16 and 18, with the spread limits, and the Mine's bands tighten to match.

Run the full 1–N simulation after every new dungeon, so stat budgets and class progression problems show up at dungeon three, not ten.

## 10. Art (summary; the full brief is `docs/darkwood-art-prompt.md`)

| Piece | Count | Notes |
|---|---|---|
| Fight background | 1 | Forest clearing, 1650×1100, the same framing as `mine.webp`; fireflies as a scene layer |
| Quadruped parts | 2 bases | wolf and boar, once the prototype settles the joints |
| Elite and mini-boss looks | 3 | The Alpha (scar, bigger ruff), the Razorback (armoured bristles), Old Tusk (grey, one broken tusk), as attachments |
| Humanoid outfits | 6 | Cutpurse, Crossbowman, Lieutenant (feathered cap), Junior Tax Assessor, Debt Collector (matching uniform, miserable face), the Tax Collector (to match the header art) |
| Boss props | 4 | unrolling scroll, magnifying glass, whistle, eraser |
| Portraits | 8 | Wolf, Boar, Cutpurse, Crossbowman, Assessor, Debt Collector, Old Tusk, the Tax Collector |
| Special icons | 10 | Charge, Pocket Flurry, Pinning Bolt, Howl, Unstoppable Charge, Mud Wallow, Itemised Bill, Audit, Debt Collectors, Writes Off Losses |
| Event pictures | 6 | one per event, 512×512 |
| Item icons | 30 | 192×192 |
| Worn art | 22 | as for the Mine's gear (`dungeon-art-prompt.md`, "Worn art") |

## 11. Build notes (2026-12-14)

**Built:** every enemy, elite, Old Tusk and the Tax Collector; the ten rooms and six events; the `tax_exempt` flag; the thirty items with their sources and the legendary; the bandits, the Assessor, the Debt Collectors and the Tax Collector as humanoids on the hero body (`apps/mobile/src/combat/humanoidLooks.ts`), dressed from the existing wardrobe; the wolves and boars on the plain-shape quadruped rig. Stand-ins until the art in §10 lands: the Tavern's woods as the fight scene, borrowed worn art (`WORN_STAND_INS`), and enemy faces drawn from their puppets in place of portraits.

**A room with no source for a kind** rolls the general pool for commons and uncommons. Rare rolls are strict (`LootRoll.strict`): rares drop only at their sources, as the book says.

**Tuning from the simulations** (mechanics first, numbers last, §9):
- The Debt Collectors decided almost every loss (without them, every class won every time). Now 60 HP, 4–6 every 2.4 s, from 110 HP, 7–10 every 2 s.
- Writes Off Losses was the Rogue's wall (no stun or burst at these levels): a 3.5 s wind-up healing 10%, from 3 s and 15%.
- The Razorback's reflect was the Rogue's other wall (its damage-over-time abilities unlock at level 50): 8%, from 12%.
- The Tax Collector last: 850 HP, 13–17.

**How it's measured** (`packages/game-data/src/balance.ts`). §7's targets describe players as a group, so they're checked on a population, not on one hero: each class in three gear profiles on auto, weighted poor 1, average 2, optimised 1.
- *poor*: commons and uncommons from three levels ago;
- *average*: the best commons and uncommons for the level;
- *optimised*: the best non-legendary gear for the level, other dungeons' boss gear included;
- *previous* (simulated, not in the mix): only what earlier dungeons gave.

Each profile wears, slot by slot, the strongest item it allows (damage per second times effective health), not the highest-level one. Fairness between classes is measured in levels: the level at which each class reaches half and 90% clear chance, linear between measured levels, within 1.5 levels of the other classes. A spread in percentage points can't work when each class's curve rises within two levels: one level behind already shows as 50 points.

**The gear budget.** Profiles showed the Mine's rares outclassing the Forest's gear: a hero arriving in them cleared the Forest at level 12 90–100% of the time, and a rarity step was worth about six item levels. Armour and trinkets now follow `ITEM_BUDGET` (balance.ts), held by a test in `progression.test.ts`:
- an item's value is how much stronger it makes a hero of its own level holding an ordinary weapon (`itemValue`, by damage per second times effective health);
- its budget is the slot's share for an uncommon at level 6 (chest 22%, off-hand 18%, head 14%, hands and feet 13%, amulet 11%, ring 9%), times rarity (common 0.88, uncommon 1, rare 1.12, epic 1.25, legendary 1.4), growing 4% a level, and 0.8 of that when the item has a passive;
- every item is within 12% of its budget (all are within about 10%).

Growing with level is what lets new gear replace old: a rarity step is now worth about three levels. On a level-16 hero the Forest's uncommons beat the Mine's rares in every slot, and Mine-geared heroes clear the Forest at 12 8% of the time. All 67 armour pieces and trinkets were rescaled to the budget. Grubbert's Crown and the Mine's two epics lost the most, and the Forest's early gear gained. Weapons already followed a rule (damage in step with level) and are the reference, not budgeted.

**Foe strength.** A dungeon can scale its foes' health and damage (`foeStrength`) without moving the room levels players see. The Forest's foes deal 20% more damage. Damage rather than health, because longer fights favour crowd control and widened the gap between classes.

**Arcane Barrier.** With the budget and the Forest's foes in place, the Wizard reached half clear 2.5 levels before the other classes. Both hard fights, Old Tusk and the Tax Collector, hinged on the barrier: without it the Wizard won neither. It shielded 40% of max HP for 8 s every 12 s (about 9 s with Intelligence), about twice the healing of the Warrior's Second Wind. It now shields 35% every 13.5 s. A 15 s cooldown made the Forest fairest, but then the Mine's Wizard, who leans on the barrier more at low level, fell two levels behind; 13.5 s suits both.

**Clear chance now** (population, 20 runs per profile and level):

| Level | Warrior | Rogue | Wizard | Ranger | Average | Target |
|---|---|---|---|---|---|---|
| 14 | 5% | 18% | 3% | 25% | 13% | 10–25% |
| 16 | 53% | 61% | 35% | 73% | 55% | 40–60% |
| 18 | 93% | 81% | 100% | 96% | 93% | 85–95% |
| 20 | 100% | 100% | 100% | 100% | 100% | 98%+ |

| Level reached | Warrior | Rogue | Wizard | Ranger | Range |
|---|---|---|---|---|---|
| half clear | 15.9 | 15.5 | 16.5 | 15.1 | 1.4 |
| 90% clear | 17.9 | 18.9 | 17.7 | 17.5 | 1.5 |

**Met: every average, and every class within 1.5 levels of the others.** `progression.test.ts` holds both dungeons to their targets.

**The Mine's level-5 weapons.** The Mine cleared 84% at its recommended level 8 (target 90%), and the losses were almost all poorly geared heroes at Grubbert (Warrior 20%, Rogue 48%, Wizard 0%, Ranger 57%; average gear 95–100%). Weakening Grubbert or his guards moved level 6 with level 8, so it couldn't fix the curve. The cause was the weapon ladder: the Mine's weapons came at levels 1, 3, 6 and 8, and weapon damage grows with level, so a weapon three levels behind costs about 40% of the damage at level 8 but 13% at 18. One uncommon weapon per class at level 5 fills the gap: the Shovel of Reasonable Force, the Lockpick (Mostly a Knife), the Candle on a Stick and the Rat-Gut Shortbow, in the Mine's uncommon pool, on borrowed drawings until painted. The Mine now: 0% at 4, 48% at 6, 93% at 8, 100% at 10; half clear within 1.3 levels between classes, 90% within 1.4. The Warrior in poor gear is still the weakest at Grubbert (35%).

When planning a dungeon's collection, give each class a weapon at least every two or three levels, or poorly geared heroes fall off the curve at the boss.

**Findings from the profiles:**
- **Gear profile matters far more than class.** At a given level the spread between players is mostly gear, which is what makes the population curve gradual.
- **Smart play barely beats auto**, and the rule "save a stun for the heal" sometimes loses (the Warrior's Shield Bash misses other wind-ups while it waits). Auto already holds stuns for wind-ups and Evasion for incoming hits, so there's little left for a careful player to gain. §7 wants smart play to beat the targets "by a clear margin": that needs abilities whose timing matters more than auto can judge, not a weaker auto.

# The Forgotten Crypt: design spec

The third dungeon, for levels 21–30. The Forest proved a dungeon is config, enemies, art, loot and dialogue. The Crypt is the test from `dungeon-spec.md` §9: **flying enemies, undead, resurrection and healing reduction**. The Crypt brings real engine work (§8), but almost all of it is general: flying rigs, resurrection, split phases, healing reduction and damage modifiers will serve later dungeons as config. From dungeon five or six on, new engine work should shrink to little or nothing, or each dungeon becomes its own expansion.

Status: **approved for build, 2026-12-14**, with the revisions from the review below. Numbers are starting points for the simulations (§9), not final.

Everything in `dungeon-spec.md` §1 and §3–4 and the Forest's rules (`darkwood-spec.md` §3 and §6–8) applies unchanged:
- shared keys, one free retry, rewards room by room, the boss's daily chest;
- the ten-room rhythm and fixed room levels;
- the combat design rule: two answers per boss mechanic and a route for every class;
- real drop sources, a legendary with bad-luck protection, and the economy caps;
- the gear budget (`ITEM_BUDGET`), and the content validator.

Revisions from the review (2026-12-14):
- **Burning halves healing, everywhere**, with stacking rules and a 75% cap on all healing reduction (§2). The Forest is re-simulated in the same pass, because its two heals get weaker against fire.
- **Hallowed also stops a reassembly**, so the Warrior and the Rogue have an answer that isn't fire (§2). The Pouch of Grave Salt drops from the Crypt's most common enemy, so it can be found.
- **Skeletons and zombies use the hero body**, with painted skins. **Ghosts get the new flying rig.**
- **Sir Restin falls to pieces**, built in full: the countdown, the dialogue, and coming back without the pieces you destroyed (§2).
- **Resurrection has explicit states and rules** (§2), so bone piles can't be exploited.
- **The Clerical Error works once per dungeon run**, not once per fight, at 25% HP (§6).
- **Rare weapons get effects tied to the Crypt**, not another "+30% to one ability" (§6).
- **Thirty items**, the same density as the Forest.
- **Fight length is measured**, not just win rate (§9). Resurrection can be fair and still tedious.

---

## 1. The place

The Forgotten Crypt is under the old chapel past the Darkwood, where the King's road finally does die. Nobody here has been allowed to retire. Skeletons work past their pension age because the paperwork for dying was never filed. A necromancer runs an employment agency that places the deceased in "flexible roles". A ghost is still haunting a room because the lease says *until the end of the lease or the end of time, whichever is later*.

The joke is **death as an administrative inconvenience.** Nobody here is evil. They're all just still at work.

It's also the third dungeon in a row built on workplace and bureaucracy humour. It suits the Crypt, but from the Marshes on the comedy moves elsewhere (`dungeon-spec.md` §2), or the game becomes an RPG about middle management.

| | |
|---|---|
| Levels | 21–30; rooms 21, 22, 23, 23, 24, 25, 26, 26, 27, 28 |
| Recommended level | 28 (the boss's) |
| Combat lesson | target priority and **finishing enemies** |
| Main threats | resurrection, curses, regeneration |
| Equipment identity | sustain: lifesteal, regeneration and healing reduction, within the caps |
| Rig families | **flying** (new); humanoid with painted skeleton and zombie bodies |
| Boss | Sir Restin Pieces |
| Mood | cold violet (`dungeon-art-prompt.md`), candles, cobwebs, filing cabinets |

How it continues the first two dungeons:

| | Abandoned Mine | Darkwood Forest | Forgotten Crypt |
|---|---|---|---|
| Combat lesson | interrupt dangerous attacks | when to use abilities | target priority, finishing enemies |
| Main threat | burst damage | attrition | resurrection |
| New mechanics | wind-ups | buff removal, reflection, summons | healing reduction, resurrection, split phases |
| Equipment identity | foundational stats | economy and cooldowns | sustain |

## 2. Enemies

Four standard enemies, three elites, a mini-boss, the boss and his pieces, and a room-4 cameo. As in the Forest, stats are written at level 1 and grow with `ENEMY_SCALING` to the room's level.

### Undead rules

Three rules carry the whole dungeon, and each is taught by an ordinary enemy before the boss uses it.

**Reassemble** (skeletons). The first time a skeleton dies, it falls into a pile of bones and stands back up 4 s later at 40% HP. It **stays down** if:
- it was burning or Hallowed when it fell; or
- the pile takes 15% of its max HP during those 4 s.

Summons never reassemble.

**Curses** (casters). A curse is a harmful status on the hero, so "ignore the first harmful status" (the Forest's Ring of Absolute Exemption) blocks one. **A curse ends when its caster dies.** The Crypt's curse is **Cursed**: you heal 50% less.

**Undead healing** (zombies). Zombies regenerate. Regeneration and lifesteal are healing, so **burning** and **Hallowed** both cut them.

### Healing reduction

One rule for every source, in every dungeon:

| Source | Reduction |
|---|---|
| Burning | 50% |
| Hallowed (from gear) | 50% |
| Cursed (on the hero) | 50% |
| Future effects | set in their data |

- Reductions **multiply**: two 50% reductions leave 25% of the healing.
- All reductions together are **capped at 75%**, so anti-healing builds can't switch a boss's heal off.
- Applying the same status again **refreshes its duration**. It never stacks its strength.

### Resurrection states and rules

A fighter today is alive or dead. The Crypt needs states in between, modelled explicitly in the engine:

```ts
type CombatantState = 'alive' | 'downed' | 'reassembling' | 'split' | 'dead';
```

- **downed**: a bone pile, for its 4 s (or Sir Restin's 3 s);
- **reassembling**: the last moment before it stands, which can still be broken;
- **split**: Sir Restin while his pieces fight (§2, the boss);
- **dead**: gone for good.

| Situation | Rule |
|---|---|
| All remaining enemies are bone piles | The fight continues. |
| Auto-play has no living target | It attacks the nearest pile. |
| An enemy dies while burning or Hallowed | It stays down. |
| Burning is applied after it collapses | The burn's damage counts towards breaking the pile. |
| Damage over time already on it | Keeps ticking on the pile. |
| An enemy gets back up | Its temporary statuses are cleared. |
| An enemy gets back up several times | Its XP and loot are given once. |
| A summon dies | No XP or loot, unless its data says so. |
| The boss splits | The boss can't be targeted until he's back. |
| The boss dies during the split | The phase transition resolves first. |
| The player pauses or disconnects | The fight state is kept, as with any battle today. |

A bone pile:
- can't dodge, block or regenerate;
- doesn't trigger its defensive passives;
- doesn't trigger on-kill effects again: an enemy counts as killed once, when it's gone for good.

That closes the obvious exploit: letting an enemy get back up to farm on-kill heals or cooldown resets from future gear.

**Readability.** On a small portrait screen, players must see what's happening without opening a description:
- a scattered bone pile;
- a purple circular countdown;
- a small bar for how much damage the pile can still take;
- magical particles pulling the bones together;
- a distinct sound when a pile breaks for good.

### Damage modifiers

Ghosts take half damage from basic attacks. Rather than a one-off rule, enemies get a general modifier in their data, which the Keep's armoured enemies and later magical creatures can reuse:

```ts
damageTaken: { basicAttack: 0.5, ability: 1, damageOverTime: 1, summon: 1 }
```

### Standard enemies

| Enemy | Rig | Base stats | What it does | Answers | First-meeting tip |
|---|---|---|---|---|---|
| **Skeleton Pensioner** | humanoid, skeleton | 150 HP, 6–9, every 1.8 s, 10% block | **Reassemble**. Six hundred years of service, and a carriage clock he'll never get. | fire, Hallowed, area damage, fast hits on the pile | "It gets back up. Finish the job." |
| **Skeleton Archer** | humanoid, skeleton | 90 HP, 8–11, every 2.4 s, ranged | **Reassemble.** **Bone Arrow**: a 2 s wind-up, then a 1.6× arrow that makes you *bleed* for 4 s. On a zero-hours contract. | kill first, stun, dodge | "Kill the archer first. Then kill it again." |
| **Shambling Zombie** | humanoid, zombie | 280 HP, 9–13, every 2.8 s | **Regenerates** 1.5% of max HP a second. **Grab**: a 2.4 s wind-up, then a 1.8× hit that stuns you for 1 s. A temp from the agency. | burst, fire, Hallowed; stun, dodge, block for the Grab | "Hit it hard, or it heals. Fire helps." |
| **Haunting Ghost** | **flying** | 100 HP, 6–9, every 1.6 s | **Incorporeal**: `damageTaken.basicAttack` 0.5. **Chilling Wail**: a 1.8 s wind-up, then 0.8× damage and *chill* for 4 s. | abilities, damage over time, the chicken; stun the Wail | "Your sword goes through it. Your spells don't." |

### Elites

Re-dressed standards, with the usual elite scaling (×1.35 HP, ×1.15 damage) and one twist each:

| Elite | Base | Twist | Answers |
|---|---|---|---|
| **The Long-Service Skeleton** | Skeleton Pensioner | **Reassembles twice**, and each time he gets up he's *empowered* +10% for the rest of the fight ("Another year of service!"). | fire or Hallowed; break the pile; area damage |
| **The Wailing Tenant** | Haunting Ghost | Her Wail also **Curses** you for 6 s. She's been haunting the same room since the lease began. | stun the Wail; kill her first (the curse ends with her); abilities |
| **The Ravenous Temp** | Shambling Zombie | **Feeding**: heals for 40% of the damage he deals. | block and dodge (no damage, no healing); fire or Hallowed; burst |

### Room-4 cameo: the Necromancer's Recruiter

A cheerful man in black robes with a clipboard, placing the deceased in rewarding roles. Humanoid, the Pensioner's stats without the block, and no Reassemble. He teaches the boss's two ideas at a level where they're cheap to learn:
- **Curse of Unrest**: a 2 s wind-up, then *Cursed* for 5 s.
- **Rehire**: once, a 2.5 s wind-up, then a fallen ally stands back up at 50% HP. He can be interrupted, and the cast is then used up. A rehired enemy gives no second reward.

### Mini-boss (room 5): Mort, the Night Gravedigger

A zombie gravedigger, size 1.3, who has buried everyone in the Crypt at least twice. Shambling Zombie ×2 HP and ×1.25 damage, stun resistance 0.3, and no Grab.

| Mechanic | What happens | Answers |
|---|---|---|
| **Shovel to the Face** | every 10 s: a 3 s wind-up, then a 2.6× hit that stuns you for 1.5 s | stun, dodge, barrier, block |
| **Fresh Recruits** | once, at 50% HP, **can't be interrupted**: he digs up two Skeleton Pensioners (without Reassemble). They leave when he falls. | area damage; or ignore them and burst him |
| **Overtime** | while any recruit stands, he regenerates 1% of max HP a second | kill the recruits; fire or Hallowed cut it; burst |

**Intro card:** "He'll dig you a hole. He's very good at it." Tip: "Deal with the recruits, or he keeps healing."

### The boss: Sir Restin Pieces

A skeleton knight in mismatched armour who died in a joust in 1347 and was never formally notified. He guards the family vault out of a sense of duty, and because nobody ever told him to stop. Humanoid on the skeleton body, size 1.5, about 950 HP at level-1 scaling (tuned with all four mechanics, §9), stun resistance 0.5.

Grubbert teaches you to answer a dangerous attack. The Tax Collector teaches you *when* to use your abilities. Sir Restin teaches you to **finish what you start**: nothing in his fight is over the first time it falls.

**Intro card:** "Six hundred years dead. Still on duty." Tip: "He gets back up. Save something for that."

**Phase 1 (100–50% HP).** He fights with his lance and his curse.
> "None shall pass. I have very clear instructions."
> "Admittedly, they're six hundred years old."

| Mechanic | Kind | What happens | Answers |
|---|---|---|---|
| **Ceremonial Joust** | special, 2.6 s wind-up, every 10 s | He lowers his lance and charges: a 2.4× hit that stuns you for 1 s. | stun; Evasion; barrier; block |
| **Grave Oath** | special, 2 s wind-up, every 14 s | *Cursed* for 8 s: you heal 50% less, including lifesteal and regeneration. | stun the wind-up; heal before it lands; Arcane Barrier (a shield, not healing); ignore the first harmful status; the Veil of the Wailing Tenant |

**Phase 2: Falls to Pieces** (once, at 50% HP, **can't be interrupted**). His armour rattles and his limbs come off. A 10-second countdown appears over the fight.
> "Oh, for the love of—"
> "Has anyone seen my legs?"

| Piece | Behaviour |
|---|---|
| 💀 **Skull** | flying; floats around and bites; basic attacks deal it half damage |
| 🗡️ **Sword Arm** | fast, weak hits; fragile |
| 🛡️ **Shield** | defensive; blocks 30% of hits |

Answers: area damage, the chicken, or focusing one piece at a time. Or survive the 10 s and let him come back with more health.

**Phase 3: Reassembly.** After 10 s, or as soon as all three pieces are destroyed, he pulls himself together:

| Pieces destroyed | He comes back at |
|---|---|
| 0 | 50% |
| 1 | 40% |
| 2 | 30% |
| 3 | 20% |

**He comes back without what you destroyed:**
- no Shield, if you broke it;
- an empty sleeve, if you broke the Sword Arm;
- headless, if you broke the Skull.

The missing parts are cosmetic at first, to keep the balance simple. The modular rig already draws each part on its own, so this is data, not new rendering.

**Phase 4: Not Dead Yet.** The first time he reaches 0 HP, he collapses into a pile and has 3 s to get back up at 25% HP.
> "I haven't finished my shift."

Reassemble's rules apply: he stays down if he was burning or Hallowed when he fell, or if the pile takes 10% of his max HP. Answers: fire, Hallowed, burst on the pile, or the `blessedGrave` run flag (§5).

**Casting order** (`darkwood-spec.md` §8.4): Falls to Pieces first, then Not Dead Yet, then Grave Oath and the Joust in turn, at least 3 s apart.

## 3. The combat design rule, for the Crypt

The answers the Crypt adds to `darkwood-spec.md` §3's table:

| Enemy mechanic | Answers in the game after the Crypt | Still missing |
|---|---|---|
| Resurrection | fire, Hallowed, burst on the pile, area damage, run flag | — |
| Healing and regeneration | stun, burst, burning, Hallowed | — |
| Curses (healing reduction on you) | stun the caster, kill the caster, heal before it, shields, ignore the first harmful status, curse-shortening gear | cleanse (Marshes) |
| Incorporeal (half damage from basic attacks) | abilities, damage over time, summons | — |

### Fire is strong here, on purpose but within limits

Burning answers almost every Crypt mechanic: it keeps skeletons and the boss down, cuts zombie healing, and isn't hurt by Incorporeal. That's intuitive, and it gives the Wizard and the Ranger a clear identity in the Crypt. It's kept in check three ways:
- **Hallowed** does everything burning does against healing and resurrection, from gear any class can wear. The Pouch of Grave Salt drops from the Skeleton Pensioner, who is in four of the ten rooms.
- **The 75% cap** on healing reduction.
- **Fight-length and class-spread measurements** in §9: if fire classes reach the targets more than 1.5 levels ahead of the others, fire's share of the answers is too big.

### How each class gets through

- **Warrior**: Cleave breaks bone piles and the boss's pieces, Shield Bash and Unreasonable Shove interrupt Grave Oath and the Grab. He's the class a curse hurts most, because Second Wind is his defence, so timing it before the Oath is his lesson. Lifesteal gear and Grave Salt suit him.
- **Rogue**: Twin Strike and Shiv Flurry hit a pile several times inside its 4 s, and Hidden Blade (level 20) bursts Sir Restin through Not Dead Yet. Evasion takes the Joust and the Grab whole. No heals, so curses barely touch him, but Incorporeal ghosts do: his damage is mostly basic attacks. Grave Salt is his counter to reassembly.
- **Wizard**: burns keep skeletons down and halve every undead heal. Frost Nova and Small Meteor (level 20) clear the boss's pieces. Arcane Barrier isn't healing, so the curse doesn't touch it.
- **Ranger**: Fire Arrow keeps skeletons down. Second Chicken (level 20) holds the Sword Arm and the recruits. Arrow Volley reaches the piles, and Pinning Shot interrupts the Oath.

## 4. Rooms

The same ten-room rhythm. A list means one room is picked per run.

| Room | Level | Kind | Room |
|---|---|---|---|
| 1 | 21 | normal | **Staff Entrance**: 2 Skeleton Pensioners. "They clocked in six hundred years ago." |
| 2 | 22 | normal | **The Archive**: Skeleton Archer + Skeleton Pensioner ("Filed under 'Do Not Disturb'.") / **A Fresh Plot**: Shambling Zombie ("The soil is moving. That's never good.") |
| 3 | 23 | elite | **The Long-Service Award**: The Long-Service Skeleton + Skeleton Archer |
| 4 | 23 | random | **The Night Shift**: 2 Shambling Zombies / **The Draughty Corridor**: 2 Haunting Ghosts / **Bone Idle**: 3 Skeleton Pensioners / **The Recruitment Drive**: Necromancer's Recruiter + Skeleton Pensioner / **Mixed Remains**: Haunting Ghost + Shambling Zombie |
| 5 | 24 | mini-boss | **The Grave Site**: Mort, the Night Gravedigger |
| 6 | 25 | normal | **The Firing Line**: 2 Skeleton Archers / **The Waiting Room**: 2 Haunting Ghosts + Skeleton Pensioner |
| 7 | 26 | elite | **The Rent Is Due**: The Wailing Tenant + Haunting Ghost |
| 8 | 26 | event | one of six (§5) |
| 9 | 27 | elite | **The Staff Buffet**: The Ravenous Temp + Shambling Zombie |
| 10 | 28 | boss | **The Family Vault**: Sir Restin Pieces (and, for a while, his pieces) |

## 5. Events (room 8)

The same system as the Mine and the Forest:
- choices, with stat checks that show their odds, and gold prices;
- a safe way on, and three kinds of ending;
- every check has an explicit failure.

1. **The Unblessed Grave.** A grave with a fresh sign: SIR R. PIECES. DO NOT RESURRECT (AGAIN).
   - *Bless the grave* (INT, normal): the run flag `blessedGrave`, peace 1.0. Failure: "You bless the wrong grave. Someone nearby sleeps very well." (peace 0.8).
   - *Leave flowers* (price 0.2): **Respectful** (+3 VIT, +30 HP), peace 1.0.
   - *Dig it up* (STR, hard): finds gear 0.7, peace 0.8. Failure: the neighbours object (fight: 2 Skeleton Pensioners).
   - *Walk on*: peace 1.0.
2. **The Necromancer's Employment Agency.** A desk, a queue of skeletons, and a form whose first question is *Cause of death*.
   - *Fill in the form* (LUK, normal): **Gainfully Undead** (+4 STR, +5% crit), peace 1.0. Failure: "You've been hired. You've also been let go." (peace 0.6).
   - *Read the small print* (INT, hard): unclaimed pensions (finds gold 0.5), peace 1.0. Failure: you've signed something (peace 0.5).
   - *Complain to the manager*: fight (Necromancer's Recruiter + Skeleton Pensioner).
   - *Leave*: peace 1.0.
3. **The Ghost Whose Lease Hasn't Run Out.** A ghost with a rental agreement, haunting a room "until the end of the lease or the end of time, whichever is later".
   - *Read the contract* (INT, normal): there's a loophole, and the grateful ghost moves on. **Unburdened** (+4 LUK, +5% dodge), peace 1.0. Failure: you're now a co-signatory (peace 0.6).
   - *Pay a month's rent* (price 0.3): **Good Tenant** (+5% dodge for the rest of the run), peace 1.0. "Your deposit is probably gone."
   - *Say "boo"* (LUK, hard): it flees and leaves its valuables (finds gear 0.5), peace 1.0. Failure: it's offended, and so is its friend (fight: 2 Haunting Ghosts).
   - *Leave*: peace 1.0.
4. **A Retirement Party.** A skeleton retiring after six hundred years: a cake, bunting, and a card nobody has signed.
   - *Give a speech* (INT, easy): **Well Liked** (+3 INT, +5% crit), peace 1.2. Failure: a long silence and some rattling (peace 0.7).
   - *Eat the cake* (VIT, normal): **Party Food** (+30 HP, +2 damage), peace 1.0. Failure: the cake is also six hundred years old (peace 0.5).
   - *Sign the card* (price 0.1): peace 1.0.
   - *Crash the party*: fight (2 Skeleton Pensioners).
5. **Gerald's Previously Owned Burial Goods.** Honest Gerald, with a coffin on wheels and a sign reading LIGHTLY HAUNTED.
   - *Buy the mystery urn* (price 0.6): finds gear 0.6, peace 1.0.
   - *Haggle* (INT, normal): one attempt, as in the Forest. Success: the same urn at price 0.3. Failure: a new moment, "the friends-and-family price", where the only choices are buying at price 0.8 or leaving. There's no second haggle.
   - *Mention the previous owners are right behind him*: Gerald leaves very fast and forgets a box (finds gear 0.4, peace 0.8).
   - *Browse and leave*: peace 1.0.
6. **Lost Property (Deceased).** Shelves of labelled boxes: LEFT FEMUR, UNCLAIMED. SKULL, VERY POLITE.
   - *Look for something useful* (LUK, normal): finds gear 0.6, peace 0.8. Failure: the owners come to collect (fight: Skeleton Pensioner + Skeleton Archer).
   - *Return the polite skull* (DEX, easy): **Good Samaritan** (+3 DEX, +20 HP), peace 1.0. Failure: wrong shelf, and the skull bites (peace 0.6).
   - *Walk past*: peace 1.0.

### Event consequences: `blessedGrave`

With the flag, **Not Dead Yet fails**. When Sir Restin reaches 0 HP he tries to get up, and the floater reads BLESSED:
> "I… appear to be at rest."
> "How *dare* you."

The overview's boss card shows "His grave has been blessed" for the rest of the run. It's built on the Forest's run flags (`darkwood-spec.md` §8.7), with one new flag effect: *cancel a resurrection*.

## 6. Loot: the Crypt's collection

Thirty items, **levels 21–29**:
- commons at 21–22, with a weapon per class;
- uncommons at 22–25, with a weapon per class;
- rares at 25–27, with a weapon per class;
- Sir Restin's at 27–29.

That's a weapon for every class about every three levels, the Forest's lesson (`darkwood-spec.md` §11). Stat numbers come from `ITEM_BUDGET` at build time; the tables give each item's lean.

**Commons (6)**

| Item | Slot | Class | Level | Lean | Source | Flavour |
|---|---|---|---|---|---|---|
| Gravedigger's Spade | main hand | Warrior | 21 | weapon | Shambling Zombie | Digs graves. Fills them. Full service. |
| Rusty Scalpel | main hand | Rogue | 21 | weapon, crit | The Recruitment Drive | Used for the agency's medicals. "Still breathing? Disqualified." |
| Candelabra of Mourning | main hand | Wizard | 22 | weapon, INT | Haunting Ghost | Three candles. Two of them haunted. |
| Funeral Bow (Ribbon Included) | main hand | Ranger | 22 | weapon, DEX | Skeleton Archer | The black ribbon is tasteful. The arrows are not. |
| Shroud Hood | head | all | 21 | HP, dodge | Haunting Ghost | Slightly see-through. That's the point. |
| Pensioner's Slippers | feet | all | 21 | armour, VIT | Skeleton Pensioner | Six hundred years of shuffling. |

**Uncommons (10)**

| Item | Slot | Class | Level | Lean | Source | Flavour |
|---|---|---|---|---|---|---|
| Bone Club of Seniority | main hand | Warrior | 23 | weapon, STR | The Long-Service Skeleton | Made from someone more senior. |
| Coffin-Nail Dagger | main hand | Rogue | 23 | weapon, crit | Skeleton Pensioner | Hammered straight. Mostly. |
| Staff of Final Notice | main hand | Wizard | 24 | weapon, INT | Necromancer's Recruiter | It's printed in red. That's never good. |
| Ribcage Longbow | main hand | Ranger | 24 | weapon, DEX | Skeleton Archer | The string is a tendon. Don't ask whose. |
| Coffin Lid | off hand | Warrior | 24 | block, armour | Bone Idle | Comes with a nameplate. Not yours. |
| Zombie-Hide Jerkin | chest | all | 23 | HP, armour | Shambling Zombie | It holds together. It mostly smells. |
| Mourner's Gloves | hands | all | 22 | DEX, crit | The Draughty Corridor | Black lace, firm grip. |
| Ring of Eternal Rest | ring | all | 24 | HP, VIT | A Retirement Party | Naps included. |
| Epitaph Amulet | amulet | all | 23 | crit, INT | The Unblessed Grave | *Here lies: you. Eventually.* |
| Grave-Dirt Boots | feet | all | 24 | armour, HP | A Fresh Plot | Pre-buried, for convenience. |

**Rares (9)**

The rare weapons play differently from the Forest's, which each made one ability 30% stronger. Repeating that in every dungeon would make each new bow the last bow with a bigger number. Each Crypt weapon instead rewards something the Crypt asks for:

| Item | Slot | Class | Level | Lean and effect | Source | Flavour |
|---|---|---|---|---|---|---|
| Shovel of the Night Shift | main hand | Warrior | 26 | weapon; **Overtime**: a Heavy Swing that finishes an enemy or breaks a pile restores 5% of your max HP | Mort | Clocked in 1347. Never clocked out. |
| Recruiter's Letter Opener | main hand | Rogue | 26 | weapon; **Terms and Conditions**: Twin Strike deals 40% more to targets below 35% HP | Necromancer's Recruiter | Opens letters. And people. |
| Wand of Necromantic Paperwork | main hand | Wizard | 26 | weapon; **Carbon Copy**: Arc Spark hits one more target | Employment Agency | Every spell is filed in triplicate. |
| Long-Service Bow | main hand | Ranger | 27 | weapon; **Opening Shot**: Piercing Shot deals 50% more to enemies at full health | The Firing Line | Awarded for six centuries of missing on purpose. |
| Undertaker's Frock Coat | chest | all | 26 | HP, armour; **Measured for It**: regenerate 1% of max HP every 2 s | Mort | Fits everyone, eventually. |
| Veil of the Wailing Tenant | head | all | 27 | INT, HP; **Muffled**: curses on you last half as long | The Wailing Tenant | Keeps out the wailing. Mostly yours. |
| Ravenous Fang Ring | ring | all | 27 | STR; **Still Hungry**: heal for 4% of the damage you deal | The Ravenous Temp | It bit the last owner. Affectionately. |
| Pouch of Grave Salt | amulet | all | 25 | crit; **Hallowed**: your hits make enemies heal 50% less for 3 s, and an enemy that falls Hallowed stays down | Skeleton Pensioner, Lost Property | Sprinkle liberally. Apologise later. |
| Mort's Muddy Gauntlets | hands | all | 25 | STR, armour | Mort | Six hundred years of digging, and not one blister. |

The Wand avoids fire on purpose: fire is already the Wizard's strongest tool here (§3).

**The Pouch of Grave Salt is the Crypt's counter item.** A Warrior or Rogue struggles with reassembly, finds the Pouch, learns what Hallowed does, and comes back better prepared. It drops from the Skeleton Pensioner, in four of the ten rooms, so it can be found. The dungeon stays beatable without it (§7).

**Sir Restin's (4 + his legendary)**

| Item | Rarity | Slot | Level | Effect | Flavour |
|---|---|---|---|---|---|
| The Pensioner's Pocket Watch | rare | amulet | 27 | **Borrowed Time**: abilities recharge 6% faster | It stopped in 1347. It's still right twice a day. |
| Spurs of the Final Joust | rare | feet | 28 | **Last Charge**: your first ability in each fight hits 25% harder | They still jingle. Ominously. |
| Sir Restin's Visor | epic | head | 28 | HP, armour; **Rattled, Not Shaken**: stuns on you last 30% shorter | It squeaks. He never oiled it. He never had to. |
| Breastplate of Past Glory | epic | chest | 29 | armour, HP; **Glory Days**: +15% damage below 50% HP | Polished for six centuries. Dented in one afternoon. |
| **The Clerical Error** | legendary | ring | 29 | **Not Processed**: once per dungeon run, when you take fatal damage, you get back up 2 s later at 25% of max HP | According to the records, you died in 1347. Nobody has processed it. |

**The Clerical Error** is the dungeon's mechanic in your hands: you get to reassemble too. Once per fight would make it the one ring every player wears forever. Its value would grow with your health all the way to level 100, and it would fire in every room. Once per run keeps it a strong, memorable choice rather than an obligation:

| Rule | |
|---|---|
| Charges | one per dungeon run, stored on the run |
| Health on return | 25% of max HP, after 2 s |
| Unequipping and re-equipping | doesn't reset it |
| A retry after a loss | doesn't restore a charge used in the lost fight |
| A reconnect | keeps the charge as it was |
| Tavern adventures | one charge per adventure |
| The arena and other PvP | off, until PvP is designed |
| With the Warrior's Absolutely Not | only one fatal-damage effect triggers per hit. Absolutely Not goes first and the ring keeps its charge. |

**Per class**, from the catalog: 17 items for everyone, plus Warrior 4, Rogue 3, Wizard 3 and Ranger 3. That's **Warrior 21, Rogue 20, Wizard 20, Ranger 20**, the same as the Forest, with a weapon for every class at common, uncommon and rare.

**Art.** 22 of the 30 show on the hero and need worn art. The other 8 (two pairs of gloves, three rings, three amulets) need only icons.

**Economy.** The Pocket Watch's cooldown counts towards the 25% cap. No Crypt item gives gold or XP, so the Crypt's gear identity stays on the fight.

### Builds across dungeons

Equipment from earlier dungeons now has reasons to stay in a bag. Two examples, whose real strength depends on the simulations:
- **The undying Warrior**: the Undertaker's Frock Coat, the Ravenous Fang Ring, the Pocket Watch and Sir Restin's Visor, built on sustain and shorter stuns.
- **The glass cannon**: the Breastplate of Past Glory, the Collector's Feathered Hat (Forest), the Recruiter's Letter Opener and the Clerical Error, built on burst and surviving one mistake.

The Forest's Ring of Absolute Exemption blocking a Crypt curse is the kind of cross-dungeon link to keep making. Before designing the next 200 items, every item effect goes into a **registry** (§8.11), so duplicates and power creep show up before they ship.

## 7. Rewards and difficulty

**Rewards** use the same formulas at levels 21–28 (`dungeon-spec.md` §4), on the new XP curve (`ability-roadmap.md`, prerequisite). No new rules.

**Pace.** Days of Tavern play alone to reach each level, from the daily allowance (dungeon runs add to this):

| Level | 3 | 5 | 10 | 15 | 20 | 30 | 50 | 75 | 100 |
|---|---|---|---|---|---|---|---|---|---|
| Days | 1.0 | 2.0 | 5.3 | 10.3 | 17 | 37 | 94 | 166 | 237 |

That's already front-loaded, about where we want it. The one gap is level 3, which should come in the first session rather than on the first day. That's a new-player question, tracked separately.

**Clear-chance targets** (a whole run, random rooms, the free retry), the Forest's, moved up ten levels:

| Hero level | Average over classes | Fairness |
|---|---|---|
| 24 (four below) | 10–25% | |
| 26 (two below) | 40–60% | half clear within 1.5 levels across classes |
| 28 (recommended) | 85–95% | 90% clear within 1.5 levels across classes |
| 30+ | 98%+ | |

They're measured the Forest's way (`balance.ts`): the population of four classes in three gear profiles on auto, plus the *previous* profile in Forest gear. The targets must hold **without the Pouch of Grave Salt and without the Clerical Error**.

**Watch for:**
- **Fire classes running ahead.** If the Wizard or Ranger reaches the targets more than 1.5 levels before the Warrior or Rogue, shift answers towards Hallowed and finishing piles before touching burning.
- **The Rogue against ghosts.** Incorporeal halves most of his damage. If he falls behind, the fix is ghost numbers or his level-20 Hidden Blade, not removing Incorporeal.
- **The Warrior against curses.** Second Wind is most of his defence. If Grave Oath decides his losses, shorten the curse before touching his kit.
- **Sir Restin's length.** A boss with a split phase and a second life is a long fight. Tune his HP last (§9).
- **Burning halving healing** in the Forest: re-run the Forest's bands after it lands.

## 8. What the Crypt needs built

The engine work, in order. Each item stays general, so later dungeons use it as data, and nothing in `packages/combat` names a dungeon, enemy or rig.

1. **The flying rig family.** Torso, head, arms and a wispy tail instead of legs, with a bobbing idle and no ground shadow. It uses the shared animation interface and attachment points (`darkwood-spec.md` §8.3). Ghosts use it, and so does Sir Restin's Skull. It's prototyped in plain shapes and tested in a fight before any art is ordered. Later: bats, spirits, flying books.
2. **Painted skeleton and zombie bodies** for the humanoid rig, like the goblin and rat bodies, so the undead wear outfits and hold props. Sir Restin's pieces (Skull, Sword Arm, Shield) are parts of his body that can fly off and stay missing. Later: knights, mummies, cultists.
3. **Combatant states** (§2): alive, downed, reassembling, split and dead, with the rules in §2's table. Battle replays must stay identical on the client and the server.
4. **Reassemble**, as data on an enemy: `reassemble: { times, delayMs, hpPercent, breakPercent }`. It covers the pile, its countdown and durability bar, staying down if burning or Hallowed at death, and run flags that cancel it. Comes with a floater ("Reassembling…"), a log line and tests.
5. **Healing reduction.** One engine status that cuts healing received, labelled *Cursed* on the hero and *Hallowed* on enemies, plus burning. Reductions multiply, are capped at 75%, and refresh rather than stack.
6. **Statuses tied to their caster**: a curse ends when its caster dies. Later: auras, totems, support enemies.
7. **Regeneration and lifesteal as passives**, for enemies (zombies, Mort, the Ravenous Temp) and for items. Lifesteal exists today only as a status from abilities.
8. **Damage modifiers by source**: `damageTaken: { basicAttack, ability, damageOverTime, summon }`. Incorporeal is its first use.
9. **A split phase**, as data:
   ```ts
   splitPhase: {
     triggerHpPercent: 50,
     durationMs: 10000,
     pieces: ['restin_skull', 'restin_sword_arm', 'restin_shield'],
     hpLossPerDestroyedPiece: 0.1,
   }
   ```
   The caster can't be targeted while split. It returns after the duration or when every piece is destroyed, without the pieces that were destroyed. Later: slimes that split, golems that crumble, a wizard's clones.
10. **Item effects:**
    - lifesteal, regeneration, and Hallowed on hit;
    - cheat death once per run (The Clerical Error), on the `fatal` trigger, with its charge stored on the run;
    - shorter stuns and shorter curses on you;
    - damage below half health, and a first-ability bonus;
    - the rare weapons: heal on a finishing Heavy Swing, damage against low-health or full-health targets, one more Arc Spark target.
11. **An item-effect registry**: every unique effect in the game, with the items that use it, checked by a test, so the next dungeons' designers see what exists.
12. **The run flag effect** *cancel a resurrection* (`blessedGrave`).
13. **The data**: enemies, intros, portraits, rooms, events, items, sources and the art registry. The content validator runs over all three dungeons.

## 9. Simulations

Extend `balance.ts` to the Crypt, and add Crypt bands to `progression.test.ts` at levels 24, 26 and 28. Then tune, mechanics first and numbers last:
- **The undead rules first.** If Reassemble or curses decide most losses, they're too strong. Every class should lose to a mix of things.
- **Sir Restin's mechanics next**, then his HP and damage.
- **Class spreads before averages**: fix the outlier class's route, not the boss's numbers.
- **XP pacing at 21–30**, Tavern plus runs, against `ALLOWANCE_LEVELS` (0.5 levels a day to 30, then 0.35).

Run the full 1–30 simulation after the Crypt lands, and re-check the Mine and the Forest: burning halving healing and the new item effects touch both.

**Measured as well as clear chance:**

| Metric | Why |
|---|---|
| Fight length per room | Resurrection can be fair and still tedious. |
| Length of a whole run | The commitment a session asks for. |
| Enemies that got back up | Auto-targeting that ignores piles. |
| Piles broken, per class | Whether a class can't deal with resurrection. |
| Boss pieces destroyed, per class | Fairness in the split phase. |
| Sir Restin's health after reassembly | How hard the fight really is. |
| Healing lost to curses, per class | The curse's real cost to each class. |
| Clerical Error activations | How strong the legendary is. |
| Auto against smart play | Whether auto-play still clears it. |
| Earlier dungeons' gear in use | Old items that are too strong. |

**Run length target:** a familiar full run in about **3–5 minutes at 2× speed**, not counting events and reward screens. The Forest is measured first, to see whether that's realistic and how much time resurrection adds.

### 9.1 First balance pass (Dec 15)

**Rule: no level-based rules.** Abilities and stats work the same at every level; the Crypt is balanced through its own enemies and items.

Measured with `scripts/crypt-band.mjs` and the band test in `progression.test.ts` (20 runs a profile):

| Level | 22 | 24 | 26 | 28 | 30 |
|---|---|---|---|---|---|
| Average clear | 7% | 36% | 63% | **91%** | **99%** |

Half clear: Warrior 25.9, Rogue 25.4, Ranger 24.5, Wizard 23.6. 90%: Warrior 29.1, Rogue 28.2, Ranger 27.5, Wizard 27.3. The Mine and the Forest are unchanged.

What changed:
- **Crypt armour trades armour for HP** (60% of the armour kept, the rest as HP, on budget). The Crypt's big armour numbers pushed every class towards the 50% cap and erased the Warrior's edge. Sustain gear, as §1 says.
- **Curses weaken shields too**: a curse halves a barrier that's up, and one raised while cursed. ("Cursed: healing and shields are 50% weaker.")
- **The Joust** can be blocked (half damage, no stun) but not dodged, and goes **straight through magic shields**: a real shield stops it, a barrier doesn't.
- **Shovel to the Face** can be dodged and blocked, as its answers say.
- **Mort's recruits** hit for 3–5 (were 6–9): they're pensioners.
- **Stuns pause regeneration** (§3: stun is an answer to healing).
- **Regeneration**: the Zombie 1% a second (was 1.5%), the Ravenous Temp 0.75%.
- **Grave Oath** 6 s (was 8 s). **Not Dead Yet**: the pile breaks at 5% of his max HP (was 10%).
- **Foe strength** 1.25× HP, 2× damage.
- The bands are measured **without** the Pouch of Grave Salt and the Clerical Error (`UNMEASURED` in `balance.ts`).

**Still open:** the spread is 2.3 levels at half clear and 1.8 at 90% (target 1.5). The Wizard is ahead (Frost Nova clears Mort's recruits and the barrier soaks the Crypt's slow, heavy hits); the Warrior is behind (no area attack in the default kit, and the lowest damage against regeneration and timers). Lv 24 and 26 are a little above their bands.

## 10. Art (summary; the full brief will be `docs/crypt-art-prompt.md`)

| Piece | Count | Notes |
|---|---|---|
| Fight background | 1 | the family vault, 1650×1100, cold violet, candles and filing cabinets; the same framing as the Forest's |
| Flying rig | 1 base | the ghost, once the plain-shape prototype settles the joints |
| Painted bodies | 2 | skeleton and zombie, on the hero body's parts and pivots |
| Elite and mini-boss looks | 4 | the Long-Service Skeleton (medals, carriage clock), the Wailing Tenant (shawl, keys), the Ravenous Temp (name badge, bib), Mort (flat cap, shovel) |
| Humanoid outfits | 4 | the Pensioner (cardigan), the Archer (lanyard), the Recruiter (robes, clipboard), Sir Restin (mismatched armour, lance) |
| Boss pieces and props | 4 | the Skull, the Sword Arm, the Shield, the lance; plus Sir Restin without each (shieldless, empty sleeve, headless) |
| Resurrection effects | 3 | the bone pile, the purple countdown ring, the pull-together particles; a sound for a pile breaking for good |
| Portraits | 10 | Pensioner, Archer, Zombie, Ghost, Recruiter, Long-Service Skeleton, Wailing Tenant, Ravenous Temp, Mort, Sir Restin |
| Special icons | 9 | Bone Arrow, Grab, Chilling Wail, Curse of Unrest, Rehire, Shovel to the Face, Fresh Recruits, Ceremonial Joust, Grave Oath (Falls to Pieces and Not Dead Yet use banners) |
| Event pictures | 6 | one per event, 512×512 |
| Item icons | 30 | 192×192 |
| Worn art | 22 | as for the Forest's gear |

Sir Restin is the boss to feature in a trailer: give his split and reassembly the most animation care.

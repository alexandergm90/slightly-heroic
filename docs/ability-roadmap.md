# Abilities and passives, levels 1–100: proposal

Status: proposal, waiting for Alex's OK. Nothing below is built except the 28 abilities marked "live".

## The shape

- **12 abilities per class** (48 in all). You equip **3**, in priority order.
- **6 passives per class** (24 in all). You equip **1**, in its own slot. The slot opens at Lv 15.
- Each loadout holds 3 abilities and 1 passive. Switching is free.

### Unlock rhythm

Early levels unlock fast, so players get something to try every couple of levels. From Lv 15, something unlocks every 5 levels, alternating a passive and an ability:

| Lv | 1 | 3 | 6 | 10 | 15 | 20 | 30 | 35 | 45 | 50 | 60 | 65 | 75 | 80 | 90 | 95 | 100 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Unlocks | 3 abilities | ability | ability | ability | **passive** | ability | **passive** | ability | **passive** | ability | **passive** | ability | **passive** | ability | **passive** | signature ability | free (mastery, cosmetic) |

Four of the live abilities move later (Lv 5→6, 6→10, 8→20) to fit this rhythm. Heroes who lose access fall back to their first three, as the loadout rules already do.

### Prerequisite: the XP curve

Done (2026-12-14). The old curve grew 1.2× a level past Lv 10: 1.7 million XP for Lv 50→51, 13 billion for Lv 99→100, past the database's 32-bit limit at Lv 89. Past the Lv 1–10 table it is now a power curve, `1000 × (L / 9) ^ 2.75` (`progression.ts`): about 9,000 XP at Lv 20, 27,000 at Lv 30, 112,000 at Lv 50 and 731,000 at Lv 99, and 20 million for the whole climb. Up to Lv 20 it never costs less than the old curve, so no hero is left holding more XP than their level needs.

The curve sets the size of the numbers, not the pace. Fight and adventure rewards were already paid in fractions of `xpToNext` at the encounter's level (`xpPerFatigue`), so they scale with it, and the days a level takes still come from `ALLOWANCE_LEVELS` (0.35 levels a day from Lv 30). At that pace a hero playing only the Tavern reaches Lv 100 in about 237 days.

One side effect: an over-levelled hero earns more from lower rooms than before, because a gentler curve means neighbouring levels are closer in cost. A Lv 25 hero in a Lv 18 room gets 41% of a same-level room's XP (28% before); a Lv 50 hero seven levels over gets 66%. Keys limit dungeon runs, so this is left as it is unless farming shows up in testing.

## New mechanics

Grouped by cost. "Used by" counts both abilities and passives. Every mechanic must replay identically on the client and the server, so each one gets engine tests like the buffs did.

| # | Mechanic | What it does | Cost | Used by |
|---|---|---|---|---|
| 1 | **Debuffs: vulnerable, weakened** | Target takes X% more damage / deals X% less. Mirror images of fortified and empowered. | Cheap | Cheap Shot, Big Red Circle, Unstable Power |
| 2 | **Crit buff (focused)** and **always-crit** | +X% crit chance for a while; an ability that always crits. | Cheap | Back Pocket Knife, Lights Out, Squint Really Hard, Encore, Show-off |
| 3 | **Armour pierce** | The ability ignores X% of the target's armour. | Cheap | Through the Visor |
| 4 | **Bonus vs condition** | Extra damage against targets below X% HP (execute), or that are chilled, stunned, blinded… Auto mode only casts an execute when a target qualifies. | Cheap | Finish the Job, Pointy Icicle, Opportunist |
| 5 | **Bleed** | A damage-over-time effect, like burn, with its own look. | Cheap | Nasty Gash, Stubborn Streak |
| 6 | **Lifesteal** | Heals for X% of the damage you deal, while it lasts. | Cheap | Second Helping |
| 7 | **Cooldown cut** | Takes N seconds off your other abilities' cooldowns. | Cheap | Skip Ahead, Take the Shot |
| 8 | **Stacking poison** | Each application adds a stack (up to 5) and refreshes the timer. Damage scales with stacks. | Medium | Poisoned Shivs, Suspicious Arrow, Coated Blades |
| 9 | **Detonate** | Ends a damage-over-time effect at once: deals all its remaining damage plus a bonus. | Medium | Oops, Combustion; Collect the Debt |
| 10 | **Counter-attack** | While active (or on block / dodge, for passives), getting hit strikes back for X%. | Medium | Grudge, Bad Loser |
| 11 | **Cheat death** | Once per fight, a fatal hit leaves you at 1 HP with a short buff. | Medium | Absolutely Not |
| 12 | **Passive triggers** | One framework for always-on effects: at battle start, on crit, on kill, on block/dodge, every Nth basic attack, once when HP first drops below X%. Plain stat passives reuse the gear bonus code. | Medium | All 24 passives |

Left out on purpose, because each costs a lot and is used by one ability: spell copies (Mirror Image), haste-the-cooldowns-over-time (Time Warp as designed), reduced healing (only matters for PvP, which doesn't exist yet), and confusion. They can come later.

## Abilities

"Live" means already in the game. Cooldowns and numbers are first values: we tune them after simulating.

### Warrior: holds the line, hits hard, refuses to fall over

| Lv | Ability | Effect | CD | Mechanic |
|---|---|---|---|---|
| 1 | Heavy Swing (live) | 220% damage | 6s | |
| 1 | Shield Bash (live) | 60% damage, 2s stun | 10s | |
| 1 | Second Wind (live) | Heal 30% (below 50% HP) | 20s | |
| 3 | Cleave (live) | 120% to every enemy | 8s | |
| 6 | Battle Cry (live, was Lv 5) | +30% damage, +20% attack speed, 6s | 18s | |
| 10 | Iron Skin (live, was Lv 6) | Take 45% less damage, 5s | 16s | |
| 20 | Unreasonable Shove (live, was Lv 8) | 150%, 2.5s stun, knocks into the one behind | 12s | |
| 35 | **Nasty Gash** | 100% damage + bleed for 150% over 6s | 9s | bleed |
| 50 | **Finish the Job** | 120% damage, ×3 against a target below 30% HP. Auto saves it for that. | 10s | execute |
| 65 | **Grudge** | For 5s, every hit you take is answered with 80% damage | 14s | counter |
| 80 | **Second Helping** | Heal for 35% of all damage you deal, 7s | 18s | lifesteal |
| 95 | **Absolutely Not** | Once per fight: a fatal hit leaves you at 1 HP and Fortified 80% for 3s | once | cheat death |

### Rogue: crits, poison, dirty tricks, never where you swung

| Lv | Ability | Effect | CD | Mechanic |
|---|---|---|---|---|
| 1 | Twin Strike (live) | 2 × 130% | 5s | |
| 1 | Dirty Trick (live) | 50% damage, blind 4.5s | 9s | |
| 1 | Evasion (live) | Dodge everything, 3.5s | 12s | |
| 3 | Shiv Flurry (live) | 4 × 75% | 8s | |
| 6 | Pocket Sand (live, was Lv 5) | 30% to every enemy, blind 3.5s | 13s | |
| 10 | Sugar Rush (live, was Lv 6) | +60% attack speed, 5s | 16s | |
| 20 | Hidden Blade (live, was Lv 8) | 340% damage | 14s | |
| 35 | **Poisoned Shivs** | 3 × 60%, each adds a poison stack | 10s | poison |
| 50 | **Cheap Shot** | 1.5s stun, target takes 25% more damage for 5s | 12s | vulnerable |
| 65 | **Back Pocket Knife** | 180% damage, always crits | 9s | always-crit |
| 80 | **Collect the Debt** | Detonates all poison on the target, +50% | 12s | detonate |
| 95 | **Lights Out** | +40% crit chance and +20% damage, 6s | 20s | focused |

### Wizard: fire, frost and questionable confidence

| Lv | Ability | Effect | CD | Mechanic |
|---|---|---|---|---|
| 1 | Fireball (live) | 210% + burn | 6s | |
| 1 | Frost Nova (live) | 60% to every enemy, 1.5s stun, chill | 12s | |
| 1 | Arcane Barrier (live) | Shield 35% of HP, 8s | 13.5s | |
| 3 | Arc Spark (live) | 130%, 0.4s stun, through 2 more | 7s | |
| 6 | Ignite Everything (live, was Lv 5) | 50% to every enemy + burn | 11s | |
| 10 | Read the Manual (live, was Lv 6) | +40% damage, 6s | 18s | |
| 20 | Small Meteor (live, was Lv 8) | 220% to every enemy, 1s stun | 18s | |
| 35 | **Pointy Icicle** | 150% damage, ×2 against chilled targets | 7s | bonus vs status |
| 50 | **Oops, Combustion** | Detonates every burn on the field, +50% | 12s | detonate |
| 65 | **Skip Ahead** | Your other abilities' cooldowns drop by 5s | 22s | cooldown cut |
| 80 | **Unstable Power** | +60% damage for 6s, but you take 30% more | 20s | empowered + vulnerable (self) |
| 95 | **Medium Meteor** | 500% to every enemy after a long 1.8s wind-up, 2s stun | 25s | (none new) |

### Ranger: steady shots, sharp eyes, too many chickens

| Lv | Ability | Effect | CD | Mechanic |
|---|---|---|---|---|
| 1 | Piercing Shot (live) | 200%, through 1 more | 6s | |
| 1 | Arrow Volley (live) | 90% to every enemy | 10s | |
| 1 | Fowl Play (live) | Summons a taunting chicken | 13s | |
| 3 | Pinning Shot (live) | 100%, 1.8s stun | 10s | |
| 6 | Fire Arrow (live, was Lv 5) | 150% + burn | 7s | |
| 10 | Trail Mix (live, was Lv 6) | +40% attack speed, +15% damage, 6s | 18s | |
| 20 | Second Chicken (live, was Lv 8) | A tougher, angrier chicken | 20s | |
| 35 | **Panic Shooting** | 5 × 65% | 12s | (none new) |
| 50 | **Big Red Circle** | Target takes 25% more damage for 6s | 12s | vulnerable |
| 65 | **Suspicious Arrow** | 80% damage, 3 poison stacks | 10s | poison |
| 80 | **Through the Visor** | 200% damage, ignores 70% of armour | 9s | armour pierce |
| 95 | **Squint Really Hard** | +100% crit chance for 4s | 20s | focused |

## Passives

One equipped at a time; the slot opens at Lv 15. Each class gets a mix: two plain stat passives (cheap, safe picks) and four that change how the class plays.

| Lv | Warrior | Rogue | Wizard | Ranger |
|---|---|---|---|---|
| 15 | **Thick Skull**: +10% max HP | **Light Fingers**: +15% gold from fights | **Thick Glasses**: abilities deal +12% damage | **Early Riser**: +10% attack speed |
| 30 | **Stubborn**: the first time you drop below 30% HP, Fortified 40% for 6s | **Opportunist**: +40% damage to stunned or blinded enemies | **Pre-Warmed**: start every fight with a barrier of 15% HP | **Chicken Whisperer**: chickens have +50% HP and stay 3s longer |
| 45 | **Big Swings**: every 4th basic attack deals 200% | **Coated Blades**: crits add a poison stack | **Pyromaniac**: burns last 50% longer and hit 25% harder | **Patient Hunter**: the first ability of each fight deals double damage |
| 60 | **Shield Practice**: +15% block chance | **Slippery**: +8% dodge | **Absent-Minded**: 10% chance an ability doesn't go on cooldown | **Keen Eye**: +8% crit chance |
| 75 | **Bad Loser**: blocking a hit strikes back for 60% | **Quick Hands**: abilities recharge 15% faster | **Overthinker**: abilities recharge 15% faster | **Take the Shot**: a kill takes 3s off every cooldown |
| 90 | **Stubborn Streak**: your crits make the target bleed | **Encore**: after a dodge, your next hit is a guaranteed crit | **Show-off**: abilities get +20% crit chance | **Volley Expert**: area abilities hit 30% harder |

## Balancing guard rails

- Stuns on bosses last half as long, so they don't stop working entirely. Interrupting a charge still works, since any stun cancels it.
- The existing caps stay: dodge 40% (Evasion and Lights Out still dodge everything), cooldown reduction 40%, crit 60% before focused buffs.
- Poison stops at 5 stacks. Cheat death works once per fight.
- Healing is spread across a skill (Second Wind), a buff (Second Helping) and passives, so no single pick is mandatory.
- Every new ability goes through the simulation tests: fights end, replay identically, and each class wins its level's encounters at roughly the same rate.

## Build order

1. **Passive slot and the loadout model:** the server field, validation, the Abilities tab section, a locked slot until Lv 15, and the trigger framework with the stat passives.
2. **Cheap mechanics** (1–7) and the abilities and passives that use them.
3. **Medium mechanics** (8–11) and the rest.
4. **Level re-spacing, plus the XP and reward curve** up to 100.
5. **Icon brief:** 20 new ability icons, 24 passive icons, and new status badges (vulnerable, weakened, focused, bleed, poison).

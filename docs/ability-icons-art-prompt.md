# Ability, passive and status icons: brief for Codex

Each class now has 12 abilities (Lv 1 to 95) and 6 passives (Lv 15 to 90). The first three abilities of each class already have icons. That leaves 36 ability icons and 24 passive icons. Until they arrive, abilities borrow the Heavy Swing icon and passives borrow a stat icon. Seven new status badges also exist as quick vector placeholders. Paint everything below in the existing style. Don't change gameplay, layout or component props.

Read `docs/graphics-spec.md` §1 (style) and §8 (technical rules) first.

## Match the existing icons

Put these next to yours while you work:

- `apps/mobile/assets/art/heavy_swing.png`, `shield_bash.png`, `second_wind.png`
- `apps/mobile/assets/art/icons/*@3x.png` (the nine from the last pass)

Each ability icon should be:

- a small painted scene with depth, not a symbol on a gradient
- a close-up of a hand, weapon or creature in action
- drawn with the same bold, slightly irregular `#201516` ink outlines, cel shading, light hatching and warm lantern light
- framed by a dark, warm vignette

The in-game frame (`apps/mobile/assets/ui/hero/ability_frame.png`) is drawn on top, so keep the subject away from the outer 8% of the image. No text, no borders and no frame of your own. If yours read as a different art style from the Warrior's three, redo them.

**Rarity.** The Lv 95 abilities are epic. Give them a little more spectacle and colour than the rest, but keep the same style.

## Abilities

Export as 384×384 px PNGs to `apps/mobile/assets/art/icons/`.

### Lv 3–20 (from the last brief, still not painted)

| File | Class · Lv | Ability | What it does | Idea |
|---|---|---|---|---|
| `cleave@3x.png` | Warrior · 3 | Cleave | Hits every enemy | The rusty sword sweeping in a wide arc, with three goblin hats flying off |
| `battle_cry@3x.png` | Warrior · 6 | Battle Cry | Hits harder and attacks faster for a while | A wide-open moustached mouth mid-yell, sound rings rattling a lantern |
| `iron_skin@3x.png` | Warrior · 10 | Iron Skin | Takes much less damage for a while | A forearm gone grey and riveted like a kettle, a goblin club bouncing off with a clang |
| `unreasonable_shove@3x.png` | Warrior · 20 | Unreasonable Shove | Big hit and a stun that knocks into the enemy behind | The chicken shield ramming a goblin into a second goblin, domino-style |
| `shiv_flurry@3x.png` | Rogue · 3 | Shiv Flurry | Four quick stabs | A blur of small knives, motion lines in four directions |
| `pocket_sand@3x.png` | Rogue · 6 | Pocket Sand | Blinds every enemy | A pocket turned inside out, a wide fan of sand spraying out |
| `sugar_rush@3x.png` | Rogue · 10 | Sugar Rush | Attacks much faster for a while | A gloved hand tipping a bag of boiled sweets into a grinning mouth, eyes spinning |
| `hidden_blade@3x.png` | Rogue · 20 | Hidden Blade | One huge stab | A thin blade sliding out of a sleeve cuff, one glint |
| `arc_spark@3x.png` | Wizard · 3 | Arc Spark | Lightning through 3 enemies and a brief stun | A crackling purple-white bolt jumping between three points |
| `ignite_everything@3x.png` | Wizard · 6 | Ignite Everything | Sets every enemy on fire | A staff tip spraying fire over a floor of small flames, a surprised barrel |
| `read_the_manual@3x.png` | Wizard · 10 | Read the Manual | Hits harder for a while | A thick, dog-eared spellbook glowing open, a finger tracing a line, sparks rising off the page |
| `small_meteor@3x.png` | Wizard · 20 | Small Meteor | A slow, big hit on everyone, with a stun | A modest, slightly embarrassing flaming rock falling through the mine ceiling |
| `pinning_shot@3x.png` | Ranger · 3 | Pinning Shot | Stuns the target | An arrow pinning a goblin's sleeve to a wooden beam |
| `fire_arrow@3x.png` | Ranger · 6 | Fire Arrow | A hit and a burn | An arrow with a burning rag tied on, trailing smoke |
| `trail_mix@3x.png` | Ranger · 10 | Trail Mix | Attacks faster and hits a bit harder for a while | A leather pouch spilling nuts and raisins into a palm, a feather-fletched arrow tucked behind it |
| `second_chicken@3x.png` | Ranger · 20 | Second Chicken | A tougher, angrier chicken | A second, bigger hen with a scar and a tiny helmet, mid-charge |

### Lv 35–95 (new)

| File | Class · Lv | Ability | What it does | Idea |
|---|---|---|---|---|
| `nasty_gash@3x.png` | Warrior · 35 | Nasty Gash | A hit that makes them bleed | A notched sword edge mid-slash, three red drips trailing behind it |
| `finish_the_job@3x.png` | Warrior · 50 | Finish the Job | Triple damage to enemies below 30% HP | A boot planted on a dazed goblin, sword raised for the last swing, a tiny white flag in the goblin's hand |
| `grudge@3x.png` | Warrior · 65 | Grudge | Strikes back at every hit for a while | A clenched gauntlet with a bandage, steam puffing from the knuckles, a goblin flinching away |
| `second_helping@3x.png` | Warrior · 80 | Second Helping | Heals from the damage dealt for a while | A spoon digging into a steaming cooking pot (the helmet), a red heart rising from the steam |
| `absolutely_not@3x.png` | Warrior · 95 · epic | Absolutely Not | Once per fight, survives a killing blow at 1 HP | A battered warrior's hand slapping down onto a skull-shaped "game over" sign, golden light cracking out |
| `poisoned_shivs@3x.png` | Rogue · 35 | Poisoned Shivs | Three stabs, each adds a poison stack | Three small knives fanned out, their tips dipped in glowing green, a stoppered vial behind |
| `cheap_shot@3x.png` | Rogue · 50 | Cheap Shot | Stun, then the target takes more damage | A pointy boot to a goblin's shin, stars and a red target mark popping out |
| `back_pocket_knife@3x.png` | Rogue · 65 | Back Pocket Knife | A big hit that always crits | A hand pulling a knife out of a back trouser pocket, a sharp crit-star glint on the blade |
| `collect_the_debt@3x.png` | Rogue · 80 | Collect the Debt | Sets off all their poison at once | An IOU note being stabbed onto a goblin's chest, green poison bursting out like a popped balloon |
| `lights_out@3x.png` | Rogue · 95 · epic | Lights Out | More crit and damage for a while | A gloved finger snuffing out a candle, two glowing eyes and a dagger in the dark behind it |
| `pointy_icicle@3x.png` | Wizard · 35 | Pointy Icicle | Double damage to chilled enemies | A long, smug, very pointy icicle flying, frost trailing, a shivering goblin ahead |
| `oops_combustion@3x.png` | Wizard · 50 | Oops, Combustion | Sets off every burn at once | A singed wizard hat flying up off a big orange whoomph, a startled hand in the foreground |
| `skip_ahead@3x.png` | Wizard · 65 | Skip Ahead | Takes 5s off the other cooldowns | A pocket watch with its hands spinning in a purple swirl, a finger flicking the dial forward |
| `unstable_power@3x.png` | Wizard · 80 | Unstable Power | Much more damage, but takes more damage | A cracked crystal on a staff, leaking purple lightning that singes the wizard's own sleeve |
| `medium_meteor@3x.png` | Wizard · 95 · epic | Medium Meteor | A huge, slow hit on everyone, with a stun | A much bigger flaming rock than the small one, a tiny goblin pointing up at it in horror |
| `panic_shooting@3x.png` | Ranger · 35 | Panic Shooting | Five quick arrows | Arrows flying out in all slightly wrong directions, a sweating hand fumbling another onto the string |
| `big_red_circle@3x.png` | Ranger · 50 | Big Red Circle | The target takes more damage | A goblin with a big red painted target on his belly, looking down at it, a paintbrush on the ground |
| `suspicious_arrow@3x.png` | Ranger · 65 | Suspicious Arrow | A hit plus three poison stacks | An arrow with a green, oozing, slightly bubbling tip, a skull-label vial tied to the shaft |
| `through_the_visor@3x.png` | Ranger · 80 | Through the Visor | A big hit that ignores most armour | An arrow passing cleanly through the slit of a goblin guard's helmet visor, a tiny surprised eye |
| `squint_really_hard@3x.png` | Ranger · 95 · epic | Squint Really Hard | Every hit crits for a short while | A close-up of a ranger's eye squinting under the hood, a golden lens flare, an arrow lined up |

## Passives

Passives sit in the same ability frame but are always on, so they should read as a *trait* rather than an action. Use the same painted style and vignette with a calmer, emblem-like composition: one object or a small character moment, centred, without big motion lines. A slightly cooler background tint than the abilities (dusk blue-brown instead of lantern orange) keeps them apart at a glance.

Export as 384×384 px PNGs to `apps/mobile/assets/art/passives/`:

| File | Class · Lv | Passive | What it does | Idea |
|---|---|---|---|---|
| `thick_skull@3x.png` | Warrior · 15 | Thick Skull | +10% max HP | A dented cooking-pot helmet with a goblin club broken in half beside it |
| `stubborn@3x.png` | Warrior · 30 | Stubborn | The first time below 30% HP, takes 40% less damage | A warrior's boot dug into the ground, cracks around it, refusing to slide back |
| `big_swings@3x.png` | Warrior · 45 | Big Swings | Every 4th basic attack does double damage | Four tally marks scratched on a sword blade, the fourth glowing |
| `shield_practice@3x.png` | Warrior · 60 | Shield Practice | +15% block | The chicken shield with a practice target painted on it, three arrows stuck in it |
| `bad_loser@3x.png` | Warrior · 75 | Bad Loser | Blocking strikes back | A shield, and a fist coming around the side of it |
| `stubborn_streak@3x.png` | Warrior · 90 | Stubborn Streak | Crits make the target bleed | A red streak across a goblin's shield, still dripping |
| `light_fingers@3x.png` | Rogue · 15 | Light Fingers | +15% gold | A gloved hand lifting a coin purse off a belt, two coins in mid-air |
| `opportunist@3x.png` | Rogue · 30 | Opportunist | +40% damage to stunned or blinded enemies | A dagger hovering behind a goblin rubbing sand out of his eyes |
| `coated_blades@3x.png` | Rogue · 45 | Coated Blades | Crits add poison | A knife blade being slowly dipped into a green bottle |
| `slippery@3x.png` | Rogue · 60 | Slippery | +8% dodge | A banana peel, and a goblin's feet flying up out of frame |
| `quick_hands@3x.png` | Rogue · 75 | Quick Hands | Abilities recharge 15% faster | A pair of hands juggling three knives in a blur |
| `encore@3x.png` | Rogue · 90 | Encore | After a dodge, everything crits for 2s | A rogue taking a theatrical bow, a spotlight and one rose on the floor |
| `thick_glasses@3x.png` | Wizard · 15 | Thick Glasses | Abilities +12% damage | Very thick round spectacles magnifying a tiny glowing spell into a huge one |
| `pre_warmed@3x.png` | Wizard · 30 | Pre-Warmed | Starts each fight behind a barrier | A purple bubble with a teapot steaming inside it |
| `pyromaniac@3x.png` | Wizard · 45 | Pyromaniac | Burns last longer and hit harder | A box of matches with one lit and the rest smouldering, an eager grin reflected in the flame |
| `absent_minded@3x.png` | Wizard · 60 | Absent-Minded | 10% chance an ability doesn't go on cooldown | A spellbook left open with a sock as a bookmark, a spell still fizzing off the page |
| `overthinker@3x.png` | Wizard · 75 | Overthinker | Abilities recharge 15% faster | A wizard hat with gears and question marks spinning above it |
| `show_off@3x.png` | Wizard · 90 | Show-off | +20% crit chance on abilities | A wand doing a sparkly flourish, stars tracing a curly loop |
| `early_riser@3x.png` | Ranger · 15 | Early Riser | +10% attack speed | A rooster on a fence post at dawn, a bow leaning against it |
| `chicken_whisperer@3x.png` | Ranger · 30 | Chicken Whisperer | Chickens are tougher and stay longer | A ranger's hand gently on a hen's head, the hen looking smug, a tiny heart |
| `patient_hunter@3x.png` | Ranger · 45 | Patient Hunter | The first ability of each fight does double damage | A ranger crouched in tall grass, an hourglass beside them, the bow half-drawn |
| `keen_eye@3x.png` | Ranger · 60 | Keen Eye | +8% crit | A hawk-feather fletched arrow with an eye-shaped glint on the arrowhead |
| `take_the_shot@3x.png` | Ranger · 75 | Take the Shot | Each kill cuts every cooldown by 3s | A goblin hat with an arrow through it, the arrow's tail still quivering |
| `volley_expert@3x.png` | Ranger · 90 | Volley Expert | Area abilities +30% | A quiver bursting with far too many arrows, fanned out like a peacock's tail |

## Status badges

The combat HUD shows small round badges for statuses. Seven new ones exist as flat vector placeholders in `apps/mobile/art-src/status/` (`bleed`, `poison`, `vulnerable`, `weakened`, `focused`, `lifesteal`, `grudge`), exported as 96×96 px PNGs to `apps/mobile/assets/art/status/*@3x.png`.

They follow the existing badges: a red ring for something bad, a green ring for something good, and a dark inner disc with one symbol. If you repaint them, keep that structure and size so they still read at 20 px. Don't run `scripts/export-icons.mjs` for these, because it regenerates the painted icons too. Export the badges on their own.

## Wiring

- **Abilities:** once a file exists, add a line to `ABILITY_ICONS` in `apps/mobile/src/combat/art/abilityIcons.ts`, for example `cleave: require('../../../assets/art/icons/cleave.png'),`. Metro picks up the `@3x` file by itself.
- **Passives:** add a line to `PASSIVE_ICONS` in `apps/mobile/src/combat/art/passiveIcons.ts`, for example `thick_skull: require('../../../assets/art/passives/thick_skull.png'),`. It replaces the stat-icon stand-in.
- **Status badges:** already wired. Replacing the PNG is enough.

Don't add an entry before its file exists, because the bundle fails on a missing `require`.

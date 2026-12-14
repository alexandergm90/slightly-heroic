# The Darkwood Forest: art brief

Everything the Forest still needs drawn, plus the Mine's four new level-5 weapons. The Forest is built and playable on stand-ins (`docs/darkwood-spec.md` §11): this brief replaces them. It follows the Mine's brief (`docs/dungeon-art-prompt.md`), so the sizes, folders and part conventions are the same; where this one says "as for the Mine", that file has the detail.

**Already done:** the selection card and the overview header (`assets/art/dungeons/darkwood_forest_card.webp`, `darkwood_forest_header.webp`). The header settles how the Forest and the Tax Collector look, and everything below should match it.

## Style

Same as the Mine, the town and the Tipsy Hen: hand-painted, warm dark outlines, slightly exaggerated shapes, funny rather than grim.

**The Forest's palette, taken from the header:**
- deep teal-green shadows, moss greens, warm brown earth;
- orange-capped mushrooms as the warm accent;
- glowing amber eyes in the hollows;
- a cool moonlit sky.

The Mine is warm amber lantern light; the Forest is cool green with small warm accents. Nothing should look like it came from the Mine except Gerald.

**The Tax Collector, as in the header:**
- stout, red nose, big grey-brown moustache, pince-nez;
- burgundy and cream striped doublet and breeches, a short burgundy cape;
- a plumed burgundy hat with one big yellow feather and one white;
- a gold chain with a hen medallion;
- a money bag on his belt, buckled shoes, white stockings;
- smug, open-handed, delighted to see you.

Every piece of his below follows this, not the ermine cloak and grey curls his stand-in puppet wears today.

## 1. The fight background

The scene behind every Forest fight. Today it borrows the Tavern's woods (`assets/art/locations/woods/arrival.jpg`).

| | |
|---|---|
| File | `apps/mobile/assets/art/darkwood.webp` |
| Size | 1650 × 1100 px, WebP |
| Framing | as `assets/art/mine.webp`: a stage seen side-on. A flat, readable ground band across the lower third where the fighters stand (hero on the left, enemies on the right), and the interest above and behind them |
| Content | a clearing on a forest road. Twisted old trees framing both sides, roots crossing the ground at the edges (never in the middle of the floor), mossy boulders, orange mushrooms, a glimpse of the road winding off into deeper woods, two or three pairs of glowing eyes in the dark between the trunks. Night, but bright enough that the fighters read clearly against it |
| Keep clear | the middle of the ground band, and the top 15% (the boss bar sits there). No characters, animals or text: the app draws the fighters and adds fireflies as a moving layer |
| Light | a soft cool moonlight from upper right, a little warm glow from the mushrooms. Fighters are lit by the app, so no strong pools of light where they stand |

**Wiring:** point `DUNGEON_SCENES.darkwood_forest.image` at it in `apps/mobile/src/dungeons/ui.tsx` (keep `fireflies: true`).

## 2. The beasts: wolves and boars

They're drawn in code today from plain shapes (`quadruped()` in `apps/mobile/src/combat/rigs.ts`). The painted versions follow the giant rat's parts (`art-src/characters/giant_rat/`): an SVG per part in `apps/mobile/art-src/characters/<name>/`, in rig units at 8 px per unit, origin on the ground under the body, facing right.

| Part | What | Pivot (moves around) |
|---|---|---|
| `torso` | body, belly, ruff or bristles | the hips |
| `head` | head with ears and jaw, mouth slightly open | the neck, at the front top of the body |
| `tail` | tail | the base of the tail |
| `armFront`, `armBack` | the front legs, near and far | the shoulder |
| `legFront`, `legBack` | the hind legs, near and far | the hip |
| `eyes_open`, `eyes_wide`, `eyes_worried`, `eyes_happy`, `eyes_hurt`, `eyes_dizzy`, `eyes_dead` | eyes only, for expressions | on the head |

The far legs (`armBack`, `legBack`) are a shade darker than the near ones. Leave a transparent gutter around every part.

**Sizes, in rig units** (from the code, so the joints line up):
- **Darkwood Wolf**: body 64 long and 24 deep, legs 24 to the hip. Lean, grey (`#6d7380`) with a pale belly, a scruffy neck ruff, a long muzzle, a hungry grin. It's the wolf on the selection card.
- **Wild Boar**: body 74 long and 34 deep, legs 18 to the hip, drawn 1.05× bigger. Barrel-shaped, brown (`#7a5236`), bristly ridge along the spine, small tusks, a flat snout, a permanently offended face.

**Elites and the mini-boss** reuse the base parts with one extra layer each, as the Mine's elites do:

| Who | Base | Extra |
|---|---|---|
| **The Alpha** | wolf, bigger | a scar across one eye (a replacement `head`), a bigger, darker ruff over the body |
| **Wolf Pup** | wolf, drawn at 0.6×, lighter fur | no extra art: the code shrinks and tints the wolf. A rounder `head` with big ears would sell it, if there's time |
| **The Razorback** | boar | a saddle of long, sharp, armour-like bristles along the back (it reflects damage: the bristles should look like they'd hurt to hit) |
| **Old Tusk** | boar, 1.35× | grey and grizzled fur, one tusk broken off short, a mud-caked belly, a notched ear, an old arrow stuck in his rump. A replacement `head` |

**Wiring** needs a developer: painted quadrupeds aren't supported yet (the painted bodies today are hero, goblin and rat). Add `wolf` and `boar` bodies next to `giant_rat` in `rigs.ts`, keeping the joint positions from the `WOLF` and `BOAR` options, then run `npm run export-art`.

## 3. Bandits and tax officials

These six are built on the hero's body and dressed from the hero's wardrobe (`apps/mobile/src/combat/humanoidLooks.ts`), so they animate like heroes and need **worn art**, not rigs. Most of what they need is the Forest's own gear (section 9), so one drawing serves both the item and the enemy.

**Once these exist, the developer swaps them into the outfits:**

| Enemy | Wears today (stand-ins) | Should wear |
|---|---|---|
| Bandit Cutpurse | rogue bandana, scoundrel leathers, two rusty daggers | Bandit's Bandana, Moth-Eaten Wolf Pelt, Bandit's Shiv, Spare Dagger (Not Yours) |
| Bandit Crossbowman | ranger hood, woodland jerkin, hunter's bow | Mushroom Cap Hood, Leather Brigandine, Crossbow of Making a Point |
| Bandit Lieutenant | supervisor helmet, leather jerkin, the Rat Monarch's toothpick | the **Lieutenant's feathered cap** (below), Leather Brigandine, Dagger of Plausible Deniability, Spare Dagger (Not Yours) |
| Junior Tax Assessor | hi-vis vest, work boots, clipboard | the **Assessor's outfit** (below) and the Foreman's Clipboard |
| Debt Collector | pot helmet, tin armour, work sword, plank shield | the **Debt Collector's uniform** (below), work sword, plank shield |
| The Tax Collector | Grubbert's ermine cloak, steel-toe boots, divining rod, clipboard | **his own outfit** (below), plus his props during specials |

**Enemy-only pieces** (worn art, same rules as section 9; not items, so no icons):

| Folder or file | Slot | Look |
|---|---|---|
| `lieutenant_cap.svg` | head | a jaunty bandit's cap with a long stolen peacock feather, worn at an angle. He thinks he's dashing |
| `assessor_outfit/` | chest | a cheap brown suit one size too big, a lanyard with an ID card reading "JUNIOR", a pen behind the ear (on the head, see below) |
| `assessor_visor.svg` | head | a green accountant's visor with a pencil tucked into it |
| `debt_collector_uniform/` | chest | a dull grey-brown uniform with brass buttons, a "COLLECTIONS" armband, sleeves too long. Matching, joyless |
| `debt_collector_cap.svg` | head | a flat peaked cap with a little tin badge shaped like a coin |
| `tax_collector_doublet/` | chest | the header's burgundy and cream striped doublet, short cape, gold chain and hen medallion, money bag at the belt. Torso, both sleeves (puffed, striped) |
| `tax_collector_hose/` | feet | striped breeches, white stockings, buckled black shoes, as in the header |

The Tax Collector's hat is the Collector's Feathered Hat from his loot (section 9), drawn once for both. His body is already stout (the rig is widened in code); draw his chest pieces to fill a torso about 1.2× the hero's width.

**His face:** he uses the hero's head with a moustache and a grey hairstyle from the character creator. If the header's red nose and pince-nez matter, add `tax_collector_face.svg` (head layer: nose, pince-nez, moustache) to `art-src/characters/accessories/`.

## 4. The Tax Collector's props

Held in his hand while he winds up a special. Drawn as main-hand worn art: grip at the front fist, about (-6, -49), slightly oversized.

**Wiring needs a developer:** the fight can't swap what an enemy holds per special yet. The closest existing feature is `phaseProp`, which only throws one prop off at a phase change (Grubbert's crown). Until that's built, the scroll can stand as his everyday main-hand item in place of the stand-in divining rod.

| File | Special | Look |
|---|---|---|
| `collector_scroll.svg` | Itemised Bill (six hits, each a line on the bill) | the header's scroll: long, unrolling down to the ground in loops, a red wax seal, columns of tiny figures |
| `collector_magnifier.svg` | Audit (strips your buffs) | a big brass magnifying glass with an eye looming through it |
| `collector_whistle.svg` | Debt Collectors (calls two) | a brass whistle on a chain, mid-blast, little sound lines |
| `collector_eraser.svg` | Writes Off Losses (heals himself) | a huge pink eraser, half worn away, crumbs falling |

## 5. Portraits

For the first-meeting card and the boss bar. Until each lands, the game draws a face from the puppet.

| | |
|---|---|
| Size | 192 × 192 PNG, round-crop friendly: the face centred, nothing important in the corners |
| Style | as `assets/ui/giant_rat.png` and `king_grubbert.png`: head and shoulders, three-quarter view, looking at the viewer |
| Files | `apps/mobile/assets/ui/<rig>.png`; register each in `combat/art/ui.ts` and add it to `ENEMY_PORTRAITS` in `CombatPlayground.tsx` |

| File | Who | Face |
|---|---|---|
| `darkwood_wolf.png` | Darkwood Wolf | hungry grin, one ear flicked back |
| `wild_boar.png` | Wild Boar | offended, snorting |
| `the_alpha.png` | The Alpha | scarred eye, big ruff, unimpressed |
| `razorback.png` | The Razorback | bristles up, glaring |
| `old_tusk.png` | Old Tusk | grizzled, broken tusk, a long grudge |
| `bandit_cutpurse.png` | Bandit Cutpurse | bandana up to the nose, shifty eyes, holding up someone else's purse |
| `bandit_crossbowman.png` | Bandit Crossbowman | mushroom-cap hood, squinting down a crossbow |
| `bandit_lieutenant.png` | Bandit Lieutenant | the feathered cap, a smug little moustache, a dagger twirled in his fingers |
| `junior_tax_assessor.png` | Junior Tax Assessor | the visor and lanyard, nervous and eager, clutching a clipboard |
| `debt_collector.png` | Debt Collector | the uniform cap, miserable, a stamp in his hand |
| `tax_collector.png` | The Tax Collector | the header's face: plumed hat, pince-nez, moustache, delighted |

The Wolf Pup has no portrait: it never gets a first-meeting card.

## 6. Special icons

Shown on the cast bar while an enemy winds up. 102 × 102 PNG, transparent, the same frame and style as `assets/ui/special_royal_tantrum.png`. File `apps/mobile/assets/ui/special_<id>.png`, registered in `combat/art/ui.ts` and `SPECIAL_ICONS` in `CombatPlayground.tsx`.

| File | Who | Look |
|---|---|---|
| `special_boar_charge.png` | boars | a boar head-down, dust cloud behind, speed lines |
| `special_pocket_flurry.png` | Cutpurse, Lieutenant | three hands reaching into one pocket, a coin flipping out |
| `special_pinning_bolt.png` | Crossbowman | a crossbow bolt with an icy blue tip pinning a boot to the ground |
| `special_howl.png` | The Alpha | a wolf head howling at a moon, two small pup heads below |
| `special_unstoppable_charge.png` | Old Tusk | a huge tusked head smashing through a tree trunk |
| `special_mud_wallow.png` | Old Tusk | a happy boar rolling in a mud puddle, little green healing sparkles |
| `special_preliminary_audit.png` | Junior Tax Assessor | a small rubber stamp mid-thump: "PENDING" |
| `special_itemised_bill.png` | The Tax Collector | the long scroll unrolling, a quill ticking lines off |
| `special_audit.png` | The Tax Collector | the magnifying glass over a glowing buff icon, which is cracking |
| `special_debt_collectors.png` | The Tax Collector | the brass whistle, two flat peaked caps popping up behind it |
| `special_writes_off_losses.png` | The Tax Collector | the pink eraser rubbing out a red number, green sparkles |

## 7. Event pictures

Shown in the event panel. 512 × 512 PNG, as the Mine's vignettes (`assets/ui/dungeon/event_payroll.png`): one scene, a clear silhouette, a little room around it. File `apps/mobile/assets/ui/dungeon/event_<id>.png`, registered in `VIGNETTES` in `dungeons/EventPanel.tsx`.

| File | Event | Picture |
|---|---|---|
| `event_toll_bridge.png` | The Toll Bridge | a bandit behind a cashbox on a stool, a sign reading TOLL, a stream with no bridge over it at all |
| `event_witch_cottage.png` | Definitely Not a Witch's Cottage | a gingerbread cottage with icing on the roof, a sign reading DEFINITELY NOT A WITCH, a pointed hat visible through the window |
| `event_fairy_ring.png` | The Fairy Ring | a perfect ring of glowing mushrooms at night, tiny lights hovering over it, one of them visibly rolling its eyes |
| `event_bandit_camp.png` | The Bandit Camp, After Dark | a low campfire, two bandits snoring against a log, a heap of very obviously stolen things (a grandfather clock, a goat, a church bell) |
| `event_forest_outlet.png` | Honest Gerald's Forest Outlet | Gerald from the Mine (the same merchant as `event_merchant.png`) with a handcart of wolf pelts and a sign reading "GENTLY PRE-OWNED" |
| `event_lost_inspector.png` | The Lost Tax Inspector | the Junior Tax Assessor alone in the trees, clipboard under his arm, holding a compass upside down |

## 8. Item icons

The Forest's thirty items and the Mine's four new weapons, in the bag, shop and loot screens. 192 × 192 PNG, transparent, same lighting and outline as `assets/art/items/icons/`, the item alone at a slight angle. File name = item id, in `apps/mobile/assets/art/items/icons/`, registered in `ICONS` in `src/gear/art.ts`. Long thin weapons may need an entry in `ICON_DIAGONAL` in the same file. Until each lands, the item borrows its worn drawing as an icon, or shows the slot's outline if it has none.

### The Forest

| Id | Name | Look |
|---|---|---|
| bandits_bandana | Bandit's Bandana | a red-and-black patterned bandana, knotted, a cheap mask feel |
| moth_eaten_wolf_pelt | Moth-Eaten Wolf Pelt | a grey wolf pelt worn as a cloak, the head still on, holes in it, a moth fluttering off |
| muddy_hunting_boots | Muddy Hunting Boots | tall brown boots caked in mud to the knee, a leaf stuck on one |
| foragers_hatchet | Forager's Hatchet | a small hatchet with a wicker basket of mushrooms hanging off the handle |
| boar_tusk_buckler | Boar-Tusk Buckler | a small round wooden buckler with two boar tusks bolted on the front |
| cutpurses_gloves | Cutpurse's Gloves | fingerless black gloves, mismatched, one with a ring still on it |
| spare_dagger_not_yours | Spare Dagger (Not Yours) | a fancy little dagger with someone else's initials engraved, poking out of a boot |
| ring_of_questionable_ownership | Ring of Questionable Ownership | a gold ring with a large gem, a torn price tag still tied to it |
| leather_brigandine | Leather Brigandine | a studded leather jacket, rows of rivets, someone's initials scratched in |
| mushroom_cap_hood | Mushroom Cap Hood | a hood that is a big red-and-white spotted mushroom cap, softly glowing underneath |
| woodcutters_axe | Woodcutter's Axe | a long-handled felling axe, a few leaves stuck to the blade |
| bandits_shiv | Bandit's Shiv | a short crude blade wrapped in a tax receipt as a grip |
| staff_of_overgrowth | Staff of Overgrowth | a gnarled wooden staff sprouting leaves and a little flower at the top |
| crossbow_of_making_a_point | Crossbow of Making a Point | a compact wooden crossbow, the bolt's tip shaped like a pointing finger |
| alphas_fang_necklace | Alpha's Fang Necklace | one huge wolf fang on a leather thong, a tuft of grey fur at the knot |
| old_tusks_tusk | Old Tusk's Tusk | a great curved yellowed tusk mounted on a heavy club handle |
| razorback_greaves | Razorback Greaves | dark leather leg armour with rows of stiff bristles down the front |
| staff_of_eminent_domain | Staff of Eminent Domain | a tall staff topped with a crown and a little "PROPERTY OF THE CROWN" tag |
| poachers_longbow | Poacher's Longbow | a dark yew longbow with a dangling, faded "licence" tag |
| dagger_of_plausible_deniability | Dagger of Plausible Deniability | an elegant dagger, half-hidden behind a pair of innocent white gloves |
| druids_moss_robe | Druid's Moss Robe | a green robe of living moss, a small fern growing at the shoulder, a frog peeking from the hem |
| tome_of_forest_law | Tome of Forest Law | a thick moss-green law book with brass corners, the open page reading "NO" |
| quiver_of_borrowed_arrows | Quiver of Borrowed Arrows | a quiver of mismatched arrows, each with a different coloured fletching and a name tag |
| gauntlets_of_firm_repossession | Gauntlets of Firm Repossession | heavy iron gauntlets, one clutching a small sack of someone's belongings |
| helm_of_the_unpaid_hedge_knight | Helm of the Unpaid Hedge Knight | a battered knight's helm, the plume moulting, an IOU note tucked in the visor |
| ink_stained_gloves | Ink-Stained Gloves | white clerk's gloves, fingertips black with ink, a quill pinched between two fingers |
| pendant_of_compound_interest | Pendant of Compound Interest | a gold pendant with a coin inside a coin inside a coin, glowing faintly |
| collectors_feathered_hat | The Collector's Feathered Hat | the header's burgundy plumed hat: one big yellow feather, one white, a gold band |
| coat_of_many_pockets | Coat of Many Pockets | the header's burgundy and cream striped doublet and cape, every surface sewn with bulging pockets, coins spilling from one |
| ring_of_absolute_exemption | The Ring of Absolute Exemption | a heavy gold ring set with a red wax seal stamped "EXEMPT", glowing (it's the legendary: give it a soft golden aura) |

### The Mine's level-5 weapons

| Id | Name | Look |
|---|---|---|
| shovel_of_reasonable_force | Shovel of Reasonable Force | a sturdy miner's shovel, the blade dented in the exact shape of a goblin's head |
| lockpick_mostly_a_knife | Lockpick (Mostly a Knife) | a short knife whose blade ends in a lockpick hook, a ring of tiny keys on the pommel |
| candle_on_a_stick | Candle on a Stick | a plain wooden pole with a fat lit candle stuck on top, wax dripping down the stick |
| rat_gut_shortbow | Rat-Gut Shortbow | a small crooked bow, the string ending in a little rat tail, a rat's ear tied on as decoration |

## 9. Worn art (the gear on the hero, and on the humanoid enemies)

The icons above are the item in the bag. This section is the item **on the hero**. Until it's drawn, each of these items borrows a stand-in drawing (its `visual` in `packages/game-data/src/items.ts`, listed in `WORN_STAND_INS`).

**How it's built**, exactly as for the Mine (`docs/dungeon-art-prompt.md`, "Worn art"):
- **Folders:** SVG in `apps/mobile/art-src/items/`, in rig units. The hero is about 118 units tall, feet at y = 0, facing right.
- **Main hand:** grip at the front fist, about (-6, -49), slightly oversized. Copy the framing of `rusty_work_sword.svg` for blades, `crooked_staff.svg` for staffs and `hunters_bow.svg` for bows.
- **Off hand:** grip at the back fist, about (31, -55). Quivers go on the back instead (see below).
- **Head:** one image sitting on the head, top of head about y = -113.
- **Chest:** three overlays, `torso`, `armFront` and `armBack`.
- **Feet:** two overlays, `legFront` and `legBack` (trousers and boots together).
- **Wiring each finished item:**
  - add it to `WORN_ART` in game-data and to `ITEMS` in `apps/mobile/src/combat/equipment.ts`;
  - point the item's `visual` at it and take it out of `WORN_STAND_INS`;
  - run `npm run export-art`.

### Main hand (13)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `foragers_hatchet.svg` | Forager's Hatchet (Warrior) | small hatchet, mushroom basket swinging from the handle | rusty_shortsword |
| `woodcutters_axe.svg` | Woodcutter's Axe (Warrior) | long felling axe held near the end, head forward | pickaxe_of_mild_industry |
| `old_tusks_tusk.svg` | Old Tusk's Tusk (Warrior) | a great curved tusk on a club handle, point forward | union_approved_pickaxe |
| `bandits_shiv.svg` | Bandit's Shiv (Rogue) | short crude blade, receipt-wrapped grip | rusty_dagger |
| `dagger_of_plausible_deniability.svg` | Dagger of Plausible Deniability (Rogue) | slim elegant dagger, a white glove over the grip | rat_monarchs_toothpick |
| `staff_of_overgrowth.svg` | Staff of Overgrowth (Wizard) | gnarled staff upright, leaves and a flower sprouting at the top | crooked_staff |
| `staff_of_eminent_domain.svg` | Staff of Eminent Domain (Wizard) | tall staff upright, a crown on top, a tag on a string | divining_rod |
| `crossbow_of_making_a_point.svg` | Crossbow of Making a Point (Ranger) | compact crossbow held level at the front fist; it uses the bow pose, so the stock sits where the bow's grip would | hunters_bow |
| `poachers_longbow.svg` | Poacher's Longbow (Ranger) | tall dark longbow, upright like `hunters_bow.svg`, licence tag dangling | dynamite_tipped_longbow |
| `shovel_of_reasonable_force.svg` | Shovel of Reasonable Force (Warrior, the Mine) | miner's shovel held near the end, blade forward, goblin-shaped dent | pickaxe_of_mild_industry |
| `lockpick_mostly_a_knife.svg` | Lockpick (Mostly a Knife) (Rogue, the Mine) | short knife with a pick hook, tiny key ring | rusty_dagger |
| `candle_on_a_stick.svg` | Candle on a Stick (Wizard, the Mine) | a plain pole held upright like a staff, a lit candle on top | unlit_dynamite_wand |
| `rat_gut_shortbow.svg` | Rat-Gut Shortbow (Ranger, the Mine) | small crooked bow, upright, rat-tail string end | worn_bow |

### Off hand (4)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `boar_tusk_buckler.svg` | Boar-Tusk Buckler (Warrior) | small round wooden buckler, two tusks bolted on | plank_shield |
| `spare_dagger_not_yours.svg` | Spare Dagger (Not Yours) (Rogue) | fancy little dagger with engraved initials, gripped like `rusty_dagger_off` | rusty_dagger_off |
| `tome_of_forest_law.svg` | Tome of Forest Law (Wizard) | thick green law book held open in the back fist, "NO" on the page | dog_eared_spellbook |
| `quiver_of_borrowed_arrows.svg` | Quiver of Borrowed Arrows (Ranger) | quiver **on the back**, mismatched fletchings with name tags | quiver_of_mostly_arrows |

The quiver goes on the back, like the Mine's quivers: the Ranger pulls the bowstring with the back hand.

### Head (4)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `bandits_bandana.svg` | Bandit's Bandana | red-and-black bandana tied over the head, a tail of knot at the back. It also pulls up over the nose: draw the mask part as a separate `bandits_bandana_mask.svg` on the face layer if it can be done cleanly | rogue_bandana |
| `mushroom_cap_hood.svg` | Mushroom Cap Hood | a spotted red mushroom cap sitting on the head like a hood, wider than the head | ranger_hood |
| `helm_of_the_unpaid_hedge_knight.svg` | Helm of the Unpaid Hedge Knight | battered closed helm, moulting plume, IOU in the visor | goblin_supervisor_helmet |
| `collectors_feathered_hat.svg` | The Collector's Feathered Hat | the header's plumed burgundy hat; also the Tax Collector's own | wizard_hat |

### Chest (4): torso, armFront, armBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `moth_eaten_wolf_pelt/` | Moth-Eaten Wolf Pelt | a grey pelt over the shoulders, the wolf's head as a hood hanging at the back, holes, a plain shirt beneath. Bare-ish shirt sleeves | woodland_jerkin |
| `leather_brigandine/` | Leather Brigandine | studded brown leather jacket, rows of rivets. Leather sleeves | patched_leather_jerkin |
| `druids_moss_robe/` | Druid's Moss Robe | a long green moss robe to the knees, little ferns, wide sleeves | apprentice_robe |
| `coat_of_many_pockets/` | Coat of Many Pockets | the header's striped doublet and cape, covered in bulging pockets. Puffed striped sleeves | grubberts_ermine_cloak |

### Feet (2): legFront, legBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `muddy_hunting_boots/` | Muddy Hunting Boots | tall brown boots muddy to the knee, green trousers | dusty_work_boots |
| `razorback_greaves/` | Razorback Greaves | dark leather leg armour with stiff bristles down the shins | tin_greaves |

**Not drawn on the hero, by design:** gloves, rings and amulets. The Cutpurse's Gloves, Ink-Stained Gloves, Gauntlets of Firm Repossession, Alpha's Fang Necklace, Pendant of Compound Interest and both rings need only their icons.

## Totals

| Piece | Count | Section |
|---|---|---|
| Fight background | 1 | 1 |
| Beasts: wolf and boar parts with expressions | 2 sets | 2 |
| Beast extras: the Alpha, the Razorback, Old Tusk | 3 | 2 |
| Enemy-only worn pieces | 7 | 3 |
| The Tax Collector's props | 4 | 4 |
| Portraits | 11 | 5 |
| Special icons | 11 | 6 |
| Event pictures | 6 | 7 |
| Item icons | 34 | 8 |
| Worn art | 27 | 9 |

**Suggested order** (most seen first):
1. the background;
2. the Tax Collector (outfit, hat, props, portrait, special icons);
3. the bandits' gear, which dresses both the enemies and the loot;
4. the wolf and boar;
5. everything else.

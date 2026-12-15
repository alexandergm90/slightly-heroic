# The Forgotten Crypt: art brief

Everything the Crypt still needs drawn. The Crypt is built and playable on stand-ins (`docs/crypt-spec.md` §8–§10): plain-shape undead drawn in code, the Mine's fight background, item drawings borrowed from other dungeons. This brief replaces them. It follows the Mine's and the Forest's briefs (`docs/dungeon-art-prompt.md`, `docs/darkwood-art-prompt.md`), so sizes, folders and part conventions are the same; where this one says "as for the Forest", that file has the detail.

**Already done:** nothing. Unlike the Forest, the Crypt has no card or header yet, so those come first (section 1): they settle how the Crypt and Sir Restin look, and everything after should match them.

**To see the stand-ins moving:** the plain `/combat` screen in the app has three practice fights, **Crypt** (Pensioner, Ghost, Archer), **Recruiter** and **Restin**. The shapes in `apps/mobile/src/combat/undeadRigs.ts` are only placeholders, but their proportions, joints and props are what the painted versions replace.

## Style

Same as the Mine, the Forest and the Tipsy Hen: hand-painted, warm dark outlines, slightly exaggerated shapes, **funny rather than grim**. The joke of the Crypt is death as an administrative inconvenience: nobody here is evil, they're all just still at work. Skeletons in cardigans, not horror.

**The Crypt's palette:**
- cold violet and blue-grey stone in the shadows;
- warm candlelight as the accent (candelabras, candle stubs on every ledge, wax drips);
- bone ivory (`#e9e3cd`) for skeletons, with pale cyan glowing eye sockets (`#9fe8ff`);
- sickly sage green (`#a3b47f`) for zombie skin;
- ghosts in a pale, slightly see-through blue-white;
- dust, cobwebs, and a lot of filing cabinets.

The Mine is warm amber, the Forest cool green; the Crypt is cold violet with small warm candle accents. Nothing should look like the Mine or the Forest, except Gerald.

**Recurring look, everywhere:** the office of the dead. Filing cabinets, in-trays, rubber stamps, forms, name badges and lanyards, carriage clocks and long-service medals, a tea urn. The Crypt is a workplace.

## 1. Selection card and overview header

As for the Mine and the Forest (`docs/dungeon-art-prompt.md`, "Cards" and "Overview headers").

| | Card | Header |
|---|---|---|
| File | `apps/mobile/assets/art/dungeons/forgotten_crypt_card.webp` | `apps/mobile/assets/art/dungeons/forgotten_crypt_header.webp` |
| Size | 1500 × 600 px, WebP | 1500 × 640 px, WebP |
| Layout | left 60% darker and calm (the app writes the title there); right 40% the signature enemy, waist up, looking at the viewer | the same place, wider, with the boss standing in it; bottom-left third calm for the boss name |
| Content | a vaulted crypt corridor: stone arches, candles in niches, a row of filing cabinets labelled with years (1347, 1348…), cobwebs. On the right, a **Skeleton Pensioner** in his cardigan and flat cap, leaning on a walking stick, holding a carriage clock, looking politely put-upon | the **family vault**: Sir Restin Pieces standing guard in front of a stone sarcophagus, lance upright, kite shield on his arm, great helm with a sad drooping plume. Around him: a tea urn on a trestle table, an in-tray overflowing with unprocessed death certificates, a sign reading NONE SHALL PASS (BY ORDER, 1347) |
| Don't | text, logos, frames, UI | |

**Sir Restin's look, settled here and used everywhere after:**
- a skeleton knight, tall (drawn 1.5× in fights), in **mismatched** armour: pieces from three different centuries;
- a great helm, a little dented, with a tired red plume and a thin visor slit; cyan glow through the slit;
- a faded blue tabard with a gold diamond (his family's arms);
- a long ceremonial lance with a gold grip, and a blue kite shield with a gold cross;
- dutiful, stiff, faintly offended. He's not a villain: he's the last employee who never got the memo.

**Wiring:** add `forgotten_crypt` next to `darkwood_forest` in `DUNGEON_BANNERS` (card and header) in `apps/mobile/src/dungeons/ui.tsx`.

## 2. The fight background

The scene behind every Crypt fight. Today it falls back to the Mine's painting.

| | |
|---|---|
| File | `apps/mobile/assets/art/crypt.webp` |
| Size | 1650 × 1100 px, WebP |
| Framing | as `assets/art/mine.webp` and `darkwood.webp`: a stage seen side-on. A flat, readable stone floor across the lower third where the fighters stand (hero on the left, enemies on the right), and the interest above and behind them |
| Content | a crypt hall that has become an office: stone arches and burial niches along the back wall, some niches holding urns and some holding box files. Filing cabinets between the pillars, a noticeboard with curling memos, a candelabra or two, cobwebs in the arches, a doorway into darker vaults on one side. Flagstones with a few cracks and scattered papers at the edges (never in the middle of the floor) |
| Keep clear | the middle of the floor band, and the top 15% (the boss bar sits there). No characters, skeletons, bones on the floor or text: the app draws the fighters, and **bone piles** appear on the floor during fights, so the floor must stay plain enough for them to read |
| Light | cool violet ambient, warm pools of candlelight on the back wall only. Fighters are lit by the app, so no strong light where they stand |

**Wiring:** add `forgotten_crypt: { image: require('../../assets/art/crypt.webp') }` to `DUNGEON_SCENES` in `apps/mobile/src/dungeons/ui.tsx`. If there's time for a moving layer (drifting dust motes, guttering candle flames), say so: the app can add one as it does the Forest's fireflies.

## 3. Painted bodies: skeleton and zombie

Every skeleton and zombie in the Crypt, Sir Restin included, is built on the **hero's body**: same parts, same pivots, same size, so they animate exactly like heroes and wear gear the same way. Draw each body as a full part set in its own folder, copying the hero's files (`apps/mobile/art-src/characters/hero/`) for framing: SVG in rig units, about 118 units tall, feet at y = 0, facing right. Leave a transparent gutter around every part.

| Part | Skeleton (`art-src/characters/skeleton/`) | Zombie (`art-src/characters/zombie/`) |
|---|---|---|
| `head` | an ivory skull, big round cranium, a separate-looking jaw with a row of square teeth, a small dark nose hole. **No hair, no face layer**: the expression is in the eyes | a sage-green bald head, a few strands of hair, stitches across the scalp, a slack, slightly open mouth, one ear a bit lower than the other |
| `torso` | a ribcage over a visible spine, the pelvis below; thin enough that clothes on top read as clothes | a plain grey-blue work shirt with a tear at the belly showing green skin; trousers start at the waist |
| `armFront`, `armBack` | thin arm bones, round elbow and wrist joints, a bony hand | shirt sleeves, green hands, fingers a little curled |
| `legFront`, `legBack` | leg bones, knobbly knees, long flat foot bones | brown trousers, one trouser leg ending above the ankle, bare green feet |
| `eyes_open`, `eyes_wide`, `eyes_worried`, `eyes_happy`, `eyes_hurt`, `eyes_dizzy`, `eyes_dead` | dark eye sockets with a small **pale cyan glow** in each; the glow changes shape for the expression (a slit for worried, an arc for happy, spirals for dizzy, X for dead) | mismatched eyes (one big, one small), filmy yellow-white, tiny pupils |

The far limbs (`armBack`, `legBack`) are a shade darker than the near ones, as on the hero.

**Proportions** (from the stand-ins, so joints line up): shoulder pivot at about (±9, -76), hip at about (±5, -40), neck at (0, -82), head centred near (2, -100).

**Wiring needs a developer:** add `skeleton` and `zombie` bodies next to the hero's in `rigs.ts`, build the `skeleton()` and `zombie()` rigs in `undeadRigs.ts` from them instead of from shapes, then run `npm run export-art`.

## 4. Who wears what

The undead are dressed like humanoid enemies: a body (section 3) plus outfit layers. Pieces that are also Crypt items are drawn once as worn art (section 10) and serve both. **Enemy-only pieces** go in `apps/mobile/art-src/items/` with the same rules as worn art, but they're not items, so they need no icons.

| Enemy | Body | Wears | Enemy-only pieces to draw |
|---|---|---|---|
| **Skeleton Pensioner** | skeleton | a moss-green cardigan with brass buttons, a flat cap, a walking stick | `pensioner_cardigan/` (chest: torso, both sleeves), `flat_cap.svg` (head), `walking_stick.svg` (main hand) |
| **Skeleton Archer** | skeleton | a red lanyard with a laminated "ZERO HOURS" badge, a bone bow, a quiver on the back | `archer_lanyard/` (chest overlay on the torso only, sleeves bare bone), `bone_bow.svg` (main hand, as `hunters_bow.svg`), `archer_quiver.svg` (back, as the Mine's quivers) |
| **The Long-Service Skeleton** | skeleton | a maroon cardigan covered in long-service medals, a paper party hat, a carriage clock under one arm | `long_service_cardigan/` (chest, medals on the torso), `party_hat.svg` (head), `carriage_clock.svg` (off hand) |
| **Shambling Zombie** | zombie | a red lanyard with a "TEMP" badge, arms stretched forward | `temp_lanyard.svg` (chest, torso only). Draw a second pair of arms, `armFront_reach.svg` and `armBack_reach.svg`, held straight out in front, in `art-src/characters/zombie/` |
| **The Ravenous Temp** | zombie | a stained bib reading "STAFF", a fork in his fist, the same reaching arms | `temp_bib.svg` (chest, torso only), `staff_fork.svg` (main hand: an oversized dinner fork) |
| **Mort, the Night Gravedigger** | zombie, 1.3× | a long leather apron, a flat cap, a big muddy shovel | `gravedigger_apron/` (chest), the `flat_cap.svg` from the Pensioner, `morts_shovel.svg` (main hand: long-handled, blade caked in mud) |
| **The Necromancer's Recruiter** | the hero's body (a living man) | black robes with a white collar, a clipboard, a fixed salesman's smile | `recruiter_robes/` (chest, long black robes, wide sleeves), `recruiter_clipboard.svg` (off hand: a clipboard with a form headed "POSITIONS VACANT") |
| **Sir Restin Pieces** | skeleton, 1.5× | the section 1 look | `restin_tabard/` (chest: the blue tabard over a mismatched breastplate, one pauldron bigger than the other), `restin_helm.svg` (head), `restin_lance.svg` (main hand), `restin_shield.svg` (off hand) |

**Sir Restin without his pieces.** At half health he falls apart (section 5); he comes back **without whatever the hero destroyed**. The code hides the missing part, so a few extra drawings make the gaps look intentional:

| File | Folder | What it covers |
|---|---|---|
| `restin_neck_stump.svg` | `art-src/characters/skeleton/` | headless: the top of the spine with a broken-off neck bone, a wisp of cyan glow where the head should be |
| `restin_empty_sleeve.svg` | `art-src/characters/skeleton/` | an empty tabard sleeve hanging limp from the front shoulder, in place of `armFront` and the lance |
| `restin_shield_strap.svg` | `art-src/characters/skeleton/` | shieldless: a broken leather strap dangling from the back wrist |

**Wiring:** the Recruiter's outfit is in `HUMANOIDS` in `humanoidLooks.ts`; the undead outfits are in `undeadRigs.ts`, which needs a developer to swap the shapes for these parts.

## 5. The flying family: ghosts and Sir Restin's pieces

**New rig type.** Flyers have no legs: they hover off the floor and bob slowly, with no shadow (the code does the hover). The ghost body is a sheet that trails into a wispy tail.

**The ghost body** (`art-src/characters/ghost/`), facing right, origin on the ground under the body, about 112 units tall when hovering:

| Part | What | Pivot |
|---|---|---|
| `torso` | the sheet, from the shoulders down into a ragged, flowing tail that ends in two or three wisps above the floor | the middle of the body, (0, -40) |
| `head` | a round sheet-covered head, an "oooo" mouth | the neck, (0, -82) |
| `armFront`, `armBack` | sleeve-flaps of the sheet, no hands, drifting | the shoulder, (±9, -74) |
| `eyes_open`, `eyes_wide`, `eyes_worried`, `eyes_happy`, `eyes_hurt`, `eyes_dizzy`, `eyes_dead` | two tall dark oval eye holes; the shape changes with the expression | on the head |

Pale blue-white, about 90% opaque: see-through at the edges, solid enough to read against the background.

| Who | Base | Extra |
|---|---|---|
| **Haunting Ghost** | ghost | none. A slightly bored ghost doing a job |
| **The Wailing Tenant** | ghost, tinted lilac | a knitted shawl in plum over the shoulders (`tenant_shawl.svg`, over the torso), three pink hair curlers on the head (`tenant_curlers.svg`), a big ring of old keys hanging from one flap (`tenant_keys.svg`). She's been here since the lease began |

**Sir Restin's pieces** fight on their own while he's in bits. Each is a small flying rig with one or two parts, drawn as a matching piece of him:

| Folder | Piece | Parts | Look |
|---|---|---|---|
| `art-src/characters/restin_skull/` | 💀 Skull | `head`, eyes set | his skull with the lower half of the great helm still on, jaw snapping, cyan glow. About 64 units tall when hovering |
| `art-src/characters/restin_sword_arm/` | 🗡️ Sword Arm | `torso` | a bony forearm and hand still gripping a short sword (he keeps a sword for emergencies), the tabard sleeve torn off at the elbow, drifting horizontally |
| `art-src/characters/restin_shield/` | 🛡️ Shield | `torso` | the blue kite shield with the gold cross, a bony hand still holding the strap from behind |

**Wiring needs a developer:** add the ghost and piece rigs from these parts in `undeadRigs.ts` (`ghost()` and `flyer()`), then run `npm run export-art`.

## 6. Resurrection effects

These carry the Crypt's main mechanic, so they have to read on a small phone screen without anyone opening a description.

| File | What | Notes |
|---|---|---|
| `apps/mobile/assets/ui/bone_pile.png` | a skeleton fallen into a heap of bones: skull on top, ribs and long bones crossed, a few small bones scattered, the clothes (cardigan, cap) crumpled underneath. It twitches | 256 × 128 PNG, transparent, seen side-on, sitting on the floor. One generic pile; the code tints it per enemy |
| `apps/mobile/assets/ui/pile_ring.png` | the purple countdown ring drawn around the pile while it counts down | 256 × 256 PNG, transparent: a glowing violet ring with small rune marks, the empty track and the filled arc as **two layers** (`pile_ring_track.png`, `pile_ring_fill.png`) so the app can sweep the fill |
| `apps/mobile/assets/ui/fx_bone_pull.png` | the magic pulling the bones together: small violet sparks and wisps | a sprite sheet, 8 frames in a row, 128 × 128 each |
| `apps/mobile/assets/ui/fx_pile_break.png` | the pile breaking for good: bones scattering outwards, a puff of grave dust | a sprite sheet, 8 frames in a row, 128 × 128 each |
| `apps/mobile/assets/ui/fx_falls_to_pieces.png` | Sir Restin falling apart: armour plates and bones bursting outwards | a sprite sheet, 8 frames in a row, 256 × 256 each |

The **Reassembling…** timer above a pile is text and a bar drawn by the app today (`PileTimer.tsx`); the ring replaces the bar.

**Sound:** the spec wants a distinct sound when a pile breaks for good. The game has no audio yet, so this waits for a sound pass across the whole game.

**Sir Restin is the boss to feature in a trailer:** give his split and reassembly the most care.

## 7. Portraits

For the first-meeting card and the boss bar. As for the Forest: 192 × 192 PNG, round-crop friendly, head and shoulders in three-quarter view, looking at the viewer. File `apps/mobile/assets/ui/<rig>.png`, registered in `combat/art/ui.ts` and added to `ENEMY_PORTRAITS` in `CombatPlayground.tsx`. Until each lands, the game draws a face from the puppet.

| File | Who | Face |
|---|---|---|
| `skeleton_pensioner.png` | Skeleton Pensioner | flat cap, cardigan, a patient sigh, holding up a carriage clock |
| `skeleton_archer.png` | Skeleton Archer | the ZERO HOURS lanyard, drawing the bone bow, resigned |
| `shambling_zombie.png` | Shambling Zombie | TEMP lanyard, mismatched eyes, mouth open mid-groan |
| `haunting_ghost.png` | Haunting Ghost | sheet, "oooo" mouth, slightly bored eyes |
| `necromancers_recruiter.png` | The Necromancer's Recruiter | black robes, a wide salesman's smile, offering you a pen |
| `long_service_skeleton.png` | The Long-Service Skeleton | party hat, chest of medals, proudly holding up his carriage clock |
| `wailing_tenant.png` | The Wailing Tenant | curlers, shawl, mid-wail, waving a rental agreement |
| `ravenous_temp.png` | The Ravenous Temp | bib, fork raised, looking at you like you're the buffet |
| `mort.png` | Mort, the Night Gravedigger | flat cap, muddy shovel over one shoulder, a slow grin |
| `sir_restin.png` | Sir Restin Pieces | the great helm, cyan glow in the slit, the plume drooping, saluting with the lance |

The pieces (Skull, Sword Arm, Shield) and Mort's recruits never get a first-meeting card, so they need no portraits.

## 8. Special icons

Shown on the cast bar while an enemy winds up. As for the Forest: 102 × 102 PNG, transparent, the frame and style of `assets/ui/special_royal_tantrum.png`. File `apps/mobile/assets/ui/special_<id>.png`, registered in `combat/art/ui.ts` and `SPECIAL_ICONS` in `CombatPlayground.tsx`.

| File | Who | Look |
|---|---|---|
| `special_bone_arrow.png` | Skeleton Archer | an arrow with a bone shaft and a jagged bone head, a drip of red |
| `special_grab.png` | zombies | two green hands lunging forward, fingers spread |
| `special_chilling_wail.png` | ghosts, the Wailing Tenant | a ghost mouth wide open, blue frosty sound rings coming out |
| `special_curse_of_unrest.png` | the Recruiter | a violet curse sigil stamped on a form, the ink glowing |
| `special_rehire.png` | the Recruiter | a skeleton hand signing a contract, a green "HIRED" stamp |
| `special_shovel_to_the_face.png` | Mort | a shovel blade swinging, flat side first, mud flying |
| `special_fresh_recruits.png` | Mort | two skeleton hands bursting up out of the earth, a shovel stuck in the mound |
| `special_ceremonial_joust.png` | Sir Restin | a lance point charging straight at the viewer, pennant streaming |
| `special_grave_oath.png` | Sir Restin | a gauntleted hand raised in an oath over a sword, violet curse light around it |

Falls to Pieces and Not Dead Yet use banners, so they need no icons.

## 9. Event pictures

Shown in the event panel. As for the Forest: 512 × 512 PNG, one scene, a clear silhouette, a little room around it. File `apps/mobile/assets/ui/dungeon/event_<id>.png`, registered in `VIGNETTES` in `dungeons/EventPanel.tsx`.

| File | Event | Picture |
|---|---|---|
| `event_unblessed_grave.png` | The Unblessed Grave | a fresh grave with a wooden sign: SIR R. PIECES. DO NOT RESURRECT (AGAIN). A bunch of wilted flowers, a little soil pushed up as if something is thinking about it |
| `event_employment_agency.png` | The Necromancer's Employment Agency | a desk with an in-tray and a bell, a queue of skeletons holding their skulls politely, a form on the desk whose first line reads CAUSE OF DEATH |
| `event_ghost_lease.png` | The Ghost Whose Lease Hasn't Run Out | a ghost in an armchair holding up a long rental agreement, the clause "…OR THE END OF TIME, WHICHEVER IS LATER" circled in red |
| `event_retirement_party.png` | A Retirement Party | a skeleton in a party hat beside a cake with a forest of candles, bunting reading HAPPY RETIREMENT, an unsigned card on the table |
| `event_gerald_burial_goods.png` | Gerald's Previously Owned Burial Goods | Gerald (the same merchant as `event_merchant.png` and `event_forest_outlet.png`) with a coffin on wheels full of urns and goblets, and a sign reading LIGHTLY HAUNTED |
| `event_lost_property.png` | Lost Property (Deceased) | shelves of labelled boxes: LEFT FEMUR, UNCLAIMED. One open box holds a skull wearing a monocle, looking very polite |

## 10. Item icons

The Crypt's thirty items in the bag, shop and loot screens. As for the Forest: 192 × 192 PNG, transparent, the same lighting and outline as `assets/art/items/icons/`, the item alone at a slight angle. File name = item id, in `apps/mobile/assets/art/items/icons/`, registered in `ICONS` in `src/gear/art.ts`. Long thin weapons may need an entry in `ICON_DIAGONAL` in the same file.

| Id | Name | Look |
|---|---|---|
| shroud_hood | Shroud Hood | a hood of thin grey burial cloth, slightly see-through |
| pensioners_slippers | Pensioner's Slippers | worn tartan slippers, the toes rubbed through, a little dust cloud |
| gravediggers_spade | Gravedigger's Spade | a short spade with a muddy blade and a worn wooden T-grip |
| rusty_scalpel | Rusty Scalpel | a long thin surgical scalpel, rusted, a luggage tag reading MEDICALS |
| candelabra_of_mourning | Candelabra of Mourning | a three-branched iron candelabra on a long stem; two of the flames are ghostly blue faces |
| funeral_bow | Funeral Bow (Ribbon Included) | a black lacquered bow with a big black silk ribbon tied at the grip |
| bone_club_of_seniority | Bone Club of Seniority | a thick thighbone club, a small brass plaque reading "30 YEARS" |
| coffin_nail_dagger | Coffin-Nail Dagger | a huge square-headed coffin nail with a leather-wrapped grip, slightly bent |
| staff_of_final_notice | Staff of Final Notice | a black staff with a red-stamped envelope impaled on top, FINAL NOTICE |
| ribcage_longbow | Ribcage Longbow | a longbow made from two curved ribs joined at a vertebra grip, a pale string |
| coffin_lid | Coffin Lid | a narrow wooden coffin lid used as a shield, a brass nameplate (someone else's name), a handle bolted on |
| zombie_hide_jerkin | Zombie-Hide Jerkin | a patched greenish leather jerkin, rough stitches, a faint stink line |
| mourners_gloves | Mourner's Gloves | black lace gloves, one holding a folded handkerchief |
| ring_of_eternal_rest | Ring of Eternal Rest | a silver ring set with a tiny closed eye, a "Zzz" drifting off it |
| epitaph_amulet | Epitaph Amulet | a small slate tablet on a chain, carved HERE LIES, the rest left blank |
| grave_dirt_boots | Grave-Dirt Boots | heavy boots caked in grave soil, a worm peeking out of one |
| shovel_of_the_night_shift | Shovel of the Night Shift | Mort's long shovel, a little lantern hung on the handle, a punch card tucked into the strap |
| recruiters_letter_opener | Recruiter's Letter Opener | a slim silver letter opener with a skull pommel, a sealed envelope spiked on the tip |
| wand_of_necromantic_paperwork | Wand of Necromantic Paperwork | a short black wand with three sheets of carbon paper wrapped round it, violet sparks |
| long_service_bow | Long-Service Bow | an ornate old longbow, a long-service medal hanging from the grip, very well polished |
| undertakers_frock_coat | Undertaker's Frock Coat | a long black frock coat with tails, a tape measure draped over the shoulder |
| veil_of_the_wailing_tenant | Veil of the Wailing Tenant | a lilac lace veil with two pink curlers still caught in it |
| ravenous_fang_ring | Ravenous Fang Ring | a ring with a little set of teeth instead of a gem, mid-bite |
| pouch_of_grave_salt | Pouch of Grave Salt | a small cloth pouch spilling glittering white salt, a faint holy glow |
| morts_muddy_gauntlets | Mort's Muddy Gauntlets | thick leather work gauntlets, caked in mud to the wrist |
| pensioners_pocket_watch | The Pensioner's Pocket Watch | a brass pocket watch, lid open, the hands stopped, "1347" engraved |
| spurs_of_the_final_joust | Spurs of the Final Joust | a pair of old knight's spurs, big rowels, a faint jingle line |
| sir_restins_visor | Sir Restin's Visor | his great helm, dented, the plume drooping, an oil can lying next to it, unused |
| breastplate_of_past_glory | Breastplate of Past Glory | a breastplate polished to a mirror, one big fresh dent in the middle (it's epic: a soft gold rim light) |
| the_clerical_error | The Clerical Error | a heavy ring set with a red wax seal stamped "DECEASED", a death certificate curling around it (it's the legendary: give it a soft golden aura, as the Forest's Ring of Absolute Exemption) |

## 11. Worn art (the gear on the hero, and on the undead)

This section is the item **on the hero**. Until it's drawn, each of these items borrows a stand-in drawing (its `visual` in `packages/game-data/src/items.ts`, listed in `WORN_STAND_INS`). As for the Forest:
- **Folders:** SVG in `apps/mobile/art-src/items/`, in rig units, the hero about 118 units tall, feet at y = 0, facing right.
- **Main hand:** grip at the front fist, about (-6, -49), slightly oversized. Copy `rusty_work_sword.svg` for blades, `crooked_staff.svg` for staffs, `hunters_bow.svg` for bows.
- **Off hand:** grip at the back fist, about (31, -55).
- **Head:** one image on the head, top of head about y = -113.
- **Chest:** three overlays, `torso`, `armFront`, `armBack`.
- **Feet:** two overlays, `legFront`, `legBack` (trousers and footwear together).
- **Wiring each finished item:** add it to `WORN_ART` in game-data and to `ITEMS` in `apps/mobile/src/combat/equipment.ts`; point the item's `visual` at it and take it out of `WORN_STAND_INS`; run `npm run export-art`.

### Main hand (12)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `gravediggers_spade.svg` | Gravedigger's Spade (Warrior) | short spade held near the end, blade forward | pickaxe_of_mild_industry |
| `bone_club_of_seniority.svg` | Bone Club of Seniority (Warrior) | thighbone club, knobbly end forward, brass plaque | goblin_club |
| `shovel_of_the_night_shift.svg` | Shovel of the Night Shift (Warrior) | long shovel held near the end, lantern swinging from the handle | union_approved_pickaxe |
| `rusty_scalpel.svg` | Rusty Scalpel (Rogue) | long thin scalpel, held like a dagger | rusty_dagger |
| `coffin_nail_dagger.svg` | Coffin-Nail Dagger (Rogue) | the big coffin nail, point forward | bandits_shiv |
| `recruiters_letter_opener.svg` | Recruiter's Letter Opener (Rogue) | slim silver blade, skull pommel | dagger_of_plausible_deniability |
| `candelabra_of_mourning.svg` | Candelabra of Mourning (Wizard) | tall candelabra held upright like a staff, three lit candles | crooked_staff |
| `staff_of_final_notice.svg` | Staff of Final Notice (Wizard) | black staff upright, the red envelope on top | staff_of_eminent_domain |
| `wand_of_necromantic_paperwork.svg` | Wand of Necromantic Paperwork (Wizard) | short wand held like the dynamite wand, paper flapping | unlit_dynamite_wand |
| `funeral_bow.svg` | Funeral Bow (Ranger) | black bow upright, ribbon at the grip | worn_bow |
| `ribcage_longbow.svg` | Ribcage Longbow (Ranger) | tall rib bow upright, vertebra grip | hunters_bow |
| `long_service_bow.svg` | Long-Service Bow (Ranger) | tall ornate bow upright, medal hanging | poachers_longbow |

### Off hand (1)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `coffin_lid.svg` | Coffin Lid (Warrior) | the narrow coffin lid held upright on the back arm, nameplate facing out | mine_cart_lid |

### Head (3)

| File | Item | Look | Stand-in today |
|---|---|---|---|
| `shroud_hood.svg` | Shroud Hood | a hood of thin grey cloth over the head, a little see-through at the edges | green_hood |
| `veil_of_the_wailing_tenant.svg` | Veil of the Wailing Tenant | a lilac lace veil over the head and face, curlers visible under it | green_hood |
| `sir_restins_visor.svg` | Sir Restin's Visor | his great helm with the drooping plume (drawn once: also his own helm, `restin_helm.svg` in section 4, can point at it) | helm_of_the_unpaid_hedge_knight |

### Chest (3): torso, armFront, armBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `zombie_hide_jerkin/` | Zombie-Hide Jerkin | a patched greenish leather jerkin, rough stitching. Leather sleeves | leather_brigandine |
| `undertakers_frock_coat/` | Undertaker's Frock Coat | a long black frock coat with tails to the knee, a grey waistcoat, a tape measure round the neck. Black sleeves | coat_of_many_pockets |
| `breastplate_of_past_glory/` | Breastplate of Past Glory | a mirror-polished breastplate with a dent, a faded blue sash, mail sleeves | tin_can_cuirass |

### Feet (3): legFront, legBack

| Folder | Item | Look | Stand-in today |
|---|---|---|---|
| `pensioners_slippers/` | Pensioner's Slippers | tartan slippers, beige trousers with a sharp crease | soft_boots |
| `grave_dirt_boots/` | Grave-Dirt Boots | heavy boots caked in soil to the ankle, dark trousers | dusty_work_boots |
| `spurs_of_the_final_joust/` | Spurs of the Final Joust | tall riding boots with old knight's spurs, grey hose | steel_toe_boots |

**Not drawn on the hero, by design:** gloves, rings and amulets. The Mourner's Gloves, Mort's Muddy Gauntlets, the Ring of Eternal Rest, the Ravenous Fang Ring, the Clerical Error, the Epitaph Amulet, the Pouch of Grave Salt and the Pensioner's Pocket Watch need only their icons.

## Totals

| Piece | Count | Section |
|---|---|---|
| Selection card and overview header | 2 | 1 |
| Fight background | 1 | 2 |
| Painted bodies: skeleton and zombie, with expressions | 2 sets | 3 |
| Zombie reaching arms | 1 pair | 3 |
| Enemy-only worn pieces | 20 | 4 |
| Sir Restin without his pieces | 3 | 4 |
| Ghost body, with expressions | 1 set | 5 |
| The Wailing Tenant's extras | 3 | 5 |
| Sir Restin's flying pieces | 3 | 5 |
| Resurrection effects | 5 (6 files: the ring is two layers) | 6 |
| Portraits | 10 | 7 |
| Special icons | 9 | 8 |
| Event pictures | 6 | 9 |
| Item icons | 30 | 10 |
| Worn art | 22 | 11 |

**Suggested order** (most seen first):
1. the card and header, which settle the look of the Crypt and Sir Restin;
2. the fight background;
3. the skeleton body, the bone pile and the countdown ring: almost every Crypt fight has a skeleton that falls and gets back up;
4. Sir Restin (outfit, pieces, without-piece drawings, portrait, special icons, the falls-to-pieces effect);
5. the zombie and ghost bodies;
6. everything else.

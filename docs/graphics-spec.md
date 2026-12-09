# Slightly Heroic: Combat Graphics Spec

**For:** the agent implementing the combat art pass (Codex).
**Scope:** replace the placeholder vector art in the combat playground with proper, production-style graphics: characters, environment, effects, and combat UI. Keep everything that already works.
**Where to see it:** `npm run web` from the repo root, then open `http://localhost:8093/combat`. Use a phone-sized window (400×860). The scenario chips at the top switch between 1v1, 1v2, 1v3 and the boss.

---

## 1. What we're making

Slightly Heroic is a semi-idle, side-view, portrait-mode RPG. Combat should feel like **a small animated medieval cartoon**. The humour comes from the characters: a poorly equipped hero and goblins who are far too confident. The animations are slightly ridiculous, and there are small touches like a tooth flying out when a goblin dies, a helmet spinning off, or a crown sliding over a king's eyes.

The combat screen is the product's main bet. **Visible equipment and character customisation are major selling points**, so characters must be large and readable, and every equipment slot must be swappable later.

### Art direction

| Aspect | Direction |
|---|---|
| Style | **Vintage European comic-album ink** (settled in the first art pass): bold irregular black contours, angular flat cel shadows, light pen hatching, rich limited colours. Characters stay flat-coloured with cel shadows; painted backgrounds and icons may carry ink texture. |
| Outline | `#2b1d14` (warm near-black). About 2 px at the 1v1 framing. Scale it with the character, don't make it hairline. |
| Proportions | Big heads (about ⅓ of body height), short legs, chunky hands. Goblins: pot bellies, long ears and noses, smug faces. |
| Palette | Warm and earthy, because it's a mine. Keep the current hues as the starting point: hero tunic `#5b7fb5`, skin `#f0c8a0`, goblin green `#7fb04a` / `#5d8a34`, gold `#f2c14e`. Cave background in purples and browns (`#140e18` → `#3b2a31`). |
| Readability | Characters must read clearly against the dark cave, so use slightly warmer and lighter values than the background, and add a soft rim or ground shadow. Equipment silhouettes must be recognisable at 1v3 size, where the hero is about 170 px tall. |
| Tone | Funny, never grim. Enemies are incompetent office workers in a fantasy world (an intern with a mug, a "management stick"). Effects are punchy and bouncy, not gory. |

### Characters in scope

| Id (`rig` key) | Who | Visual notes |
|---|---|---|
| `hero` | **Sir Placeholder** | Cooking-pot helmet (slightly too big, with a handle), blue tunic, belt with a gold buckle, brown trousers and boots. Main hand: the **Rusty Work Sword**, with rust spots. Off hand: **a plank with a nail** as a shield. Hopeful little smile. |
| `goblin` | Goblin | Red tie and a club (possibly a table leg). Smug brow, one prominent tooth. |
| `goblin_guard` | Goblin Guard | Dented bucket helmet, grey chest plate, a pot-lid shield, a club. |
| `goblin_archer` | Goblin Archer | Green hood and a worn bow. Shoots arrows. |
| `goblin_intern` | Goblin Intern | Smaller (about 0.85×). Lanyard with an ID badge, an oversized coffee mug instead of a weapon. Eager. |
| `king_grubbert` | **King Grubbert the Inconvenient** (boss) | 1.8× size. Gold crown with a blue gem, purple cape, white collar with a gold clasp, and **The Management Stick**, a sceptre with a gold-and-red knob. |

Fixed item identities matter. When an item like "Grubbert's Royal Crown" or "The Management Stick" drops later, it must look like the same object the boss carried, so draw each item as its own reusable part.

---

## 2. How rendering works today (read before changing anything)

Everything below is in `apps/mobile/src/combat/`.

| File | Role | Your change |
|---|---|---|
| `rigs.ts` | Data: each character's parts as lists of vector shapes, with pivots. | **Main target.** Move to image-based parts (section 3) while keeping the `PuppetRig` slot structure. |
| `Puppet.tsx` | Draws a rig in Skia. Each part is a `Group` rotated around its pivot, and every transform is derived from animation channels. | Teach it to draw image parts. **Keep all the `useDerivedValue` transforms.** |
| `animations.ts` | The animation channels (`PuppetAnim`) and the functions that drive them (`playMeleeSwing`, `playHit`, `playTantrum`, …). | Only tune timings if needed. Don't rename channels. |
| `Effects.tsx` | Hit effects (spark, slash, burst, heal, quake) as a fixed pool of Skia nodes, plus the camera. | Restyle or replace with sprite effects (section 5). Keep the `fx.*` API. |
| `CaveBackground.tsx` | Background layers and animated torches; `CaveForeground` draws the foreground stalactites and drips. | Replace with painted layers (section 4). |
| `Projectile.tsx` | The arrow, drawn along an arc. | Re-skin. |
| `layout.ts` | Where characters stand and how big they are, by encounter type. | Don't change sizes. Alex has signed off on this framing (section 6). |
| `CombatOverlay.tsx` | HUD built with React Native views: HP bars, floating numbers, cast warning, speech bubble, boss bar, ability buttons. | Re-skin (section 7). |
| `CombatPlayground.tsx` | The screen: playback loop, event choreography, the memoised `SceneCanvas`. | Only touch it to wire in new assets. **Don't add store subscriptions to `SceneCanvas`** (see section 8). |

**Do not touch:** `packages/combat` (the deterministic engine), `packages/game-data` (stats), or the event handling in `stores/combatStore.ts`. Graphics are purely presentation, and the engine has no idea what anything looks like.

### Coordinate system (important)

- **Rig space:** the origin is **at the feet, horizontally centred**. The character **faces right**, and **y grows downward**, so the head is at negative y.
- **Units:** the hero is **118 units** tall (feet to the top of the pot). Goblins are 108 units × `rig.scale` 0.9. The king is 120 units × 0.9 × 1.8 size.
- Enemies are mirrored with `scaleX: -1`, so **draw everything facing right**.
- On screen, size = units × `rig.scale` × `size` × `sceneScale`. `sceneScale` is about 1.6–2.0 on a phone.

### Slots and pivots (the puppet contract)

Each character is built from the same slots. Each part rotates around its **pivot** (given in rig space). Parts are drawn in this order, back to front:

```
legBack
  armBack   (+ offHand, drawn in armBack's space)   ← behind the torso
legFront
torso
  head      (+ eyes / deadEyes / headgear, drawn in head space)
  armFront  (+ mainHand, drawn in armFront's space) ← in front of everything
```

Current pivots, which you may adjust slightly if the art needs it. If you do, update `eyeCenter`, `height` and the hand-item positions to match.

| Slot | Hero pivot | Goblin pivot | Notes |
|---|---|---|---|
| legBack | (-4, -40) | (-4, -30) | Swings while walking. |
| legFront | (5, -40) | (4, -30) | |
| torso | (0, -40) | (0, -30) | The upper body (torso, head, both arms) also bobs and leans around this point. |
| armBack | (-8, -74) | (-10, -64) | Holds `offHand` (shield). |
| armFront | (8, -74) | (9, -64) | Holds `mainHand` (weapon). Rotates a lot, up to about −2.7 rad during charges. |
| head | (0, -82) | (0, -72) | Tilts and shakes. |
| eyes | centre (9, -101) | centre (8, -97.5) | Scaled up to 1.7× for "eyes widen before a big hit". |
| headgear | origin (0, -110) | (0, -110) | Pops off and spins away on death. The king's crown bounces during the tantrum and **slides down about 21 units over the eyes** when stunned. Make sure the crown covers both eyes when shifted down. |

The animation features each slot must support:
- **Arms:** cover the shoulder joint so rotation doesn't open a gap. Round, overlapping shoulders are the cartoon solution.
- **Legs:** overlap the hip under the torso.
- **Mouth:** goblins need a **tooth** that can be hidden. A separate tooth sprite flies out on death (see `losesTooth` and the tooth transform in `Puppet.tsx`).
- **Dead face:** `deadEyes` (X-eyes) replaces `eyes` on death.
- **Stun stars** orbit the head. They're drawn in the puppet; re-skin them.

---

## 3. Character asset pipeline

Use **image parts, not one sprite per pose**: every part is its own transparent image, placed in rig space, and the existing transforms animate them. This keeps equipment swappable and reuses all the current animation code.

### Authoring

- Author each part as an **SVG**. It's vector, diff-able, and easy to regenerate. Source files go in `apps/mobile/art-src/characters/<rig>/<slot>.svg` (for example `hero/torso.svg`, `hero/head.svg`, `hero/eyes_open.svg`, `hero/eyes_dead.svg`).
- **Equipment is a separate part**, never painted onto a body part. Equipment sources go in `apps/mobile/art-src/items/<item_id>.svg`: `rusty_work_sword`, `plank_shield`, `cooking_pot_helmet`, `goblin_club`, `bucket_helmet`, `pot_lid_shield`, `worn_bow`, `coffee_mug`, `grubbert_crown`, `management_stick`, `grubbert_cape`.
- The goblin variants share **one base goblin body** with recoloured skin. Variant clothing (tie, lanyard, chest plate, hood, collar) is a separate `outfit` part drawn over the torso.
- Each SVG's `viewBox` should be in rig units, so the art lines up with the pivots without guesswork. Either use a viewBox covering the part's bounding box in rig space, or record the bounding box in the manifest.

### Export

- Add a script `apps/mobile/scripts/export-art.mjs` that rasterises the SVGs to PNG with `@resvg/resvg-js`, as a dev dependency. Output goes to `apps/mobile/assets/art/...`.
- **Resolution: 8 px per rig unit** for every part. The hero is then about 950 px tall at source, which stays sharp at sceneScale 2 on a 3× display. The king is drawn larger on screen but at the same units; 8 px per unit still gives about 6 px per screen pixel on a 3× display.
- The script also writes **`apps/mobile/src/combat/art/manifest.ts`**: for each part, `{ image: require(...png), x, y, w, h }`, where `x, y, w, h` is the rectangle in rig units the image covers. The renderer draws it with Skia `<Image image={img} x y width height fit="fill" />` inside the existing part `Group`.
- Commit the PNGs and the generated manifest, so the app doesn't need the export step to run.

### Renderer changes

- Extend `Shape` in `rigs.ts` with `{ kind: 'image'; part: PartId }`, or give each slot an optional `image` alongside its `shapes`. **Keep the vector shapes working** as a fallback, because some rigs will stay placeholders while others get art.
- Load images once per scene with `useImage` and hand them to the puppets. Don't call `useImage` inside each `ShapeView` on every render.
- The tint `ColorMatrix` on the puppet layer (soft hit flash, green heal glow) must keep working on image parts. It already applies to the whole puppet layer, so it should just work; verify it.
- Leave out drop shadows inside the parts: the scene already draws a ground shadow ellipse per character (`Shadow` in `CombatPlayground.tsx`). You may re-skin that.

### Expressions (strongly encouraged, small cost)

Add optional face variants per rig, selected from the existing channels with no new engine events:

| Expression | When | Driven by |
|---|---|---|
| Neutral or smug | default | — |
| Wide-eyed | windup before a crit or big hit, boss charging | `anim.eyes > 0.5` |
| Pained | being hit | `anim.hit > 0.3` |
| Dizzy (spiral eyes) | stunned | `anim.stun > 0.5` |
| Angry (furrowed brow, open mouth) | **Grubbert's tantrum** | `anim.tantrum > 0.3` |
| Confused | hero missed (dodged attack); optional | needs a small new channel |
| Dead (X eyes) | death | `anim.dead > 0.25` (already used) |

Use opacity switching between face layers with derived values, as `eyesOpacity` and `deadEyesOpacity` already do.

---

## 4. Environment: The Questionable Caverns

"Once a respectable mining operation. Now occupied by goblins who claim to have purchased it legally."

The scene is the middle band of the screen, roughly 400 × 450 px on a phone and wider on tablets and web. The ground line is at **86–88% of the scene height**; `layout.ts` sets `groundY` per encounter. Keep the floor flat around it, because characters stand between about 81% and 90% of the height.

Replace `CaveBackground`/`CaveForeground` with **painted layers**, keeping the same component API (`width`, `height`, `groundY`, `clock`):

| Layer | Content | Animated? |
|---|---|---|
| 1. Far wall | Dark cave wall with faint rock texture and crystal glints | Glints twinkle slowly. Optional. |
| 2. Mid scenery | Mine supports (crooked posts and lintel), a hanging lantern or torches, crates, a "Under New Management" goblin sign, pickaxes | **Torch flames flicker**, with warm light pools (additive radial glow) |
| 3. Ground | Dirt floor with a minecart rail, pebbles, and a slight perspective band so staggered enemies read as standing on different depths | — |
| (characters, shadows, projectiles, effects) | | |
| 4. Foreground | Stalactites at the top corners and dark rock silhouettes at the bottom corners | **Water drips** fall and splash; a subtle dust drift |

Rules:
- **Width must scale.** The background should be wider than the phone, so make the layers horizontally tileable or 2:1 wide and centre-crop them. It must look right from 9:16 phones to 4:3 tablets and desktop web.
- Keep the middle 60% of the height **low in contrast and detail behind the characters**, so the characters pop.
- Export at 3× the scene's logical size (about 1200 × 1350 px per layer), as PNG or WebP.
- Static layers must not re-render: draw them once and animate only through shared values (`clock`).

---

## 5. Effects

`Effects.tsx` exposes `fx.spark`, `fx.slash`, `fx.burst`, `fx.heal` and `fx.quake`, plus `camera.pushIn/punch/relax`. `CombatPlayground.tsx` already calls them from the right combat events. **Keep that API and timing.** Make the effects look good: either better procedural Skia (gradients, additive blend) or **sprite sheets** (4–8 frames, played by the slot's 0→1 progress).

| Action | Effect function | Current look | Target look | Duration (ms, at 1×) |
|---|---|---|---|---|
| Basic attack | `fx.spark` | 8 short rays and a yellow core | Small comic impact star with 2–3 debris flecks; varies a little each time | 260 |
| Heavy Swing | `fx.slash` | White arc stroke | **Large curved slash trail** (crescent, white to warm yellow, tapered ends) plus a stronger target recoil (already in place) | 420 |
| Shield Bash | `fx.burst` | Expanding ring and rays | **Impact burst** (comic "BONK" shape) and wood splinters from the plank; stun stars follow from the puppet | 480 |
| Second Wind | `fx.heal` | Green "+" symbols rising | **Rising green particles** and leaves or sparkles, with a soft upward glow around the hero | 1100 |
| Critical hit | spark ×1.6, camera punch, 90 ms hit-pause | — | Bigger, brighter impact star; optionally a one-frame white "impact frame" behind the target | — |
| Royal Tantrum lands | `fx.quake` | Ground ring and dust puffs | **Ground impact**: a crack decal that fades, a dust cloud both ways, small rocks bouncing | 700 |
| Arrow | `Projectile.tsx` | Line with an arrowhead | Wooden arrow with fletching, a slight motion streak, and a small poof on impact | 280 flight |
| Walk | — (new, optional) | none | Small dust puffs at the feet while `anim.moving > 0` | — |
| Death | — (puppet) | Tooth and helmet fly off | Add a small dust poof when the body lands | — |

Rules: effects draw **above** characters and **below** the foreground layer. Use a **fixed pool**: no allocation and no React state per hit. Nothing may parse SVG path strings per frame.

---

## 6. Framing and sizes (already decided; do not change)

`layout.ts` frames each encounter as follows. Art must look good at all of these sizes.

| Encounter | Hero height (of scene) | Enemy sizes | Notes |
|---|---|---|---|
| 1v1 (`duel`) | about 52% | goblin about 45% | Main showcase framing |
| 1v2 (`pair`) | about 46% | | Melee guard in front, archer behind and higher |
| 1v3 (`group`) | about 40% | | Enemies staggered on two depths |
| Boss | about 40% | **Grubbert about 70–72%** | His crown nearly touches the boss bar at the top |

The camera pushes in about 7% during Grubbert's charge and punches in on crits, so art gets enlarged by up to about 10%. Don't put important details right at the scene edges.

---

## 7. Combat UI art

The UI is React Native views in `CombatHud.tsx`, `CombatOverlay.tsx` and `CombatPlayground.tsx`, built from flex sections (header 12, scene 52, player panel 10, abilities 13, controls 8). Its layout follows the concept mockup; **`docs/ui-assets-prompt.md` lists every UI asset to paint.** Re-skin it, keeping the layout and the information shown:

- **Ability buttons (3):** illustrated **icons** to replace the emoji (⚔️🛡️💪). Export at 128×128 @3x: `heavy_swing.png`, `shield_bash.png`, `second_wind.png`. Keep the cooldown curtain and number, the gold "ready" border, and the red pulse when "urgent" (Shield Bash during an enemy charge).
- **Health bars:** a framed bar (wood or iron frame, red fill, pale "chip" drain). Enemy bars sit over their heads, small. The **boss bar** at the top of the scene is large, with the boss's name and a little crown ornament.
- **Cast warning** (above the ability buttons, while an enemy charges): a red banner with a fill. It must stay **unmissable**, because it's the moment the player can intervene.
- **Speech bubbles:** comic-style, hand-drawn border, a tail pointing at the speaker. Lines include "I AM THE KING!" and "Who turned off the lights?!"
- **Floating numbers:** a chunky outlined display font for damage, crits (bigger, gold), heals (green), MISS and BLOCK. If you add a custom font, load it with `expo-font`.
- **Victory and defeat banner:** a stamped or ribbon style. Subtitles stay as they are ("Management has been informed." / "Outmanaged by a goblin.").
- Panels: dark plum (`#2a2030` / `#3a2e42`) with warm text (`#f3e9d2`) and gold accents (`#f2c14e`). Optional subtle wood or leather texture.

---

## 8. Technical rules and performance

- **Stack:** Expo SDK 58, `@shopify/react-native-skia` 2.14, Reanimated 4, Zustand 5. Check the versioned docs before using an API; Expo changes often (see `apps/mobile/AGENTS.md`). Install packages with `npx expo install`.
- **Must run on web and native.** Web loads CanvasKit (`index.web.ts`); test there first, because it's the fastest loop.
- **60 fps target at 3× speed in 1v3.** Two things recently caused lag and must not come back:
  1. `SceneCanvas` is wrapped in `memo`, and its props only change on a new battle or a relayout. **Never pass store state that updates often** (HP, floaters, cooldowns) into the canvas. All motion goes through shared values.
  2. Derived values must be cheap: no path-string parsing, no allocating large arrays per frame.
- Texture budget: keep the total combat art under about 25 MB decoded. Prefer one atlas per character later if draw calls become an issue; individual PNGs are fine for now.
- Images must be loaded before the fight starts, so there's no pop-in. Show the scene only when the images are ready, or fall back to the vector placeholders.
- `npx tsc --noEmit` and `npx expo lint` in `apps/mobile` must pass. Root `npm test` must still pass (it doesn't touch the art, but don't break the build).
- Code style: single quotes, about 140-column lines; match the existing files.

---

## 9. Suggested order and acceptance criteria

1. **Pipeline and hero.** The export script, manifest and image-part rendering in `Puppet.tsx`; Sir Placeholder fully re-drawn with his three items. ✅ Done when: in 1v1 the hero idles, walks, swings, blocks, dodges, flexes for Second Wind, dies (pot spins off) and celebrates, with no gaps at the joints.
2. **Goblin base, then all variants and Grubbert.** ✅ Done when: all five rigs render in every scenario, the tooth flies on death, and Grubbert's tantrum shows his crown bouncing, then sliding over his eyes on stun.
3. **Environment.** ✅ Done when: the caverns look right at 400×860 and at a wide desktop size, torches flicker, drips fall, and characters stand clearly out from the background.
4. **Effects.** ✅ Done when: every row in the section 5 table reads distinctly. A basic hit, a Heavy Swing and a Shield Bash must be told apart at a glance.
5. **UI re-skin.** ✅ Done when: the ability icons, bars, cast warning, bubbles, numbers and banners all match the art style.
6. **Expressions** (section 3). Nice to have.

For each milestone, post screenshots at 400×860 of 1v1, 1v3 and the boss (mid-tantrum), and ideally a 20-second clip.

## 10. Equipment layering (customisation contract)

Implemented in `apps/mobile/src/combat/equipment.ts`. Try it with the **⚙ gear chip** in the playground (Starter → Leather → Royal loot).

**A character = base body + appearance + equipped items.** Stats live in `game-data`; this layer is purely cosmetic.

| Item kind | Slots | Art | How it's drawn |
|---|---|---|---|
| Held / worn object | `mainHand`, `offHand`, `head`, `back` | One image: `art-src/items/<item_id>.svg` | In the holding part's space (fist, back arm, head, torso). Shifted automatically between bodies using each body's attachment points. |
| Armour that wraps the body | `chest`, `legs` | One overlay per body part it covers: `art-src/items/<item_id>/<bodyPart>.svg` (`torso`, `armFront`, `armBack`, `legFront`, `legBack`) | Drawn **over** that body part, in the part's own space, so it moves with the limb. |

Per body part, the draw order is: base art, then armour overlays, then the held item, then the grip (fist). A chest item hides the base `outfit` layer (ties, lanyards).

**Rules for drawing items**
- Draw overlays **on top of the base part's silhouette**, extending about 1 unit past it so the base never peeks out at the edges. Use the same `viewBox` conventions as the body parts (rig units, 8 px per unit, a transparent gutter).
- Chest armour usually needs `torso`, `armFront` and `armBack`. Legs need `legFront` and `legBack`. Shoulders must cover the joint, so a rotating arm never shows a gap.
- Overlays are body-specific. An item needs overlay art per body type it can be worn on (only the `hero` body for now). Held items and headgear can be shared between bodies.
- Register each item in `ITEMS` with `slot`, `drawnFor`, and `art` or `overlays`.
- **Budget:** at most about 15 layers per character, counting body parts, face, and every item and overlay.

**Next steps for the base body (not done yet)**
- The hero's tunic, boots and hair are currently baked into the body parts, so armour is drawn over the starter clothes. For full customisation, split the hero into a **bare base body** (skin and underclothes) plus separate **appearance layers**: hair, beard and face, tintable like the goblin skin. The starter tunic and boots become ordinary `chest`/`legs` items.
- Keep one human base body (maybe two builds later). Don't split limbs further, and don't use mesh deformation.

The test items (`goblin_supervisor_helmet`, `patched_leather_jerkin`, `patched_leather_trousers`, `tin_can_cuirass`, `tin_greaves`) are quick placeholders to prove the layering. Redraw them in the final style.

## 11. Out of scope

Engine or balance changes, new abilities, new enemies (the Suspiciously Large Rat, the Unionized Troll and others come later), town or inventory screens, sound, and character customisation UI. The slot structure must make customisation possible later, but don't build it now.

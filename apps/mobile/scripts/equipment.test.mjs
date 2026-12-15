// Run with node --experimental-strip-types --test scripts/equipment.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLASS_KITS, classLoadout, dress, HERO_LOADOUTS, ITEMS, VISUAL_LAYER, wornLoadout } from '../src/combat/equipment.ts';
import { HERO_RIG } from '../src/combat/rigs.ts';

const limbs = ['torso', 'armFront', 'armBack', 'legFront', 'legBack'];

test('Starter supplies every visible item and can be stripped back to the same body', () => {
  const starter = dress(HERO_RIG, 'hero', classLoadout('warrior', 0));
  assert.equal(starter.headgear[0].part, 'items/saucepan_helmet');
  assert.equal(starter.mainHand[0].part, 'items/rusty_work_sword');
  assert.equal(starter.offHand[0].part, 'items/chicken_shield');
  const bare = dress(starter, 'hero', { head: null, chest: null, legs: null, mainHand: null, offHand: null });
  for (const slot of ['headgear', 'mainHand', 'offHand']) {
    assert.equal(HERO_RIG[slot]?.length ?? 0, 0);
    assert.equal(bare[slot], undefined);
  }
  for (const limb of limbs) {
    assert.deepEqual(bare[limb].shapes, [{ kind: 'image', part: 'characters/hero/' + limb }]);
    assert.equal(bare[limb].armour, undefined);
    assert.equal(HERO_RIG[limb].armour, undefined);
  }
});

test('cycling outfits replaces overlays, preserves pivots and leaves appearance independent', () => {
  const appearance = { ...HERO_RIG.appearance, beard: undefined, tints: { hair: [0.35, 0.41, 0.75] } };
  let rig = { ...HERO_RIG, appearance };
  for (const i of [...HERO_LOADOUTS.keys(), 0]) {
    const loadout = classLoadout('warrior', i);
    rig = dress(rig, 'hero', loadout);
    assert.deepEqual(rig.appearance, appearance);
    assert.equal(rig.headgear[0].part, ITEMS[loadout.head].art);
    for (const limb of limbs) {
      const item = ITEMS[limb.startsWith('leg') ? loadout.legs : loadout.chest];
      assert.deepEqual(rig[limb].pivot, HERO_RIG[limb].pivot);
      assert.equal(rig[limb].armour.part, item.overlays[limb]);
      assert.equal(rig[limb].armour.coversBase, !limb.startsWith('arm'));
    }
  }
});

test('every class keeps its weapons in every outfit, and its own hat with the starter outfit', () => {
  for (const [cls, kit] of Object.entries(CLASS_KITS)) {
    for (const i of HERO_LOADOUTS.keys()) {
      const loadout = classLoadout(cls, i);
      const rig = dress(HERO_RIG, 'hero', loadout);
      assert.equal(rig.mainHand?.[0]?.part, ITEMS[kit.weapons.mainHand].art, `${cls} main hand`);
      assert.equal(rig.offHand?.[0]?.part, kit.weapons.offHand ? ITEMS[kit.weapons.offHand].art : undefined, `${cls} off hand`);
      const head = i === 0 ? kit.hat : HERO_LOADOUTS[i].loadout.head;
      assert.equal(rig.headgear?.[0]?.part, head ? ITEMS[head].art : undefined, `${cls} head, outfit ${i}`);
    }
  }
});

test('each class has complete starter clothing and shares the two alternate outfits', () => {
  const sets = {
    warrior: ['starter_tunic', 'starter_boots'],
    rogue: ['scoundrel_leathers', 'soft_boots'],
    wizard: ['apprentice_robe', 'robe_hem'],
    ranger: ['woodland_jerkin', 'trail_breeches'],
  };
  for (const [cls, [chest, legs]] of Object.entries(sets)) {
    for (const i of HERO_LOADOUTS.keys()) {
      const expected = i === 0 ? { chest, legs } : HERO_LOADOUTS[i].loadout;
      const loadout = classLoadout(cls, i);
      const rig = dress(HERO_RIG, 'hero', loadout);
      for (const limb of limbs) {
        const slot = limb.startsWith('leg') ? 'legs' : 'chest';
        assert.equal(loadout[slot], expected[slot]);
        assert.equal(rig[limb].armour?.part, `items/${expected[slot]}/${limb}`);
        assert.equal(rig[limb].armour.coversBase, !limb.startsWith('arm'));
        assert.deepEqual(rig[limb].pivot, HERO_RIG[limb].pivot);
      }
    }
  }
});

test('every gameplay item with a look points at a drawn item for the right layer', async () => {
  const { ITEMS: GEAR, STARTER_KITS } = await import('@slightly-heroic/game-data');
  for (const item of Object.values(GEAR)) {
    if (!item.visual) continue;
    const layer = VISUAL_LAYER[item.slot];
    assert.ok(layer, `${item.id}: ${item.slot} has no visual layer`);
    assert.ok(ITEMS[item.visual], `${item.id}: unknown look ${item.visual}`);
    const target = ITEMS[item.visual].slot;
    assert.equal(target === 'back' ? 'offHand' : target, layer, item.id);
    const worn = wornLoadout({ [item.slot]: item.id }, (id) => GEAR[id]?.visual);
    assert.equal(worn[target], item.visual, item.id);
  }
  // A class's starter kit looks exactly like the old class starter outfit.
  for (const cls of Object.keys(CLASS_KITS)) {
    const worn = wornLoadout(STARTER_KITS[cls], (id) => GEAR[id]?.visual);
    const old = classLoadout(cls, 0);
    for (const slot of ['head', 'chest', 'legs', 'mainHand', 'offHand']) assert.equal(worn[slot] ?? null, old[slot] ?? null, `${cls} ${slot}`);
  }
});

test('back-mounted off-hands leave the fist free and clear when swapped or unequipped', async () => {
  const { ITEMS: gear } = await import('@slightly-heroic/game-data');
  const loadout = (offHand) => wornLoadout({ offHand, mainHand: 'hunters_bow' }, (id) => gear[id]?.visual);
  for (const id of ['quiver_of_mostly_arrows', 'quiver_of_mostly_dynamite', 'grubberts_lunchbox', 'quiver_of_borrowed_arrows']) {
    const rig = dress(HERO_RIG, 'hero', loadout(id));
    assert.equal(rig.cape[0].part, 'items/' + id);
    assert.equal(rig.mainHand[0].part, 'items/hunters_bow');
    assert.equal(rig.offHand, undefined);
    assert.equal(dress(rig, 'hero', loadout(undefined)).cape, undefined);
    const swapped = dress(rig, 'hero', loadout('mine_cart_lid'));
    assert.equal(swapped.cape, undefined);
    assert.equal(swapped.offHand[0].part, 'items/mine_cart_lid');
  }
});

test('every enemy, and everything an enemy summons, has a rig to draw it with', async () => {
  const { RIGS } = await import('../src/combat/rigs.ts');
  const { HUMANOIDS } = await import('../src/combat/humanoidLooks.ts');
  const { UNDEAD_RIGS } = await import('../src/combat/undeadRigs.ts');
  const { ENEMIES } = await import('@slightly-heroic/game-data');
  const hasEnemyRig = (k) => !!RIGS[k] || !!HUMANOIDS[k] || !!UNDEAD_RIGS[k];
  const missing = [];
  for (const [key, t] of Object.entries(ENEMIES)) {
    if (!hasEnemyRig(t.rig)) missing.push(`${key} → ${t.rig}`);
    for (const s of t.specials ?? (t.special ? [t.special] : [])) if (s.summon && !hasEnemyRig(s.summon.rig)) missing.push(`${key}.${s.id} → ${s.summon.rig}`);
    // A split's pieces are drawn as adds too.
    for (const p of t.splitPhase?.pieces ?? []) if (!hasEnemyRig(p.rig)) missing.push(`${key}.splitPhase → ${p.rig}`);
  }
  assert.deepEqual(missing, []);
});

test('humanoid enemies dress on the hero body with hero-drawn gear', async () => {
  const { HUMANOIDS } = await import('../src/combat/humanoidLooks.ts');
  const wrong = [];
  for (const [key, h] of Object.entries(HUMANOIDS)) {
    for (const [slot, id] of Object.entries(h.loadout)) {
      if (id === null) continue;
      const art = ITEMS[id];
      // Quivers sit in the back slot but are worn from the off hand.
      if (!art || art.drawnFor !== 'hero' || (art.slot !== slot && !(slot === 'offHand' && art.slot === 'back'))) wrong.push(`${key}.${slot} → ${id}`);
    }
    // dress() is what the app runs: it must accept every look.
    dress(HERO_RIG, 'hero', h.loadout);
  }
  assert.deepEqual(wrong, []);
  assert.equal(HUMANOIDS.bandit_crossbowman.ranged, true);
});

test('painted beasts retain their fallback joints and supply every expression', async () => {
  const { RIGS } = await import('../src/combat/rigs.ts');
  for (const id of ['darkwood_wolf', 'the_alpha', 'wolf_pup', 'wild_boar', 'razorback', 'old_tusk']) {
    const rig = RIGS[id];
    for (const part of [...limbs, 'head']) {
      assert.deepEqual(rig[part].pivot, rig.fallback[part].pivot, id + '.' + part);
      assert.equal(rig[part].shapes[0].kind, 'image');
    }
    const faces = ['eyes', 'wide', 'worried', 'happy', 'hurt', 'dizzy', 'deadEyes'];
    const parts = faces.map((face) => rig[face][0].part);
    assert.ok(parts.every((part) => part.includes('/eyes_')));
    assert.equal(new Set(parts).size, faces.length);
  }
});

test('the Collector has a matching hand prop for each special, with the bill at rest', async () => {
  const { HUMANOIDS } = await import('../src/combat/humanoidLooks.ts');
  const { ENEMIES } = await import('@slightly-heroic/game-data');
  const { loadout, specialProps } = HUMANOIDS.tax_collector;
  assert.equal(loadout.mainHand, 'collector_scroll');
  for (const { id } of ENEMIES.tax_collector.specials) {
    const mainHand = specialProps[id];
    assert.ok(mainHand, id);
    const rig = dress(HERO_RIG, 'hero', { ...loadout, mainHand });
    assert.equal(rig.mainHand[0].part, 'items/' + mainHand);
  }
});

test('Crypt bodies use painted expressions and flyers have no grounded limbs', async () => {
  const { UNDEAD_RIGS } = await import('../src/combat/undeadRigs.ts');
  for (const [id, rig] of Object.entries(UNDEAD_RIGS)) {
    for (const part of [...limbs, 'head']) {
      assert.ok(rig[part].shapes.every((s) => s.kind === 'image'), id + '.' + part);
      if (!rig.flying) assert.ok(rig[part].shapes.length, id + '.' + part);
    }
    if (rig.flying) assert.equal(rig.legFront.shapes.length + rig.legBack.shapes.length, 0);
    if (!rig.head.shapes.length) continue;
    const expressions = ['eyes', 'wide', 'worried', 'happy', 'hurt', 'dizzy', 'deadEyes'];
    const images = expressions.map((key) => rig[key][0].part);
    assert.ok(images.every((part) => part.includes('/eyes_')), id);
    assert.equal(new Set(images).size, expressions.length);
  }
});

test('Restin loses exactly the destroyed pieces and a fresh fight starts intact', async () => {
  const { SIR_RESTIN_RIG: knight, withoutPieces } = await import('../src/combat/undeadRigs.ts');
  assert.equal(knight.headgear[0].part, ITEMS.sir_restins_visor.art);
  for (let mask = 0; mask < 8; mask++) {
    const ids = ['restin_skull', 'restin_sword_arm', 'restin_shield'].filter((_, i) => mask & (1 << i));
    const rig = withoutPieces(knight, ids);
    assert.equal(rig.head.shapes[0].part, 'characters/skeleton/' + (mask & 1 ? 'restin_neck_stump' : 'head'));
    for (const key of ['eyes', 'wide', 'worried', 'happy', 'hurt', 'dizzy', 'deadEyes', 'headgear']) {
      assert.equal(!!rig[key]?.length, !(mask & 1), key);
    }
    assert.equal(rig.armFront.shapes[0].part, 'characters/skeleton/' + (mask & 2 ? 'restin_empty_sleeve' : 'armFront'));
    assert.equal(!!rig.grip?.length, !(mask & 2));
    assert.equal(!!rig.mainHand?.length, !(mask & 2));
    assert.equal(rig.offHand[0].part, mask & 4 ? 'characters/skeleton/restin_shield_strap' : 'items/restin_shield');
  }
  assert.ok(knight.headgear.length && knight.mainHand.length && knight.grip.length);
});

// Run with node --experimental-strip-types --test scripts/equipment.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLASS_KITS, classLoadout, dress, HERO_LOADOUTS, ITEMS } from '../src/combat/equipment.ts';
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
  const { VISUAL_LAYER, wornLoadout } = await import('../src/combat/equipment.ts');
  for (const item of Object.values(GEAR)) {
    if (!item.visual) continue;
    const layer = VISUAL_LAYER[item.slot];
    assert.ok(layer, `${item.id}: ${item.slot} has no visual layer`);
    assert.ok(ITEMS[item.visual], `${item.id}: unknown look ${item.visual}`);
    assert.equal(ITEMS[item.visual].slot, layer, `${item.id}: ${item.visual} is drawn for ${ITEMS[item.visual].slot}`);
  }
  // A class's starter kit looks exactly like the old class starter outfit.
  for (const cls of Object.keys(CLASS_KITS)) {
    const worn = wornLoadout(STARTER_KITS[cls], (id) => GEAR[id]?.visual);
    const old = classLoadout(cls, 0);
    for (const slot of ['head', 'chest', 'legs', 'mainHand', 'offHand']) assert.equal(worn[slot] ?? null, old[slot] ?? null, `${cls} ${slot}`);
  }
});

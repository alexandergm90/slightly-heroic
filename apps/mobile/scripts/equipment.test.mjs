// Run with node --experimental-strip-types --test scripts/equipment.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLASS_KITS, classLoadout, dress, HERO_LOADOUTS, ITEMS } from '../src/combat/equipment.ts';
import { HERO_RIG } from '../src/combat/rigs.ts';

const limbs = ['torso', 'armFront', 'armBack', 'legFront', 'legBack'];

test('Starter supplies every visible item and can be stripped back to the same body', () => {
  const starter = dress(HERO_RIG, 'hero', classLoadout('warrior', 0));
  assert.equal(starter.headgear[0].part, 'items/cooking_pot_helmet');
  assert.equal(starter.mainHand[0].part, 'items/rusty_work_sword');
  assert.equal(starter.offHand[0].part, 'items/plank_shield');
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

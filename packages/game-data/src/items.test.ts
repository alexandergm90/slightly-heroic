import { describe, expect, it } from 'vitest';
import { AWAITING_WORN_ART, DRAWN_SLOTS, ITEMS, ITEM_EFFECTS, WORN_ART, WORN_STAND_INS, type ItemDef } from './items.js';
import { GEAR_CAPS, gearPercents, heroStats } from './stats.js';

const items = Object.values(ITEMS);
const drawn = items.filter((i) => DRAWN_SLOTS.includes(i.slot));

describe('worn art', () => {
  it('every item in a drawn slot shows on the hero, or is listed as awaiting art', () => {
    const blank = drawn.filter((i) => !i.visual && !AWAITING_WORN_ART.has(i.id)).map((i) => i.id);
    expect(blank).toEqual([]);
  });

  it('items awaiting art really have none, and exist', () => {
    for (const id of AWAITING_WORN_ART) {
      expect(ITEMS[id], id).toBeDefined();
      expect(ITEMS[id]!.visual, id).toBeUndefined();
    }
  });

  it('every drawing is for the slot of the items wearing it', () => {
    const wrong = items.filter((i) => i.visual && WORN_ART[i.visual] !== i.slot).map((i) => `${i.id} (${i.slot}) -> ${i.visual}`);
    expect(wrong).toEqual([]);
  });

  it('stand-ins exist and borrow a drawing', () => {
    for (const id of WORN_STAND_INS) expect(ITEMS[id]?.visual, id).toBeDefined();
  });

  it('gloves, rings and amulets are never given a drawing', () => {
    expect(items.filter((i) => !DRAWN_SLOTS.includes(i.slot) && i.visual).map((i) => i.id)).toEqual([]);
  });
});

describe('economy caps and fight effects', () => {
  const fake = (id: string, passive: ItemDef['passive'], slot: ItemDef['slot'] = 'ring'): ItemDef => ({ id, name: id, slot, rarity: 'epic', level: 1, description: '', passive });

  it('caps the gear\'s gold, XP and cooldown percentages, and reports what was cut', () => {
    const items = [
      fake('a', { name: 'A', text: '', percents: { goldPct: 0.3, xpPct: 0.2, cooldownPct: 0.2, damagePct: 0.4 } }),
      fake('b', { name: 'B', text: '', percents: { goldPct: 0.3, xpPct: 0.2, cooldownPct: 0.1 } }),
    ];
    const { pct, over } = gearPercents(items);
    expect(pct).toMatchObject({ goldPct: GEAR_CAPS.goldPct, xpPct: GEAR_CAPS.xpPct, cooldownPct: GEAR_CAPS.cooldownPct, damagePct: 0.4 });
    expect(over).toEqual({ goldPct: 0.1, xpPct: 0.1, cooldownPct: 0.05 });
    expect(gearPercents([items[0]!]).over).toEqual({});
  });

  it('turns fight effects into hero passives: a starting barrier and a ward', () => {
    const coat = fake('test_coat', { name: 'Deep Pockets', text: '', fight: { startBarrier: 0.1 } }, 'chest');
    const ring = fake('test_ring', { name: 'Exempt', text: '', fight: { statusWard: 1 } });
    Object.assign(ITEMS, { [coat.id]: coat, [ring.id]: ring });
    try {
      const { spec } = heroStats({ cls: 'warrior', level: 18, equipped: { chest: coat.id, ring: ring.id } });
      const coatPassive = spec.passives?.find((p) => p.id === 'item:test_coat');
      expect(coatPassive?.onStart).toEqual([expect.objectContaining({ id: 'barrier', absorbPercent: 0.1 })]);
      expect(spec.passives?.find((p) => p.id === 'item:test_ring')?.statusWard).toBe(1);
    } finally {
      delete (ITEMS as Record<string, ItemDef>)[coat.id];
      delete (ITEMS as Record<string, ItemDef>)[ring.id];
    }
  });
});

describe('item-effect registry', () => {
  /** The registry keys an item uses. */
  const effectsOf = (item: ItemDef): string[] => {
    const p = item.passive;
    if (!p) return [];
    return [
      ...Object.keys(p.fight ?? {}),
      ...Object.keys(p.ability ?? {}).filter((k) => k !== 'ability').map((k) => `ability.${k}`),
      ...Object.keys(p.percents ?? {}).map((k) => `percents.${k}`),
    ];
  };

  it('lists every effect an item uses', () => {
    const missing = Object.values(ITEMS).flatMap((item) => effectsOf(item).filter((k) => !(k in ITEM_EFFECTS)).map((k) => `${item.id}: ${k}`));
    expect(missing).toEqual([]);
  });

  it('every effect in it is used by some item', () => {
    const used = new Set(Object.values(ITEMS).flatMap(effectsOf));
    expect(Object.keys(ITEM_EFFECTS).filter((k) => !used.has(k))).toEqual([]);
  });
});

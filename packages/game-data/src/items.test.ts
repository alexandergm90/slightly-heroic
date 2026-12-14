import { describe, expect, it } from 'vitest';
import { AWAITING_WORN_ART, DRAWN_SLOTS, ITEMS, WORN_ART, WORN_STAND_INS } from './items.js';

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

import { describe, expect, it } from 'vitest';
import { simulateBattle } from '@slightly-heroic/combat';
import {
  DUNGEON_BY_KEY,
  DUNGEON_KEYS,
  DUNGEON_ROADMAP,
  dungeonCollection,
  dungeonEncounter,
  dungeonUnlockLevel,
  encounterSetup,
  ENEMIES,
  goldPerFatigue,
  heroStats,
  INTRO_ROOMS,
  isDungeonPlayable,
  ITEMS,
  keysNow,
  keyTimes,
  planRun,
  ROOM_LAYOUT,
  ROOM_WEIGHT,
  roomLevel,
  roomRewards,
  runLevel,
  spendKey,
  STARTER_KITS,
  type HeroClass,
} from './index.js';

const T0 = new Date('2026-12-13T10:00:00Z');
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const mine = DUNGEON_BY_KEY.abandoned_mine!;

describe('dungeon keys', () => {
  it('stay at the maximum and stop the clock there', () => {
    expect(keysNow({ value: 3, at: T0 }, at(500))).toEqual({ value: 3, at: at(500) });
    expect(keyTimes({ value: 3, at: T0 }, at(5))).toEqual({ nextAt: null, fullAt: null });
  });

  it('come back one every two hours and keep the part-finished one', () => {
    const spent = spendKey({ value: 3, at: T0 }, T0)!;
    expect(spent).toEqual({ value: 2, at: T0 });
    expect(keysNow(spent, at(119)).value).toBe(2);
    expect(keysNow(spent, at(120)).value).toBe(3);
    const twice = spendKey(spendKey(spent, at(30))!, at(60))!;
    expect(twice.value).toBe(0);
    // The first key started regenerating at T0, so it lands at T0+120, the next at T0+240.
    expect(keyTimes(twice, at(60))).toEqual({ nextAt: at(120), fullAt: at(360) });
    expect(keysNow(twice, at(250))).toEqual({ value: 2, at: at(240) });
  });

  it("can't be spent below zero", () => {
    expect(spendKey({ value: 0, at: T0 }, at(10))).toBeNull();
    expect(spendKey({ value: 0, at: T0 }, at(DUNGEON_KEYS.regenMinutes))).not.toBeNull();
  });
});

describe('the roadmap', () => {
  it('has ten dungeons covering levels 1 to 100 without gaps', () => {
    expect(DUNGEON_ROADMAP).toHaveLength(10);
    DUNGEON_ROADMAP.forEach((d, i) => {
      expect(d.levels).toEqual([i * 10 + 1, i * 10 + 10]);
      expect(dungeonUnlockLevel(d)).toBe(i * 10 + 1);
    });
    expect(new Set(DUNGEON_ROADMAP.map((d) => d.key)).size).toBe(10);
  });

  it('every playable dungeon fills the layout with real enemies and items', () => {
    for (const d of DUNGEON_ROADMAP.filter(isDungeonPlayable)) {
      expect(d.rooms).toHaveLength(ROOM_LAYOUT.length);
      d.rooms!.forEach((slot, i) => {
        for (const room of [slot].flat()) {
          expect(room.kind).toBe(ROOM_LAYOUT[i]);
          if (room.kind === 'treasure') expect(room.enemies).toEqual([]);
          else expect(room.enemies.length).toBeGreaterThan(0);
          for (const e of room.enemies) expect(ENEMIES[e.key]).toBeDefined();
        }
      });
      const ids = d.rooms!.flat().map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of dungeonCollection(d)) expect(ITEMS[item], item).toBeDefined();
    }
  });

  it('only the Mine is playable for now', () => {
    expect(DUNGEON_ROADMAP.filter(isDungeonPlayable).map((d) => d.key)).toEqual(['abandoned_mine']);
  });
});

describe('runs', () => {
  it('plan ten rooms, or the five intro rooms, ending on the boss', () => {
    const full = planRun(mine, 42, false);
    expect(full).toHaveLength(10);
    expect(full[9]).toBe('grubbert');
    const intro = planRun(mine, 42, true);
    expect(intro).toHaveLength(INTRO_ROOMS.length);
    expect(intro).toEqual(['orientation', 'rat_problem', 'security_desk', 'foreman', 'bodyguard']);
    expect(dungeonEncounter(mine, 'bodyguard', 1)).toMatchObject({ boss: true, room: 10 });
  });

  it('pick the random room by seed, and use every variant', () => {
    const picks = new Set(Array.from({ length: 60 }, (_, s) => planRun(mine, s + 1, false)[3]));
    expect(picks).toEqual(new Set(['break_room', 'union_meeting', 'lost_archers']));
    expect(planRun(mine, 7, false)).toEqual(planRun(mine, 7, false));
  });

  it('clamp the run level to the bracket and offset room levels', () => {
    expect(runLevel(mine, 1)).toBe(1);
    expect(runLevel(mine, 7)).toBe(7);
    expect(runLevel(mine, 25)).toBe(10);
    expect(roomLevel(mine, 'orientation', 1)).toBe(1);
    expect(roomLevel(mine, 'orientation', 7)).toBe(6);
    expect(roomLevel(mine, 'grubbert', 7)).toBe(7);
    expect(dungeonEncounter(mine, 'grubbert', 7)).toMatchObject({ key: 'dungeon:abandoned_mine:grubbert', level: 7, boss: true, room: 10 });
  });

  it('give elites and mini-bosses their own name and more health', () => {
    const enc = dungeonEncounter(mine, 'foreman', 5);
    const plain = dungeonEncounter(mine, 'union_meeting', 5);
    const hero = heroStats({ cls: 'warrior', level: 5, equipped: STARTER_KITS.warrior }).spec;
    const boss = encounterSetup(enc, hero, 1).combatants.find((c) => c.team === 'enemy')!;
    const goblin = encounterSetup(plain, hero, 1).combatants.find((c) => c.id === 'goblin_1')!;
    expect(boss.name).toBe('Foreman Grit');
    expect(boss.maxHp).toBeGreaterThan(goblin.maxHp * 1.9);
  });
});

describe('room rewards', () => {
  const hero = { cls: 'warrior' as HeroClass };

  it('are the same for the same seed and grow with the room', () => {
    expect(roomRewards(mine, 'orientation', 5, 9, hero)).toEqual(roomRewards(mine, 'orientation', 5, 9, hero));
    expect(roomRewards(mine, 'grubbert', 5, 9, hero).xp).toBeGreaterThan(roomRewards(mine, 'orientation', 5, 9, hero).xp * 3);
  });

  it('pay below the Tavern per point in gold', () => {
    for (const lv of [1, 5, 10]) {
      let gold = 0;
      for (let s = 1; s <= 200; s++) gold += roomRewards(mine, 'orientation', lv, s, hero).gold;
      const perPoint = gold / 200 / ROOM_WEIGHT.normal;
      const tavern = goldPerFatigue(roomLevel(mine, 'orientation', lv));
      expect(perPoint / tavern).toBeGreaterThan(0.7);
      expect(perPoint / tavern).toBeLessThan(0.9);
    }
  });

  it('open the daily chest only on the boss, with a guaranteed Grubbert item', () => {
    const grubbert = new Set(['management_stick', 'royal_letter_opener', 'sceptre_of_delegation', 'grubberts_poultry_whistle', 'signet_of_middle_management']);
    for (let s = 1; s <= 50; s++) {
      const r = roomRewards(mine, 'grubbert', 10, s, hero, true);
      expect(r.chest).toBe(true);
      expect(r.items.some((i) => grubbert.has(i))).toBe(true);
    }
    expect(roomRewards(mine, 'foreman', 10, 1, hero, true).chest).toBe(false);
  });

  it('a treasure room always gives an item', () => {
    for (let s = 1; s <= 50; s++) expect(roomRewards(mine, 'payroll', 3, s, hero).items.length).toBeGreaterThan(0);
  });
});

/**
 * A first look at difficulty, not the phase 8 balance pass: an at-level hero in starter gear on
 * auto, fighting each room fresh. Printed so the numbers can be compared as content changes.
 */
describe('Abandoned Mine difficulty (starter gear, auto)', () => {
  it('normal rooms are winnable for every class at the bracket start', () => {
    const rows: string[] = [];
    for (const cls of ['warrior', 'rogue', 'wizard', 'ranger'] as HeroClass[]) {
      for (const lv of [1, 5, 10]) {
        const hero = heroStats({ cls, level: lv, equipped: STARTER_KITS[cls] }).spec;
        const wins: Record<string, number> = {};
        for (const room of mine.rooms!.flat()) {
          if (room.kind === 'treasure') continue;
          const enc = dungeonEncounter(mine, room.id, lv);
          let won = 0;
          for (let s = 1; s <= 20; s++) if (simulateBattle(encounterSetup(enc, hero, s * 7919, { autoAbilities: true })).outcome === 'victory') won++;
          wins[room.id] = won / 20;
        }
        rows.push(`${cls.padEnd(8)} Lv${String(lv).padEnd(3)} ${Object.entries(wins).map(([k, v]) => `${k}:${Math.round(v * 100)}%`).join(' ')}`);
        if (lv === 1) expect(wins.orientation).toBeGreaterThan(0.5);
      }
    }
    console.log(rows.join('\n'));
  });
});

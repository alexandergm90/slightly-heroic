import { describe, expect, it } from 'vitest';
import { simulateBattle } from '@slightly-heroic/combat';
import {
  ADVENTURE_TEMPLATES,
  adventureEncounter,
  adventureGearPool,
  adventureRewards,
  encounterSetup,
  ENEMIES,
  generateOffers,
  heroStats,
  ITEMS,
  LOCATIONS,
  nextResetAt,
  QUEST_GIVERS,
  refillAdventureTime,
  rerollCost,
  retreatRewards,
  rollAdventureLoot,
  STARTER_KITS,
  TAVERN,
  tavernDay,
  TIERS,
  travelLine,
  TRAVEL_LINES,
  travelSeconds,
  xpToNext,
  type HeroClass,
} from './index';

const classes: HeroClass[] = ['warrior', 'rogue', 'wizard', 'ranger'];

describe('adventure rewards', () => {
  it('matches the spec table', () => {
    const at = (lv: number) => TIERS.map((t) => adventureRewards(lv, t).xp);
    expect(at(1)).toEqual([4, 11, 17]);
    expect(at(5)).toEqual([11, 32, 50]);
    expect(at(10)).toEqual([22, 63, 100]);
    expect(at(20)).toEqual([68, 195, 310]);
    expect(TIERS.map((t) => adventureRewards(1, t).gold)).toEqual([7, 20, 32]);
    expect(TIERS.map((t) => adventureRewards(1, t).gearChance)).toEqual([0.048, 0.139, 0.22]);
  });

  it('a full allowance of long adventures pays the planned levels', () => {
    for (const lv of [1, 7, 12, 25]) {
      const day = adventureRewards(lv, 'long').xp * (TAVERN.dailyMinutes / 5);
      const planned = lv < 5 ? 2 : lv < 10 ? 1.5 : lv < 15 ? 1 : lv < 20 ? 0.75 : 0.5;
      expect(day / xpToNext(lv)).toBeCloseTo(planned, 1);
    }
  });

  it('short adventures are slightly more efficient per minute', () => {
    const perMin = TIERS.map((t, i) => adventureRewards(10, t).xp / [1, 3, 5][i]!);
    expect(perMin[0]).toBeGreaterThan(perMin[1]!);
    expect(perMin[1]).toBeGreaterThan(perMin[2]!);
  });

  it('specializations and bonuses apply', () => {
    const base = adventureRewards(10, 'long');
    expect(adventureRewards(10, 'long', 'experience').xp).toBe(125);
    expect(adventureRewards(10, 'long', 'treasure').gold).toBe(Math.round(base.gold * 1.3));
    expect(adventureRewards(10, 'long', 'equipment').gearChance).toBeCloseTo(base.gearChance * 1.75, 2);
    expect(adventureRewards(10, 'long', 'standard', { xpBonus: 0.1 }).xp).toBe(110);
  });

  it('retreat keeps 30% and no gear', () => {
    expect(retreatRewards({ xp: 100, gold: 33 })).toEqual({ xp: 30, gold: 9 });
  });

  it('reroll cost grows with level', () => {
    expect(rerollCost(1)).toBe(15);
    expect(rerollCost(20)).toBe(110);
  });
});

describe('travel time', () => {
  it('new heroes barely wait, then early levels wait less', () => {
    expect(travelSeconds('long', 1, 0)).toBe(10);
    expect(travelSeconds('long', 3, 3)).toBe(60);
    expect(travelSeconds('short', 4, 10)).toBe(20);
    expect(travelSeconds('medium', 5, 10)).toBe(180);
    expect(travelSeconds('long', 30, 100)).toBe(300);
  });
});

describe('hourglass', () => {
  const at = (iso: string) => new Date(iso);

  it('fills on first visit', () => {
    expect(refillAdventureTime({ minutes: 0, day: null }, at('2026-12-12T10:00:00Z'))).toEqual({ minutes: 60, day: '2026-12-12', refilled: true });
  });

  it('does nothing twice in a day', () => {
    expect(refillAdventureTime({ minutes: 12, day: '2026-12-12' }, at('2026-12-12T23:59:00Z')).minutes).toBe(12);
  });

  it('carries over at most 30 minutes, and skipped days do not stack', () => {
    expect(refillAdventureTime({ minutes: 12, day: '2026-12-12' }, at('2026-12-13T00:00:00Z')).minutes).toBe(72);
    expect(refillAdventureTime({ minutes: 55, day: '2026-12-12' }, at('2026-12-13T08:00:00Z')).minutes).toBe(90);
    expect(refillAdventureTime({ minutes: 55, day: '2026-12-01' }, at('2026-12-13T08:00:00Z')).minutes).toBe(90);
  });

  it('knows the next reset', () => {
    expect(tavernDay(at('2026-12-12T23:59:59Z'))).toBe('2026-12-12');
    expect(nextResetAt(at('2026-12-12T10:00:00Z')).toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });
});

describe('content', () => {
  it('every template points at real givers, places and enemies', () => {
    const ids = new Set<string>();
    for (const t of ADVENTURE_TEMPLATES) {
      expect(ids.has(t.id), t.id).toBe(false);
      ids.add(t.id);
      expect(QUEST_GIVERS[t.giver], t.id).toBeDefined();
      expect(LOCATIONS[t.location], t.id).toBeDefined();
      expect(t.tiers.length, t.id).toBeGreaterThan(0);
      expect(t.enemies.length, t.id).toBeGreaterThan(0);
      for (const e of t.enemies) expect(ENEMIES[e], `${t.id}: ${e}`).toBeDefined();
      expect(t.levels[0]).toBeLessThanOrEqual(t.levels[1]);
    }
  });

  it('every tier has at least three templates at level 1', () => {
    for (const tier of TIERS) {
      expect(ADVENTURE_TEMPLATES.filter((t) => t.tiers.includes(tier) && t.levels[0] <= 1).length, tier).toBeGreaterThanOrEqual(3);
    }
  });

  it('travel lines fill names and pronouns', () => {
    for (const line of TRAVEL_LINES) {
      const out = travelLine(line, { name: 'Brunhild', gender: 'female' });
      expect(out, line).not.toMatch(/[{}]/);
      expect(out).toContain('Brunhild');
    }
    expect(travelLine('{hero} ate {his} sandwich', { name: 'Bob', gender: 'male' })).toBe('Bob ate his sandwich');
  });

  it('standard adventures are winnable on starter gear', () => {
    for (const lv of [1, 3, 5]) {
      for (const t of ADVENTURE_TEMPLATES.filter((x) => lv >= x.levels[0])) {
        for (const tier of t.tiers) {
          for (const cls of classes) {
            const hero = heroStats({ cls, level: lv, equipped: STARTER_KITS[cls] }).spec;
            const enc = adventureEncounter({ templateId: t.id, tier, specialization: 'standard' }, lv);
            let wins = 0;
            for (let seed = 1; seed <= 10; seed++) if (simulateBattle(encounterSetup(enc, hero, seed, { autoAbilities: true })).outcome === 'victory') wins++;
            expect(wins, `${t.id} ${tier} ${cls} Lv ${lv}`).toBeGreaterThanOrEqual(7);
          }
        }
      }
    }
  });
});

describe('offers', () => {
  it('always one of each tier, all different templates, same seed same offers', () => {
    for (let seed = 1; seed < 200; seed++) {
      const offers = generateOffers(seed, 1 + (seed % 12));
      expect(offers.map((o) => o.tier)).toEqual(['short', 'medium', 'long']);
      expect(new Set(offers.map((o) => o.templateId)).size).toBe(3);
      expect(generateOffers(seed, 1 + (seed % 12))).toEqual(offers);
    }
  });

  it('avoids recent templates while it can', () => {
    const recent = ['missing_left_sock', 'turnip_rustlers', 'unpaid_tab'];
    for (let seed = 1; seed < 100; seed++) {
      const short = generateOffers(seed, 1, recent)[0]!;
      expect(recent).not.toContain(short.templateId);
    }
  });

  it('still offers something when everything is recent', () => {
    const all = ADVENTURE_TEMPLATES.map((t) => t.id);
    expect(generateOffers(5, 1, all)).toHaveLength(3);
  });

  it('rolls every specialization sometimes', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 200; seed++) for (const o of generateOffers(seed, 5)) seen.add(o.specialization);
    expect(seen.size).toBe(5);
  });

  it('dangerous fights are tougher', () => {
    const calm = adventureEncounter({ templateId: 'unpaid_tab', tier: 'medium', specialization: 'standard' }, 10);
    const rough = adventureEncounter({ templateId: 'unpaid_tab', tier: 'medium', specialization: 'dangerous' }, 10);
    expect(rough.level).toBe(calm.level + 2);
  });

  it('enemy ids are unique within a fight', () => {
    const enc = adventureEncounter({ templateId: 'goblin_tax_collector', tier: 'long', specialization: 'standard' }, 4);
    expect(enc.enemies.map((e) => e.id)).toEqual(['goblin_brute_1', 'goblin_intern_1', 'goblin_intern_2']);
  });
});

describe('adventure loot', () => {
  it('only drops usable, non-starter, non-boss gear in the level band', () => {
    for (const cls of classes) {
      for (const lv of [1, 5, 10, 40]) {
        const pool = adventureGearPool(lv, cls);
        expect(pool.length, `${cls} ${lv}`).toBeGreaterThan(0);
        for (const { item } of pool) {
          const def = ITEMS[item]!;
          expect(def.tag).toBeUndefined();
          expect(!def.classes || def.classes.includes(cls)).toBe(true);
        }
      }
    }
  });

  it('drops at roughly the stated chance, and is deterministic', () => {
    let drops = 0;
    for (let seed = 1; seed <= 4000; seed++) drops += rollAdventureLoot(seed, { level: 3, cls: 'warrior' }, 0.22).length;
    expect(drops / 4000).toBeGreaterThan(0.19);
    expect(drops / 4000).toBeLessThan(0.25);
    expect(rollAdventureLoot(77, { level: 3, cls: 'rogue' }, 1)).toEqual(rollAdventureLoot(77, { level: 3, cls: 'rogue' }, 1));
  });
});

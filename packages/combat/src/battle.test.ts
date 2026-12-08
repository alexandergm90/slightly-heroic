import { describe, expect, it } from 'vitest';
import { Battle, simulateBattle } from './battle.js';
import { createRng } from './rng.js';
import type { BattleSetup, CombatEvent } from './types.js';

const hero = {
  id: 'hero',
  name: 'Hero',
  team: 'hero' as const,
  maxHp: 150,
  damageMin: 12,
  damageMax: 18,
  attackIntervalMs: 1800,
};
const goblin = {
  id: 'goblin_1',
  name: 'Goblin',
  team: 'enemy' as const,
  maxHp: 90,
  damageMin: 8,
  damageMax: 12,
  attackIntervalMs: 2200,
};
const setup = (seed: number, extra: Partial<BattleSetup> = {}): BattleSetup => ({
  combatants: [hero, goblin],
  seed,
  ...extra,
});

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBe(20);
  });

  it('int stays within inclusive bounds', () => {
    const r = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const n = r.int(3, 6);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(6);
      seen.add(n);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });
});

describe('battle', () => {
  it('same seed produces identical event logs', () => {
    expect(simulateBattle(setup(1234))).toEqual(simulateBattle(setup(1234)));
  });

  it('different seeds produce different fights', () => {
    const a = simulateBattle(setup(1)).events;
    const b = simulateBattle(setup(2)).events;
    expect(a).not.toEqual(b);
  });

  it('starts with BATTLE_START and ends with BATTLE_END, timestamps non-decreasing', () => {
    const { events, outcome } = simulateBattle(setup(99));
    expect(events[0]?.type).toBe('BATTLE_START');
    const last = events.at(-1);
    expect(last?.type).toBe('BATTLE_END');
    expect(last?.type === 'BATTLE_END' && last.outcome).toBe(outcome);
    for (let i = 1; i < events.length; i++) {
      expect(events[i]!.timestamp).toBeGreaterThanOrEqual(events[i - 1]!.timestamp);
      expect(events[i]!.seq).toBe(i);
    }
  });

  it('hp tracked in events is consistent and damage within range', () => {
    const { events } = simulateBattle(setup(5));
    const hp: Record<string, number> = { hero: 150, goblin_1: 90 };
    for (const e of events) {
      if (e.type !== 'ATTACK') continue;
      expect(e.damage).toBeGreaterThanOrEqual(e.sourceId === 'hero' ? 12 : 8);
      expect(e.damage).toBeLessThanOrEqual(e.sourceId === 'hero' ? 18 : 12);
      hp[e.targetId] = Math.max(0, hp[e.targetId]! - e.damage);
      expect(e.targetHp).toBe(hp[e.targetId]);
    }
  });

  it('the dead stop acting and exactly one side wins', () => {
    const { events, outcome } = simulateBattle(setup(77));
    const deaths = events.filter((e) => e.type === 'DEATH');
    expect(deaths).toHaveLength(1);
    const dead = deaths[0]!.type === 'DEATH' ? deaths[0]!.targetId : '';
    expect(outcome).toBe(dead === 'goblin_1' ? 'victory' : 'defeat');
    const deathSeq = deaths[0]!.seq;
    expect(events.some((e) => e.type === 'ATTACK' && e.seq > deathSeq)).toBe(false);
  });

  it('the stated hero beats one goblin most of the time (balance smoke test)', () => {
    let wins = 0;
    for (let seed = 0; seed < 500; seed++) {
      if (simulateBattle(setup(seed)).outcome === 'victory') wins++;
    }
    expect(wins).toBeGreaterThan(450);
  });

  it('a stronger goblin can defeat the hero', () => {
    const r = simulateBattle({
      seed: 3,
      combatants: [hero, { ...goblin, maxHp: 1000, damageMin: 40, damageMax: 50 }],
    });
    expect(r.outcome).toBe('defeat');
  });

  it('stepping with advanceTo matches a full run', () => {
    const full = simulateBattle(setup(31337)).events;
    const b = new Battle(setup(31337));
    const stepped: CombatEvent[] = [...b.events];
    for (let t = 0; !b.finished; t += 250) stepped.push(...b.advanceTo(t));
    expect(stepped).toEqual(full);
  });

  it('times out instead of looping forever', () => {
    const r = simulateBattle({
      seed: 1,
      maxDurationMs: 10_000,
      combatants: [
        { ...hero, damageMin: 0, damageMax: 0 },
        { ...goblin, damageMin: 0, damageMax: 0 },
      ],
    });
    expect(r.outcome).toBe('timeout');
    expect(r.durationMs).toBe(10_000);
  });

  it('rejects broken setups', () => {
    expect(() => new Battle({ seed: 1, combatants: [hero] })).toThrow(/enemy/);
    expect(() => new Battle({ seed: 1, combatants: [hero, { ...goblin, id: 'hero' }] })).toThrow(
      /Duplicate/,
    );
  });
});

import { describe, expect, it } from 'vitest';
import { simulateBattle } from './battle.js';
import type { AttackEvent, BattleSetup } from './types.js';

const hero = { id: 'hero', name: 'Hero', team: 'hero' as const, maxHp: 400, damageMin: 1, damageMax: 1, attackIntervalMs: 1800 };
const goblin = { id: 'goblin_1', name: 'Goblin', team: 'enemy' as const, maxHp: 60, damageMin: 10, damageMax: 10, attackIntervalMs: 2200 };
const setup = (damageReduction?: number): BattleSetup => ({
  seed: 5,
  maxDurationMs: 20_000,
  combatants: [{ ...hero, damageReduction }, goblin],
});
const hitsOnHero = (s: BattleSetup) =>
  simulateBattle(s).events.filter((e): e is AttackEvent => e.type === 'ATTACK' && e.targetId === 'hero' && !e.dodged).map((e) => e.damage);

describe('damage reduction', () => {
  it('defaults to none', () => {
    expect(new Set(hitsOnHero(setup()))).toEqual(new Set([10]));
  });

  it('soaks a share of each hit, but every hit still deals at least 1', () => {
    expect(new Set(hitsOnHero(setup(0.3)))).toEqual(new Set([7]));
    expect(new Set(hitsOnHero(setup(0.9)))).toEqual(new Set([1]));
  });

  it('rejects silly values', () => {
    expect(() => simulateBattle(setup(0.95))).toThrow(/damageReduction/);
  });
});

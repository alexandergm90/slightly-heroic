import { describe, expect, it } from 'vitest';
import { ABILITY_GAP_MS, Battle, simulateBattle } from './battle.js';
import type { AbilitySpec, BattleSetup, CombatEvent, CombatantSpec } from './types.js';

const hero = (abilities: AbilitySpec[], extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'hero',
  name: 'Hero',
  team: 'hero',
  maxHp: 1000,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  windupMs: 300,
  abilities,
  ...extra,
});
const enemy = (extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'e1',
  name: 'e1',
  team: 'enemy',
  maxHp: 100000,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  ...extra,
});
const run = (combatants: CombatantSpec[], until: number, extra: Partial<BattleSetup> = {}) =>
  new Battle({ combatants, seed: 7, openingDelayMs: 0, ...extra }).advanceTo(until).concat([]);
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);
const hit = (id: string, extra: Partial<AbilitySpec> = {}): AbilitySpec => ({ id, name: id, cooldownMs: 99999, windupMs: 100, damageMultiplier: 1, ...extra });

describe('auto-cast priority and the shared ability cooldown', () => {
  it('when several are ready, the first in loadout order goes first', () => {
    for (const order of [
      ['a', 'b', 'c'],
      ['c', 'a', 'b'],
    ]) {
      const ev = run([hero(order.map((id) => hit(id))), enemy()], 10000);
      expect(of(ev, 'ABILITY_USED').map((e) => e.abilityId)).toEqual(order);
    }
  });

  it('abilities wait ABILITY_GAP_MS after the previous one lands', () => {
    const ev = run([hero([hit('a', { hits: 3, hitIntervalMs: 200 }), hit('b')]), enemy()], 10000);
    const [a, b] = of(ev, 'ABILITY_USED');
    const lastA = of(ev, 'ATTACK').filter((e) => e.actionId === 'a').at(-1)!;
    expect(b!.timestamp).toBe(lastA.timestamp + ABILITY_GAP_MS);
    expect(a!.timestamp).toBe(0);
  });

  it('a pressed ability also waits out the gap, then fires', () => {
    const b = new Battle({ combatants: [hero([hit('a'), hit('b')]), enemy()], seed: 1, openingDelayMs: 0, autoAbilities: false });
    b.act({ at: 0, type: 'USE_ABILITY', abilityId: 'a' });
    b.advanceTo(150);
    b.act({ at: 150, type: 'USE_ABILITY', abilityId: 'b' });
    const ev = b.advanceTo(5000);
    const used = of([...b.events], 'ABILITY_USED');
    expect(used.map((e) => e.abilityId)).toEqual(['a', 'b']);
    expect(used[1]!.timestamp).toBe(100 + ABILITY_GAP_MS);
    expect(ev.length).toBeGreaterThan(0);
  });
});

describe('timed buffs', () => {
  it('empowered: more damage on basics and abilities while it lasts', () => {
    const cry: AbilitySpec = {
      id: 'cry',
      name: 'Cry',
      cooldownMs: 99999,
      windupMs: 100,
      targetSelf: true,
      selfStatus: { id: 'empowered', durationMs: 3000, percent: 0.5 },
    };
    const ev = run([hero([cry, hit('smack')], { attackIntervalMs: 1000 }), enemy()], 6000);
    const applied = of(ev, 'STATUS_APPLIED').find((e) => e.status === 'empowered')!;
    expect(applied.amount).toBe(50);
    expect(applied.until).toBe(100 + 3000);
    const smack = of(ev, 'ATTACK').find((e) => e.actionId === 'smack')!;
    expect(smack.damage).toBe(smack.critical ? Math.round(15 * 1.75) : 15);
    const late = of(ev, 'ATTACK').filter((e) => e.kind === 'basic' && e.timestamp > 3100 && !e.critical);
    expect(late.length).toBeGreaterThan(0);
    for (const e of late) expect(e.damage).toBe(10);
    expect(of(ev, 'STATUS_ENDED').some((e) => e.status === 'empowered' && e.reason === 'expired')).toBe(true);
  });

  it('hasted: basic attacks come faster', () => {
    const rush: AbilitySpec = { id: 'rush', name: 'Rush', cooldownMs: 99999, windupMs: 50, targetSelf: true, selfStatus: { id: 'hasted', durationMs: 20000, percent: 1 } };
    const swings = (abilities: AbilitySpec[]) =>
      of(run([hero(abilities, { attackIntervalMs: 1000 }), enemy()], 10000), 'WINDUP').filter((e) => e.kind === 'basic').length;
    expect(swings([rush])).toBeGreaterThan(swings([]) * 1.6);
  });

  it('fortified: incoming hits and burns are cut, never below 1', () => {
    const wall: AbilitySpec = { id: 'wall', name: 'Wall', cooldownMs: 99999, windupMs: 50, targetSelf: true, selfStatus: { id: 'fortified', durationMs: 60000, percent: 0.5 } };
    const ev = run([hero([wall]), enemy({ attackIntervalMs: 1000, critChance: 0 })], 5000);
    const hits = of(ev, 'ATTACK').filter((e) => e.targetId === 'hero' && !e.dodged && !e.blocked);
    expect(hits.length).toBeGreaterThan(0);
    for (const e of hits) expect(e.damage).toBe(5);

    const burn = enemy({
      attackIntervalMs: 60000,
      special: { id: 'fire', name: 'Fire', chargeMs: 100, cooldownMs: 99999, firstAtMs: 500, status: { id: 'burn', durationMs: 3000, tickDamage: 1 } },
    });
    const ticks = of(run([hero([wall]), burn], 5000), 'ATTACK').filter((e) => e.kind === 'dot');
    expect(ticks.length).toBeGreaterThan(0);
    for (const e of ticks) expect(e.damage).toBe(1);
  });

  it('an attacking ability can buff its user on the first hit, and several statuses at once', () => {
    const frenzy = hit('frenzy', {
      hits: 3,
      hitIntervalMs: 100,
      selfStatus: [
        { id: 'empowered', durationMs: 2000, percent: 0.2 },
        { id: 'hasted', durationMs: 2000, percent: 0.2 },
      ],
    });
    const ev = run([hero([frenzy]), enemy()], 3000);
    const applied = of(ev, 'STATUS_APPLIED').filter((e) => e.targetId === 'hero');
    expect(applied.map((e) => e.status)).toEqual(['empowered', 'hasted']);
    const first = of(ev, 'ATTACK').find((e) => e.actionId === 'frenzy')!;
    expect(applied[0]!.timestamp).toBe(first.timestamp);
  });

  it('replays identically with buffs in play', () => {
    const setup: BattleSetup = {
      seed: 3,
      combatants: [
        hero(
          [
            { id: 'cry', name: 'Cry', cooldownMs: 7000, windupMs: 200, targetSelf: true, selfStatus: [{ id: 'empowered', durationMs: 4000, percent: 0.3 }, { id: 'hasted', durationMs: 4000, percent: 0.2 }] },
            hit('smack', { cooldownMs: 4000 }),
          ],
          { maxHp: 300, attackIntervalMs: 1500, critChance: 0.2 },
        ),
        enemy({ maxHp: 600, attackIntervalMs: 1700, critChance: 0.1 }),
      ],
    };
    expect(simulateBattle(setup).events).toEqual(simulateBattle(setup).events);
  });
});

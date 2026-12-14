import { describe, expect, it } from 'vitest';
import { Battle } from './battle.js';
import type { AbilitySpec, CombatEvent, CombatantSpec, SpecialSpec } from './types.js';

// Boss mechanics: several specials, phases, summoned adds, enrage and thorns.

const hero = (extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'hero',
  name: 'Hero',
  team: 'hero',
  maxHp: 100000,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  windupMs: 300,
  ...extra,
});
const boss = (extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'boss',
  name: 'Boss',
  team: 'enemy',
  maxHp: 1000,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  ...extra,
});
const special = (id: string, extra: Partial<SpecialSpec> = {}): SpecialSpec => ({
  id,
  name: id,
  chargeMs: 500,
  cooldownMs: 1000,
  firstAtMs: 1000,
  damageMultiplier: 1,
  ...extra,
});
const run = (combatants: CombatantSpec[], until: number) => {
  const b = new Battle({ combatants, seed: 7, openingDelayMs: 0, autoAbilities: false });
  b.advanceTo(until);
  return [...b.events];
};
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);

describe('several specials', () => {
  it('take turns, in order', () => {
    const events = run([hero(), boss({ specials: [special('a'), special('b'), special('c')] })], 9000);
    expect(of(events, 'CHARGE').map((e) => e.specialId).slice(0, 5)).toEqual(['a', 'b', 'c', 'a', 'b']);
  });

  it('a phase special joins the rotation once health is low enough', () => {
    const smack: AbilitySpec = { id: 'big', name: 'big', cooldownMs: 100000, windupMs: 100, damageMultiplier: 60 };
    const b = new Battle({
      combatants: [hero({ abilities: [smack] }), boss({ specials: [special('a'), special('late', { belowHp: 0.5 })] })],
      seed: 7,
      openingDelayMs: 0,
      autoAbilities: false,
    });
    // The hero takes the boss to 40% at 4 s.
    b.act({ at: 4000, type: 'USE_ABILITY', abilityId: 'big' });
    b.advanceTo(14000);
    const charges = of([...b.events], 'CHARGE');
    expect(charges.filter((e) => e.timestamp < 4100).every((e) => e.specialId === 'a')).toBe(true);
    const late = charges.filter((e) => e.timestamp > 4100).map((e) => e.specialId);
    expect(late).toContain('late');
    expect(late).toContain('a');
  });

  it('a once-only special is used once, and comes back if a stun cancels it', () => {
    const summon = special('call', { targetSelf: true, once: true, damageMultiplier: 0, summon: { id: 'guard', name: 'Guard', maxHp: 50, damageMin: 1, damageMax: 1, attackIntervalMs: 60000, durationMs: 600000, count: 2, rig: 'goblin_guard' } });
    const plain = run([hero(), boss({ specials: [special('a'), summon] })], 9000);
    expect(of(plain, 'CHARGE').filter((e) => e.specialId === 'call')).toHaveLength(1);
    const summoned = of(plain, 'SUMMONED');
    expect(summoned).toHaveLength(2);
    expect(summoned.every((e) => e.summon.team === 'enemy' && e.summon.rig === 'goblin_guard')).toBe(true);
    // The summon goes first, aimed at the boss itself.
    expect(of(plain, 'CHARGE')[0]).toMatchObject({ specialId: 'call', targetId: 'boss' });

    // A stun during the call cancels it; it's tried again later.
    const bash: AbilitySpec = { id: 'bash', name: 'Bash', cooldownMs: 100000, windupMs: 50, stunMs: 500 };
    const b = new Battle({ combatants: [hero({ abilities: [bash] }), boss({ specials: [special('a'), summon] })], seed: 7, openingDelayMs: 0, autoAbilities: false });
    b.advanceTo(1100);
    b.act({ at: 1100, type: 'USE_ABILITY', abilityId: 'bash' });
    b.advanceTo(12000);
    const events = [...b.events];
    expect(of(events, 'INTERRUPTED')[0]).toMatchObject({ sourceId: 'boss', actionId: 'call' });
    expect(of(events, 'CHARGE').filter((e) => e.specialId === 'call').length).toBe(2);
    expect(of(events, 'SUMMONED')).toHaveLength(2);
  });
});

describe('summoned adds', () => {
  it('fight for the summoner and leave when it dies', () => {
    const call = special('call', { targetSelf: true, once: true, firstAtMs: 0, chargeMs: 100, damageMultiplier: 0, summon: { id: 'guard', name: 'Guard', maxHp: 500, damageMin: 5, damageMax: 5, attackIntervalMs: 1000, windupMs: 200, durationMs: 600000, count: 2 } });
    const kill: AbilitySpec = { id: 'kill', name: 'Kill', cooldownMs: 100000, windupMs: 100, damageMultiplier: 1000 };
    const b = new Battle({ combatants: [hero({ abilities: [kill] }), boss({ specials: [call] })], seed: 7, openingDelayMs: 0, autoAbilities: false });
    b.advanceTo(3000);
    expect(of([...b.events], 'ATTACK').some((e) => e.sourceId.startsWith('guard_') && e.targetId === 'hero')).toBe(true);
    b.act({ at: 3000, type: 'USE_ABILITY', abilityId: 'kill' });
    b.advanceTo(4000);
    const events = [...b.events];
    expect(of(events, 'DESPAWNED').map((e) => e.targetId).sort()).toEqual(['guard_1', 'guard_2']);
    expect(of(events, 'BATTLE_END')[0]?.outcome).toBe('victory');
  });
});

describe('enrage', () => {
  it('a named low-health passive announces itself and buffs', () => {
    const smack: AbilitySpec = { id: 'smack', name: 'Smack', cooldownMs: 100000, windupMs: 100, damageMultiplier: 80 };
    const b = new Battle({ combatants: [hero({ abilities: [smack] }), boss({ passives: [{ id: 'enrage', name: 'Enrage', onLowHp: { belowHp: 0.3, name: 'Enraged!', statuses: [{ id: 'empowered', durationMs: 600000, percent: 0.3 }] } }] })], seed: 7, openingDelayMs: 0, autoAbilities: false });
    b.act({ at: 0, type: 'USE_ABILITY', abilityId: 'smack' });
    b.advanceTo(1000);
    const after = [...b.events];
    expect(of(after, 'PHASE')).toEqual([expect.objectContaining({ sourceId: 'boss', name: 'Enraged!' })]);
    expect(of(after, 'STATUS_APPLIED').some((e) => e.targetId === 'boss' && e.status === 'empowered')).toBe(true);
  });
});

describe('thorns', () => {
  it('a share of each direct hit comes back to the attacker', () => {
    const b = new Battle({
      combatants: [hero({ attackIntervalMs: 1000 }), boss({ passives: [{ id: 'spikes', name: 'Spikes', reflect: 0.25 }] })],
      seed: 7,
      openingDelayMs: 0,
      autoAbilities: false,
    });
    b.advanceTo(3000);
    const attacks = of([...b.events], 'ATTACK');
    const hits = attacks.filter((e) => e.sourceId === 'hero' && e.damage > 0);
    const back = attacks.filter((e) => e.actionId === 'reflect');
    expect(hits.length).toBeGreaterThan(0);
    expect(back).toHaveLength(hits.length);
    back.forEach((e, i) => expect(e).toMatchObject({ sourceId: 'boss', targetId: 'hero', kind: 'counter', damage: Math.max(1, Math.round(hits[i]!.damage * 0.25)) }));
  });
});

import { describe, expect, it } from 'vitest';
import { Battle } from './battle.js';
import type { AbilitySpec, CombatEvent, CombatantSpec, SpecialSpec } from './types.js';

// The Forest's mechanics (docs/darkwood-spec.md §8): casting priority and the special gap, phase
// transitions a stun can't stop, heals a stun spends, many-hit specials, dispel, wards and fizzles.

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
const battle = (combatants: CombatantSpec[]) => new Battle({ combatants, seed: 7, openingDelayMs: 0, autoAbilities: false });
const run = (combatants: CombatantSpec[], until: number, acts: { at: number; abilityId: string }[] = []) => {
  const b = battle(combatants);
  for (const a of acts) b.act({ at: a.at, type: 'USE_ABILITY', abilityId: a.abilityId });
  b.advanceTo(until);
  return [...b.events];
};
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);

const smack = (mult: number): AbilitySpec => ({ id: 'smack', name: 'Smack', cooldownMs: 100000, windupMs: 100, damageMultiplier: mult });
const bash: AbilitySpec = { id: 'bash', name: 'Bash', cooldownMs: 1500, windupMs: 50, stunMs: 400 };
const guards = { id: 'guard', name: 'Guard', maxHp: 50, damageMin: 1, damageMax: 1, attackIntervalMs: 60000, durationMs: 600000, count: 2 };

describe('phase transitions', () => {
  const call = special('call', { targetSelf: true, phase: true, belowHp: 0.5, damageMultiplier: 0, chargeMs: 800, summon: guards });

  it('start soon after the threshold, ahead of the rotation, a special gap after the last one', () => {
    // A slow rotation: without the phase rule the call would wait for the next 20 s slot.
    const events = run([hero({ abilities: [smack(60)] }), boss({ specialGapMs: 1500, specials: [special('a', { cooldownMs: 20000 }), call] })], 8000, [{ at: 2000, abilityId: 'smack' }]);
    const a = of(events, 'CHARGE').find((e) => e.specialId === 'a')!;
    const c = of(events, 'CHARGE').find((e) => e.specialId === 'call')!;
    expect(a.timestamp).toBe(1000);
    // 'a' landed at 1500; the boss dropped below half at 2100; the gap ends at 3000.
    expect(c.timestamp).toBe(3000);
  });

  it("can't be stopped by a stun", () => {
    const events = run(
      [hero({ abilities: [smack(60), bash] }), boss({ specialGapMs: 0, specials: [special('a', { firstAtMs: 100000 }), call] })],
      8000,
      [{ at: 1000, abilityId: 'smack' }, { at: 1300, abilityId: 'bash' }],
    );
    expect(of(events, 'STUNNED').some((e) => e.targetId === 'boss')).toBe(true);
    expect(of(events, 'INTERRUPTED')).toHaveLength(0);
    expect(of(events, 'SUMMONED')).toHaveLength(2);
    expect(of(events, 'CHARGE').filter((e) => e.specialId === 'call')).toHaveLength(1);
  });

  it("auto-play doesn't waste a stun on one", () => {
    const b = new Battle({
      combatants: [hero({ abilities: [bash] }), boss({ hp: 400, specialGapMs: 0, specials: [special('a', { firstAtMs: 100000 }), call] })],
      seed: 7,
      openingDelayMs: 0,
      autoAbilities: true,
    });
    b.advanceTo(3000);
    const events = [...b.events];
    const charge = of(events, 'CHARGE').find((e) => e.specialId === 'call')!;
    expect(charge).toBeDefined();
    // The stun waits through the summon (no point) and goes on the next special it can stop.
    const bashes = of(events, 'ABILITY_USED').filter((e) => e.abilityId === 'bash');
    expect(bashes.every((e) => e.timestamp > charge.impactAt)).toBe(true);
    const next = of(events, 'CHARGE').find((e) => e.specialId === 'a')!;
    expect(bashes[0]?.timestamp).toBe(next.timestamp);
  });
});

describe('a heal a stun spends', () => {
  it('is gone for good once interrupted', () => {
    const heal = (consumed: boolean) =>
      special('mend', { targetSelf: true, once: true, belowHp: 0.9, damageMultiplier: 0, healPercent: 0.15, chargeMs: 1000, cooldownMs: 500, consumedOnInterrupt: consumed });
    const fight = (consumed: boolean) =>
      run([hero({ abilities: [bash] }), boss({ hp: 500, specials: [special('a', { cooldownMs: 100000 }), heal(consumed)] })], 12000, [{ at: 1300, abilityId: 'bash' }]);
    const spent = fight(true);
    expect(of(spent, 'INTERRUPTED')).toHaveLength(1);
    expect(of(spent, 'HEAL')).toHaveLength(0);
    // Without the flag the heal comes back after the stun.
    expect(of(fight(false), 'HEAL')).toHaveLength(1);
  });
});

describe('many-hit specials (the Itemised Bill)', () => {
  const bill = special('bill', { hits: 6, hitIntervalMs: 150, damageMultiplier: 0.5, dodgeable: true, hitLabels: ['Road tax', 'Equipment tax', 'Breathing tax', 'Administrative fee', 'Processing fee', 'Fee processing fee'] });

  it('land every hit with its own label', () => {
    const hits = of(run([hero(), boss({ specials: [bill] })], 2600), 'ATTACK').filter((e) => e.actionId === 'bill');
    expect(hits).toHaveLength(6);
    expect(hits.map((e) => e.label)).toEqual(['Road tax', 'Equipment tax', 'Breathing tax', 'Administrative fee', 'Processing fee', 'Fee processing fee']);
  });

  it('can be dodged and blocked line by line', () => {
    const hits = of(run([hero({ dodgeChance: 0.5, blockChance: 0.5 }), boss({ specials: [{ ...bill, cooldownMs: 600 }] })], 30000), 'ATTACK').filter((e) => e.actionId === 'bill');
    expect(hits.some((e) => e.dodged)).toBe(true);
    expect(hits.some((e) => e.blocked)).toBe(true);
    expect(hits.some((e) => !e.dodged && !e.blocked)).toBe(true);
  });

  it('can crit, hit by hit', () => {
    const hits = of(run([hero(), boss({ critChance: 0.5, specials: [{ ...bill, cooldownMs: 600 }] })], 30000), 'ATTACK').filter((e) => e.actionId === 'bill');
    expect(hits.some((e) => e.critical)).toBe(true);
    expect(hits.some((e) => !e.critical)).toBe(true);
  });

  it("ordinary specials still can't be dodged", () => {
    const hits = of(run([hero({ dodgeChance: 0.9 }), boss({ specials: [special('slam', { cooldownMs: 600 })] })], 30000), 'ATTACK').filter((e) => e.actionId === 'slam');
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((e) => !e.dodged && !e.critical)).toBe(true);
  });
});

describe('dispel (the Audit)', () => {
  const audit = special('audit', { damageMultiplier: 0, dispel: true, firstAtMs: 2000, cooldownMs: 100000, status: { id: 'vulnerable', durationMs: 4000, percent: 0.2 } });
  const pumpUp: AbilitySpec = {
    id: 'pump',
    name: 'Pump',
    cooldownMs: 100000,
    windupMs: 50,
    targetSelf: true,
    selfStatus: [
      { id: 'empowered', durationMs: 20000, percent: 0.3 },
      { id: 'barrier', durationMs: 20000, absorbPercent: 0.1 },
    ],
  };

  it('strips buffs from the fight, keeps those from passives, then lands its debuff', () => {
    const events = run(
      [hero({ abilities: [pumpUp], passives: [{ id: 'tough', name: 'Tough', onStart: [{ id: 'fortified', durationMs: 600000, percent: 0.1 }] }] }), boss({ specials: [audit] })],
      3000,
      [{ at: 500, abilityId: 'pump' }],
    );
    const stripped = of(events, 'STATUS_ENDED').filter((e) => e.reason === 'dispelled').map((e) => e.status);
    expect(stripped.sort()).toEqual(['barrier', 'empowered']);
    const vuln = of(events, 'STATUS_APPLIED').find((e) => e.status === 'vulnerable');
    expect(vuln?.targetId).toBe('hero');
  });

  it("strips Evasion too: an evasive hero can't dodge it", () => {
    const evade: AbilitySpec = { id: 'evade', name: 'Evade', cooldownMs: 100000, windupMs: 50, targetSelf: true, selfStatus: { id: 'evasive', durationMs: 20000 } };
    const events = run([hero({ abilities: [evade] }), boss({ specials: [audit] })], 3000, [{ at: 500, abilityId: 'evade' }]);
    expect(of(events, 'STATUS_ENDED').some((e) => e.status === 'evasive' && e.reason === 'dispelled')).toBe(true);
    expect(of(events, 'STATUS_APPLIED').some((e) => e.status === 'vulnerable')).toBe(true);
  });

  it('a buff used after it lands survives (timing is an answer)', () => {
    const events = run([hero({ abilities: [pumpUp] }), boss({ specials: [audit] })], 4000, [{ at: 2700, abilityId: 'pump' }]);
    expect(of(events, 'STATUS_ENDED').filter((e) => e.reason === 'dispelled')).toHaveLength(0);
  });
});

describe('wards (the Ring of Absolute Exemption)', () => {
  const ward = [{ id: 'exempt', name: 'Exempt', statusWard: 1 }];

  it('stop the first harmful status, and only the first', () => {
    const burn = special('burn', { cooldownMs: 600, status: { id: 'burn', durationMs: 2000, tickPercent: 0.2 } });
    const events = run([hero({ passives: ward }), boss({ specials: [burn] })], 4000);
    expect(of(events, 'WARDED')).toHaveLength(1);
    expect(of(events, 'WARDED')[0]).toMatchObject({ targetId: 'hero', effect: 'burn' });
    expect(of(events, 'STATUS_APPLIED').filter((e) => e.status === 'burn').length).toBeGreaterThan(0);
  });

  it('stop a dispel, and never the hero\'s own buffs', () => {
    const audit = special('audit', { damageMultiplier: 0, dispel: true, firstAtMs: 2000, cooldownMs: 100000 });
    const pump: AbilitySpec = { id: 'pump', name: 'Pump', cooldownMs: 100000, windupMs: 50, targetSelf: true, selfStatus: { id: 'empowered', durationMs: 20000 } };
    const events = run([hero({ abilities: [pump], passives: ward }), boss({ specials: [audit] })], 3000, [{ at: 500, abilityId: 'pump' }]);
    expect(of(events, 'STATUS_APPLIED').some((e) => e.status === 'empowered')).toBe(true);
    expect(of(events, 'WARDED')).toEqual([expect.objectContaining({ effect: 'dispel' })]);
    expect(of(events, 'STATUS_ENDED').filter((e) => e.reason === 'dispelled')).toHaveLength(0);
  });
});

describe('a fizzling first cast (the Tax Exempt flag)', () => {
  it('lands with nothing but a line, then works as usual', () => {
    const audit = special('audit', { damageMultiplier: 0.5, status: { id: 'vulnerable', durationMs: 4000 }, fizzleFirst: 'EXEMPT', cooldownMs: 1500 });
    const events = run([hero(), boss({ specials: [audit] })], 6000);
    expect(of(events, 'FIZZLED')).toEqual([expect.objectContaining({ specialId: 'audit', text: 'EXEMPT', timestamp: 1500 })]);
    const hits = of(events, 'ATTACK').filter((e) => e.actionId === 'audit');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.timestamp).toBeGreaterThan(1500);
  });
});

describe('a ward from the start (the Coat of Many Pockets)', () => {
  it('an onStart barrier is there before the first hit and survives a dispel', () => {
    const audit = special('audit', { damageMultiplier: 0, dispel: true });
    const events = run([hero({ passives: [{ id: 'coat', name: 'Deep Pockets', onStart: [{ id: 'barrier', durationMs: 600000, absorbPercent: 0.1 }] }] }), boss({ specials: [audit] })], 2000);
    expect(of(events, 'STATUS_APPLIED')[0]).toMatchObject({ status: 'barrier', timestamp: 0 });
    expect(of(events, 'STATUS_ENDED').filter((e) => e.reason === 'dispelled')).toHaveLength(0);
  });
});

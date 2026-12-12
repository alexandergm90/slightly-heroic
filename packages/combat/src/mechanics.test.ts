import { describe, expect, it } from 'vitest';
import { Battle, SPENT_AT, simulateBattle } from './battle.js';
import type { AbilitySpec, BattleSetup, CombatEvent, CombatantSpec, PassiveSpec } from './types.js';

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
const enemy = (id = 'e1', extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id,
  name: id,
  team: 'enemy',
  maxHp: 100000,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  ...extra,
});
const run = (combatants: CombatantSpec[], until: number, extra: Partial<BattleSetup> = {}) => {
  const b = new Battle({ combatants, seed: 7, openingDelayMs: 0, ...extra });
  b.advanceTo(until);
  return [...b.events];
};
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);
const hit = (id: string, extra: Partial<AbilitySpec> = {}): AbilitySpec => ({
  id,
  name: id,
  cooldownMs: 99999,
  windupMs: 100,
  damageMultiplier: 1,
  ...extra,
});
const self = (id: string, extra: Partial<AbilitySpec>): AbilitySpec => ({
  id,
  name: id,
  cooldownMs: 99999,
  windupMs: 50,
  targetSelf: true,
  ...extra,
});
const passive = (p: Omit<PassiveSpec, 'id' | 'name'>): PassiveSpec => ({ id: 'p', name: 'p', ...p });
const hitsOn = (ev: CombatEvent[], target: string, actionId?: string) =>
  of(ev, 'ATTACK').filter((e) => e.targetId === target && (actionId === undefined || e.actionId === actionId));

describe('debuffs', () => {
  it('vulnerable: the target takes more, damage over time included', () => {
    const mark = hit('mark', { damageMultiplier: 0, status: { id: 'vulnerable', durationMs: 60000, percent: 0.5 } });
    const smack = hit('smack', { initialCooldownMs: 1000 });
    const ev = run([hero([mark, smack]), enemy()], 5000);
    expect(hitsOn(ev, 'e1', 'smack')[0]!.damage).toBe(15);
  });

  it('weakened: the target deals less', () => {
    const sap = hit('sap', { damageMultiplier: 0, status: { id: 'weakened', durationMs: 60000, percent: 0.5 } });
    const ev = run([hero([sap]), enemy('e1', { attackIntervalMs: 1000 })], 4000);
    const taken = hitsOn(ev, 'hero').filter((e) => !e.dodged && !e.blocked && !e.critical);
    expect(taken.length).toBeGreaterThan(0);
    for (const e of taken) expect(e.damage).toBe(5);
  });
});

describe('crits and armour', () => {
  it('always-crit abilities crit, every hit', () => {
    const knife = hit('knife', { alwaysCrit: true, hits: 3, hitIntervalMs: 100 });
    const ev = run([hero([knife], { critChance: 0 }), enemy()], 2000);
    const hits = hitsOn(ev, 'e1', 'knife');
    expect(hits).toHaveLength(3);
    for (const e of hits) expect(e.critical).toBe(true);
  });

  it('focused adds crit chance (100% = every hit crits)', () => {
    const squint = self('squint', { selfStatus: { id: 'focused', durationMs: 60000, percent: 1 } });
    const ev = run([hero([squint], { critChance: 0, attackIntervalMs: 500 }), enemy()], 4000);
    const basics = hitsOn(ev, 'e1').filter((e) => e.kind === 'basic');
    expect(basics.length).toBeGreaterThan(3);
    for (const e of basics) expect(e.critical).toBe(true);
  });

  it('armour pierce ignores part of the armour', () => {
    const visor = hit('visor', { armorPierce: 1 });
    const plain = hit('plain', { initialCooldownMs: 1000 });
    const ev = run([hero([visor, plain], { critChance: 0 }), enemy('e1', { damageReduction: 0.5 })], 5000);
    expect(hitsOn(ev, 'e1', 'visor')[0]!.damage).toBe(10);
    expect(hitsOn(ev, 'e1', 'plain')[0]!.damage).toBe(5);
  });
});

describe('conditional damage', () => {
  it('execute: bonus below the HP threshold, and auto waits for a target that qualifies', () => {
    const finish = hit('finish', { cooldownMs: 1000, bonusVs: { multiplier: 3, belowHp: 0.3 }, autoForBonus: true });
    // Two enemies: one healthy, one already low. Auto picks the low one.
    const ev = run([hero([finish], { critChance: 0 }), enemy('e1'), enemy('e2', { maxHp: 100, hp: 20 })], 2000);
    const first = hitsOn(ev, 'e2', 'finish')[0]!;
    expect(first.damage).toBe(30); // 10 × 3: the execute bonus
    expect(hitsOn(ev, 'e1', 'finish')).toHaveLength(0);
    // Nobody low: auto never fires it.
    const none = run([hero([finish]), enemy('e1')], 5000);
    expect(of(none, 'ABILITY_USED')).toHaveLength(0);
  });

  it('bonus vs status (Pointy Icicle on a chilled target)', () => {
    const chill = hit('chill', { damageMultiplier: 0, status: { id: 'chill', durationMs: 60000 } });
    const icicle = hit('icicle', { initialCooldownMs: 1000, bonusVs: { multiplier: 2, statuses: ['chill'] } });
    const ev = run([hero([chill, icicle], { critChance: 0 }), enemy()], 5000);
    expect(hitsOn(ev, 'e1', 'icicle')[0]!.damage).toBe(20);
  });
});

describe('damage over time', () => {
  it('bleed scales with the attacker (tickPercent)', () => {
    const gash = hit('gash', { status: { id: 'bleed', durationMs: 3000, tickPercent: 0.5 } });
    const ev = run([hero([gash], { damageMin: 20, damageMax: 20, critChance: 0 }), enemy()], 6000);
    const ticks = hitsOn(ev, 'e1').filter((e) => e.kind === 'dot' && e.actionId === 'bleed');
    expect(ticks).toHaveLength(3);
    for (const t of ticks) expect(t.damage).toBe(10);
  });

  it('poison stacks up to 5 and ticks per stack', () => {
    const shiv = hit('shiv', {
      damageMultiplier: 0.1,
      hits: 7,
      hitIntervalMs: 50,
      status: { id: 'poison', durationMs: 5000, tickDamage: 2 },
    });
    const ev = run([hero([shiv]), enemy()], 3000);
    const stacks = of(ev, 'STATUS_APPLIED')
      .filter((e) => e.status === 'poison')
      .map((e) => e.stacks);
    expect(stacks).toEqual([1, 2, 3, 4, 5, 5, 5]);
    const tick = hitsOn(ev, 'e1').find((e) => e.kind === 'dot')!;
    expect(tick.damage).toBe(10);
  });

  it('detonate deals the rest at once (plus the bonus) and ends it', () => {
    const coat = hit('coat', { damageMultiplier: 0, status: { id: 'poison', durationMs: 5000, tickDamage: 4, stacks: 2 } });
    const pop = hit('pop', { damageMultiplier: 0, initialCooldownMs: 1500, detonate: { status: 'poison', bonus: 0.5 } });
    const ev = run([hero([coat, pop]), enemy()], 8000);
    const boom = hitsOn(ev, 'e1', 'pop')[0]!;
    // Applied at 100: ticks at 1100 … 5100 (5 × 8). One has ticked by the time pop lands.
    const before = hitsOn(ev, 'e1').filter((e) => e.kind === 'dot' && e.timestamp < boom.timestamp).length;
    expect(boom.damage).toBe(Math.round((5 - before) * 8 * 1.5));
    expect(of(ev, 'STATUS_ENDED').find((e) => e.status === 'poison')!.reason).toBe('consumed');
    expect(hitsOn(ev, 'e1').filter((e) => e.kind === 'dot' && e.timestamp > boom.timestamp)).toHaveLength(0);
  });

  it('dotBoost passives make your burns last longer and hit harder', () => {
    const fire = hit('fire', { damageMultiplier: 0, status: { id: 'burn', durationMs: 2000, tickDamage: 4 } });
    const ev = run(
      [hero([fire], { passives: [passive({ dotBoost: { status: 'burn', durationMultiplier: 2, damageMultiplier: 1.5 } })] }), enemy()],
      8000,
    );
    const ticks = hitsOn(ev, 'e1').filter((e) => e.kind === 'dot');
    expect(ticks).toHaveLength(4);
    for (const t of ticks) expect(t.damage).toBe(6);
  });
});

describe('sustain and survival', () => {
  it('lifesteal heals for a share of direct damage', () => {
    const drink = self('drink', { selfStatus: { id: 'lifesteal', durationMs: 60000, percent: 0.5 } });
    const smack = hit('smack', { initialCooldownMs: 1000, damageMultiplier: 4 });
    const ev = run([hero([drink, smack], { hp: 500, critChance: 0 }), enemy()], 5000);
    const heal = of(ev, 'HEAL').find((e) => e.actionId === 'smack')!;
    expect(heal.amount).toBe(20);
  });

  it('cheat death: a fatal hit leaves 1 HP once, then the next one kills', () => {
    const no: AbilitySpec = {
      id: 'no',
      name: 'No',
      cooldownMs: 0,
      windupMs: 0,
      trigger: 'fatal',
      selfStatus: { id: 'fortified', durationMs: 3000, percent: 0.8 },
    };
    const r = simulateBattle({
      seed: 1,
      openingDelayMs: 0,
      combatants: [hero([no], { maxHp: 30 }), enemy('e1', { attackIntervalMs: 1000, damageMin: 25, damageMax: 25 })],
    });
    const used = of(r.events, 'ABILITY_USED').filter((e) => e.abilityId === 'no');
    expect(used).toHaveLength(1);
    expect(used[0]!.readyAt).toBe(SPENT_AT);
    const saved = hitsOn(r.events, 'hero').find((e) => e.timestamp === used[0]!.timestamp)!;
    expect(saved.targetHp).toBe(1);
    expect(r.outcome).toBe('defeat');
  });

  it('reactive abilities cannot be pressed or auto-cast', () => {
    const no: AbilitySpec = { id: 'no', name: 'No', cooldownMs: 0, windupMs: 0, trigger: 'fatal' };
    const b = new Battle({ combatants: [hero([no]), enemy()], seed: 1, openingDelayMs: 0 });
    b.act({ at: 10, type: 'USE_ABILITY', abilityId: 'no' });
    expect(of([...b.advanceTo(3000)], 'ABILITY_USED')).toHaveLength(0);
  });
});

describe('counters', () => {
  it('grudge: every direct hit taken is answered', () => {
    const grudge = self('grudge', { selfStatus: { id: 'grudge', durationMs: 60000, percent: 0.8 } });
    const ev = run([hero([grudge], { critChance: 0, dodgeChance: 0 }), enemy('e1', { attackIntervalMs: 1000 })], 3500);
    const taken = hitsOn(ev, 'hero').filter((e) => e.kind === 'basic');
    const counters = hitsOn(ev, 'e1').filter((e) => e.kind === 'counter');
    expect(counters).toHaveLength(taken.length);
    for (const c of counters) expect(c.damage).toBe(8);
  });

  it('counter on block (passive), and counters never chain', () => {
    const p = passive({ counterOnBlock: 0.6 });
    const ev = run(
      [
        hero([], { blockChance: 1, critChance: 0, passives: [p] }),
        enemy('e1', { attackIntervalMs: 1000, passives: [passive({ counterOnBlock: 1 })], blockChance: 1 }),
      ],
      3500,
    );
    const counters = of(ev, 'ATTACK').filter((e) => e.kind === 'counter');
    expect(counters.length).toBeGreaterThan(0);
    expect(counters.every((c) => c.sourceId === 'hero')).toBe(true);
  });
});

describe('cooldowns', () => {
  it('cooldown cut takes time off the other abilities', () => {
    const big = hit('big', { cooldownMs: 20000 });
    const skip = self('skip', { cooldownCutMs: 5000, initialCooldownMs: 1000 });
    const ev = run([hero([big, skip]), enemy()], 3000);
    const cut = of(ev, 'COOLDOWNS')[0]!;
    const used = of(ev, 'ABILITY_USED').find((e) => e.abilityId === 'big')!;
    expect(cut.readyAt.big).toBe(used.readyAt - 5000);
    expect(cut.readyAt.skip).toBeUndefined();
  });

  it('kills cut cooldowns (passive)', () => {
    const big = hit('big', { cooldownMs: 20000, damageMultiplier: 100 });
    const ev = run([hero([big], { passives: [passive({ onKillCooldownCutMs: 3000 })] }), enemy('e1', { maxHp: 50 }), enemy('e2')], 3000);
    expect(of(ev, 'COOLDOWNS')[0]!.readyAt.big).toBe(of(ev, 'ABILITY_USED')[0]!.readyAt - 3000);
  });

  it('refund chance: sometimes no cooldown at all', () => {
    const smack = hit('smack', { cooldownMs: 5000 });
    const ev = run([hero([smack], { passives: [passive({ cooldownRefundChance: 1 })] }), enemy()], 3000);
    const used = of(ev, 'ABILITY_USED');
    expect(used.length).toBeGreaterThan(1);
    for (const u of used) expect(u.readyAt).toBe(u.timestamp);
  });
});

describe('passive triggers', () => {
  it('onStart applies at time 0', () => {
    const ev = run(
      [hero([], { passives: [passive({ onStart: [{ id: 'barrier', durationMs: 10000, absorbPercent: 0.15 }] })] }), enemy()],
      100,
    );
    const b = of(ev, 'STATUS_APPLIED')[0]!;
    expect([b.status, b.timestamp, b.amount]).toEqual(['barrier', 0, 150]);
  });

  it('onLowHp fires once, the first time HP drops low enough', () => {
    const p = passive({ onLowHp: { belowHp: 0.5, statuses: [{ id: 'fortified', durationMs: 1000, percent: 0.4 }] } });
    const ev = run(
      [hero([], { maxHp: 100, passives: [p], dodgeChance: 0 }), enemy('e1', { attackIntervalMs: 500, damageMin: 20, damageMax: 20 })],
      4000,
    );
    expect(of(ev, 'STATUS_APPLIED').filter((e) => e.status === 'fortified')).toHaveLength(1);
  });

  it('every Nth basic attack hits harder', () => {
    const ev = run(
      [hero([], { attackIntervalMs: 500, critChance: 0, passives: [passive({ everyNthBasic: { n: 3, multiplier: 2 } })] }), enemy()],
      4000,
    );
    const dmg = hitsOn(ev, 'e1')
      .filter((e) => e.kind === 'basic')
      .map((e) => e.damage);
    expect(dmg.slice(0, 6)).toEqual([10, 10, 20, 10, 10, 20]);
  });

  it('crits apply a status; dodges apply a status to yourself', () => {
    const coat = passive({
      onCritApply: { id: 'poison', durationMs: 3000, tickDamage: 1 },
      onDodge: [{ id: 'focused', durationMs: 2000, percent: 1 }],
    });
    const ev = run(
      [hero([], { critChance: 1, dodgeChance: 1, attackIntervalMs: 1000, passives: [coat] }), enemy('e1', { attackIntervalMs: 1000 })],
      3000,
    );
    expect(of(ev, 'STATUS_APPLIED').some((e) => e.status === 'poison' && e.targetId === 'e1')).toBe(true);
    expect(of(ev, 'STATUS_APPLIED').some((e) => e.status === 'focused' && e.targetId === 'hero')).toBe(true);
  });

  it('damage bonuses: abilities only, area only, the first ability only, vs a status', () => {
    const one = hit('one', { cooldownMs: 1000 });
    const area = hit('area', { area: true, initialCooldownMs: 500, cooldownMs: 99999 });
    const p = (d: PassiveSpec['damageBonus']) => [passive({ damageBonus: d })];
    const dmg = (ps: PassiveSpec[], id: string) =>
      hitsOn(run([hero([one, area], { critChance: 0, passives: ps }), enemy()], 6000), 'e1', id).map((e) => e.damage);
    expect(dmg(p({ multiplier: 2, abilitiesOnly: true }), 'one')[0]).toBe(20);
    expect(dmg(p({ multiplier: 2, areaOnly: true }), 'one')[0]).toBe(10);
    expect(dmg(p({ multiplier: 2, areaOnly: true }), 'area')[0]).toBe(20);
    expect(dmg(p({ multiplier: 2, firstAbilityOnly: true }), 'one').slice(0, 3)).toEqual([20, 10, 10]);
    expect(dmg(p({ multiplier: 2, vs: { stunned: true } }), 'one')[0]).toBe(10);
  });

  it('ability crit chance only affects abilities', () => {
    const ev = run(
      [
        hero([hit('a', { cooldownMs: 800 })], { critChance: 0, attackIntervalMs: 700, passives: [passive({ abilityCritChance: 1 })] }),
        enemy(),
      ],
      5000,
    );
    expect(hitsOn(ev, 'e1', 'a').every((e) => e.critical)).toBe(true);
    expect(
      hitsOn(ev, 'e1')
        .filter((e) => e.kind === 'basic')
        .every((e) => !e.critical),
    ).toBe(true);
  });
});

describe('bosses and determinism', () => {
  it('stun resist shortens stuns', () => {
    const bash = hit('bash', { stunMs: 2000 });
    const ev = run([hero([bash]), enemy('e1', { stunResist: 0.5 })], 3000);
    const s = of(ev, 'STUNNED')[0]!;
    expect(s.until - s.timestamp).toBe(1000);
  });

  it('a fight using everything replays identically', () => {
    const setup: BattleSetup = {
      seed: 5,
      combatants: [
        hero(
          [
            hit('shiv', { cooldownMs: 3000, hits: 3, status: { id: 'poison', durationMs: 4000, tickPercent: 0.2 } }),
            hit('pop', { cooldownMs: 6000, detonate: { status: 'poison', bonus: 0.5 } }),
            self('grudge', {
              cooldownMs: 9000,
              selfStatus: [
                { id: 'grudge', durationMs: 3000, percent: 0.5 },
                { id: 'lifesteal', durationMs: 3000, percent: 0.3 },
              ],
            }),
            { id: 'no', name: 'No', cooldownMs: 0, windupMs: 0, trigger: 'fatal' },
          ],
          {
            maxHp: 300,
            attackIntervalMs: 1200,
            critChance: 0.3,
            blockChance: 0.2,
            dodgeChance: 0.1,
            passives: [
              passive({
                everyNthBasic: { n: 3, multiplier: 2 },
                counterOnBlock: 0.5,
                onKillCooldownCutMs: 2000,
                cooldownRefundChance: 0.1,
              }),
            ],
          },
        ),
        enemy('e1', { maxHp: 900, attackIntervalMs: 1100, critChance: 0.1, damageMin: 12, damageMax: 20 }),
        enemy('e2', { maxHp: 400, attackIntervalMs: 1500, damageMin: 8, damageMax: 14, stunResist: 0.5 }),
      ],
    };
    const a = simulateBattle(setup);
    expect(['victory', 'defeat', 'timeout']).toContain(a.outcome);
    expect(simulateBattle(setup).events).toEqual(a.events);
  });
});

import { describe, expect, it } from 'vitest';
import { Battle, simulateBattle } from './battle.js';
import type { AbilitySpec, BattleSetup, CombatEvent, CombatantSpec } from './types.js';

const hero = (abilities: AbilitySpec[], extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'hero',
  name: 'Hero',
  team: 'hero',
  maxHp: 150,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  windupMs: 300,
  abilities,
  ...extra,
});
const enemy = (id: string, extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id,
  name: id,
  team: 'enemy',
  maxHp: 500,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 2000,
  ...extra,
});
const run = (combatants: CombatantSpec[], until: number, extra: Partial<BattleSetup> = {}) => {
  const b = new Battle({ combatants, seed: 7, openingDelayMs: 0, ...extra });
  return b.advanceTo(until).concat([]);
};
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);

describe('class ability mechanics', () => {
  it('multi-hit strikes several times, hitIntervalMs apart', () => {
    const twin: AbilitySpec = { id: 'twin', name: 'Twin', cooldownMs: 99999, windupMs: 200, damageMultiplier: 1, hits: 2, hitIntervalMs: 150 };
    const ev = run([hero([twin]), enemy('e1', { attackIntervalMs: 60000 })], 1000);
    const w = of(ev, 'WINDUP').find((e) => e.actionId === 'twin')!;
    expect(w.hits).toBe(2);
    const hits = of(ev, 'ATTACK').filter((e) => e.actionId === 'twin');
    expect(hits.map((h) => h.hitIndex)).toEqual([0, 1]);
    expect(hits[1]!.timestamp - hits[0]!.timestamp).toBe(150);
  });

  it('area hits every enemy; pierce hits the one behind for less', () => {
    const nova: AbilitySpec = { id: 'nova', name: 'Nova', cooldownMs: 99999, windupMs: 200, damageMultiplier: 1, area: true, stunMs: 1000 };
    const ev = run([hero([nova]), enemy('a'), enemy('b'), enemy('c')], 500);
    expect(of(ev, 'ATTACK').filter((e) => e.actionId === 'nova').map((e) => e.targetId)).toEqual(['a', 'b', 'c']);
    expect(of(ev, 'STUNNED')).toHaveLength(3);

    const shot: AbilitySpec = { id: 'shot', name: 'Shot', cooldownMs: 99999, windupMs: 200, damageMultiplier: 2, pierce: 1 };
    const ev2 = run([hero([shot]), enemy('a'), enemy('b'), enemy('c')], 500);
    const hits = of(ev2, 'ATTACK').filter((e) => e.actionId === 'shot');
    expect(hits.map((e) => [e.targetId, e.damage])).toEqual([
      ['a', 20],
      ['b', 14],
    ]);
  });

  it('burn ticks until it expires and credits the caster', () => {
    const fireball: AbilitySpec = {
      id: 'fireball', name: 'Fireball', cooldownMs: 99999, windupMs: 200, damageMultiplier: 1,
      status: { id: 'burn', durationMs: 3000, tickDamage: 5, tickMs: 1000 },
    };
    const ev = run([hero([fireball]), enemy('e1', { attackIntervalMs: 60000 })], 5000);
    const ticks = of(ev, 'ATTACK').filter((e) => e.kind === 'dot');
    expect(ticks.map((t) => t.damage)).toEqual([5, 5, 5]);
    expect(ticks.every((t) => t.sourceId === 'hero')).toBe(true);
    expect(of(ev, 'STATUS_ENDED')[0]).toMatchObject({ status: 'burn', reason: 'expired' });
  });

  it('chill slows basic attacks', () => {
    const frost: AbilitySpec = { id: 'frost', name: 'Frost', cooldownMs: 99999, windupMs: 100, status: { id: 'chill', durationMs: 20000 }, damageMultiplier: 0.1 };
    const normal = run([hero([]), enemy('e1')], 9000).filter((e) => e.type === 'WINDUP' && e.sourceId === 'e1').length;
    const slowed = run([hero([frost]), enemy('e1')], 9000).filter((e) => e.type === 'WINDUP' && e.sourceId === 'e1').length;
    expect(slowed).toBeLessThan(normal);
  });

  it('blind makes most attacks (and specials) miss', () => {
    const sand: AbilitySpec = { id: 'sand', name: 'Sand', cooldownMs: 99999, windupMs: 100, damageMultiplier: 0.1, status: { id: 'blind', durationMs: 60000 } };
    const ev = run([hero([sand], { maxHp: 100000 }), enemy('e1', { attackIntervalMs: 1000 })], 30000);
    const swings = of(ev, 'ATTACK').filter((e) => e.sourceId === 'e1');
    const missRate = swings.filter((s) => s.dodged).length / swings.length;
    expect(missRate).toBeGreaterThan(0.5);
  });

  it('evasion dodges everything, specials included, while it lasts', () => {
    const evasion: AbilitySpec = { id: 'evasion', name: 'Evasion', cooldownMs: 99999, windupMs: 0, targetSelf: true, selfStatus: { id: 'evasive', durationMs: 6000 } };
    const boss = enemy('boss', {
      attackIntervalMs: 900,
      // Charging from the start: auto keeps Evasion for the first special aimed at the hero.
      special: { id: 'slam', name: 'Slam', chargeMs: 1000, cooldownMs: 99999, firstAtMs: 0, damageMultiplier: 5 },
    });
    const ev = run([hero([evasion]), boss], 5000);
    const incoming = of(ev, 'ATTACK').filter((e) => e.targetId === 'hero');
    expect(incoming.length).toBeGreaterThan(2);
    expect(incoming.every((e) => e.dodged && e.damage === 0)).toBe(true);
    expect(incoming.some((e) => e.kind === 'special')).toBe(true);
  });

  it('auto keeps stuns and dodges for a telegraphed special', () => {
    const bash: AbilitySpec = { id: 'bash', name: 'Bash', cooldownMs: 3000, windupMs: 0, damageMultiplier: 0.1, stunMs: 1500 };
    const evasion: AbilitySpec = { id: 'evasion', name: 'Evasion', cooldownMs: 3000, windupMs: 0, targetSelf: true, selfStatus: { id: 'evasive', durationMs: 2000 }, autoBelowHp: 0.9 };
    const boss = enemy('boss', {
      maxHp: 100000,
      attackIntervalMs: 900,
      special: { id: 'slam', name: 'Slam', chargeMs: 1500, cooldownMs: 6000, firstAtMs: 4000, damageMultiplier: 5 },
    });
    const ev = run([hero([bash, evasion], { maxHp: 100000 }), boss], 12000);
    const casts = ev.filter((e) => e.type === 'ABILITY_USED' && e.sourceId === 'hero');
    const charges = ev.filter((e) => e.type === 'CHARGE');
    expect(charges.length).toBeGreaterThan(0);
    // Nothing goes before the first charge, and every cast answers one that has begun.
    expect(casts.length).toBeGreaterThan(0);
    for (const c of casts) expect(charges.some((h) => h.timestamp <= c.timestamp && c.timestamp - h.timestamp <= 1500)).toBe(true);
  });

  it('without a telegraphed special around, stuns fire on cooldown', () => {
    const bash: AbilitySpec = { id: 'bash', name: 'Bash', cooldownMs: 3000, windupMs: 0, damageMultiplier: 0.1, stunMs: 500 };
    const ev = run([hero([bash]), enemy('e1', { maxHp: 100000 })], 10000);
    expect(ev.filter((e) => e.type === 'ABILITY_USED' && e.sourceId === 'hero').length).toBeGreaterThanOrEqual(3);
  });

  it('barrier soaks damage, then breaks', () => {
    const barrier: AbilitySpec = { id: 'barrier', name: 'Barrier', cooldownMs: 99999, windupMs: 0, targetSelf: true, selfStatus: { id: 'barrier', durationMs: 60000, absorbPercent: 0.1 } };
    const ev = run([hero([barrier]), enemy('e1', { attackIntervalMs: 1000 })], 6000);
    const applied = of(ev, 'STATUS_APPLIED').find((e) => e.status === 'barrier')!;
    expect(applied.amount).toBe(15);
    const soaked = of(ev, 'ATTACK').reduce((n, e) => n + (e.absorbed ?? 0), 0);
    expect(soaked).toBe(15);
    expect(of(ev, 'STATUS_ENDED').find((e) => e.status === 'barrier')?.reason).toBe('broken');
  });

  it('a taunting summon draws attacks (even a charged special) and leaves on time', () => {
    const chicken: AbilitySpec = {
      id: 'chicken', name: 'Chicken', cooldownMs: 99999, windupMs: 0, targetSelf: true, initialCooldownMs: 1200,
      summon: { id: 'chicken', name: 'Angry Chicken', maxHp: 1000, damageMin: 1, damageMax: 2, attackIntervalMs: 800, windupMs: 200, durationMs: 4000, taunt: true },
    };
    const boss = enemy('boss', {
      attackIntervalMs: 900,
      special: { id: 'slam', name: 'Slam', chargeMs: 1500, cooldownMs: 99999, firstAtMs: 500, damageMultiplier: 5 },
    });
    const ev = run([hero([chicken]), boss], 8000);
    const summoned = of(ev, 'SUMMONED')[0]!;
    expect(summoned.summon.id).toBe('chicken_1');
    const slam = of(ev, 'ATTACK').find((e) => e.kind === 'special')!;
    expect(slam.targetId).toBe('chicken_1');
    const during = of(ev, 'ATTACK').filter((e) => e.sourceId === 'boss' && e.timestamp > summoned.timestamp && e.timestamp < summoned.until);
    expect(during.every((e) => e.targetId === 'chicken_1')).toBe(true);
    expect(of(ev, 'ATTACK').some((e) => e.sourceId === 'chicken_1')).toBe(true);
    expect(of(ev, 'DESPAWNED')[0]).toMatchObject({ targetId: 'chicken_1', timestamp: summoned.until });
    // After it leaves, the hero is the target again.
    expect(of(ev, 'ATTACK').some((e) => e.sourceId === 'boss' && e.timestamp > summoned.until && e.targetId === 'hero')).toBe(true);
  });

  it('the hero dying ends the battle even with a summon alive', () => {
    const chicken: AbilitySpec = {
      id: 'chicken', name: 'Chicken', cooldownMs: 99999, windupMs: 0, targetSelf: true,
      summon: { id: 'chicken', name: 'C', maxHp: 1000, damageMin: 1, damageMax: 1, attackIntervalMs: 800, durationMs: 99999 },
    };
    const r = simulateBattle({ combatants: [hero([chicken], { maxHp: 30 }), enemy('e1', { damageMin: 40, damageMax: 40 })], seed: 3 });
    expect(r.outcome).toBe('defeat');
  });

  it('live play with new mechanics replays identically from recorded actions', () => {
    const kit: AbilitySpec[] = [
      { id: 'twin', name: 'Twin', cooldownMs: 3000, windupMs: 200, damageMultiplier: 1, hits: 3 },
      { id: 'nova', name: 'Nova', cooldownMs: 5000, windupMs: 300, area: true, damageMultiplier: 0.5, status: { id: 'chill', durationMs: 3000 } },
      { id: 'chicken', name: 'C', cooldownMs: 9000, windupMs: 0, targetSelf: true, summon: { id: 'chicken', name: 'C', maxHp: 40, damageMin: 1, damageMax: 3, attackIntervalMs: 900, durationMs: 4000, taunt: true } },
    ];
    const combatants = [hero(kit, { attackIntervalMs: 1500 }), enemy('a', { maxHp: 200 }), enemy('b', { maxHp: 200, style: 'ranged', attackIntervalMs: 1700 })];
    const live = new Battle({ combatants, seed: 99, autoAbilities: false });
    let t = 0;
    const presses = ['twin', 'nova', 'chicken', 'twin', 'nova', 'twin'];
    while (!live.finished && t < 120000) {
      t += 137;
      live.advanceTo(t);
      if (t % 1781 < 137) live.act({ at: t, type: 'USE_ABILITY', abilityId: presses[(t / 1781) % presses.length | 0]! });
    }
    const liveResult = live.runToEnd();
    const replay = simulateBattle({ combatants, seed: 99, autoAbilities: false, actions: liveResult.actions });
    expect(replay.events).toEqual(liveResult.events);
  });
});

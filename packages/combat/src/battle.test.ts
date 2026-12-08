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

// ── Phase 3 mechanics ────────────────────────────────────────────────────
import type { AbilitySpec, CombatantSpec, PlayerAction } from './types.js';

const heavySwing: AbilitySpec = { id: 'heavy', name: 'Heavy Swing', cooldownMs: 6000, windupMs: 450, damageMultiplier: 2.2 };
const bash: AbilitySpec = { id: 'bash', name: 'Shield Bash', cooldownMs: 10000, windupMs: 300, damageMultiplier: 0.6, stunMs: 2000 };
const secondWind: AbilitySpec = { id: 'wind', name: 'Second Wind', cooldownMs: 20000, windupMs: 500, healPercent: 0.3, targetSelf: true };
const warrior: CombatantSpec = { ...hero, abilities: [heavySwing, bash, secondWind] };
const wallopGoblin: CombatantSpec = {
  ...goblin,
  maxHp: 400,
  special: { id: 'wallop', name: 'Wallop', chargeMs: 2500, cooldownMs: 9000, firstAtMs: 3000, damageMultiplier: 3 },
};

describe('battle: wind-ups and rolls', () => {
  it('every attack is announced by a WINDUP that lands at impactAt', () => {
    const { events } = simulateBattle(setup(11));
    const open = new Map<string, number>();
    for (const e of events) {
      if (e.type === 'WINDUP') open.set(e.sourceId, e.impactAt);
      if (e.type === 'ATTACK') {
        expect(open.get(e.sourceId)).toBe(e.timestamp);
        open.delete(e.sourceId);
      }
    }
  });

  it('crits are flagged at wind-up and hit harder; dodges deal nothing', () => {
    const r = simulateBattle({
      seed: 8,
      combatants: [{ ...hero, critChance: 0.5 }, { ...goblin, maxHp: 2000, dodgeChance: 0.3 }],
      maxDurationMs: 60_000,
    });
    const attacks = r.events.filter((e) => e.type === 'ATTACK' && e.sourceId === 'hero');
    const crits = attacks.filter((e) => e.type === 'ATTACK' && e.critical);
    const dodges = attacks.filter((e) => e.type === 'ATTACK' && e.dodged);
    expect(crits.length).toBeGreaterThan(3);
    expect(dodges.length).toBeGreaterThan(3);
    for (const d of dodges) expect(d.type === 'ATTACK' && d.damage).toBe(0);
    for (const c of crits) expect(c.type === 'ATTACK' && c.damage).toBeGreaterThan(18);
  });
});

describe('battle: specials, stuns and abilities', () => {
  it('a telegraphed special lands after its charge if nobody interrupts it', () => {
    const r = simulateBattle({ seed: 3, combatants: [hero, wallopGoblin], maxDurationMs: 20_000 });
    const charge = r.events.find((e) => e.type === 'CHARGE');
    expect(charge).toBeDefined();
    const hit = r.events.find((e) => e.type === 'ATTACK' && e.kind === 'special');
    expect(hit?.timestamp).toBe(charge?.type === 'CHARGE' ? charge.impactAt : -1);
  });

  it('a stun interrupts a charging special', () => {
    const b = new Battle({ seed: 3, combatants: [warrior, wallopGoblin], autoAbilities: false, maxDurationMs: 30_000 });
    const charge = b.advanceTo(30_000).length && b.events.find((e) => e.type === 'CHARGE');
    expect(charge).toBeTruthy();
    // Replay, bashing as soon as the first charge starts.
    const at = charge && charge.type === 'CHARGE' ? charge.timestamp : 0;
    const r = simulateBattle({
      seed: 3,
      combatants: [warrior, wallopGoblin],
      autoAbilities: false,
      maxDurationMs: 30_000,
      actions: [{ at, type: 'USE_ABILITY', abilityId: 'bash' }],
    });
    const interrupt = r.events.find((e) => e.type === 'INTERRUPTED' && e.kind === 'special');
    expect(interrupt).toBeDefined();
    expect(r.events.find((e) => e.type === 'ATTACK' && e.kind === 'special' && e.timestamp < (interrupt?.timestamp ?? 0) + 1)).toBeUndefined();
    expect(r.events.find((e) => e.type === 'STUNNED')).toBeDefined();
  });

  it('auto heals when below half health', () => {
    const r = simulateBattle({
      seed: 4,
      combatants: [warrior, { ...goblin, maxHp: 2000, damageMin: 15, damageMax: 20 }],
      maxDurationMs: 60_000,
    });
    const heal = r.events.find((e) => e.type === 'HEAL');
    expect(heal).toBeDefined();
    if (heal?.type === 'HEAL') expect(heal.targetHp - heal.amount).toBeLessThanOrEqual(75);
  });

  it('manual mode only casts what the player asks for, and respects cooldowns', () => {
    const b = new Battle({ seed: 5, combatants: [warrior, { ...goblin, maxHp: 2000 }], autoAbilities: false, maxDurationMs: 20_000 });
    b.advanceTo(2000);
    b.act({ at: 2000, type: 'USE_ABILITY', abilityId: 'heavy' });
    b.advanceTo(3000);
    b.act({ at: 3000, type: 'USE_ABILITY', abilityId: 'heavy' }); // still on cooldown → ignored
    const r = b.runToEnd();
    const used = r.events.filter((e) => e.type === 'ABILITY_USED');
    expect(used).toHaveLength(1);
    expect(r.actions).toEqual([{ at: 2000, type: 'USE_ABILITY', abilityId: 'heavy' }]);
    const hit = r.events.find((e) => e.type === 'ATTACK' && e.kind === 'ability');
    expect(hit?.type === 'ATTACK' && hit.damage).toBeGreaterThanOrEqual(Math.round(12 * 2.2));
  });

  it('replaying recorded actions reproduces the live battle exactly (server validation)', () => {
    const enemies = [
      { ...goblin, id: 'g1' },
      { ...goblin, id: 'g2', style: 'ranged' as const, attackIntervalMs: 1600 },
    ];
    const live = new Battle({ seed: 99, combatants: [warrior, ...enemies], autoAbilities: false });
    const script: PlayerAction[] = [
      { at: 1500, type: 'SET_TARGET', targetId: 'g2' },
      { at: 2100, type: 'USE_ABILITY', abilityId: 'heavy' },
      { at: 4000, type: 'SET_AUTO', enabled: true },
    ];
    for (let t = 0; !live.finished; t += 16) {
      for (const a of script) if (a.at > t - 16 && a.at <= t) live.act({ ...a, at: t });
      live.advanceTo(t);
    }
    const liveResult = live.runToEnd();
    const replay = simulateBattle({ seed: 99, combatants: [warrior, ...enemies], autoAbilities: false, actions: liveResult.actions });
    expect(replay.events).toEqual(liveResult.events);
    expect(liveResult.events.some((e) => e.type === 'TARGET_CHANGED' && e.targetId === 'g2')).toBe(true);
  });

  it('the hero switches target when the current one dies, and fights a group to the end', () => {
    const r = simulateBattle({
      seed: 21,
      combatants: [warrior, { ...goblin, id: 'a', maxHp: 40 }, { ...goblin, id: 'b', maxHp: 40 }, { ...goblin, id: 'c', maxHp: 40 }],
    });
    const deaths = r.events.filter((e) => e.type === 'DEATH');
    expect(r.outcome).toBe('victory');
    expect(deaths).toHaveLength(3);
    expect(r.events.filter((e) => e.type === 'TARGET_CHANGED').length).toBe(2);
  });
});

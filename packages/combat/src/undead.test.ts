import { describe, expect, it } from 'vitest';
import { Battle } from './battle.js';
import type { AbilitySpec, BattleSetup, CombatEvent, CombatantSpec, ReassembleSpec, SummonSpec } from './types.js';

const hero = (extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id: 'hero',
  name: 'Hero',
  team: 'hero',
  maxHp: 1000,
  damageMin: 100,
  damageMax: 100,
  attackIntervalMs: 1000,
  windupMs: 300,
  ...extra,
});
const enemy = (id = 'e1', extra: Partial<CombatantSpec> = {}): CombatantSpec => ({
  id,
  name: id,
  team: 'enemy',
  maxHp: 100,
  damageMin: 10,
  damageMax: 10,
  attackIntervalMs: 60000,
  ...extra,
});
const battle = (combatants: CombatantSpec[], extra: Partial<BattleSetup> = {}) =>
  new Battle({ combatants, seed: 7, openingDelayMs: 0, ...extra });
const run = (combatants: CombatantSpec[], until: number, extra: Partial<BattleSetup> = {}) => {
  const b = battle(combatants, extra);
  b.advanceTo(until);
  return [...b.events];
};
const of = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);
const bones: ReassembleSpec = { times: 1, delayMs: 4000, hpPercent: 0.4, breakPercent: 0.15 };

describe('reassemble', () => {
  it('falls into a pile and gets back up at 40%', () => {
    // A weak hero: 50 damage a swing against 100 HP, so the pile (15 HP) is broken by the next swing unless it's slow.
    const ev = run([hero({ damageMin: 100, damageMax: 100, attackIntervalMs: 20000 }), enemy('e1', { reassemble: bones })], 12000);
    const down = of(ev, 'DOWNED');
    expect(down).toHaveLength(1);
    expect(down[0]!.durability).toBe(15);
    const up = of(ev, 'REASSEMBLED');
    expect(up).toHaveLength(1);
    expect(up[0]!.hp).toBe(40);
    expect(up[0]!.timestamp - down[0]!.timestamp).toBe(4000);
    expect(of(ev, 'DEATH')).toHaveLength(0);
    expect(of(ev, 'BATTLE_END')).toHaveLength(0);
  });

  it('a pile that takes enough damage stays down, and the fight ends', () => {
    const ev = run([hero({ attackIntervalMs: 1000 }), enemy('e1', { reassemble: bones })], 6000);
    expect(of(ev, 'DOWNED')).toHaveLength(1);
    const pileHit = of(ev, 'ATTACK').find((a) => a.pileLeft !== undefined)!;
    expect(pileHit.pileLeft).toBe(0);
    expect(of(ev, 'REASSEMBLED')).toHaveLength(0);
    expect(of(ev, 'DEATH')).toHaveLength(1);
    expect(of(ev, 'BATTLE_END')[0]!.outcome).toBe('victory');
  });

  it("doesn't get up if it fell burning or hallowed", () => {
    for (const id of ['burn', 'hallowed'] as const) {
      const opener: AbilitySpec = { id: 'mark', name: 'mark', cooldownMs: 99999, windupMs: 100, damageMultiplier: 0.01, status: { id, durationMs: 10000, tickDamage: 1, percent: 0.3 } };
      const ev = run([hero({ abilities: [opener], attackIntervalMs: 20000 }), enemy('e1', { reassemble: bones })], 30000);
      expect(of(ev, 'DOWNED')).toHaveLength(0);
      expect(of(ev, 'DEATH')).toHaveLength(1);
    }
  });

  it('a run flag (the blessed grave) stops it, said once', () => {
    const ev = run([hero({ attackIntervalMs: 20000 }), enemy('e1', { reassemble: { ...bones, blockedText: 'The blessing holds.' } })], 8000);
    expect(of(ev, 'FIZZLED')[0]!.text).toBe('The blessing holds.');
    expect(of(ev, 'DOWNED')).toHaveLength(0);
    expect(of(ev, 'DEATH')).toHaveLength(1);
  });

  it('on-kill effects fire once, when it is gone for good', () => {
    const ev = run(
      [hero({ attackIntervalMs: 1000, maxHp: 1000, hp: 500, passives: [{ onKillHeal: { percent: 0.1 } }] }), enemy('e1', { reassemble: bones })],
      6000,
    );
    expect(of(ev, 'HEAL')).toHaveLength(1);
  });

  it('gets back up more than once, stronger each time', () => {
    const ev = run(
      [
        hero({ attackIntervalMs: 9000 }),
        enemy('e1', { maxHp: 100, reassemble: { ...bones, times: 2, onRise: [{ id: 'empowered', durationMs: 0, percent: 0.1 }] } }),
      ],
      60000,
    );
    expect(of(ev, 'REASSEMBLED')).toHaveLength(2);
    expect(of(ev, 'STATUS_APPLIED').filter((s) => s.status === 'empowered')).toHaveLength(2);
  });

  it('auto-play moves on to someone standing while the pile lies there', () => {
    const ev = run([hero({ attackIntervalMs: 20000 }), enemy('e1', { reassemble: bones }), enemy('e2', { maxHp: 5000 })], 8000);
    expect(of(ev, 'TARGET_CHANGED').at(-1)!.targetId).toBe('e2');
  });
});

describe('healing reduction', () => {
  const healer = (status: { id: 'cursed' | 'burn'; percent?: number }[]) =>
    hero({
      maxHp: 1000,
      hp: 100,
      attackIntervalMs: 60000,
      abilities: [{ id: 'mend', name: 'mend', cooldownMs: 99999, windupMs: 100, targetSelf: true, healPercent: 0.4 }],
      passives: [{ onStart: status.map((s) => ({ ...s, durationMs: 99999, tickDamage: 1 })) }],
    });
  const healed = (status: { id: 'cursed' | 'burn'; percent?: number }[]) =>
    of(run([healer(status), enemy('e1', { maxHp: 99999 })], 500), 'HEAL')[0]!.amount;

  it('curses and burning cut healing, multiplying, capped at 75%', () => {
    expect(healed([])).toBe(400);
    expect(healed([{ id: 'cursed', percent: 0.5 }])).toBe(200);
    expect(healed([{ id: 'burn' }])).toBe(200);
    // 50% × 50% = 75% cut: exactly at the cap.
    expect(healed([{ id: 'burn' }, { id: 'cursed', percent: 0.5 }])).toBe(100);
    // 50% × 90% would be 95%: capped at 75%.
    expect(healed([{ id: 'burn' }, { id: 'cursed', percent: 0.9 }])).toBe(100);
  });
});

describe('caster-linked curses', () => {
  it('a curse lifts when its caster dies', () => {
    const curser = enemy('witch', {
      maxHp: 100,
      special: { id: 'curse', name: 'Curse', chargeMs: 200, cooldownMs: 99999, firstAtMs: 0, damageMultiplier: 0, status: { id: 'cursed', durationMs: 99999, percent: 0.5, linked: true } },
    });
    const ev = run([hero({ attackIntervalMs: 2000 }), curser, enemy('e2', { maxHp: 5000 })], 4000);
    expect(of(ev, 'STATUS_APPLIED').some((s) => s.status === 'cursed')).toBe(true);
    expect(of(ev, 'STATUS_ENDED').find((s) => s.status === 'cursed')?.reason).toBe('lifted');
  });
});

describe('damage taken by source', () => {
  it('incorporeal: basic attacks do half, abilities full', () => {
    const ghost = enemy('ghost', { maxHp: 99999, damageTaken: { basicAttack: 0.5 } });
    const ev = run([hero({ attackIntervalMs: 1000, abilities: [{ id: 'zap', name: 'zap', cooldownMs: 99999, windupMs: 100, damageMultiplier: 1 }] }), ghost], 3000);
    const hits = of(ev, 'ATTACK').filter((a) => a.targetId === 'ghost' && !a.critical);
    expect(hits.find((a) => a.kind === 'ability')!.damage).toBe(100);
    expect(hits.find((a) => a.kind === 'basic')!.damage).toBe(50);
  });
});

describe('regeneration and lifesteal', () => {
  it('regenerates a share of max HP every tick', () => {
    const zombie = enemy('z', { maxHp: 1000, hp: 500, passives: [{ regen: { percent: 0.015, everyMs: 1000 } }] });
    const ev = run([hero({ attackIntervalMs: 60000 }), zombie], 3500);
    expect(of(ev, 'HEAL').map((h) => h.amount)).toEqual([15, 15, 15]);
  });

  it('only while a summon stands, with whileSummons', () => {
    const mort = enemy('mort', { maxHp: 1000, hp: 500, passives: [{ regen: { percent: 0.01, everyMs: 1000, whileSummons: true } }] });
    expect(of(run([hero({ attackIntervalMs: 60000 }), mort], 3500), 'HEAL')).toHaveLength(0);
  });

  it('lifesteal passive heals for a share of damage dealt', () => {
    const temp = enemy('temp', { maxHp: 1000, hp: 500, damageMin: 50, damageMax: 50, attackIntervalMs: 1000, passives: [{ lifesteal: 0.4 }] });
    const ev = run([hero({ attackIntervalMs: 60000, maxHp: 99999 }), temp], 2000);
    expect(of(ev, 'HEAL')[0]!.amount).toBe(20);
  });
});

describe('revive', () => {
  it('brings a fallen ally back at 50%', () => {
    const recruiter = enemy('rec', {
      maxHp: 99999,
      special: { id: 'rehire', name: 'Rehire', chargeMs: 2500, cooldownMs: 99999, firstAtMs: 0, once: true, consumedOnInterrupt: true, targetSelf: true, revive: { hpPercent: 0.5 } },
    });
    const ev = run([hero({ attackIntervalMs: 1000 }), enemy('e1', { maxHp: 100 }), recruiter], 6000);
    expect(of(ev, 'DEATH').some((d) => d.targetId === 'e1')).toBe(true);
    const back = of(ev, 'REASSEMBLED').find((r) => r.targetId === 'e1');
    expect(back?.byId).toBe('rec');
    expect(back?.hp).toBe(50);
  });
});

describe('split phase', () => {
  const piece = (id: string, maxHp: number): SummonSpec => ({ id, name: id, maxHp, damageMin: 5, damageMax: 5, attackIntervalMs: 2000, durationMs: 0 });
  const knight = (extra: Partial<CombatantSpec> = {}) =>
    enemy('knight', {
      maxHp: 1000,
      splitPhase: { belowHp: 0.5, durationMs: 10000, hpLossPerPiece: 0.1, pieces: [piece('skull', 100), piece('arm', 100), piece('shield', 100)] },
      ...extra,
    });

  it('falls to pieces at 50%, then comes back at 50% minus 10% a piece destroyed', () => {
    // 100 a swing, one swing a second: the knight splits after 5 swings, then two pieces die in the 10 s.
    const ev = run([hero({ attackIntervalMs: 1000, damageMin: 100, damageMax: 100 }), knight()], 7000);
    const split = of(ev, 'SPLIT');
    expect(split).toHaveLength(1);
    expect(split[0]!.pieces).toHaveLength(3);
    const b = battle([hero({ attackIntervalMs: 1000, damageMin: 100, damageMax: 100 }), knight()]);
    b.advanceTo(40000);
    const all = [...b.events];
    const back = of(all, 'REASSEMBLED').find((r) => r.targetId === 'knight')!;
    // All three pieces fall (one swing each) before the 10 s run out: back early, at 20%.
    expect(back.missing).toHaveLength(3);
    expect(back.hp).toBe(200);
    expect(back.timestamp).toBeLessThan(split[0]!.until);
  });

  it('comes back after the countdown with the pieces left standing', () => {
    // A hero that can't kill anything in 10 s.
    const tap: AbilitySpec = { id: 'tap', name: 'tap', cooldownMs: 99999, windupMs: 100, damageMultiplier: 0.01 };
    const ev = run([hero({ attackIntervalMs: 60000, abilities: [tap] }), knight({ hp: 501 })], 12000);
    const back = of(ev, 'REASSEMBLED').find((r) => r.targetId === 'knight')!;
    expect(back.hp).toBe(500);
    expect(back.missing).toBeUndefined();
    expect(of(ev, 'DESPAWNED')).toHaveLength(3);
    expect(of(ev, 'BATTLE_END')).toHaveLength(0);
  });

  it('a killing blow past the threshold splits instead of killing', () => {
    const ev = run([hero({ attackIntervalMs: 60000, abilities: [{ id: 'nuke', name: 'nuke', cooldownMs: 99999, windupMs: 100, damageMultiplier: 50 }] }), knight()], 1000);
    expect(of(ev, 'SPLIT')).toHaveLength(1);
    expect(of(ev, 'DEATH')).toHaveLength(0);
  });
});

describe('cheat death', () => {
  it('a hero downed once gets back up at 25%, then dies for real', () => {
    const brute = enemy('brute', { maxHp: 99999, damageMin: 2000, damageMax: 2000, attackIntervalMs: 3000 });
    const ev = run([hero({ passives: [{ cheatDeath: { hpPercent: 0.25, delayMs: 2000 } }], attackIntervalMs: 60000 }), brute], 20000);
    const down = of(ev, 'DOWNED').filter((d) => d.targetId === 'hero');
    expect(down).toHaveLength(1);
    expect(of(ev, 'REASSEMBLED')[0]!.hp).toBe(250);
    expect(of(ev, 'BATTLE_END')[0]!.outcome).toBe('defeat');
  });

  it('spent already this run: no second chance', () => {
    const brute = enemy('brute', { maxHp: 99999, damageMin: 2000, damageMax: 2000, attackIntervalMs: 3000 });
    const ev = run([hero({ passives: [{ cheatDeath: { hpPercent: 0.25, delayMs: 2000 } }], cheatDeathSpent: true }), brute], 20000);
    expect(of(ev, 'DOWNED')).toHaveLength(0);
  });
});

describe('item hooks', () => {
  it('bonusVs fullHp hits harder on an untouched enemy', () => {
    const shot: AbilitySpec = { id: 'shot', name: 'shot', cooldownMs: 99999, windupMs: 100, damageMultiplier: 1, bonusVs: { multiplier: 1.5, fullHp: true } };
    const ev = run([hero({ attackIntervalMs: 60000, abilities: [shot] }), enemy('e1', { maxHp: 99999 })], 1000);
    expect(of(ev, 'ATTACK').find((a) => a.kind === 'ability' && !a.critical)!.damage).toBe(150);
  });

  it('statusDuration shortens debuffs on the wearer', () => {
    const chiller = enemy('c', { special: { id: 'c', name: 'c', chargeMs: 200, cooldownMs: 99999, firstAtMs: 0, damageMultiplier: 0, status: { id: 'chill', durationMs: 4000, tickDamage: 1 } } });
    const ev = run([hero({ attackIntervalMs: 60000, passives: [{ statusDuration: { chill: 0.5 } }] }), chiller], 1000);
    const st = of(ev, 'STATUS_APPLIED').find((s) => s.status === 'chill')!;
    expect(st.until - st.timestamp).toBe(2000);
  });
});

describe('a blockable special', () => {
  it('a shield catches it for half damage and no stun, but it never misses', () => {
    const joust = { id: 'joust', name: 'Joust', chargeMs: 500, cooldownMs: 60000, firstAtMs: 0, damageMultiplier: 2, stunMs: 1000, blockable: true };
    const knight = enemy('knight', { maxHp: 100000, special: joust });
    const joustOn = (h: CombatantSpec) => {
      const ev = run([h, knight], 3000);
      return { hit: of(ev, 'ATTACK').find((e) => e.actionId === 'joust')!, stunned: of(ev, 'STUNNED').some((e) => e.targetId === 'hero') };
    };
    const wall = joustOn(hero({ blockChance: 1, attackIntervalMs: 60000 }));
    expect(wall.hit.blocked).toBe(true);
    expect(wall.hit.damage).toBe(10);
    expect(wall.stunned).toBe(false);
    const nimble = joustOn(hero({ dodgeChance: 1, attackIntervalMs: 60000 }));
    expect(nimble.hit.dodged).toBe(false);
    expect(nimble.hit.damage).toBe(20);
    expect(nimble.stunned).toBe(true);
  });
});

describe('shields against the Crypt', () => {
  const lance = { id: 'lance', name: 'Lance', chargeMs: 500, cooldownMs: 60000, firstAtMs: 0, damageMultiplier: 2, piercesBarrier: true };
  const shielded = (extra: Partial<CombatantSpec> = {}) =>
    hero({ attackIntervalMs: 60000, abilities: [{ id: 'ward', name: 'Ward', cooldownMs: 60000, windupMs: 0, targetSelf: true, selfStatus: { id: 'barrier', durationMs: 60000, absorbPercent: 0.5 } }], ...extra });

  it('a lance goes straight through a barrier', () => {
    const ev = run([shielded(), enemy('knight', { maxHp: 100000, special: lance })], 3000, { autoAbilities: true });
    const hit = of(ev, 'ATTACK').find((e) => e.actionId === 'lance')!;
    expect(hit.absorbed ?? 0).toBe(0);
    expect(hit.damage).toBe(20);
  });

  it('a curse halves a barrier that is already up', () => {
    const oath = { id: 'oath', name: 'Oath', chargeMs: 200, cooldownMs: 60000, firstAtMs: 1500, damageMultiplier: 0, status: { id: 'cursed' as const, durationMs: 60000, percent: 0.5 } };
    const b = battle([shielded(), enemy('knight', { maxHp: 100000, special: oath })], { autoAbilities: true });
    b.advanceTo(1000);
    const up = of([...b.events], 'STATUS_APPLIED').find((e) => e.status === 'barrier')!;
    expect(up.amount).toBe(500);
    b.advanceTo(3000);
    expect(of([...b.events], 'STATUS_APPLIED').some((e) => e.status === 'cursed')).toBe(true);
    // The rest of the shield soaks a 10-damage swing only up to its halved size.
    const cursedBarrier = (b as unknown as { fighters: { spec: { id: string }; statuses: Map<string, { absorb?: number }> }[] }).fighters
      .find((f) => f.spec.id === 'hero')!.statuses.get('barrier')!;
    expect(cursedBarrier.absorb).toBe(250);
  });
});

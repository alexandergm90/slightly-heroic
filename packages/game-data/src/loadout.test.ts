import { describe, expect, it } from 'vitest';
import { simulateBattle } from '@slightly-heroic/combat';
import {
  ABILITIES,
  ABILITY_RARITY,
  ABILITY_UNLOCKS,
  abilitiesUnlockedBetween,
  activeLoadout,
  HERO_CLASSES,
  loadoutProblem,
  nextAbilityUnlock,
  SCENARIOS,
  unlockedAbilities,
  type HeroClass,
} from './combatants';
import { heroStats } from './stats';
import { activePassive, PASSIVE_LEVELS, PASSIVE_UNLOCKS, PASSIVES, passiveProblem, passivesUnlockedBetween } from './passives';
import { enemySpec } from './combatants';

const classes = Object.keys(HERO_CLASSES) as HeroClass[];

describe('ability unlocks', () => {
  for (const cls of classes) {
    it(`${cls}: the starter three at Lv1, then at least three more, in level order`, () => {
      const u = ABILITY_UNLOCKS[cls];
      expect(u.length).toBeGreaterThanOrEqual(6);
      expect(u.length).toBeLessThanOrEqual(12);
      expect(u.slice(0, 3).map((x) => x.level)).toEqual([1, 1, 1]);
      const later = u.slice(3).map((x) => x.level);
      expect(later.every((l) => l > 1)).toBe(true);
      expect([...later].sort((a, b) => a - b)).toEqual(later);
      expect(u.slice(0, 3).map((x) => x.id)).toEqual(HERO_CLASSES[cls].abilities!.map((a) => a.id));
      for (const { id } of u) {
        expect(ABILITIES[id]).toBeDefined();
        expect(ABILITY_RARITY[id]).toBeDefined();
      }
    });
  }

  it('ability ids are unique across classes', () => {
    const all = classes.flatMap((c) => ABILITY_UNLOCKS[c].map((u) => u.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it('unlocked, newly unlocked and next', () => {
    expect(unlockedAbilities('warrior', 1)).toEqual(['heavy_swing', 'shield_bash', 'second_wind']);
    expect(unlockedAbilities('warrior', 6)).toHaveLength(5);
    expect(abilitiesUnlockedBetween('rogue', 2, 6)).toEqual(['shiv_flurry', 'pocket_sand']);
    expect(abilitiesUnlockedBetween('rogue', 3, 5)).toEqual([]);
    expect(nextAbilityUnlock('wizard', 3)).toEqual({ id: 'ignite_everything', level: 6 });
    expect(nextAbilityUnlock('wizard', 94)).toEqual({ id: 'medium_meteor', level: 95 });
    expect(nextAbilityUnlock('wizard', 95)).toBeNull();
  });

  it('every class has twelve, and every one has a rarity', () => {
    for (const cls of classes) {
      expect(ABILITY_UNLOCKS[cls]).toHaveLength(12);
      for (const u of ABILITY_UNLOCKS[cls]) expect(ABILITY_RARITY[u.id]).toBeDefined();
    }
  });
});

describe('passives', () => {
  it('six per class at the passive levels, unique ids', () => {
    const all = classes.flatMap((c) => PASSIVE_UNLOCKS[c].map((u) => u.id));
    expect(new Set(all).size).toBe(all.length);
    for (const cls of classes) expect(PASSIVE_UNLOCKS[cls].map((u) => u.level)).toEqual(PASSIVE_LEVELS);
    expect(passivesUnlockedBetween('rogue', 14, 30)).toEqual(['light_fingers', 'opportunist']);
  });

  it('validation and fallback', () => {
    expect(passiveProblem('wizard', 30, 'pre_warmed')).toBeNull();
    expect(passiveProblem('wizard', 29, 'pre_warmed')).toBe('locked');
    expect(passiveProblem('wizard', 90, 'big_swings')).toBe('unknown_passive');
    expect(passiveProblem('wizard', 90, 3)).toBe('not_a_passive');
    expect(activePassive('wizard', 14, 'thick_glasses')).toBeNull();
    expect(activePassive('wizard', 15, null)).toBe('thick_glasses');
    expect(activePassive('wizard', 30, 'pre_warmed')).toBe('pre_warmed');
    expect(activePassive('wizard', 29, 'pre_warmed')).toBe('thick_glasses');
  });

  it('stat passives change the stats, engine passives ride into the fight', () => {
    const base = heroStats({ cls: 'warrior', level: 60, equipped: {}, passive: 'stubborn' });
    const skull = heroStats({ cls: 'warrior', level: 60, equipped: {}, passive: 'thick_skull' });
    expect(skull.combat.maxHp).toBe(Math.round(base.combat.maxHp * 1.1));
    expect(skull.spec.passives).toBeUndefined();
    expect(base.spec.passives![0]!.onLowHp!.belowHp).toBe(0.3);
    const shield = heroStats({ cls: 'warrior', level: 60, equipped: {}, passive: 'shield_practice' });
    expect(shield.combat.blockChance).toBe(r3(base.combat.blockChance + 0.15));
  });

  it('Chicken Whisperer makes chickens tougher and stay longer', () => {
    const plain = heroStats({ cls: 'ranger', level: 30, equipped: {}, passive: 'early_riser', abilities: ['distracting_chicken'] });
    const whisper = heroStats({ cls: 'ranger', level: 30, equipped: {}, passive: 'chicken_whisperer', abilities: ['distracting_chicken'] });
    const a = plain.spec.abilities![0]!.summon!;
    const b = whisper.spec.abilities![0]!.summon!;
    expect(b.maxHp).toBe(Math.round(a.maxHp * 1.5));
    expect(b.durationMs).toBe(a.durationMs + 3000);
  });

  for (const cls of classes)
    for (const u of PASSIVE_UNLOCKS[cls])
      it(`${cls} with ${u.id}: a fight replays identically`, () => {
        const spec = heroStats({ cls, level: 90, equipped: {}, passive: u.id }).spec;
        const setup = {
          seed: 3,
          autoAbilities: true,
          combatants: [{ ...spec, id: 'hero', team: 'hero' as const }, ...SCENARIOS[0]!.enemies.map((e) => enemySpec(e.key, e.id))],
        };
        const r = simulateBattle(setup);
        expect(simulateBattle(setup).events).toEqual(r.events);
        expect(PASSIVES[u.id].text.length).toBeGreaterThan(0);
      });
});

const r3 = (n: number) => Math.round(n * 1000) / 1000;

describe('loadout rules', () => {
  it('accepts 1–3 unlocked, distinct abilities of the class', () => {
    expect(loadoutProblem('warrior', 3, ['cleave', 'heavy_swing', 'second_wind'])).toBeNull();
    expect(loadoutProblem('warrior', 1, ['shield_bash'])).toBeNull();
  });

  it('refuses everything else', () => {
    expect(loadoutProblem('warrior', 10, 'cleave')).toBe('not_a_list');
    expect(loadoutProblem('warrior', 10, [])).toBe('empty');
    expect(loadoutProblem('warrior', 10, ['cleave', 'heavy_swing', 'second_wind', 'battle_cry'])).toBe('too_many');
    expect(loadoutProblem('warrior', 10, ['cleave', 'cleave'])).toBe('duplicate');
    expect(loadoutProblem('warrior', 10, ['fireball'])).toBe('unknown_ability');
    expect(loadoutProblem('warrior', 10, [42])).toBe('unknown_ability');
    expect(loadoutProblem('warrior', 5, ['battle_cry'])).toBe('locked');
  });

  it('activeLoadout keeps what is valid and falls back to the first three', () => {
    expect(activeLoadout('ranger', 1, null)).toEqual(['piercing_shot', 'arrow_volley', 'distracting_chicken']);
    expect(activeLoadout('ranger', 20, ['second_chicken', 'fire_arrow'])).toEqual(['second_chicken', 'fire_arrow']);
    // Locked, foreign and duplicate ids are dropped.
    expect(activeLoadout('ranger', 3, ['second_chicken', 'pinning_shot', 'fireball', 'pinning_shot'])).toEqual(['pinning_shot']);
    expect(activeLoadout('ranger', 3, ['second_chicken'])).toEqual(['piercing_shot', 'arrow_volley', 'distracting_chicken']);
  });

  it('heroStats fights with the loadout, in order', () => {
    const s = heroStats({ cls: 'wizard', level: 20, equipped: {}, abilities: ['small_meteor', 'arc_spark'] });
    expect(s.spec.abilities!.map((a) => a.id)).toEqual(['small_meteor', 'arc_spark']);
    const def = heroStats({ cls: 'wizard', level: 20, equipped: {} });
    expect(def.spec.abilities!.map((a) => a.id)).toEqual(['fireball', 'frost_nova', 'arcane_barrier']);
  });
});

describe('late abilities in a fight', () => {
  for (const cls of classes) {
    const all = ABILITY_UNLOCKS[cls].slice(3).map((u) => u.id);
    // Loadouts of three covering every late ability (the last one topped up from the front).
    const loadouts: string[][] = [];
    for (let i = 0; i < all.length; i += 3) loadouts.push([...all.slice(i, i + 3), ...all].slice(0, 3));
    for (const late of loadouts)
      for (const scenario of SCENARIOS) {
        it(`${cls} with ${late.join(', ')} vs ${scenario.key}: uses them and replays identically`, () => {
          const spec = heroStats({ cls, level: 100, equipped: {}, abilities: late }).spec;
          const setup = {
            seed: 11,
            autoAbilities: true,
            combatants: [{ ...spec, id: 'hero', team: 'hero' as const }, ...scenario.enemies.map((e) => enemySpec(e.key, e.id))],
          };
          const r = simulateBattle(setup);
          expect(['victory', 'defeat']).toContain(r.outcome);
          expect(simulateBattle(setup).events).toEqual(r.events);
          const used = new Set(r.events.flatMap((e) => (e.type === 'ABILITY_USED' ? [e.abilityId] : [])));
          // Every late ability gets cast in a fight long enough to see its cooldown.
          // (Abilities that wait for low health may rightly never fire.)
          if (r.durationMs > 25000)
            for (const a of spec.abilities!)
              if (a.autoBelowHp === undefined && !a.healPercent && !a.trigger && !a.autoForBonus) expect(used).toContain(a.id);
        });
      }
  }
});

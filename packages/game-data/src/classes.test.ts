import { describe, expect, it } from 'vitest';
import { Battle, simulateBattle } from '@slightly-heroic/combat';
import { HERO_CLASSES, SCENARIOS, scenarioSetup, type HeroClass } from './combatants';

const classes = Object.keys(HERO_CLASSES) as HeroClass[];

describe('starter classes', () => {
  for (const cls of classes) {
    const kit = HERO_CLASSES[cls].abilities.map((a) => a.id);

    for (const scenario of SCENARIOS) {
      it(`${cls} vs ${scenario.key}: auto fights end and replay identically`, () => {
        for (const seed of [1, 2, 3]) {
          const r = simulateBattle(scenarioSetup(scenario, seed, { heroClass: cls, autoAbilities: true }));
          expect(['victory', 'defeat']).toContain(r.outcome);
          const again = simulateBattle({ ...scenarioSetup(scenario, seed, { heroClass: cls, autoAbilities: true }) });
          expect(again.events).toEqual(r.events);
        }
      });

      it(`${cls} vs ${scenario.key}: manual play (button mashing, retargets, auto toggles) replays identically`, () => {
        const setup = scenarioSetup(scenario, 7, { heroClass: cls, autoAbilities: false });
        const live = new Battle(setup);
        const enemies = scenario.enemies.map((e) => e.id);
        let t = 0;
        let i = 0;
        while (!live.finished && t < 300000) {
          t += 117;
          live.advanceTo(t);
          if (live.finished) break;
          if (t % 900 < 117) live.act({ at: t, type: 'USE_ABILITY', abilityId: kit[i++ % kit.length]! });
          if (t % 4100 < 117) live.act({ at: t, type: 'SET_TARGET', targetId: enemies[i % enemies.length]! });
          if (t % 15000 < 117) live.act({ at: t, type: 'SET_AUTO', enabled: (t / 15000) % 2 < 1 });
        }
        const result = live.runToEnd();
        expect(['victory', 'defeat']).toContain(result.outcome);
        const replay = simulateBattle({ ...setup, actions: result.actions });
        expect(replay.events).toEqual(result.events);
      });
    }

    it(`${cls}: every ability actually gets used on auto`, () => {
      const used = new Set<string>();
      for (const seed of [1, 2, 3, 4, 5]) {
        const r = simulateBattle(scenarioSetup(SCENARIOS.at(-1)!, seed, { heroClass: cls, autoAbilities: true }));
        for (const e of r.events) if (e.type === 'ABILITY_USED' && e.sourceId === 'hero') used.add(e.abilityId);
      }
      expect([...used].sort()).toEqual([...kit].sort());
    });
  }

  it('the chicken distracts: enemies hit it while it is out', () => {
    const r = simulateBattle(scenarioSetup(SCENARIOS.find((s) => s.key === 'mixed')!, 4, { heroClass: 'ranger', autoAbilities: true }));
    const chickens = r.events.filter((e) => e.type === 'SUMMONED').map((e) => (e.type === 'SUMMONED' ? e.summon.id : ''));
    expect(chickens.length).toBeGreaterThan(0);
    expect(r.events.some((e) => e.type === 'ATTACK' && chickens.includes(e.targetId))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { ATTRIBUTES, type Attributes } from './items.js';
import { CLASS_PROGRESSION } from './stats.js';
import { ADVENTURE_TEMPLATES, adventureEncounter, adventureKind, generateOffers, TEMPLATE_BY_ID } from './tavern.js';
import { checkChance, choiceHints, FIGHT_CHOICE, findChoice, momentChoices, rollChoice, sceneFinds, SCENES, sceneHasWeapon, sceneMoment, type SceneResult } from './scenes.js';

const negotiations = ADVENTURE_TEMPLATES.filter((t) => t.kind === 'negotiation');
const explorations = ADVENTURE_TEMPLATES.filter((t) => t.kind === 'exploration');

/** A class's bare attributes at a level (no gear). */
function bare(cls: keyof typeof CLASS_PROGRESSION, level: number): Attributes {
  const p = CLASS_PROGRESSION[cls];
  return Object.fromEntries(ATTRIBUTES.map((a) => [a, p.base[a] + p.growth[a] * (level - 1)])) as Attributes;
}

describe('scene scripts', () => {
  it('every negotiation and exploration has a script, and every script one of those', () => {
    expect(negotiations.length).toBe(5);
    expect(explorations.length).toBe(5);
    for (const t of [...negotiations, ...explorations]) expect(SCENES[t.id], t.id).toBeDefined();
    for (const id of Object.keys(SCENES)) expect(adventureKind(id), id).not.toBe('combat');
  });

  for (const [id, script] of Object.entries(SCENES)) {
    it(`${id}: every path ends, every moment is reachable, checks have failures`, () => {
      expect(script.moments[script.start]).toBeDefined();
      const reached = new Set([script.start]);
      for (const [key, moment] of Object.entries(script.moments)) {
        expect(moment.id).toBe(key);
        expect(moment.choices.length).toBeGreaterThanOrEqual(2);
        const ids = momentChoices(moment).map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const choice of moment.choices) {
          const results: SceneResult[] = [choice.success, ...(choice.failure ? [choice.failure] : [])];
          if (choice.check) expect(choice.failure, `${key}.${choice.id}`).toBeDefined();
          else expect(choice.failure).toBeUndefined();
          for (const r of results) {
            expect(!!r.next !== !!r.end, `${key}.${choice.id}: next or end`).toBe(true);
            if (r.next) {
              expect(script.moments[r.next], r.next).toBeDefined();
              // Only a failure may lead back to its own moment (losing that choice); a success always moves on.
              if (r === choice.success) expect(r.next).not.toBe(key);
              reached.add(r.next);
            }
            if (r.end?.kind === 'peace') expect(r.end.pay).toBeGreaterThan(0);
          }
        }
      }
      expect([...reached].sort()).toEqual(Object.keys(script.moments).sort());
    });

    if (adventureKind(id) === 'negotiation') {
      it(`${id}: the opening offers a price, and checks on at least three stats`, () => {
        const open = script.moments[script.start]!;
        expect(open.choices.some((c) => c.price)).toBe(true);
        expect(new Set(open.choices.flatMap((c) => (c.check ? [c.check.stat] : []))).size).toBeGreaterThanOrEqual(3);
        expect(sceneHasWeapon(id)).toBe(true);
      });
    } else {
      it(`${id}: no weapon, a sure way on from every moment, something to find and something to fight`, () => {
        expect(sceneHasWeapon(id)).toBe(false);
        const results: SceneResult[] = [];
        for (const moment of Object.values(script.moments)) {
          expect(momentChoices(moment, false).map((c) => c.id)).not.toContain(FIGHT_CHOICE);
          expect(moment.choices.some((c) => !c.check && !c.price), `${id}.${moment.id}`).toBe(true);
          for (const c of moment.choices) results.push(c.success, ...(c.failure ? [c.failure] : []));
        }
        expect(results.some((r) => r.find)).toBe(true);
        expect(results.some((r) => r.end?.kind === 'fight')).toBe(true);
      });
    }
  }

  it('the weapon is always on offer and starts an ordinary fight', () => {
    const moment = sceneMoment('lemonade_war', null)!;
    expect(moment.id).toBe('stand');
    expect(findChoice(moment, FIGHT_CHOICE)?.success.end).toEqual({ kind: 'fight', foeLevels: 0 });
  });
});

describe('check odds', () => {
  it('are 10..95%, in steps of 5', () => {
    for (const level of [1, 5, 20, 60])
      for (const cls of Object.keys(CLASS_PROGRESSION) as (keyof typeof CLASS_PROGRESSION)[])
        for (const stat of ATTRIBUTES)
          for (const difficulty of ['easy', 'normal', 'hard'] as const) {
            const p = checkChance({ stat, difficulty }, bare(cls, level), level);
            expect(p).toBeGreaterThanOrEqual(0.1);
            expect(p).toBeLessThanOrEqual(0.95);
            expect(Math.round(p * 20)).toBeCloseTo(p * 20, 9);
          }
  });

  it("favour a class's main stat and get harder with difficulty", () => {
    for (const level of [1, 10, 30]) {
      expect(checkChance({ stat: 'str', difficulty: 'normal' }, bare('warrior', level), level)).toBeGreaterThanOrEqual(0.7);
      expect(checkChance({ stat: 'int', difficulty: 'normal' }, bare('wizard', level), level)).toBeGreaterThanOrEqual(0.7);
      expect(checkChance({ stat: 'dex', difficulty: 'normal' }, bare('rogue', level), level)).toBeGreaterThanOrEqual(0.7);
      expect(checkChance({ stat: 'int', difficulty: 'normal' }, bare('warrior', level), level)).toBeLessThanOrEqual(0.35);
      const a = bare('ranger', level);
      const [easy, normal, hard] = (['easy', 'normal', 'hard'] as const).map((difficulty) => checkChance({ stat: 'luk', difficulty }, a, level));
      expect(easy).toBeGreaterThanOrEqual(normal!);
      expect(normal).toBeGreaterThanOrEqual(hard!);
    }
  });

  it('a roll is the same every time for the same adventure, moment and choice', () => {
    const moment = sceneMoment('completely_legal_toll', 'demand')!;
    const choice = findChoice(moment, 'loom')!;
    const a = bare('wizard', 3);
    const first = rollChoice('adv-1', moment, choice, a, 3);
    for (let i = 0; i < 5; i++) expect(rollChoice('adv-1', moment, choice, a, 3)).toEqual(first);
    // Across many adventures, the success rate matches the odds.
    let wins = 0;
    for (let i = 0; i < 2000; i++) if (rollChoice(`adv-${i}`, moment, choice, a, 3).success) wins++;
    expect(wins / 2000).toBeCloseTo(first.chance, 1);
  });

  it('finds add up along the logged path; failures find nothing', () => {
    const log = [
      { moment: 'fork', choice: 'lights', success: true },
      { moment: 'wizard', choice: 'lunch', success: true },
    ];
    expect(sceneFinds('extremely_haunted_woods', log)).toEqual({ gold: 0.2, gear: 0.15 });
    expect(sceneFinds('extremely_haunted_woods', [{ moment: 'fork', choice: 'lights', success: false }])).toEqual({ gold: 0, gear: 0 });
    expect(sceneFinds('lemonade_war', [{ moment: 'stand', choice: 'buy', success: null }])).toEqual({ gold: 0, gear: 0 });
  });

  it('a choice without a check always takes its one result', () => {
    const moment = sceneMoment('completely_legal_toll', 'demand')!;
    const r = rollChoice('x', moment, findChoice(moment, 'pay')!, bare('rogue', 1), 1);
    expect(r).toMatchObject({ success: null, chance: 1 });
    expect(r.result.end).toEqual({ kind: 'peace', pay: 1 });
  });
});

describe('offers mix fights and talks', () => {
  it('always at least one fight and one talk or exploration, three different templates that fit', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const level = 1 + (seed % 12);
      const offers = generateOffers(seed, level, seed % 3 ? negotiations.slice(0, seed % 5).map((t) => t.id) : []);
      const kinds = offers.map((o) => adventureKind(o.templateId));
      expect(kinds, `seed ${seed}`).toContain('combat');
      expect(kinds.some((k) => k !== 'combat'), `seed ${seed}`).toBe(true);
      expect(new Set(offers.map((o) => o.templateId)).size).toBe(3);
      for (const o of offers) {
        const t = TEMPLATE_BY_ID[o.templateId]!;
        expect(t.tiers).toContain(o.tier);
        expect(level).toBeGreaterThanOrEqual(t.levels[0]);
      }
    }
  });

  it('a scene can make the fight harder or easier, never below level 1', () => {
    const offer = { templateId: 'cheese_hostage', tier: 'medium' as const, specialization: 'standard' as const };
    const base = adventureEncounter(offer, 10).level;
    expect(adventureEncounter(offer, 10, 2).level).toBe(base + 2);
    expect(adventureEncounter(offer, 10, -1).level).toBe(base - 1);
    expect(adventureEncounter(offer, 1, -5).level).toBe(1);
  });
});

it('over many draws, explorations and negotiations both turn up', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) for (const o of generateOffers(seed, 5)) seen.add(adventureKind(o.templateId));
  expect([...seen].sort()).toEqual(['combat', 'exploration', 'negotiation']);
});

describe('softer failures', () => {
  it('a failure that leads back to its own moment loses that choice, and the moment keeps a way on', () => {
    let loops = 0;
    for (const [id, script] of Object.entries(SCENES)) {
      for (const moment of Object.values(script.moments)) {
        const looping = moment.choices.filter((c) => c.failure?.next === moment.id);
        loops += looping.length;
        if (!looping.length) continue;
        // Even with every looping choice failed, something else is still open.
        const log = looping.map((c) => ({ moment: moment.id, choice: c.id, success: false }));
        expect(momentChoices(moment, sceneHasWeapon(id), log).length, `${id}.${moment.id}`).toBeGreaterThan(0);
        expect(moment.choices.some((c) => c.failure?.next !== moment.id && (c.check ? true : c.success.next !== moment.id))).toBe(true);
      }
    }
    expect(loops).toBeGreaterThanOrEqual(8);
  });

  it('the lost choice is gone from the list and cannot be chosen again', () => {
    const door = sceneMoment('squatters_rights', 'door')!;
    const log = [{ moment: 'door', choice: 'deed', success: false }];
    expect(momentChoices(door, true, log).map((c) => c.id)).not.toContain('deed');
    expect(findChoice(door, 'deed', true, log)).toBeNull();
    expect(findChoice(door, 'deed', true, [])).not.toBeNull();
    // The same choice at another moment is not affected.
    expect(momentChoices(door, true, [{ moment: 'deed', choice: 'deed', success: false }]).map((c) => c.id)).toContain('deed');
  });

  it('every negotiation can now fail without a fight somewhere', () => {
    for (const t of negotiations) {
      const soft = Object.values(SCENES[t.id]!.moments).some((m) => m.choices.some((c) => c.failure && c.failure.end?.kind !== 'fight'));
      expect(soft, t.id).toBe(true);
    }
  });
});

describe('choice hints', () => {
  const woods = (m: string, c: string) => sceneMoment('extremely_haunted_woods', m)!.choices.find((x) => x.id === c)!;
  it('come from the script', () => {
    expect(choiceHints(woods('fork', 'prints'))).toEqual(['safe']);
    expect(choiceHints(woods('fork', 'lights'))).toEqual(['gold', 'fight']);
    expect(choiceHints(woods('wizard', 'lunch'))).toEqual(['gear', 'fight']);
    expect(choiceHints(woods('clearing', 'sneak'))).toEqual(['bonus', 'fight']);
    expect(choiceHints(woods('clearing', 'charge'))).toEqual(['fight']);
  });
  it('a risky choice always says so, and every safe choice really is', () => {
    for (const script of Object.values(SCENES))
      for (const m of Object.values(script.moments))
        for (const c of m.choices) {
          const h = choiceHints(c);
          const fights = c.success.end?.kind === 'fight' || c.failure?.end?.kind === 'fight';
          expect(h.includes('fight'), c.id).toBe(fights);
          if (h.includes('safe')) expect(fights).toBe(false);
        }
  });
});

import { describe, expect, it } from 'vitest';
import { simulateBattle } from '@slightly-heroic/combat';
import { profileGear } from './balance.js';
import {
  DUNGEON_BY_KEY,
  DUNGEON_KEYS,
  DUNGEON_ROADMAP,
  buffRef,
  buffSummary,
  buffTemporary,
  dungeonCollection,
  runFlags,
  legendaryChance,
  keepsRef,
  dungeonRoom,
  dropsIn,
  roomRolls,
  lootSources,
  eventChoices,
  eventFinds,
  eventMoment,
  eventResult,
  dungeonEncounter,
  dungeonUnlockLevel,
  encounterSetup,
  ENEMIES,
  goldPerFatigue,
  heroStats,
  INTRO_ROOMS,
  isDungeonPlayable,
  ITEMS,
  MINE_POOLS,
  keysNow,
  keyTimes,
  planRun,
  ROOM_LAYOUT,
  ROOM_WEIGHT,
  roomLevel,
  recommendedLevel,
  roomRewards,
  runBuffs,
  spendKey,
  STARTER_KITS,
  type Encounter,
  type HeroClass,
} from './index.js';

const T0 = new Date('2026-12-13T10:00:00Z');
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const mine = DUNGEON_BY_KEY.abandoned_mine!;

describe('dungeon keys', () => {
  it('stay at the maximum and stop the clock there', () => {
    expect(keysNow({ value: 3, at: T0 }, at(500))).toEqual({ value: 3, at: at(500) });
    expect(keyTimes({ value: 3, at: T0 }, at(5))).toEqual({ nextAt: null, fullAt: null });
  });

  it('come back one every two hours and keep the part-finished one', () => {
    const spent = spendKey({ value: 3, at: T0 }, T0)!;
    expect(spent).toEqual({ value: 2, at: T0 });
    expect(keysNow(spent, at(119)).value).toBe(2);
    expect(keysNow(spent, at(120)).value).toBe(3);
    const twice = spendKey(spendKey(spent, at(30))!, at(60))!;
    expect(twice.value).toBe(0);
    // The first key started regenerating at T0, so it lands at T0+120, the next at T0+240.
    expect(keyTimes(twice, at(60))).toEqual({ nextAt: at(120), fullAt: at(360) });
    expect(keysNow(twice, at(250))).toEqual({ value: 2, at: at(240) });
  });

  it("can't be spent below zero", () => {
    expect(spendKey({ value: 0, at: T0 }, at(10))).toBeNull();
    expect(spendKey({ value: 0, at: T0 }, at(DUNGEON_KEYS.regenMinutes))).not.toBeNull();
  });
});

describe('the roadmap', () => {
  it('has ten dungeons covering levels 1 to 100 without gaps', () => {
    expect(DUNGEON_ROADMAP).toHaveLength(10);
    DUNGEON_ROADMAP.forEach((d, i) => {
      expect(d.levels).toEqual([i * 10 + 1, i * 10 + 10]);
      expect(dungeonUnlockLevel(d)).toBe(i * 10 + 1);
    });
    expect(new Set(DUNGEON_ROADMAP.map((d) => d.key)).size).toBe(10);
  });

  it('every playable dungeon fills the layout with real enemies and items', () => {
    for (const d of DUNGEON_ROADMAP.filter(isDungeonPlayable)) {
      expect(d.rooms).toHaveLength(ROOM_LAYOUT.length);
      d.rooms!.forEach((slot, i) => {
        for (const room of [slot].flat()) {
          expect(room.kind).toBe(ROOM_LAYOUT[i]);
          if (room.kind === 'event') expect(room.event).toBeDefined();
          else expect(room.enemies.length).toBeGreaterThan(0);
          for (const e of room.enemies) expect(ENEMIES[e.key]).toBeDefined();
        }
      });
      const ids = d.rooms!.flat().map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of dungeonCollection(d)) expect(ITEMS[item], item).toBeDefined();
    }
  });

  it('the Mine, the Forest and the Crypt are playable', () => {
    expect(DUNGEON_ROADMAP.filter(isDungeonPlayable).map((d) => d.key)).toEqual(['abandoned_mine', 'darkwood_forest', 'forgotten_crypt']);
  });
});

describe('the Darkwood Forest', () => {
  const FOREST = DUNGEON_BY_KEY.darkwood_forest!;
  const classCount = (cls: 'warrior' | 'rogue' | 'wizard' | 'ranger') =>
    dungeonCollection(FOREST).filter((id) => !ITEMS[id]!.classes || ITEMS[id]!.classes!.includes(cls)).length;

  it('has thirty items: Warrior 21, the others 20 (darkwood-spec §6)', () => {
    expect(dungeonCollection(FOREST)).toHaveLength(30);
    expect([classCount('warrior'), classCount('rogue'), classCount('wizard'), classCount('ranger')]).toEqual([21, 20, 20, 20]);
    for (const id of dungeonCollection(FOREST)) expect(ITEMS[id]!.level, id).toBeGreaterThanOrEqual(11);
  });

  it('every class has an uncommon and a rare weapon', () => {
    for (const cls of ['warrior', 'rogue', 'wizard', 'ranger'] as const) {
      for (const rarity of ['uncommon', 'rare'] as const) {
        const weapon = dungeonCollection(FOREST).some((id) => ITEMS[id]!.slot === 'mainHand' && ITEMS[id]!.rarity === rarity && ITEMS[id]!.classes?.includes(cls));
        expect(weapon, `${cls} ${rarity}`).toBe(true);
      }
    }
  });

  it('rares only drop at their sources, and every one of them can drop', () => {
    const rooms = FOREST.rooms!.flat();
    for (const x of FOREST.loot!.rooms.elite.at(-1)!.pool) {
      const where = rooms.filter((r) => roomRolls(FOREST, r, FOREST.loot!.rooms[r.kind]).some((roll) => roll.strict && roll.pool.some((y) => y.item === x.item)));
      expect(where.length, x.item).toBeGreaterThan(0);
      for (const r of where) expect(dropsIn(FOREST, r, x.item), `${x.item} in ${r.id}`).toBe(true);
    }
    // The Druid's Moss Robe really comes from the Fairy Ring, and only there.
    expect(lootSources(FOREST, 'druids_moss_robe').map((s) => s.label)).toEqual(['The Fairy Ring']);
  });

  it('a room with no source for a kind rolls the general pool (commons and uncommons)', () => {
    const tusk = dungeonRoom(FOREST, 'the_wallow')!;
    expect(roomRolls(FOREST, tusk, FOREST.loot!.rooms.miniboss)[0]!.pool).toEqual(FOREST.loot!.rooms.miniboss[0]!.pool);
  });

  it("Tax Exempt: the Tax Collector's first Audit fizzles", () => {
    const hero = heroStats({ cls: 'warrior', level: 20, equipped: STARTER_KITS.warrior }).spec;
    const run = (flags: string[]) => simulateBattle(encounterSetup(dungeonEncounter(FOREST, 'counting_house', false, 0, flags), hero, 7, { autoAbilities: true })).events;
    const audits = (events: ReturnType<typeof run>) => events.filter((e) => e.type === 'ATTACK' && e.actionId === 'audit').length;
    const exempt = run(['tax_exempt']);
    expect(exempt.some((e) => e.type === 'FIZZLED')).toBe(true);
    expect(run([]).some((e) => e.type === 'FIZZLED')).toBe(false);
    expect(audits(exempt)).toBeLessThanOrEqual(audits(run([])));
  });

  it("the Lost Tax Inspector's help sets the flag, and Gerald's haggling can go either way", () => {
    const inspector = dungeonRoom(FOREST, 'lost_inspector')!;
    expect(eventResult(inspector, { moment: 'lost', choice: 'help', success: true })?.flag).toBe('tax_exempt');
    const gerald = dungeonRoom(FOREST, 'forest_outlet')!;
    expect(eventResult(gerald, { moment: 'pitch', choice: 'haggle', success: false })?.next).toBe('hurt');
    expect(eventResult(gerald, { moment: 'pitch', choice: 'haggle', success: true })?.next).toBe('bargain');
  });
});

describe('the Forgotten Crypt', () => {
  const CRYPT = DUNGEON_BY_KEY.forgotten_crypt!;
  const classCount = (cls: 'warrior' | 'rogue' | 'wizard' | 'ranger') =>
    dungeonCollection(CRYPT).filter((id) => !ITEMS[id]!.classes || ITEMS[id]!.classes!.includes(cls)).length;

  it('has thirty items at levels 21–29: Warrior 21, the others 20 (crypt-spec §6)', () => {
    expect(dungeonCollection(CRYPT)).toHaveLength(30);
    expect([classCount('warrior'), classCount('rogue'), classCount('wizard'), classCount('ranger')]).toEqual([21, 20, 20, 20]);
    for (const id of dungeonCollection(CRYPT)) {
      expect(ITEMS[id]!.level, id).toBeGreaterThanOrEqual(21);
      expect(ITEMS[id]!.level, id).toBeLessThanOrEqual(29);
    }
  });

  it('a common, an uncommon and a rare weapon for every class', () => {
    for (const cls of ['warrior', 'rogue', 'wizard', 'ranger'] as const) {
      for (const rarity of ['common', 'uncommon', 'rare'] as const) {
        const weapon = dungeonCollection(CRYPT).some((id) => ITEMS[id]!.slot === 'mainHand' && ITEMS[id]!.rarity === rarity && ITEMS[id]!.classes?.includes(cls));
        expect(weapon, `${cls} ${rarity}`).toBe(true);
      }
    }
  });

  it('the Pouch of Grave Salt drops from the Pensioner, in several rooms, and in Lost Property', () => {
    const where = lootSources(CRYPT, 'pouch_of_grave_salt').map((s) => s.label);
    expect(where).toContain('Lost Property (Deceased)');
    expect(where.length).toBeGreaterThanOrEqual(4);
  });

  it('the blessed grave cancels Not Dead Yet, and only that', () => {
    const grave = dungeonRoom(CRYPT, 'unblessed_grave')!;
    expect(eventResult(grave, { moment: 'grave', choice: 'bless', success: true })?.flag).toBe('blessed_grave');
    const hero = heroStats({ cls: 'wizard', level: 32, equipped: profileGear('wizard', 32, 'average', CRYPT) }).spec;
    const run = (flags: string[]) => simulateBattle(encounterSetup(dungeonEncounter(CRYPT, 'family_vault', false, 0, flags), hero, 11, { autoAbilities: true })).events;
    const plain = run([]);
    const blessed = run(['blessed_grave']);
    expect(blessed.some((e) => e.type === 'FIZZLED' && e.specialId === 'reassemble')).toBe(true);
    expect(blessed.some((e) => e.type === 'DOWNED' && e.targetId === 'sir_restin')).toBe(false);
    expect(plain.some((e) => e.type === 'FIZZLED')).toBe(false);
  });

  it('Sir Restin falls to pieces at half health, and the pieces grow with the room', () => {
    const hero = heroStats({ cls: 'warrior', level: 30, equipped: profileGear('warrior', 30, 'average', CRYPT) }).spec;
    const setup = encounterSetup(dungeonEncounter(CRYPT, 'family_vault'), hero, 3, { autoAbilities: true });
    const restin = setup.combatants.find((c) => c.id === 'sir_restin')!;
    expect(restin.splitPhase!.pieces[0]!.maxHp).toBeGreaterThan(70);
    expect(simulateBattle(setup).events.some((e) => e.type === 'SPLIT')).toBe(true);
  });
});

describe('runs', () => {
  it('plan ten rooms, or the five intro rooms, ending on the boss', () => {
    const full = planRun(mine, 42, false);
    expect(full).toHaveLength(10);
    expect(full[9]).toBe('grubbert');
    const intro = planRun(mine, 42, true);
    expect(intro).toHaveLength(INTRO_ROOMS.length);
    expect(intro).toEqual(['orientation', 'rat_problem', 'security_desk', 'foreman', 'bodyguard']);
    expect(dungeonEncounter(mine, 'bodyguard', true)).toMatchObject({ boss: true, room: 10, level: 1 });
  });

  it('pick the random room by seed, and use every variant', () => {
    const runs = Array.from({ length: 120 }, (_, s) => planRun(mine, s + 1, false));
    expect(new Set(runs.map((r) => r[3]))).toEqual(new Set(['break_room', 'union_meeting', 'lost_archers', 'blasting_practice', 'cave_in']));
    expect(new Set(runs.map((r) => r[7]))).toEqual(new Set(mine.rooms![7]!.flat().map((r) => r.id)));
    expect(new Set(runs.map((r) => r[1]))).toEqual(new Set(['rat_problem', 'tunnel_crew']));
    expect(planRun(mine, 7, false)).toEqual(planRun(mine, 7, false));
  });

  it('fix room levels by slot, whatever the hero; the intro keeps them all at the start', () => {
    const levels = planRun(mine, 3, false).map((id) => roomLevel(mine, id));
    expect(levels).toEqual([1, 2, 3, 3, 4, 5, 6, 6, 7, 8]);
    expect(recommendedLevel(mine)).toBe(8);
    expect(planRun(mine, 3, true).map((id) => roomLevel(mine, id, true))).toEqual([1, 1, 1, 1, 1]);
    expect(dungeonEncounter(mine, 'grubbert')).toMatchObject({ key: 'dungeon:abandoned_mine:grubbert', level: 8, boss: true, room: 10 });
    // The next bracket starts where its levels say.
    const forest = DUNGEON_ROADMAP[1]!;
    expect(roomLevel({ ...forest, rooms: mine.rooms }, 'grubbert')).toBe(18);
  });

  it('give elites and mini-bosses their own name and more health', () => {
    const enc = dungeonEncounter(mine, 'foreman', true);
    const plain = dungeonEncounter(mine, 'union_meeting', true);
    const hero = heroStats({ cls: 'warrior', level: 5, equipped: STARTER_KITS.warrior }).spec;
    const boss = encounterSetup(enc, hero, 1).combatants.find((c) => c.team === 'enemy')!;
    const goblin = encounterSetup(plain, hero, 1).combatants.find((c) => c.id === 'goblin_1')!;
    expect(boss.name).toBe('Foreman Grit');
    expect(boss.maxHp).toBeGreaterThan(goblin.maxHp * 1.9);
  });
});

describe('room rewards', () => {
  const hero = { cls: 'warrior' as HeroClass };

  it('are the same for the same seed and grow with the room', () => {
    expect(roomRewards(mine, 'orientation', false, 9, hero)).toEqual(roomRewards(mine, 'orientation', false, 9, hero));
    expect(roomRewards(mine, 'grubbert', true, 9, hero).xp).toBeGreaterThan(roomRewards(mine, 'orientation', true, 9, hero).xp * 3);
    // Deeper rooms are higher level, so they pay more on top of their weight.
    expect(roomRewards(mine, 'grubbert', false, 9, hero).xp).toBeGreaterThan(roomRewards(mine, 'grubbert', true, 9, hero).xp);
  });

  it('pay below the Tavern per point in gold', () => {
    for (const room of ['orientation', 'shift_change']) {
      let gold = 0;
      for (let s = 1; s <= 200; s++) gold += roomRewards(mine, room, false, s, hero).gold;
      const perPoint = gold / 200 / ROOM_WEIGHT.normal;
      const tavern = goldPerFatigue(roomLevel(mine, room));
      expect(perPoint / tavern).toBeGreaterThan(0.7);
      expect(perPoint / tavern).toBeLessThan(0.9);
    }
  });

  it('open the daily chest only on the boss, with a guaranteed Grubbert item', () => {
    const grubbert = new Set(MINE_POOLS.grubbert.map((x) => x.item));
    for (let s = 1; s <= 50; s++) {
      const r = roomRewards(mine, 'grubbert', false, s, hero, true);
      expect(r.chest).toBe(true);
      expect(r.items.some((i) => grubbert.has(i))).toBe(true);
    }
    expect(roomRewards(mine, 'foreman', false, 1, hero, true).chest).toBe(false);
  });

  it('an event pays its share, and finds come on top', () => {
    const base = roomRewards(mine, 'payroll', false, 3, hero);
    const half = roomRewards(mine, 'payroll', false, 3, hero, false, { pay: 0.5 });
    const found = roomRewards(mine, 'payroll', false, 3, hero, false, { pay: 1, finds: { gold: 0.6, gear: 0 } });
    expect(half.xp).toBeLessThan(base.xp);
    expect(half.gold).toBeLessThan(base.gold);
    expect(found.gold).toBeGreaterThan(base.gold);
    // A sure find of gear always gives an item.
    for (let s = 1; s <= 30; s++) expect(roomRewards(mine, 'merchant', false, s, hero, false, { finds: { gold: 0, gear: 1 } }).items.length).toBeGreaterThan(0);
  });
});

describe('the loot collection', () => {
  it('knows where each item drops, best chance first', () => {
    for (const id of dungeonCollection(mine)) expect(lootSources(mine, id).length).toBeGreaterThan(0);
    const crown = lootSources(mine, 'grubbert_crown');
    expect(crown.map((s) => s.label)).toEqual(['King Grubbert']);
    const stick = lootSources(mine, 'management_stick');
    expect(stick[0]).toMatchObject({ label: 'Daily boss chest', chest: true });
    expect(stick[0]!.chance).toBeGreaterThan(stick[1]!.chance);
  });
});

describe('dungeon events', () => {
  const events = mine.rooms!.flat().filter((r) => r.kind === 'event');

  it('the Mine has several, and every moment leads somewhere real', () => {
    expect(events.length).toBeGreaterThanOrEqual(5);
    for (const room of events) {
      const script = room.event!.script;
      expect(script.moments[script.start]).toBeDefined();
      for (const m of Object.values(script.moments)) {
        expect(m.choices.length).toBeGreaterThanOrEqual(2);
        for (const c of m.choices) {
          for (const r of [c.success, c.failure].filter((x) => !!x)) {
            expect(!!r!.next !== !!r!.end).toBe(true);
            if (r!.next) expect(script.moments[r!.next]).toBeDefined();
            // A fight needs someone to fight.
            if (r!.end?.kind === 'fight') expect(room.enemies.length).toBeGreaterThan(0);
          }
        }
        // Always a way on without a check or gold: a plain choice, or the weapon.
        const open = eventChoices(room, m, []);
        expect(open.some((c) => !c.check && !c.price)).toBe(true);
      }
    }
  });

  it('a failed choice that leads back is gone; the weapon is only there with someone to fight', () => {
    const merchant = dungeonRoom(mine, 'merchant')!;
    const pitch = eventMoment(merchant, null)!;
    expect(eventChoices(merchant, pitch, []).map((c) => c.id)).toContain('fight');
    expect(eventChoices(merchant, pitch, [{ moment: 'pitch', choice: 'inspect', success: false }]).map((c) => c.id)).not.toContain('inspect');
    const fountain = dungeonRoom(mine, 'fountain')!;
    expect(eventChoices(fountain, eventMoment(fountain, null)!, []).map((c) => c.id)).not.toContain('fight');
  });

  it('finds and buffs come from the log', () => {
    const payroll = dungeonRoom(mine, 'payroll')!;
    expect(eventFinds(payroll, [{ moment: 'safe', choice: 'crack', success: true }])).toEqual({ gold: 0.6, gear: 0 });
    expect(eventFinds(payroll, [{ moment: 'safe', choice: 'crack', success: false }])).toEqual({ gold: 0, gear: 0 });
    const fountain = dungeonRoom(mine, 'fountain')!;
    const drank = { moment: 'fountain', choice: 'drink', success: true };
    expect(eventResult(fountain, drank)!.buff!.label).toBe('Mildly Refreshed');
    const refs = [buffRef('fountain', drank), buffRef('fountain', { moment: 'fountain', choice: 'wish', success: null }), buffRef('fountain', { moment: 'fountain', choice: 'drink', success: false })];
    const buffs = runBuffs(mine, refs);
    expect(buffs.map((b) => b.label)).toEqual(['Mildly Refreshed', 'Feeling Lucky']);
    expect(buffTemporary(buffs)).toEqual({ attributes: { vit: 2, luk: 4 }, stats: { hp: 30, critChance: 0.05 } });
    expect(buffSummary(buffs[0]!)).toBe('+2 VIT, +30 HP');
    // A buff makes the hero stronger in the next fight.
    const plain = heroStats({ cls: 'warrior', level: 5, equipped: STARTER_KITS.warrior }).spec;
    const buffed = heroStats({ cls: 'warrior', level: 5, equipped: STARTER_KITS.warrior, temporary: buffTemporary(buffs) }).spec;
    expect(buffed.maxHp).toBeGreaterThan(plain.maxHp);
  });

  it('an event that comes to blows can shift the foe level', () => {
    expect(dungeonEncounter(mine, 'merchant', false, 1).level).toBe(dungeonEncounter(mine, 'merchant').level + 1);
    expect(dungeonEncounter(mine, 'mimic', true, -3).level).toBe(1);
  });
});

/**
 * A first look at difficulty, not the phase 8 balance pass: an at-level hero in starter gear on
 * auto, fighting each room fresh. Printed so the numbers can be compared as content changes.
 */
describe('Abandoned Mine difficulty (starter gear, auto)', () => {
  it('starter gear clears the first room at level 1 (the rest is printed)', () => {
    const rows: string[] = [];
    for (const cls of ['warrior', 'rogue', 'wizard', 'ranger'] as HeroClass[]) {
      for (const lv of [1, 5, 10]) {
        const hero = heroStats({ cls, level: lv, equipped: STARTER_KITS[cls] }).spec;
        const wins: Record<string, number> = {};
        for (const room of mine.rooms!.flat()) {
          if (room.kind === 'event') continue;
          const enc = dungeonEncounter(mine, room.id);
          let won = 0;
          for (let s = 1; s <= 20; s++) if (simulateBattle(encounterSetup(enc, hero, s * 7919, { autoAbilities: true })).outcome === 'victory') won++;
          wins[room.id] = won / 20;
        }
        rows.push(`${cls.padEnd(8)} Lv${String(lv).padEnd(3)} ${Object.entries(wins).map(([k, v]) => `${k}:${Math.round(v * 100)}%`).join(' ')}`);
        if (lv === 1) expect(wins.orientation).toBeGreaterThan(0.5);
      }
    }
    console.log(rows.join('\n'));
  });
});

describe('level verdicts', () => {
  it("the Mine's lines follow the hero's level against Grubbert's 8", async () => {
    const { levelVerdict, DUNGEON_BY_KEY: D } = await import('./index');
    const mine = D.abandoned_mine!;
    const tones = [1, 3, 4, 6, 7, 8, 9, 12, 13, 40].map((l) => levelVerdict(mine, l).tone);
    expect(tones).toEqual(['deadly', 'deadly', 'hard', 'hard', 'fair', 'fair', 'easy', 'easy', 'trivial', 'trivial']);
    expect(levelVerdict(mine, 13).text).toMatch(/harassment/);
  });
});

describe('run flags', () => {
  const mine = DUNGEON_BY_KEY.abandoned_mine!;
  const befriended = 'compensation:claim:ask:1';

  it('an event outcome with a flag is kept as a ref, and read back as the flag', () => {
    expect(keepsRef({ text: '', flag: 'x' })).toBe(true);
    expect(keepsRef({ text: '', buff: { label: 'b' } })).toBe(true);
    expect(keepsRef({ text: '', find: { gold: 1 } })).toBe(false);
    expect(runFlags(mine, [befriended])).toEqual(['intern_befriended']);
    // A failed check, an outcome without a flag, and junk give nothing.
    expect(runFlags(mine, ['compensation:claim:ask:0', 'compensation:claim:pay:1', 'nope:x:y:1'])).toEqual([]);
    expect(runFlags(mine, [befriended, befriended])).toEqual(['intern_befriended']);
  });

  it('befriending the intern sends one fewer Royal Guard to the boss fight, and changes nothing else', () => {
    const plain = dungeonEncounter(mine, 'grubbert');
    const flagged = dungeonEncounter(mine, 'grubbert', false, 0, ['intern_befriended']);
    expect(plain.tweaks).toBeUndefined();
    expect(dungeonEncounter(mine, 'orientation', false, 0, ['intern_befriended']).tweaks).toBeUndefined();
    const hero = heroStats({ cls: 'warrior', level: 20, equipped: {} }).spec;
    const call = (e: Encounter) =>
      encounterSetup(e, hero, 1).combatants.find((c) => c.id === 'grubbert')!.specials!.find((s) => s.id === 'call_the_guards')!.summon!.count;
    expect(call(plain)).toBe(2);
    expect(call(flagged)).toBe(1);
    const guards = (e: Encounter) => simulateBattle(encounterSetup(e, hero, 3)).events.filter((x) => x.type === 'SUMMONED').length;
    expect(guards(plain)).toBe(2);
    expect(guards(flagged)).toBe(1);
  });

  it('every flag an event sets is defined by its dungeon, and every defined flag can be set', () => {
    for (const d of DUNGEON_ROADMAP) {
      const set = new Set<string>();
      for (const slot of d.rooms ?? []) {
        for (const room of [slot].flat()) {
          for (const m of Object.values(room.event?.script.moments ?? {})) {
            for (const c of m.choices) for (const r of [c.success, c.failure]) if (r?.flag) set.add(r.flag);
          }
        }
      }
      expect([...set].sort(), d.key).toEqual(Object.keys(d.flags ?? {}).sort());
    }
  });
});

describe('loot by source', () => {
  const mine = DUNGEON_BY_KEY.abandoned_mine!;

  it('a tagged item drops only where its source is; the book names those rooms', () => {
    expect(lootSources(mine, 'rat_monarchs_toothpick').map((s) => s.label)).toEqual(['The Rat Court']);
    expect(lootSources(mine, 'union_approved_pickaxe').map((s) => s.label)).toEqual(['Foreman Grit']);
    const helmet = lootSources(mine, 'cracked_mining_helmet').map((s) => s.label);
    expect(helmet).toEqual(expect.arrayContaining(['The Tunnel Crew', 'The Dig', 'Blasting Practice', 'Cave-In']));
    expect(helmet).not.toContain('Orientation');
    // Untagged items still drop by room kind.
    expect(lootSources(mine, 'a_plank').map((s) => s.label)).toContain('Ordinary rooms');
  });

  it('rolls agree with the book: thousands of Rat Court clears drop the toothpick, Security Desk never does', () => {
    const count = (roomId: string) => {
      let n = 0;
      for (let seed = 1; seed <= 3000; seed++) n += roomRewards(mine, roomId, false, seed, { cls: 'rogue' }).items.filter((i) => i === 'rat_monarchs_toothpick').length;
      return n;
    };
    expect(count('rat_court')).toBeGreaterThan(0);
    expect(count('security_desk')).toBe(0);
  });
});

describe('legendary bad-luck protection', () => {
  const mine = DUNGEON_BY_KEY.abandoned_mine!;

  it('2% for 40 kills, then 0.25 points more a kill, certain at kill 100', () => {
    expect(legendaryChance(0)).toBe(0.02);
    expect(legendaryChance(39)).toBe(0.02);
    expect(legendaryChance(79)).toBeCloseTo(0.12);
    expect(legendaryChance(98)).toBeCloseTo(0.1675);
    expect(legendaryChance(99)).toBe(1);
  });

  it("is rolled on real boss kills only, and drops for sure at the 100th kill without it", () => {
    const boss = (seed: number, missed: number, intro = false) => roomRewards(mine, 'grubbert', intro, seed, { cls: 'warrior', legendaryMissed: missed });
    expect(boss(1, 0).legendary).toBeTypeOf('boolean');
    expect(boss(1, 99)).toMatchObject({ legendary: true, items: expect.arrayContaining(['grubbert_crown']) });
    expect(roomRewards(mine, 'foreman', false, 1, { cls: 'warrior', legendaryMissed: 99 }).legendary).toBeUndefined();
    let drops = 0;
    for (let seed = 1; seed <= 4000; seed++) drops += boss(seed, 0).items.filter((i) => i === 'grubbert_crown').length;
    expect(drops / 4000).toBeGreaterThan(0.012);
    expect(drops / 4000).toBeLessThan(0.03);
  });

  it('the crown is in the collection and the book names the boss', () => {
    expect(dungeonCollection(mine)).toContain('grubbert_crown');
    expect(lootSources(mine, 'grubbert_crown')).toEqual([{ label: mine.bossName, chance: 0.02 }]);
  });
});

import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { simulateBattle } from '@slightly-heroic/combat';
import { adventureEncounter, encounterSetup, FATIGUE, TAVERN, TIER_INFO, type AdventureTier, type Specialization } from '@slightly-heroic/game-data';
import type { TavernDto } from '@slightly-heroic/shared';
import { InventoryService } from '../src/equipment/inventory.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TavernService } from '../src/tavern/tavern.service.js';

/**
 * The whole Tavern loop against the local database (npm run db:up): offers, fatigue and the stew,
 * travel by server clock, fights replayed on the server, retry, retreat, rerolls, daily reset.
 */
describe('Tavern (e2e)', () => {
  const prisma = new PrismaService(new ConfigService(process.env));
  const tavern = new TavernService(prisma, new InventoryService(prisma));
  let clock = new Date('2026-12-12T10:00:00Z');
  tavern.now = () => clock;
  const later = (seconds: number) => (clock = new Date(clock.getTime() + seconds * 1000));

  let accountId = '';
  let heroId = '';

  beforeAll(async () => {
    const tag = Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 8);
    const account = await prisma.account.create({ data: { displayName: 'Tavern test', isGuest: true } });
    const hero = await prisma.character.create({
      data: { accountId: account.id, name: `Tavernia${tag}`, nameKey: `tavernia${tag}`, heroClass: 'warrior', gender: 'female' },
    });
    accountId = account.id;
    heroId = hero.id;
  });

  afterAll(async () => {
    if (accountId) await prisma.account.delete({ where: { id: accountId } });
    await prisma.$disconnect();
  });

  /** Fight the arrived adventure the way the client would: simulate locally, send the inputs. */
  async function fightAndFinish(rig: 'win' | 'lose' = 'win') {
    const start = await tavern.fight(accountId, heroId);
    // Offers are random (a Dangerous one can beat a level-1 hero now and then), so fix the outcome:
    // make the hero hopeless, or unbeatable, for this battle only.
    const row = await prisma.battle.findUniqueOrThrow({ where: { id: start.battleId } });
    const snap = row.heroSpec as { spec: Record<string, unknown> };
    if (rig === 'lose') Object.assign(snap.spec, { maxHp: 1, damageMin: 0, damageMax: 0, abilities: [] });
    else Object.assign(snap.spec, { maxHp: 100_000, damageMin: 500, damageMax: 500 });
    await prisma.battle.update({ where: { id: start.battleId }, data: { heroSpec: snap as never } });
    const a = start.adventure;
    const enc = adventureEncounter({ templateId: a.templateId, tier: a.tier as AdventureTier, specialization: a.specialization as Specialization }, a.level);
    const local = simulateBattle(encounterSetup(enc, snap.spec as never, start.seed, { autoAbilities: true }));
    expect(local.outcome).toBe(rig === 'win' ? 'victory' : 'defeat');
    return tavern.finish(accountId, heroId, start.battleId, { actions: [], autoAbilities: true });
  }

  let t: TavernDto;

  it('opens fresh, with the stew on and one offer of each length', async () => {
    t = await tavern.view(accountId, heroId);
    expect(t.unlocked).toBe(true);
    expect(t.fatigue.value).toBe(0);
    expect(t.fatigue.mealAvailable).toBe(true);
    expect(t.offers.map((o) => o.fatigue)).toEqual([2, 5, 8]);
    expect(t.offers.map((o) => o.tier)).toEqual(['short', 'medium', 'long']);
    expect(t.offers[0]!.travelSeconds).toBe(TAVERN.introTravelSeconds);
    expect(t.active).toBeNull();
    // Looking again doesn't reshuffle.
    expect((await tavern.view(accountId, heroId)).offers.map((o) => o.id)).toEqual(t.offers.map((o) => o.id));
  });

  it('accepting adds the fatigue; one adventure at a time; no fighting before arrival', async () => {
    const long = t.offers[2]!;
    t = await tavern.accept(accountId, heroId, { offerId: long.id });
    expect(t.fatigue.value).toBe(TIER_INFO.long.fatigue);
    expect(t.active?.arrived).toBe(false);
    expect(t.active?.rewards.xp).toBe(long.rewards.xp);
    await expect(tavern.accept(accountId, heroId, { offerId: t.offers[0]!.id })).rejects.toMatchObject({ status: 409 });
    await expect(tavern.fight(accountId, heroId)).rejects.toMatchObject({ response: { code: 'still_travelling' } });
  });

  it('walking away from a fight resumes it rather than rerolling it', async () => {
    later(TAVERN.introTravelSeconds);
    const first = await tavern.fight(accountId, heroId);
    const again = await tavern.fight(accountId, heroId);
    expect(again.battleId).toBe(first.battleId);
    expect(again.seed).toBe(first.seed);
    // Starting a dungeon fight abandons it; coming back still resumes the same one.
    await prisma.battle.update({ where: { id: first.battleId }, data: { status: 'abandoned', finishedAt: new Date() } });
    const back = await tavern.fight(accountId, heroId);
    expect(back.battleId).toBe(first.battleId);
    expect((await prisma.battle.findUniqueOrThrow({ where: { id: first.battleId } })).status).toBe('started');
  });

  it('a victory pays in full, once, and brings three new offers', async () => {
    const before = await prisma.character.findUniqueOrThrow({ where: { id: heroId } });
    const expected = t.active!.rewards;
    const result = await fightAndFinish();
    expect(result.status).toBe('won');
    expect(result.rewards?.xp).toBe(expected.xp);
    expect(result.rewards?.gold).toBe(expected.gold);
    const after = await prisma.character.findUniqueOrThrow({ where: { id: heroId } });
    expect(after.gold - before.gold).toBe(expected.gold);
    expect(after.adventuresCompleted).toBe(1);
    expect(result.tavern.active).toBeNull();
    expect(result.tavern.offers).toHaveLength(3);
    // Finishing again returns the same answer without paying twice.
    const again = await tavern.finish(accountId, heroId, result.battleId, { actions: [] });
    expect(again.rewards).toEqual(result.rewards);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: heroId } })).gold).toBe(after.gold);
    t = result.tavern;
  });

  it('a defeat allows one free retry, then retreats with 30%', async () => {
    t = await tavern.accept(accountId, heroId, { offerId: t.offers[0]!.id });
    const tired = t.fatigue.value;
    later(60);
    const first = await fightAndFinish('lose');
    expect(first.status).toBe('retry');
    expect(first.rewards).toBeNull();
    expect(first.tavern.active?.retriesLeft).toBe(0);
    // A retry adds no fatigue.
    expect(first.tavern.fatigue.value).toBe(tired);
    const full = first.tavern.active!.rewards;
    const second = await fightAndFinish('lose');
    expect(second.status).toBe('retreated');
    expect(second.rewards).toEqual({ xp: Math.floor(full.xp * 0.3), gold: Math.floor(full.gold * 0.3), items: [] });
    expect(second.tavern.active).toBeNull();
    t = second.tavern;
  });

  it('retreating after arrival keeps 30%; not before', async () => {
    t = await tavern.accept(accountId, heroId, { offerId: t.offers[1]!.id });
    await expect(tavern.retreat(accountId, heroId)).rejects.toMatchObject({ response: { code: 'still_travelling' } });
    later(600);
    const r = await tavern.retreat(accountId, heroId);
    expect(r.rewards.xp).toBe(Math.floor(t.active!.rewards.xp * 0.3));
    expect(r.tavern.active).toBeNull();
    t = r.tavern;
  });

  it('first reroll of the day is free, then it costs gold', async () => {
    expect(t.reroll.free).toBe(true);
    const old = t.offers.map((o) => o.id);
    t = await tavern.reroll(accountId, heroId);
    expect(t.offers.map((o) => o.id)).not.toEqual(old);
    expect(t.reroll.free).toBe(false);
    await prisma.character.update({ where: { id: heroId }, data: { gold: 0 } });
    await expect(tavern.reroll(accountId, heroId)).rejects.toMatchObject({ response: { code: 'not_enough_gold' } });
    await prisma.character.update({ where: { id: heroId }, data: { gold: 1000 } });
    t = await tavern.reroll(accountId, heroId);
    expect(t.hero.gold).toBe(1000 - t.reroll.cost);
  });

  it('levelling up takes fatigue off', async () => {
    await prisma.character.update({ where: { id: heroId }, data: { xp: 99, fatigue: 50, fatigueAt: clock } });
    t = await tavern.accept(accountId, heroId, { offerId: t.offers[0]!.id });
    expect(t.fatigue.value).toBe(52);
    later(60);
    const result = await fightAndFinish();
    expect(result.levelAfter).toBeGreaterThan(result.levelBefore);
    expect(result.tavern.fatigue.value).toBe(52 - FATIGUE.levelUpRecovery);
    t = result.tavern;
  });

  it('too tired refuses; the stew helps once a day; rest helps; a new day brings offers and stew', async () => {
    await prisma.character.update({ where: { id: heroId }, data: { fatigue: 95, fatigueAt: clock } });
    await expect(tavern.accept(accountId, heroId, { offerId: t.offers[2]!.id })).rejects.toMatchObject({ response: { code: 'too_tired' } });
    t = await tavern.meal(accountId, heroId);
    expect(t.fatigue.value).toBe(95 - FATIGUE.mealRecovery);
    expect(t.fatigue.mealAvailable).toBe(false);
    await expect(tavern.meal(accountId, heroId)).rejects.toMatchObject({ response: { code: 'meal_eaten' } });
    later(FATIGUE.recoverEveryMinutes * 60 * 2);
    expect((await tavern.view(accountId, heroId)).fatigue.value).toBe(95 - FATIGUE.mealRecovery - 2);
    const old = t.offers.map((o) => o.id);
    clock = new Date('2026-12-13T00:00:01Z');
    t = await tavern.view(accountId, heroId);
    expect(t.fatigue.mealAvailable).toBe(true);
    expect(t.offers.map((o) => o.id)).not.toEqual(old);
    expect(t.reroll.free).toBe(true);
  });
});

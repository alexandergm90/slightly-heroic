import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { DUNGEON_BY_KEY, DUNGEON_KEYS } from '@slightly-heroic/game-data';
import type { DungeonsDto } from '@slightly-heroic/shared';
import { DungeonsService } from '../src/dungeons/dungeons.service.js';
import { InventoryService } from '../src/equipment/inventory.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Dungeon runs against the local database (npm run db:up): keys, the free intro run, rooms in
 * order, retries, treasure, abandoning, the daily chest and the loot collection.
 */
describe('Dungeons (e2e)', () => {
  const prisma = new PrismaService(new ConfigService(process.env));
  const dungeons = new DungeonsService(prisma, new InventoryService(prisma));
  let clock = new Date('2026-12-13T10:00:00Z');
  dungeons.now = () => clock;
  const later = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

  let accountId = '';
  let heroId = '';
  const MINE = 'abandoned_mine';

  beforeAll(async () => {
    const tag = Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 8);
    const account = await prisma.account.create({ data: { displayName: 'Dungeon test', isGuest: true } });
    const hero = await prisma.character.create({
      data: { accountId: account.id, name: `Delvia${tag}`, nameKey: `delvia${tag}`, heroClass: 'warrior', level: 4, dungeonKeysAt: clock },
    });
    accountId = account.id;
    heroId = hero.id;
  });

  afterAll(async () => {
    if (accountId) await prisma.account.delete({ where: { id: accountId } });
    await prisma.$disconnect();
  });

  /** Fight the current room with the outcome fixed: an unbeatable or a hopeless hero. */
  async function fight(rig: 'win' | 'lose' = 'win') {
    const start = await dungeons.fight(accountId, heroId);
    const row = await prisma.battle.findUniqueOrThrow({ where: { id: start.battleId } });
    const snap = row.heroSpec as { spec: Record<string, unknown> };
    if (rig === 'lose') Object.assign(snap.spec, { maxHp: 1, damageMin: 0, damageMax: 0, abilities: [] });
    else Object.assign(snap.spec, { maxHp: 1_000_000, damageMin: 5000, damageMax: 5000 });
    await prisma.battle.update({ where: { id: start.battleId }, data: { heroSpec: snap as never } });
    return { start, result: await dungeons.finish(accountId, heroId, start.battleId, { actions: [], autoAbilities: true }) };
  }

  /** Play the current room, whatever it is. */
  async function play() {
    const d = await dungeons.view(accountId, heroId);
    const room = d.run!.rooms[d.run!.room]!;
    return room.kind === 'treasure' ? dungeons.open(accountId, heroId) : (await fight()).result;
  }

  let d: DungeonsDto;

  it('a new hero has full keys, a free first run, and the whole roadmap', async () => {
    d = await dungeons.view(accountId, heroId);
    expect(d.keys).toMatchObject({ value: 3, max: DUNGEON_KEYS.max, nextAt: null });
    expect(d.introFree).toBe(true);
    expect(d.dungeons).toHaveLength(10);
    expect(d.dungeons[0]).toMatchObject({ key: MINE, playable: true, locked: false, clears: 0, chestReady: true });
    expect(d.dungeons[0]!.loot.found).toEqual([]);
    expect(d.dungeons[1]).toMatchObject({ playable: false, locked: true });
    expect(d.run).toBeNull();
  });

  it("won't enter a planned or unknown dungeon, or fight outside a run", async () => {
    await expect(dungeons.enter(accountId, heroId, { dungeon: 'darkwood_forest' })).rejects.toMatchObject({ response: { code: 'bad_dungeon' } });
    await expect(dungeons.enter(accountId, heroId, { dungeon: { evil: true } })).rejects.toMatchObject({ status: 400 });
    await expect(dungeons.fight(accountId, heroId)).rejects.toMatchObject({ response: { code: 'no_run' } });
  });

  it('the intro run is free and short, and one run at a time', async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(3);
    expect(d.run).toMatchObject({ dungeon: MINE, intro: true, level: 4, room: 0, retriesLeft: 1 });
    expect(d.run!.rooms.map((r) => r.id)).toEqual(['orientation', 'rat_problem', 'security_desk', 'foreman', 'bodyguard']);
    expect(d.run!.rooms[0]!.level).toBe(3);
    await expect(dungeons.enter(accountId, heroId, { dungeon: MINE })).rejects.toMatchObject({ response: { code: 'run_active' } });
  });

  it('walking away from a fight resumes it with the same seed', async () => {
    const a = await dungeons.fight(accountId, heroId);
    const b = await dungeons.fight(accountId, heroId);
    expect(b.battleId).toBe(a.battleId);
    expect(b.seed).toBe(a.seed);
  });

  it('a win pays once and moves on; a loss uses the retry, then the same room again', async () => {
    const { result } = await fight('win');
    expect(result.status).toBe('next');
    expect(result.rewards!.xp).toBeGreaterThan(0);
    expect(result.dungeons.run!.room).toBe(1);
    // Finishing again returns the stored result instead of paying twice.
    const again = await dungeons.finish(accountId, heroId, result.battleId!, { actions: [] });
    expect(again).toEqual(result);

    const lost = await fight('lose');
    expect(lost.result).toMatchObject({ status: 'retry', rewards: null });
    expect(lost.result.dungeons.run).toMatchObject({ room: 1, retriesLeft: 0 });
    const retry = await dungeons.fight(accountId, heroId);
    expect(retry.battleId).not.toBe(lost.start.battleId);
  });

  it('the boss opens the daily chest once, and the collection remembers finds', async () => {
    let last;
    for (let i = 0; i < 4; i++) last = await play();
    expect(last!.status).toBe('cleared');
    expect(last!.chest).toBe(true);
    const grubbert = new Set(DUNGEON_BY_KEY[MINE]!.loot!.chest[0]!.pool.map((x) => x.item));
    expect(last!.rewards!.items.some((i) => grubbert.has(i.itemId))).toBe(true);
    d = last!.dungeons;
    expect(d.run).toBeNull();
    expect(d.introFree).toBe(false);
    expect(d.dungeons[0]).toMatchObject({ clears: 1, chestReady: false });
    expect(d.dungeons[0]!.loot.found.length).toBeGreaterThan(0);
    const hero = await prisma.character.findUniqueOrThrow({ where: { id: heroId } });
    expect(new Set(hero.dungeonLoot).size).toBe(hero.dungeonLoot.length);
  });

  it('later runs cost a key; ten rooms with a treasure room; a second defeat ends the run', async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(2);
    expect(d.keys.nextAt).toBe(new Date(clock.getTime() + DUNGEON_KEYS.regenMinutes * 60_000).toISOString());
    expect(d.run!.rooms).toHaveLength(10);
    expect(d.run!.intro).toBe(false);
    await expect(dungeons.open(accountId, heroId)).rejects.toMatchObject({ response: { code: 'not_treasure' } });

    for (let i = 0; i < 7; i++) await play();
    d = await dungeons.view(accountId, heroId);
    expect(d.run!.rooms[d.run!.room]!.kind).toBe('treasure');
    await expect(dungeons.fight(accountId, heroId)).rejects.toMatchObject({ response: { code: 'treasure_room' } });
    const chest = await dungeons.open(accountId, heroId);
    expect(chest).toMatchObject({ battleId: null, status: 'next' });
    expect(chest.rewards!.items.length).toBeGreaterThan(0);

    expect((await fight('lose')).result.status).toBe('retry');
    const end = await fight('lose');
    expect(end.result.status).toBe('failed');
    expect(end.result.dungeons.run).toBeNull();
  });

  it("abandoning ends the run and doesn't refund the key; keys come back over time", async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(1);
    await dungeons.fight(accountId, heroId);
    d = await dungeons.abandon(accountId, heroId);
    expect(d.run).toBeNull();
    expect(d.keys.value).toBe(1);

    await dungeons.enter(accountId, heroId, { dungeon: MINE });
    await dungeons.abandon(accountId, heroId);
    await expect(dungeons.enter(accountId, heroId, { dungeon: MINE })).rejects.toMatchObject({ response: { code: 'no_keys' } });
    later(DUNGEON_KEYS.regenMinutes);
    expect((await dungeons.view(accountId, heroId)).keys.value).toBe(1);
  });

  it('the boss chest comes back the next game day', async () => {
    later(24 * 60);
    d = await dungeons.view(accountId, heroId);
    expect(d.dungeons[0]!.chestReady).toBe(true);
    expect(d.keys.value).toBe(3);
  });
});

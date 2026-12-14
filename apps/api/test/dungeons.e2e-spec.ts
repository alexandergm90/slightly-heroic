import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { canUse, DUNGEON_BY_KEY, DUNGEON_KEYS, dungeonCollection } from '@slightly-heroic/game-data';
import type { DungeonsDto } from '@slightly-heroic/shared';
import { DungeonsService } from '../src/dungeons/dungeons.service.js';
import { InventoryService } from '../src/equipment/inventory.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Dungeon runs against the local database (npm run db:up): keys, the free intro run, rooms in
 * order, retries, events, buffs, abandoning, the daily chest and the loot collection.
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

  /** Play the current room, whatever it is (an event: draw your weapon where you can, else the first safe choice). */
  async function play() {
    const d = await dungeons.view(accountId, heroId);
    const event = d.run!.event;
    if (event?.moment) {
      const safe = event.choices.find((c) => c.id === 'fight') ?? event.choices.find((c) => c.chance === null && c.price === 0)!;
      const chose = await dungeons.choose(accountId, heroId, { choice: safe.id });
      if (chose.result) return chose.result;
    }
    return (await fight()).result;
  }

  /** Swap a room of the active run (to test a particular event). */
  async function setRoom(index: number, roomId: string) {
    const run = await prisma.dungeonRun.findFirstOrThrow({ where: { characterId: heroId, status: 'active' } });
    const rooms = [...run.rooms];
    rooms[index] = roomId;
    await prisma.dungeonRun.update({ where: { id: run.id }, data: { rooms } });
  }

  let d: DungeonsDto;

  it('a new hero has full keys, a free first run, and the whole roadmap', async () => {
    d = await dungeons.view(accountId, heroId);
    expect(d.keys).toMatchObject({ value: 3, max: DUNGEON_KEYS.max, nextAt: null });
    expect(d.introFree).toBe(true);
    expect(d.dungeons).toHaveLength(10);
    expect(d.dungeons[0]).toMatchObject({ key: MINE, playable: true, locked: false, clears: 0, chestReady: true });
    expect(d.dungeons[0]!.loot.found).toEqual([]);
    // The collection counts only the warrior's items: drops skip other classes' gear.
    const mine = dungeonCollection(DUNGEON_BY_KEY[MINE]!);
    expect(d.dungeons[0]!.loot.total).toBe(mine.filter((id) => canUse(id, 'warrior')).length);
    expect(d.dungeons[0]!.loot.total).toBeLessThan(mine.length);
    // The Forest is built, but opens at level 11; the Crypt is still only on the roadmap.
    expect(d.dungeons[1]).toMatchObject({ key: 'darkwood_forest', playable: true, locked: true });
    expect(d.dungeons[2]).toMatchObject({ playable: false, locked: true });
    expect(d.run).toBeNull();
  });

  it("won't enter a planned or unknown dungeon, or fight outside a run", async () => {
    await expect(dungeons.enter(accountId, heroId, { dungeon: 'forgotten_crypt' })).rejects.toMatchObject({ response: { code: 'bad_dungeon' } });
    // Built, but a level 1 hero can't go in yet.
    await expect(dungeons.enter(accountId, heroId, { dungeon: 'darkwood_forest' })).rejects.toMatchObject({ response: { code: 'locked' } });
    await expect(dungeons.enter(accountId, heroId, { dungeon: { evil: true } })).rejects.toMatchObject({ status: 400 });
    await expect(dungeons.fight(accountId, heroId)).rejects.toMatchObject({ response: { code: 'no_run' } });
  });

  it('the intro run is free and short, and one run at a time', async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(3);
    expect(d.run).toMatchObject({ dungeon: MINE, intro: true, level: 4, room: 0, retriesLeft: 1 });
    expect(d.run!.rooms.map((r) => r.id)).toEqual(['orientation', 'rat_problem', 'security_desk', 'foreman', 'bodyguard']);
    // The intro keeps every room at the bracket's first level.
    expect(d.run!.rooms.map((r) => r.level)).toEqual([1, 1, 1, 1, 1]);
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
    expect(last!.rewards!.items.some((i: { itemId: string }) => grubbert.has(i.itemId))).toBe(true);
    d = last!.dungeons;
    expect(d.run).toBeNull();
    expect(d.introFree).toBe(false);
    expect(d.dungeons[0]).toMatchObject({ clears: 1, chestReady: false });
    expect(d.dungeons[0]!.loot.found.length).toBeGreaterThan(0);
    const hero = await prisma.character.findUniqueOrThrow({ where: { id: heroId } });
    // Every find is on record, repeats included, and the card counts them.
    expect(hero.dungeonLoot.length).toBeGreaterThanOrEqual(d.dungeons[0]!.loot.found.length);
    for (const id of d.dungeons[0]!.loot.found) expect(d.dungeons[0]!.loot.counts[id]).toBe(hero.dungeonLoot.filter((x) => x === id).length);
  });

  it('later runs cost a key; ten rooms with an event; a blessing lasts the run; a second defeat ends the run', async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(2);
    expect(d.keys.nextAt).toBe(new Date(clock.getTime() + DUNGEON_KEYS.regenMinutes * 60_000).toISOString());
    expect(d.run!.rooms).toHaveLength(10);
    // Fixed levels: the hero is level 4, the rooms are what they are.
    expect(d.run!.rooms.map((r) => r.level)).toEqual([1, 2, 3, 3, 4, 5, 6, 6, 7, 8]);
    expect(d.run!.intro).toBe(false);
    expect(d.run!.event).toBeNull();
    await expect(dungeons.choose(accountId, heroId, { choice: 'drink' })).rejects.toMatchObject({ response: { code: 'not_event' } });
    await setRoom(7, 'fountain');

    for (let i = 0; i < 7; i++) await play();
    d = await dungeons.view(accountId, heroId);
    expect(d.run!.rooms[d.run!.room]).toMatchObject({ id: 'fountain', kind: 'event' });
    const event = d.run!.event!;
    expect(event.moment).toBe('fountain');
    // No one to fight at a fountain: no weapon on offer, and no fight to start.
    expect(event.choices.map((c) => c.id)).toEqual(['drink', 'wish', 'bottle', 'walk_on']);
    expect(event.choices.find((c) => c.id === 'drink')!.chance).toBeGreaterThan(0);
    const wish = event.choices.find((c) => c.id === 'wish')!;
    expect(wish.price).toBeGreaterThan(0);
    await expect(dungeons.fight(accountId, heroId)).rejects.toMatchObject({ response: { code: 'event_room' } });
    await expect(dungeons.choose(accountId, heroId, { choice: 'fight' })).rejects.toMatchObject({ response: { code: 'bad_choice' } });

    const goldBefore = (await prisma.character.findUniqueOrThrow({ where: { id: heroId } })).gold;
    const chose = await dungeons.choose(accountId, heroId, { choice: 'wish' });
    expect(chose.end).toBe('peace');
    expect(chose.result).toMatchObject({ battleId: null, status: 'next', buff: 'Feeling Lucky', ending: { moment: 'fountain', choice: 'wish', success: null } });
    expect(chose.result!.rewards!.gold).toBeGreaterThan(0);
    const goldAfter = (await prisma.character.findUniqueOrThrow({ where: { id: heroId } })).gold;
    expect(goldAfter).toBe(goldBefore - wish.price + chose.result!.rewards!.gold);
    expect(chose.dungeons.run).toMatchObject({ room: 8, event: null, buffs: [{ label: 'Feeling Lucky', summary: '+4 LUK, +5% crit' }] });
    expect(chose.dungeons.run!.flags).toEqual([]);
    // A run flag (here: the intern befriended in Workers' Compensation) is stored as a ref like a blessing,
    // and shows on the run for the client to build the same fights.
    const stored = await prisma.dungeonRun.findFirstOrThrow({ where: { characterId: heroId, status: 'active' } });
    await prisma.dungeonRun.update({ where: { id: stored.id }, data: { buffs: [...stored.buffs, 'compensation:claim:ask:1'] } });
    expect((await dungeons.view(accountId, heroId)).run!.flags).toEqual([{ id: 'intern_befriended', label: 'Half the royal guard is on a break' }]);

    // The blessing is in the next fight's hero.
    const start = await dungeons.fight(accountId, heroId);
    const plain = await prisma.battle.findFirstOrThrow({ where: { characterId: heroId, status: 'won' }, orderBy: { createdAt: 'desc' } });
    expect(start.hero.critChance!).toBeGreaterThan((plain.heroSpec as { spec: { critChance: number } }).spec.critChance);

    expect((await fight('lose')).result.status).toBe('retry');
    const end = await fight('lose');
    expect(end.result.status).toBe('failed');
    expect(end.result.dungeons.run).toBeNull();
  });

  it("abandoning ends the run and doesn't refund the key; keys come back over time", async () => {
    d = await dungeons.enter(accountId, heroId, { dungeon: MINE });
    expect(d.keys.value).toBe(1);
    // An event that comes to blows: the weapon, then a normal fight with the event's foes.
    await setRoom(0, 'merchant');
    d = await dungeons.view(accountId, heroId);
    expect(d.run!.event!.choices.map((c) => c.id)).toContain('fight');
    const blows = await dungeons.choose(accountId, heroId, { choice: 'fight' });
    expect(blows).toMatchObject({ end: 'fight', result: null });
    expect(blows.dungeons.run!.event).toMatchObject({ moment: null, choices: [] });
    await expect(dungeons.choose(accountId, heroId, { choice: 'walk' })).rejects.toMatchObject({ response: { code: 'bad_choice' } });
    expect(blows.dungeons.run!.foeLevels).toBe(0);
    const brawl = await dungeons.fight(accountId, heroId);
    expect(brawl.encounter).toBe(`dungeon:${MINE}:merchant`);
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

  it('the legendary: bad-luck protection makes the 100th kill certain, then starts again', async () => {
    expect(d.dungeons[0]!.legendary).toEqual({ item: 'grubbert_crown', chance: 0.02 });
    await prisma.character.update({ where: { id: heroId }, data: { legendaryPity: { [MINE]: 99 } } });
    d = await dungeons.view(accountId, heroId);
    expect(d.dungeons[0]!.legendary!.chance).toBe(1);
    await dungeons.enter(accountId, heroId, { dungeon: MINE });
    await setRoom(0, 'grubbert');
    const { result } = await fight('win');
    expect(result.rewards!.items.map((i) => i.itemId)).toEqual(expect.arrayContaining(['grubbert_crown']));
    const hero = await prisma.character.findUniqueOrThrow({ where: { id: heroId } });
    expect(hero.legendaryPity).toEqual({ [MINE]: 0 });
    expect(result.dungeons.dungeons[0]!.legendary!.chance).toBe(0.02);
  });

  it("the Forest has no intro run: a hero's first run there costs a key and has all ten rooms", async () => {
    const tag = Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 8);
    const ranger = await prisma.character.create({
      data: { accountId, name: `Sylva${tag}`, nameKey: `sylva${tag}`, heroClass: 'ranger', level: 11, dungeonKeysAt: clock },
    });
    const before = await dungeons.view(accountId, ranger.id);
    expect(before.introFree).toBe(true);
    const after = await dungeons.enter(accountId, ranger.id, { dungeon: 'darkwood_forest' });
    expect(after.run).toMatchObject({ dungeon: 'darkwood_forest', intro: false });
    expect(after.run!.rooms).toHaveLength(10);
    expect(after.keys.value).toBe(before.keys.value - 1);
  });
});

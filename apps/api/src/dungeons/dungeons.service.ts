import { randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { seedFromString, simulateBattle, type CombatantSpec } from '@slightly-heroic/combat';
import {
  DUNGEON_BY_KEY,
  DUNGEON_KEYS,
  DUNGEON_ROADMAP,
  DUNGEON_RUN,
  dungeonCollection,
  dungeonEncounter,
  dungeonRoom,
  dungeonUnlockLevel,
  encounterEnemyNames,
  encounterSetup,
  heroStats,
  isDungeonPlayable,
  keysNow,
  keyTimes,
  planRun,
  roomLevel,
  roomRewards,
  runLevel,
  spendKey,
  tavernDay,
  type DungeonDef,
  type HeroClass,
} from '@slightly-heroic/game-data';
import type { DungeonCardDto, DungeonFightStartDto, DungeonRoomResultDto, DungeonRunDto, DungeonsDto } from '@slightly-heroic/shared';
import { toHeroDto, WORN } from '../characters/characters.service.js';
import { cleanActions } from '../equipment/battles.service.js';
import { grantRewards } from '../equipment/grant.js';
import { fail, InventoryService } from '../equipment/inventory.service.js';
import { equippedOf } from '../equipment/starter.js';
import type { Character, DungeonRun, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;
type HeroSpec = Omit<CombatantSpec, 'id' | 'team'>;
/** Same shape as the other battles' snapshots. */
interface Snapshot {
  spec: HeroSpec;
  cls: HeroClass;
  goldBonus: number;
  xpBonus: number;
}

const ENCOUNTER_PREFIX = 'dungeon:';
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/**
 * Dungeons (docs/dungeon-spec.md). Keys regenerate by server clock; a run is a list of rooms
 * fought in order, saved after each. Every change locks the hero row, and a finish pays once.
 */
@Injectable()
export class DungeonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  /** Overridden in tests. */
  now(): Date {
    return new Date();
  }

  async view(accountId: string, heroId: string): Promise<DungeonsDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      return this.dto(tx, hero.id);
    });
  }

  async enter(accountId: string, heroId: string, body: unknown): Promise<DungeonsDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const raw = (body as { dungeon?: unknown } | null)?.dungeon;
    const key = typeof raw === 'string' ? raw : '';
    const def = DUNGEON_BY_KEY[key];
    if (!def || !isDungeonPlayable(def)) throw new BadRequestException(fail(400, 'bad_dungeon', 'No such dungeon. Yet.'));
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      const char = await tx.character.findUniqueOrThrow({ where: { id: hero.id } });
      if (char.level < dungeonUnlockLevel(def)) {
        throw new ForbiddenException(fail(403, 'locked', `${def.name} opens at level ${dungeonUnlockLevel(def)}.`));
      }
      if (await this.active(tx, hero.id)) throw new ConflictException(fail(409, 'run_active', 'Finish or abandon the dungeon you are in first.'));

      const now = this.now();
      const intro = (await tx.dungeonRun.count({ where: { characterId: hero.id } })) === 0;
      if (!intro) {
        const spent = spendKey({ value: char.dungeonKeys, at: char.dungeonKeysAt }, now);
        if (!spent) throw new ConflictException(fail(409, 'no_keys', 'No keys left. One comes back every two hours.'));
        await tx.character.update({ where: { id: hero.id }, data: { dungeonKeys: spent.value, dungeonKeysAt: spent.at } });
      }
      const seed = randomInt(1, 2 ** 31 - 1);
      await tx.dungeonRun.create({
        data: { characterId: hero.id, dungeon: def.key, level: runLevel(def, char.level), intro, free: intro, rooms: planRun(def, seed, intro) },
      });
      return this.dto(tx, hero.id);
    });
  }

  async fight(accountId: string, heroId: string): Promise<DungeonFightStartDto<HeroSpec>> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      const run = await this.mustBeActive(tx, hero.id);
      const { def, roomId } = this.current(run);
      if (dungeonRoom(def, roomId)!.kind === 'treasure') throw new ConflictException(fail(409, 'treasure_room', 'Nothing to fight here. Open the chest.'));

      // An unfinished fight (left, or knocked out by another fight) is resumed as it was: same
      // seed, same hero. Only a real defeat earns a fresh fight, so leaving isn't a free reroll.
      const encounter = `${ENCOUNTER_PREFIX}${def.key}:${roomId}`;
      if (run.battleId) {
        const open = await tx.battle.findFirst({
          where: { id: run.battleId, characterId: hero.id, encounter, status: { in: ['started', 'abandoned'] } },
        });
        if (open) {
          await tx.battle.updateMany({ where: { characterId: hero.id, status: 'started', id: { not: open.id } }, data: { status: 'abandoned', finishedAt: new Date() } });
          await tx.battle.update({ where: { id: open.id }, data: { status: 'started', finishedAt: null } });
          const snap = open.heroSpec as unknown as Snapshot;
          return { battleId: open.id, encounter, seed: open.seed, hero: snap.spec, run: this.toRun(run) };
        }
      }
      // A new room, or a retry: the hero as they are now (gear may have changed).
      const stats = heroStats({ cls: hero.heroClass as HeroClass, level: hero.level, equipped: equippedOf(hero.items), abilities: hero.abilities, passive: hero.passive });
      const snapshot: Snapshot = { spec: stats.spec, cls: hero.heroClass as HeroClass, goldBonus: stats.combat.goldBonus, xpBonus: stats.combat.xpBonus };
      const seed = randomInt(1, 2 ** 31 - 1);
      await tx.battle.updateMany({ where: { characterId: hero.id, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
      const battle = await tx.battle.create({ data: { characterId: hero.id, encounter, seed, heroSpec: snapshot as unknown as Prisma.InputJsonValue } });
      const updated = await tx.dungeonRun.update({ where: { id: run.id }, data: { battleId: battle.id } });
      return { battleId: battle.id, encounter, seed, hero: stats.spec, run: this.toRun(updated) };
    });
  }

  async finish(accountId: string, heroId: string, battleId: string, body: unknown): Promise<DungeonRoomResultDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const battle = isUuid(battleId)
      ? await this.prisma.battle.findFirst({ where: { id: battleId, characterId: hero.id, encounter: { startsWith: ENCOUNTER_PREFIX } } })
      : null;
    if (!battle) throw new NotFoundException(fail(404, 'not_found', 'No such battle.'));
    if (battle.status !== 'started') return this.stored(battle.result);

    const input = (body ?? {}) as { actions?: unknown; autoAbilities?: unknown };
    const actions = cleanActions(input.actions ?? []);
    if (!actions) throw new BadRequestException(fail(400, 'bad_actions', 'That battle log is unreadable.'));
    const run = await this.prisma.dungeonRun.findFirst({ where: { battleId: battle.id, characterId: hero.id, status: 'active' } });
    if (!run) throw new ConflictException(fail(409, 'no_run', 'That dungeon run is already over.'));
    const { def, roomId } = this.current(run);
    if (battle.encounter !== `${ENCOUNTER_PREFIX}${def.key}:${roomId}`) throw new ConflictException(fail(409, 'stale_battle', 'That fight is from another room.'));

    const snap = battle.heroSpec as unknown as Snapshot;
    const replay = simulateBattle(
      encounterSetup(dungeonEncounter(def, roomId, run.level), snap.spec, battle.seed, { autoAbilities: input.autoAbilities !== false, actions }),
    );
    const won = replay.outcome === 'victory';

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.battle.updateMany({ where: { id: battle.id, status: 'started' }, data: { status: won ? 'won' : 'lost', finishedAt: new Date() } });
      if (claimed.count === 0) {
        const again = await tx.battle.findUniqueOrThrow({ where: { id: battle.id } });
        return this.stored(again.result);
      }
      await this.lock(tx, hero.id);
      const levelBefore = (await tx.character.findUniqueOrThrow({ where: { id: hero.id } })).level;

      let partial: Omit<DungeonRoomResultDto, 'levelBefore' | 'levelAfter' | 'dungeons'>;
      if (won) {
        partial = { battleId: battle.id, outcome: replay.outcome, ...(await this.clearRoom(tx, run, def, roomId, seedFromString(battle.id), snap, battle.id)) };
      } else if (run.defeats + 1 <= DUNGEON_RUN.freeRetries) {
        await tx.dungeonRun.update({ where: { id: run.id }, data: { defeats: { increment: 1 } } });
        partial = { battleId: battle.id, outcome: replay.outcome, status: 'retry', rewards: null, chest: false, discovered: [] };
      } else {
        await tx.dungeonRun.update({ where: { id: run.id }, data: { defeats: { increment: 1 }, status: 'failed', finishedAt: new Date() } });
        partial = { battleId: battle.id, outcome: replay.outcome, status: 'failed', rewards: null, chest: false, discovered: [] };
      }
      const dungeons = await this.dto(tx, hero.id);
      const result: DungeonRoomResultDto = { ...partial, levelBefore, levelAfter: dungeons.hero.level, dungeons };
      await tx.battle.update({ where: { id: battle.id }, data: { result: result as unknown as Prisma.InputJsonValue } });
      return result;
    });
  }

  /** A treasure room: take what's in the chest and move on. */
  async open(accountId: string, heroId: string): Promise<DungeonRoomResultDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      const run = await this.mustBeActive(tx, hero.id);
      const { def, roomId } = this.current(run);
      if (dungeonRoom(def, roomId)!.kind !== 'treasure') throw new ConflictException(fail(409, 'not_treasure', 'There is a fight in the way.'));
      const char = await tx.character.findUniqueOrThrow({ where: { id: hero.id }, include: { items: { where: { equippedSlot: { not: null } } } } });
      const stats = heroStats({ cls: char.heroClass as HeroClass, level: char.level, equipped: equippedOf(char.items), abilities: char.abilities, passive: char.passive });
      const snap = { cls: char.heroClass as HeroClass, goldBonus: stats.combat.goldBonus, xpBonus: stats.combat.xpBonus };
      const partial = await this.clearRoom(tx, run, def, roomId, seedFromString(`${run.id}:${run.room}`), snap, `dungeon:${run.id}`);
      const dungeons = await this.dto(tx, hero.id);
      return { battleId: null, outcome: 'victory', ...partial, levelBefore: char.level, levelAfter: dungeons.hero.level, dungeons };
    });
  }

  /** Give up the run. The key isn't refunded; rewards already paid stay paid. */
  async abandon(accountId: string, heroId: string): Promise<DungeonsDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      const run = await this.mustBeActive(tx, hero.id);
      await tx.dungeonRun.update({ where: { id: run.id }, data: { status: 'abandoned', finishedAt: new Date() } });
      if (run.battleId) await tx.battle.updateMany({ where: { id: run.battleId, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
      return this.dto(tx, hero.id);
    });
  }

  // ─── Internals ─────────────────────────────────────────────────────────────

  /** Pay a cleared room, record new finds, and move the run on (or finish it). */
  private async clearRoom(
    tx: Tx,
    run: DungeonRun,
    def: DungeonDef,
    roomId: string,
    seed: number,
    hero: Omit<Snapshot, 'spec'>,
    source: string,
  ): Promise<Pick<DungeonRoomResultDto, 'status' | 'rewards' | 'chest' | 'discovered'>> {
    const today = tavernDay(this.now());
    const isBoss = dungeonRoom(def, roomId)!.kind === 'boss';
    const chestOpened = isBoss && (await tx.dungeonRun.count({ where: { characterId: run.characterId, dungeon: def.key, chestDay: today } })) > 0;
    const rewards = roomRewards(def, roomId, run.level, seed, hero, isBoss && !chestOpened);
    const items = await grantRewards(tx, run.characterId, rewards, source, this.now());

    const char = await tx.character.findUniqueOrThrow({ where: { id: run.characterId }, select: { dungeonLoot: true } });
    const discovered = [...new Set(rewards.items)].filter((id) => !char.dungeonLoot.includes(id));
    if (discovered.length) await tx.character.update({ where: { id: run.characterId }, data: { dungeonLoot: { push: discovered } } });

    const next = run.room + 1;
    const cleared = next >= run.rooms.length;
    await tx.dungeonRun.update({
      where: { id: run.id },
      data: { room: next, battleId: null, ...(cleared ? { status: 'cleared', finishedAt: new Date() } : {}), ...(rewards.chest ? { chestDay: today } : {}) },
    });
    return { status: cleared ? 'cleared' : 'next', rewards: { xp: rewards.xp, gold: rewards.gold, items }, chest: rewards.chest, discovered };
  }

  private async lock(tx: Tx, heroId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${heroId}::uuid FOR UPDATE`;
  }

  private active(tx: Tx, heroId: string) {
    return tx.dungeonRun.findFirst({ where: { characterId: heroId, status: 'active' } });
  }

  private async mustBeActive(tx: Tx, heroId: string): Promise<DungeonRun> {
    const run = await this.active(tx, heroId);
    if (!run) throw new ConflictException(fail(409, 'no_run', 'You are not in a dungeon.'));
    return run;
  }

  private current(run: DungeonRun): { def: DungeonDef; roomId: string } {
    const def = DUNGEON_BY_KEY[run.dungeon];
    const roomId = run.rooms[run.room];
    if (!def || !roomId || !dungeonRoom(def, roomId)) throw new ConflictException(fail(409, 'bad_run', 'This run no longer makes sense. Abandon it.'));
    return { def, roomId };
  }

  private stored(result: unknown): DungeonRoomResultDto {
    if (!result) throw new ConflictException(fail(409, 'not_found', 'That battle is already over.'));
    return result as DungeonRoomResultDto;
  }

  private toRun(run: DungeonRun): DungeonRunDto {
    const def = DUNGEON_BY_KEY[run.dungeon];
    return {
      id: run.id,
      dungeon: run.dungeon,
      status: run.status as DungeonRunDto['status'],
      level: run.level,
      intro: run.intro,
      rooms: def
        ? run.rooms.flatMap((id) => {
            const room = dungeonRoom(def, id);
            if (!room) return [];
            const enemies = room.enemies.length ? encounterEnemyNames(dungeonEncounter(def, id, run.level)) : [];
            return [{ id, kind: room.kind, name: room.name, description: room.description, level: roomLevel(def, id, run.level), enemies }];
          })
        : [],
      room: run.room,
      defeats: run.defeats,
      retriesLeft: Math.max(0, DUNGEON_RUN.freeRetries - run.defeats),
    };
  }

  private async dto(tx: Tx, heroId: string): Promise<DungeonsDto> {
    const now = this.now();
    const today = tavernDay(now);
    const hero = await tx.character.findUniqueOrThrow({ where: { id: heroId }, include: WORN });
    const keys = keysNow({ value: hero.dungeonKeys, at: hero.dungeonKeysAt }, now);
    const runs = await tx.dungeonRun.groupBy({ by: ['dungeon', 'status'], where: { characterId: heroId }, _count: { _all: true } });
    const chests = await tx.dungeonRun.findMany({ where: { characterId: heroId, chestDay: today }, select: { dungeon: true } });
    const run = await this.active(tx, heroId);
    return {
      keys: {
        value: keys.value,
        at: keys.at.toISOString(),
        max: DUNGEON_KEYS.max,
        regenMinutes: DUNGEON_KEYS.regenMinutes,
        nextAt: keyTimes(keys, now).nextAt?.toISOString() ?? null,
      },
      introFree: runs.length === 0,
      dungeons: DUNGEON_ROADMAP.map((d) => this.card(d, hero, runs, chests)),
      run: run ? this.toRun(run) : null,
      hero: toHeroDto(hero),
      serverTime: now.toISOString(),
    };
  }

  private card(
    d: DungeonDef,
    hero: Character,
    runs: { dungeon: string; status: string; _count: { _all: number } }[],
    chests: { dungeon: string }[],
  ): DungeonCardDto {
    const collection = dungeonCollection(d);
    return {
      key: d.key,
      name: d.name,
      emoji: d.emoji,
      levels: d.levels,
      blurb: d.blurb,
      enemyFamily: d.enemyFamily,
      bossName: d.bossName,
      unlockLevel: dungeonUnlockLevel(d),
      playable: isDungeonPlayable(d),
      locked: hero.level < dungeonUnlockLevel(d),
      clears: runs.find((r) => r.dungeon === d.key && r.status === 'cleared')?._count._all ?? 0,
      chestReady: !chests.some((c) => c.dungeon === d.key),
      loot: { found: collection.filter((id) => hero.dungeonLoot.includes(id)), total: collection.length },
    };
  }
}

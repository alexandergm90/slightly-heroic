import { randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { seedFromString, simulateBattle, type CombatantSpec } from '@slightly-heroic/combat';
import {
  DUNGEON_BY_KEY,
  DUNGEON_KEYS,
  DUNGEON_ROADMAP,
  DUNGEON_RUN,
  buffRef,
  CHEAT_DEATH_SPENT,
  keepsRef,
  legendaryChance,
  buffSummary,
  buffTemporary,
  canUse,
  checkChance,
  choicePrice,
  dungeonCollection,
  dungeonEncounter,
  dungeonRoom,
  dungeonUnlockLevel,
  encounterEnemyNames,
  encounterSetup,
  eventChoices,
  eventFinds,
  eventMoment,
  heroStats,
  isDungeonPlayable,
  keysNow,
  keyTimes,
  planRun,
  rollChoice,
  roomLevel,
  roomRewards,
  runBuffs,
  runFlags,
  spendKey,
  tavernDay,
  type DungeonDef,
  type DungeonRoom,
  type HeroClass,
  type RoomPay,
  type SceneLogEntry,
} from '@slightly-heroic/game-data';
import type {
  DungeonCardDto,
  DungeonChoiceDto,
  DungeonEventDto,
  DungeonFightStartDto,
  DungeonRoomResultDto,
  DungeonRunDto,
  DungeonsDto,
  SceneLogEntryDto,
} from '@slightly-heroic/shared';
import { toHeroDto, WORN } from '../characters/characters.service.js';
import { cleanActions } from '../equipment/actions.js';
import { grantRewards } from '../equipment/grant.js';
import { fail, InventoryService } from '../equipment/inventory.service.js';
import { equippedOf } from '../equipment/starter.js';
import type { Character, DungeonRun, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;
/** A hero row with their worn items. */
type HeroRow = Character & { items?: Parameters<typeof equippedOf>[0] };
type HeroSpec = Omit<CombatantSpec, 'id' | 'team'>;
/** Same shape as the other battles' snapshots. */
interface Snapshot {
  spec: HeroSpec;
  cls: HeroClass;
  goldBonus: number;
  xpBonus: number;
}

const ENCOUNTER_PREFIX = 'dungeon:';
/** An event room's scene once it has come to blows. */
const FOUGHT = '!fight';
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
      // A hero's first-ever run is the Mine's intro; dungeons without an intro boss have none (darkwood-spec §4).
      const intro = !!def.introBoss && (await tx.dungeonRun.count({ where: { characterId: hero.id } })) === 0;
      if (!intro) {
        const spent = spendKey({ value: char.dungeonKeys, at: char.dungeonKeysAt }, now);
        if (!spent) throw new ConflictException(fail(409, 'no_keys', 'No keys left. One comes back every two hours.'));
        await tx.character.update({ where: { id: hero.id }, data: { dungeonKeys: spent.value, dungeonKeysAt: spent.at } });
      }
      const seed = randomInt(1, 2 ** 31 - 1);
      await tx.dungeonRun.create({
        data: { characterId: hero.id, dungeon: def.key, level: char.level, intro, free: intro, rooms: planRun(def, seed, intro) },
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
      if (dungeonRoom(def, roomId)!.event && run.scene !== FOUGHT) throw new ConflictException(fail(409, 'event_room', 'Decide what to do first.'));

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
          return { battleId: open.id, encounter, seed: open.seed, hero: snap.spec, run: this.toRun(run, hero) };
        }
      }
      // A new room, or a retry: the hero as they are now (gear may have changed), with the run's buffs.
      const snapshot = this.snapshot(hero, def, run);
      const stats = { spec: snapshot.spec };
      const seed = randomInt(1, 2 ** 31 - 1);
      await tx.battle.updateMany({ where: { characterId: hero.id, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
      const battle = await tx.battle.create({ data: { characterId: hero.id, encounter, seed, heroSpec: snapshot as unknown as Prisma.InputJsonValue } });
      const updated = await tx.dungeonRun.update({ where: { id: run.id }, data: { battleId: battle.id } });
      return { battleId: battle.id, encounter, seed, hero: stats.spec, run: this.toRun(updated, hero) };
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
      encounterSetup(dungeonEncounter(def, roomId, run.intro, run.foeLevels, runFlags(def, run.buffs)), snap.spec, battle.seed, { autoAbilities: input.autoAbilities !== false, actions }),
    );
    const won = replay.outcome === 'victory';
    // The hero cheated death in this fight: the charge is gone for the rest of the run, won or lost.
    const cheated = replay.events.some((e) => e.type === 'DOWNED' && e.targetId === 'hero');

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.battle.updateMany({ where: { id: battle.id, status: 'started' }, data: { status: won ? 'won' : 'lost', finishedAt: new Date() } });
      if (claimed.count === 0) {
        const again = await tx.battle.findUniqueOrThrow({ where: { id: battle.id } });
        return this.stored(again.result);
      }
      await this.lock(tx, hero.id);
      const levelBefore = (await tx.character.findUniqueOrThrow({ where: { id: hero.id } })).level;
      if (cheated && !run.buffs.includes(CHEAT_DEATH_SPENT)) {
        await tx.dungeonRun.update({ where: { id: run.id }, data: { buffs: { push: CHEAT_DEATH_SPENT } } });
      }

      let partial: Omit<DungeonRoomResultDto, 'levelBefore' | 'levelAfter' | 'dungeons'>;
      if (won) {
        // Finds from an event before it came to blows are paid too.
        const room = dungeonRoom(def, roomId)!;
        const extra: RoomPay = room.event ? { finds: eventFinds(room, this.logOf(run)) } : {};
        partial = { battleId: battle.id, outcome: replay.outcome, ...(await this.clearRoom(tx, run, def, roomId, seedFromString(battle.id), snap, battle.id, extra)) };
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

  /**
   * An event room: make a choice. Rolls its check (deterministic per run, room and choice), takes any
   * price, and moves on: to the next moment, to a fight (`fight` then starts it), or to a peaceful
   * ending that pays the room's rewards times the ending's share. A blessing lasts the rest of the run.
   */
  async choose(accountId: string, heroId: string, body: unknown): Promise<DungeonChoiceDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const raw = (body as { choice?: unknown } | null)?.choice;
    const choiceId = typeof raw === 'string' ? raw : '';
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, hero.id);
      const run = await this.mustBeActive(tx, hero.id);
      const { def, roomId } = this.current(run);
      const room = dungeonRoom(def, roomId)!;
      if (!room.event) throw new ConflictException(fail(409, 'not_event', 'There is a fight in the way.'));
      if (run.scene === FOUGHT) throw new ConflictException(fail(409, 'bad_choice', 'It has come to a fight. No more choices.'));
      const log = this.logOf(run);
      const moment = eventMoment(room, run.scene);
      const choice = moment && eventChoices(room, moment, log).find((c) => c.id === choiceId);
      if (!moment || !choice) throw new BadRequestException(fail(400, 'bad_choice', 'That is not one of the options.'));

      const char = await tx.character.findUniqueOrThrow({ where: { id: hero.id }, include: { items: { where: { equippedSlot: { not: null } } } } });
      const price = choicePrice(choice, this.roomGold(def, run));
      if (price > 0) {
        const paid = await tx.character.updateMany({ where: { id: hero.id, gold: { gte: price } }, data: { gold: { decrement: price } } });
        if (paid.count === 0) throw new ConflictException(fail(409, 'not_enough_gold', `That costs ${price} gold. You are short.`));
      }
      const snap = this.snapshot(char, def, run);
      const roll = rollChoice(`${run.id}:${run.room}`, moment, choice, snap.attributes, char.level);
      const entry: SceneLogEntryDto = { moment: moment.id, choice: choice.id, success: roll.success };
      const nextLog = [...log, entry];
      const sceneLog = nextLog as unknown as Prisma.InputJsonValue;
      const buffs = keepsRef(roll.result) ? [...run.buffs, buffRef(roomId, entry)] : run.buffs;
      const { next, end } = roll.result;

      if (next) {
        await tx.dungeonRun.update({ where: { id: run.id }, data: { scene: next, sceneLog, buffs } });
        return { entry, end: 'next', result: null, dungeons: await this.dto(tx, hero.id) };
      }
      if (!end || end.kind === 'fight') {
        await tx.dungeonRun.update({ where: { id: run.id }, data: { scene: FOUGHT, sceneLog, buffs, foeLevels: end?.foeLevels ?? 0 } });
        return { entry, end: 'fight', result: null, dungeons: await this.dto(tx, hero.id) };
      }

      // Settled: the ending's share of the room's pay, finds on top.
      const updated = await tx.dungeonRun.update({ where: { id: run.id }, data: { sceneLog, buffs } });
      const extra: RoomPay = { pay: end.pay, finds: eventFinds(room, nextLog) };
      const partial = await this.clearRoom(tx, updated, def, roomId, seedFromString(`${run.id}:${run.room}:event`), snap, `dungeon:${run.id}:${run.room}`, extra);
      const dungeons = await this.dto(tx, hero.id);
      const result: DungeonRoomResultDto = {
        battleId: null,
        outcome: 'victory',
        ...partial,
        ending: entry,
        buff: roll.result.buff?.label ?? null,
        levelBefore: char.level,
        levelAfter: dungeons.hero.level,
        dungeons,
      };
      return { entry, end: 'peace', result, dungeons };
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

  /** Boss kills without each dungeon's legendary. */
  private async pityOf(tx: Tx, characterId: string): Promise<Record<string, number>> {
    const c = await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: { legendaryPity: true } });
    return pityRecord(c.legendaryPity);
  }

  /** Pay a cleared room, record new finds, and move the run on (or finish it). */
  private async clearRoom(
    tx: Tx,
    run: DungeonRun,
    def: DungeonDef,
    roomId: string,
    seed: number,
    hero: Omit<Snapshot, 'spec'>,
    source: string,
    extra: RoomPay = {},
  ): Promise<Pick<DungeonRoomResultDto, 'status' | 'rewards' | 'chest' | 'discovered'>> {
    const today = tavernDay(this.now());
    const isBoss = dungeonRoom(def, roomId)!.kind === 'boss';
    const chestOpened = isBoss && (await tx.dungeonRun.count({ where: { characterId: run.characterId, dungeon: def.key, chestDay: today } })) > 0;
    const pity = isBoss ? await this.pityOf(tx, run.characterId) : {};
    const rewards = roomRewards(def, roomId, run.intro, seed, { ...hero, legendaryMissed: pity[def.key] ?? 0 }, isBoss && !chestOpened, extra);
    if (rewards.legendary !== undefined) {
      const legendaryPity = { ...pity, [def.key]: rewards.legendary ? 0 : (pity[def.key] ?? 0) + 1 };
      await tx.character.update({ where: { id: run.characterId }, data: { legendaryPity } });
    }
    const items = await grantRewards(tx, run.characterId, rewards, source, this.now());

    // Every find is recorded (repeats too): the collection counts how often each item turned up.
    const char = await tx.character.findUniqueOrThrow({ where: { id: run.characterId }, select: { dungeonLoot: true } });
    const discovered = [...new Set(rewards.items)].filter((id) => !char.dungeonLoot.includes(id));
    if (rewards.items.length) await tx.character.update({ where: { id: run.characterId }, data: { dungeonLoot: { push: rewards.items } } });

    const next = run.room + 1;
    const cleared = next >= run.rooms.length;
    await tx.dungeonRun.update({
      where: { id: run.id },
      data: { room: next, battleId: null, scene: null, sceneLog: [], foeLevels: 0, ...(cleared ? { status: 'cleared', finishedAt: new Date() } : {}), ...(rewards.chest ? { chestDay: today } : {}) },
    });
    return { status: cleared ? 'cleared' : 'next', rewards: { xp: rewards.xp, gold: rewards.gold, items }, chest: rewards.chest, discovered };
  }

  /** The hero as they fight now: gear, level, and the run's buffs. */
  private snapshot(
    hero: Pick<Character, 'heroClass' | 'level' | 'abilities' | 'passive'> & { items?: Parameters<typeof equippedOf>[0] },
    def: DungeonDef,
    run: DungeonRun,
  ): Snapshot & { attributes: ReturnType<typeof heroStats>['attributes']['total'] } {
    const cls = hero.heroClass as HeroClass;
    const stats = heroStats({
      cls,
      level: hero.level,
      equipped: equippedOf(hero.items),
      abilities: hero.abilities,
      passive: hero.passive,
      temporary: buffTemporary(runBuffs(def, run.buffs)),
      cheatDeathSpent: run.buffs.includes(CHEAT_DEATH_SPENT),
    });
    return { spec: stats.spec, cls, goldBonus: stats.combat.goldBonus, xpBonus: stats.combat.xpBonus, attributes: stats.attributes.total };
  }

  private logOf(run: DungeonRun): SceneLogEntry[] {
    return Array.isArray(run.sceneLog) ? (run.sceneLog as unknown as SceneLogEntry[]) : [];
  }

  /** The current room's gold at full pay, before the hero's bonuses: what event prices and finds are shares of. */
  private roomGold(def: DungeonDef, run: DungeonRun): number {
    const roomId = run.rooms[run.room];
    return roomId ? roomRewards(def, roomId, run.intro, seedFromString(`${run.id}:${run.room}:event`), { cls: 'warrior' }).gold : 0;
  }

  private eventOf(def: DungeonDef, room: DungeonRoom, run: DungeonRun, hero: HeroRow): DungeonEventDto {
    const attributes = this.snapshot(hero, def, run).attributes;
    const log = this.logOf(run);
    const gold = this.roomGold(def, run);
    const found = eventFinds(room, log);
    const fought = run.scene === FOUGHT;
    const moment = fought ? null : eventMoment(room, run.scene);
    return {
      moment: moment?.id ?? null,
      choices: moment
        ? eventChoices(room, moment, log).map((c) => {
            const price = choicePrice(c, gold);
            return { id: c.id, chance: c.check ? checkChance(c.check, attributes, hero.level) : null, price, affordable: hero.gold >= price };
          })
        : [],
      log: log as SceneLogEntryDto[],
      found: { gold: Math.round(found.gold * gold), gearChance: found.gear },
      gold,
    };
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

  private toRun(run: DungeonRun, hero: HeroRow): DungeonRunDto {
    const def = DUNGEON_BY_KEY[run.dungeon];
    const here = def && run.rooms[run.room] ? dungeonRoom(def, run.rooms[run.room]!) : undefined;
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
            const enemies = room.enemies.length ? encounterEnemyNames(dungeonEncounter(def, id, run.intro)) : [];
            return [{ id, kind: room.kind, name: room.name, description: room.description, level: roomLevel(def, id, run.intro), enemies }];
          })
        : [],
      room: run.room,
      defeats: run.defeats,
      foeLevels: run.foeLevels,
      retriesLeft: Math.max(0, DUNGEON_RUN.freeRetries - run.defeats),
      event: def && here?.event && run.status === 'active' ? this.eventOf(def, here, run, hero) : null,
      buffs: def ? runBuffs(def, run.buffs).map((b) => ({ label: b.label, summary: buffSummary(b) })) : [],
      flags: def ? runFlags(def, run.buffs).map((id) => ({ id, label: def.flags![id]!.label })) : [],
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
      run: run ? this.toRun(run, hero) : null,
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
    // Only what this hero's class can be given: drops skip the other classes' gear.
    const collection = dungeonCollection(d).filter((id) => canUse(id, hero.heroClass as HeroClass));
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
      loot: {
        found: collection.filter((id) => hero.dungeonLoot.includes(id)),
        total: collection.length,
        counts: Object.fromEntries(collection.map((id) => [id, hero.dungeonLoot.filter((x) => x === id).length]).filter(([, n]) => (n as number) > 0)),
      },
      legendary: d.loot?.legendary ? { item: d.loot.legendary, chance: legendaryChance(pityRecord(hero.legendaryPity)[d.key] ?? 0) } : null,
    };
  }
}

/** A stored pity record, whatever shape the JSON is in. */
function pityRecord(v: unknown): Record<string, number> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number'));
}

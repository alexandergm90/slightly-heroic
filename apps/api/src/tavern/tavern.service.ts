import { randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { seedFromString, simulateBattle, type CombatantSpec } from '@slightly-heroic/combat';
import {
  adventureEncounter,
  adventureKind,
  adventureRewards,
  hasScene,
  sceneFinds,
  sceneHasWeapon,
  choicePrice,
  findChoice,
  momentChoices,
  rollChoice,
  sceneMoment,
  checkChance,
  type Attributes,
  encounterSetup,
  generateOffers,
  heroStats,
  canAfford,
  changeFatigue,
  FATIGUE,
  fatigueNow,
  nextResetAt,
  rerollCost,
  retreatRewards,
  rollAdventureLoot,
  TAVERN,
  tavernDay,
  TIER_INFO,
  TIERS,
  travelSeconds,
  type AdventureTier,
  type HeroClass,
  type Specialization,
} from '@slightly-heroic/game-data';
import type {
  ActiveAdventureDto,
  AdventureOfferDto,
  AdventureSceneDto,
  SceneLogEntryDto,
  TavernSceneDto,
  TavernDto,
  TavernFightResultDto,
  TavernFightStartDto,
  TavernRetreatDto,
} from '@slightly-heroic/shared';
import { toHeroDto, WORN, type CharacterWithItems } from '../characters/characters.service.js';
import { cleanActions } from '../equipment/battles.service.js';
import { grantRewards } from '../equipment/grant.js';
import { fail, InventoryService } from '../equipment/inventory.service.js';
import { equippedOf } from '../equipment/starter.js';
import type { Adventure, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;
type HeroSpec = Omit<CombatantSpec, 'id' | 'team'>;
/** Same shape as a dungeon battle's snapshot. */
interface Snapshot {
  spec: HeroSpec;
  cls: HeroClass;
  goldBonus: number;
  xpBonus: number;
}

const ENCOUNTER_PREFIX = 'adventure:';
/** Adventure.scene once a negotiation has come to blows. */
const FOUGHT = '!fight';
/** What the scene's odds and prices are worked out from. */
interface SceneContext {
  attributes: Attributes;
  level: number;
  gold: number;
}
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** What the hero's gear and passive add to rewards. */
function bonusesOf(hero: CharacterWithItems) {
  const stats = heroStats({
    cls: hero.heroClass as HeroClass,
    level: hero.level,
    equipped: equippedOf(hero.items),
    abilities: hero.abilities,
    passive: hero.passive,
  });
  return { stats, xpBonus: stats.combat.xpBonus, goldBonus: stats.combat.goldBonus };
}

/**
 * The Tavern (docs/tavern-spec.md). The server owns the clock: fatigue recovers, offers refresh
 * and travel ends by server time. Every change locks the hero's row so a double tap can't start
 * two adventures or eat the same stew twice.
 */
@Injectable()
export class TavernService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  /** Overridden in tests. */
  now(): Date {
    return new Date();
  }

  async view(accountId: string, heroId: string): Promise<TavernDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.refresh(tx, hero.id);
      return this.dto(tx, hero.id);
    });
  }

  async accept(accountId: string, heroId: string, body: unknown): Promise<TavernDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const raw = (body as { offerId?: unknown } | null)?.offerId;
    const offerId = typeof raw === 'string' ? raw : '';
    if (!isUuid(offerId)) throw new BadRequestException(fail(400, 'bad_offer', 'Nobody here asked for that.'));

    return this.prisma.$transaction(async (tx) => {
      const char = await this.refresh(tx, hero.id);
      this.mustBeUnlocked(char.level);
      if (await this.active(tx, hero.id)) throw new ConflictException(fail(409, 'busy', 'You are already on an adventure. One at a time.'));
      const offer = await tx.adventure.findFirst({ where: { id: offerId, characterId: hero.id, status: 'offered' } });
      if (!offer) throw new BadRequestException(fail(400, 'bad_offer', 'Nobody here asked for that.'));

      const tier = offer.tier as AdventureTier;
      const cost = TIER_INFO[tier].fatigue;
      const now = this.now();
      const tired = { value: char.fatigue, at: char.fatigueAt };
      if (!canAfford(fatigueNow(tired, now).value, tier)) {
        throw new ConflictException(fail(409, 'too_tired', 'Your hero is too tired for that one. Rest, eat, or pick a shorter one.'));
      }
      const { xpBonus, goldBonus } = bonusesOf(hero);
      const rewards = adventureRewards(char.level, tier, offer.specialization as Specialization, { xpBonus, goldBonus });
      const seconds = travelSeconds(tier, char.level, char.adventuresCompleted);
      await tx.adventure.update({
        where: { id: offer.id },
        data: {
          status: 'travelling',
          level: char.level,
          xp: rewards.xp,
          gold: rewards.gold,
          gearChance: rewards.gearChance,
          cost,
          departedAt: now,
          arrivesAt: new Date(now.getTime() + seconds * 1000),
        },
      });
      const after = changeFatigue(tired, cost, now);
      await tx.character.update({ where: { id: hero.id }, data: { fatigue: after.value, fatigueAt: after.at } });
      return this.dto(tx, hero.id);
    });
  }

  /** Gunther's stew: takes fatigue off, free once per game day. */
  async meal(accountId: string, heroId: string): Promise<TavernDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      const char = await this.refresh(tx, hero.id);
      this.mustBeUnlocked(char.level);
      const now = this.now();
      const today = tavernDay(now);
      if (char.mealDay === today) throw new ConflictException(fail(409, 'meal_eaten', 'One bowl a day. Gunther insists, for everyone\'s sake.'));
      const after = changeFatigue({ value: char.fatigue, at: char.fatigueAt }, -FATIGUE.mealRecovery, now);
      await tx.character.update({ where: { id: hero.id }, data: { fatigue: after.value, fatigueAt: after.at, mealDay: today } });
      return this.dto(tx, hero.id);
    });
  }

  async reroll(accountId: string, heroId: string): Promise<TavernDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      const char = await this.refresh(tx, hero.id);
      this.mustBeUnlocked(char.level);
      const today = tavernDay(this.now());
      if (char.freeRerollDay !== today) {
        await tx.character.update({ where: { id: hero.id }, data: { freeRerollDay: today } });
      } else {
        const cost = rerollCost(char.level);
        const paid = await tx.character.updateMany({ where: { id: hero.id, gold: { gte: cost } }, data: { gold: { decrement: cost } } });
        if (paid.count === 0) throw new ConflictException(fail(409, 'not_enough_gold', `A reroll costs ${cost} gold. You are short.`));
      }
      await this.replaceOffers(tx, hero.id);
      return this.dto(tx, hero.id);
    });
  }

  async fight(accountId: string, heroId: string): Promise<TavernFightStartDto<HeroSpec>> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      await this.refresh(tx, hero.id);
      const adventure = await this.arrived(tx, hero.id);
      if (hasScene(adventureKind(adventure.templateId)) && adventure.scene !== FOUGHT) {
        throw new ConflictException(fail(409, 'talk_first', 'There is nothing to fight yet. Decide what to do first.'));
      }
      // An unfinished fight (left, restarted, or knocked out by starting a dungeon fight) is resumed
      // as it was: same seed, same hero. Only a real defeat earns a fresh fight, so walking away
      // can't be used as a free reroll.
      if (adventure.battleId) {
        const open = await tx.battle.findFirst({
          where: { id: adventure.battleId, characterId: hero.id, status: { in: ['started', 'abandoned'] } },
        });
        if (open) {
          await tx.battle.updateMany({ where: { characterId: hero.id, status: 'started', id: { not: open.id } }, data: { status: 'abandoned', finishedAt: new Date() } });
          await tx.battle.update({ where: { id: open.id }, data: { status: 'started', finishedAt: null } });
          const snap = open.heroSpec as unknown as Snapshot;
          return { battleId: open.id, encounter: open.encounter, seed: open.seed, hero: snap.spec, adventure: this.toActive(adventure) };
        }
      }
      // A retry takes the hero as they are now: gear and abilities may have changed.
      const { stats } = bonusesOf(hero);
      const snapshot: Snapshot = { spec: stats.spec, cls: hero.heroClass as HeroClass, goldBonus: stats.combat.goldBonus, xpBonus: stats.combat.xpBonus };
      const seed = randomInt(1, 2 ** 31 - 1);
      await tx.battle.updateMany({ where: { characterId: hero.id, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
      const encounter = ENCOUNTER_PREFIX + adventure.templateId;
      const battle = await tx.battle.create({
        data: { characterId: hero.id, encounter, seed, heroSpec: snapshot as unknown as Prisma.InputJsonValue },
      });
      await tx.adventure.update({ where: { id: adventure.id }, data: { battleId: battle.id } });
      return { battleId: battle.id, encounter, seed, hero: stats.spec, adventure: this.toActive({ ...adventure, battleId: battle.id }) };
    });
  }

  async finish(accountId: string, heroId: string, battleId: string, body: unknown): Promise<TavernFightResultDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const battle = isUuid(battleId)
      ? await this.prisma.battle.findFirst({ where: { id: battleId, characterId: hero.id, encounter: { startsWith: ENCOUNTER_PREFIX } } })
      : null;
    if (!battle) throw new NotFoundException(fail(404, 'not_found', 'No such battle.'));
    if (battle.status !== 'started') return this.stored(battle.result);

    const input = (body ?? {}) as { actions?: unknown; autoAbilities?: unknown };
    const actions = cleanActions(input.actions ?? []);
    if (!actions) throw new BadRequestException(fail(400, 'bad_actions', 'That battle log is unreadable.'));
    const adventure = await this.prisma.adventure.findFirst({ where: { battleId: battle.id, characterId: hero.id, status: 'travelling' } });
    if (!adventure) throw new ConflictException(fail(409, 'no_adventure', 'That adventure is already over.'));

    const snap = battle.heroSpec as unknown as Snapshot;
    const encounter = adventureEncounter(
      { templateId: adventure.templateId, tier: adventure.tier as AdventureTier, specialization: adventure.specialization as Specialization },
      adventure.level!,
      adventure.foeLevels,
    );
    const replay = simulateBattle(encounterSetup(encounter, snap.spec, battle.seed, { autoAbilities: input.autoAbilities !== false, actions }));
    const won = replay.outcome === 'victory';

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.battle.updateMany({
        where: { id: battle.id, status: 'started' },
        data: { status: won ? 'won' : 'lost', finishedAt: new Date() },
      });
      if (claimed.count === 0) {
        const again = await tx.battle.findUniqueOrThrow({ where: { id: battle.id } });
        return this.stored(again.result);
      }
      await this.lock(tx, hero.id);
      const levelBefore = (await tx.character.findUniqueOrThrow({ where: { id: hero.id } })).level;

      let status: TavernFightResultDto['status'];
      let rewards: TavernFightResultDto['rewards'] = null;
      if (won) {
        // An exploration's finds along the way are paid with the victory.
        const found = this.foundOf(adventure);
        const gold = (adventure.gold ?? 0) + found.gold;
        const items = rollAdventureLoot(seedFromString(battle.id), { level: adventure.level!, cls: snap.cls }, Math.min(1, (adventure.gearChance ?? 0) + found.gearChance));
        const granted = await grantRewards(tx, hero.id, { xp: adventure.xp ?? 0, gold, items }, battle.id, this.now());
        rewards = { xp: adventure.xp ?? 0, gold, items: granted };
        await this.close(tx, adventure, 'won');
        status = 'won';
      } else if (adventure.defeats + 1 <= TAVERN.freeRetries) {
        await tx.adventure.update({ where: { id: adventure.id }, data: { defeats: { increment: 1 } } });
        status = 'retry';
      } else {
        const keep = retreatRewards({ xp: adventure.xp ?? 0, gold: adventure.gold ?? 0 });
        await grantRewards(tx, hero.id, { ...keep, items: [] }, battle.id, this.now());
        rewards = { ...keep, items: [] };
        await this.close(tx, adventure, 'retreated', { defeats: { increment: 1 } });
        status = 'retreated';
      }

      const tavern = await this.dto(tx, hero.id);
      const result: TavernFightResultDto = {
        battleId: battle.id,
        outcome: replay.outcome,
        status,
        rewards,
        levelBefore,
        levelAfter: tavern.hero.level,
        tavern,
      };
      await tx.battle.update({ where: { id: battle.id }, data: { result: result as unknown as Prisma.InputJsonValue } });
      return result;
    });
  }

  /**
   * A negotiation: make a choice at the current moment. The server rolls any check (the odds were
   * shown with the choice), takes any price, and moves on: to the next moment, to a fight (with
   * the scene's enemy level shift), or to a peaceful ending that pays out like a won fight.
   */
  async scene(accountId: string, heroId: string, body: unknown): Promise<TavernSceneDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const raw = (body as { choice?: unknown } | null)?.choice;
    const choiceId = typeof raw === 'string' ? raw : '';

    return this.prisma.$transaction(async (tx) => {
      const char = await this.refresh(tx, hero.id);
      const adventure = await this.arrived(tx, hero.id);
      if (!hasScene(adventureKind(adventure.templateId)) || adventure.scene === FOUGHT) {
        throw new ConflictException(fail(409, 'bad_choice', 'It has come to a fight. No more choices.'));
      }
      const moment = sceneMoment(adventure.templateId, adventure.scene);
      const choice = moment && findChoice(moment, choiceId, sceneHasWeapon(adventure.templateId), this.logOf(adventure));
      if (!moment || !choice) throw new BadRequestException(fail(400, 'bad_choice', 'That is not one of the options.'));

      const price = choicePrice(choice, adventure.gold ?? 0);
      if (price > 0) {
        const paid = await tx.character.updateMany({ where: { id: hero.id, gold: { gte: price } }, data: { gold: { decrement: price } } });
        if (paid.count === 0) throw new ConflictException(fail(409, 'not_enough_gold', `That costs ${price} gold. You are short.`));
      }
      const { stats } = bonusesOf(hero);
      const roll = rollChoice(adventure.id, moment, choice, stats.attributes.total, char.level);
      const entry: SceneLogEntryDto = { moment: moment.id, choice: choice.id, success: roll.success };
      const sceneLog = [...this.logOf(adventure), entry] as unknown as Prisma.InputJsonValue;
      const { next, end } = roll.result;

      if (next) {
        await tx.adventure.update({ where: { id: adventure.id }, data: { scene: next, sceneLog } });
        return { entry, end: 'next', result: null, tavern: await this.dto(tx, hero.id) };
      }
      if (!end || end.kind === 'fight') {
        await tx.adventure.update({ where: { id: adventure.id }, data: { scene: FOUGHT, sceneLog, foeLevels: end?.foeLevels ?? 0 } });
        return { entry, end: 'fight', result: null, tavern: await this.dto(tx, hero.id) };
      }

      // Settled. The pay share applies to XP, gold and the gear chance alike; finds come on top.
      const found = this.foundOf({ ...adventure, sceneLog: sceneLog as unknown as Adventure['sceneLog'] });
      const xp = Math.max(1, Math.round((adventure.xp ?? 0) * end.pay));
      const gold = Math.max(1, Math.round((adventure.gold ?? 0) * end.pay)) + found.gold;
      const gearChance = Math.min(1, (adventure.gearChance ?? 0) * end.pay + found.gearChance);
      const items = rollAdventureLoot(seedFromString(`${adventure.id}:scene`), { level: adventure.level!, cls: hero.heroClass as HeroClass }, gearChance);
      const granted = await grantRewards(tx, hero.id, { xp, gold, items }, `scene:${adventure.id}`, this.now());
      await tx.adventure.update({ where: { id: adventure.id }, data: { sceneLog } });
      await this.close(tx, adventure, 'won');
      const tavern = await this.dto(tx, hero.id);
      const result: TavernFightResultDto = {
        battleId: null,
        outcome: 'victory',
        status: 'won',
        rewards: { xp, gold, items: granted },
        levelBefore: char.level,
        levelAfter: tavern.hero.level,
        tavern,
        ending: entry,
      };
      return { entry, end: 'peace', result, tavern };
    });
  }

  async retreat(accountId: string, heroId: string): Promise<TavernRetreatDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    return this.prisma.$transaction(async (tx) => {
      const char = await this.refresh(tx, hero.id);
      const adventure = await this.arrived(tx, hero.id);
      if (adventure.battleId) {
        await tx.battle.updateMany({ where: { id: adventure.battleId, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
      }
      const keep = retreatRewards({ xp: adventure.xp ?? 0, gold: adventure.gold ?? 0 });
      await grantRewards(tx, hero.id, { ...keep, items: [] }, ENCOUNTER_PREFIX + adventure.id, this.now());
      await this.close(tx, adventure, 'retreated');
      const tavern = await this.dto(tx, hero.id);
      return { rewards: { ...keep, items: [] }, levelBefore: char.level, levelAfter: tavern.hero.level, tavern };
    });
  }

  // ─── Internals ─────────────────────────────────────────────────────────────

  /** Serialize every Tavern change for this hero. */
  private async lock(tx: Tx, heroId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${heroId}::uuid FOR UPDATE`;
  }

  /** Lock the hero, then refresh the offers if a new game day has started. */
  private async refresh(tx: Tx, heroId: string) {
    await this.lock(tx, heroId);
    const char = await tx.character.findUniqueOrThrow({ where: { id: heroId } });
    if (char.level < TAVERN.unlockLevel) return char;
    const now = this.now();
    const offers = await tx.adventure.findMany({ where: { characterId: heroId, status: 'offered' }, select: { offerDay: true } });
    const today = tavernDay(now);
    if (offers.length === 0 || offers.some((o) => o.offerDay !== today)) await this.replaceOffers(tx, heroId);
    return char;
  }

  /** Throw away the current offers and draw three new ones. */
  private async replaceOffers(tx: Tx, heroId: string): Promise<void> {
    const char = await tx.character.findUniqueOrThrow({ where: { id: heroId } });
    await tx.adventure.updateMany({ where: { characterId: heroId, status: 'offered' }, data: { status: 'discarded' } });
    const recent = await tx.adventure.findMany({
      where: { characterId: heroId, status: { in: ['won', 'retreated'] } },
      orderBy: { finishedAt: 'desc' },
      take: TAVERN.noRepeatWindow,
      select: { templateId: true },
    });
    const offerDay = tavernDay(this.now());
    const offers = generateOffers(randomInt(1, 2 ** 31 - 1), char.level, recent.map((r) => r.templateId));
    await tx.adventure.createMany({ data: offers.map((o) => ({ characterId: heroId, ...o, offerDay })) });
  }

  /** Finish an adventure: count it and put three new people in the Tavern. */
  private async close(tx: Tx, adventure: Adventure, status: 'won' | 'retreated', extra: Prisma.AdventureUpdateInput = {}): Promise<void> {
    await tx.adventure.update({ where: { id: adventure.id }, data: { status, finishedAt: new Date(), ...extra } });
    await tx.character.update({ where: { id: adventure.characterId }, data: { adventuresCompleted: { increment: 1 } } });
    await this.replaceOffers(tx, adventure.characterId);
  }

  private active(tx: Tx, heroId: string) {
    return tx.adventure.findFirst({ where: { characterId: heroId, status: 'travelling' } });
  }

  /** The adventure whose walk is over, or a 409 saying why there isn't one. */
  private async arrived(tx: Tx, heroId: string): Promise<Adventure> {
    const adventure = await this.active(tx, heroId);
    if (!adventure) throw new ConflictException(fail(409, 'no_adventure', 'You are not on an adventure.'));
    if (adventure.arrivesAt && adventure.arrivesAt > this.now()) {
      throw new ConflictException(fail(409, 'still_travelling', 'You are still on the way. Heroes cannot be rushed.'));
    }
    return adventure;
  }

  private mustBeUnlocked(level: number): void {
    if (level < TAVERN.unlockLevel) throw new ForbiddenException(fail(403, 'locked', `The Tavern opens at level ${TAVERN.unlockLevel}.`));
  }

  private async dto(tx: Tx, heroId: string): Promise<TavernDto> {
    const now = this.now();
    const hero = await tx.character.findUniqueOrThrow({ where: { id: heroId }, include: WORN });
    const unlocked = hero.level >= TAVERN.unlockLevel;
    const rows = unlocked ? await tx.adventure.findMany({ where: { characterId: heroId, status: { in: ['offered', 'travelling'] } } }) : [];
    const { stats, xpBonus, goldBonus } = bonusesOf(hero);
    const order = (t: string) => TIERS.indexOf(t as AdventureTier);
    const offers: AdventureOfferDto[] = rows
      .filter((r) => r.status === 'offered')
      .sort((a, b) => order(a.tier) - order(b.tier))
      .map((r) => {
        const tier = r.tier as AdventureTier;
        return {
          id: r.id,
          templateId: r.templateId,
          tier,
          specialization: r.specialization as Specialization,
          kind: adventureKind(r.templateId),
          fatigue: TIER_INFO[tier].fatigue,
          travelSeconds: travelSeconds(tier, hero.level, hero.adventuresCompleted),
          rewards: adventureRewards(hero.level, tier, r.specialization as Specialization, { xpBonus, goldBonus }),
        };
      });
    const active = rows.find((r) => r.status === 'travelling');
    return {
      unlocked,
      unlockLevel: TAVERN.unlockLevel,
      fatigue: {
        ...(({ value, at }) => ({ value, at: at.toISOString() }))(fatigueNow({ value: hero.fatigue, at: hero.fatigueAt }, now)),
        max: FATIGUE.max,
        mealAvailable: hero.mealDay !== tavernDay(now),
        resetsAt: nextResetAt(now).toISOString(),
      },
      reroll: { free: hero.freeRerollDay !== tavernDay(now), cost: rerollCost(hero.level) },
      adventuresCompleted: hero.adventuresCompleted,
      offers,
      active: active ? this.toActive(active, { attributes: stats.attributes.total, level: hero.level, gold: hero.gold }) : null,
      hero: toHeroDto(hero),
      serverTime: now.toISOString(),
    };
  }

  private logOf(a: Pick<Adventure, 'sceneLog'>): SceneLogEntryDto[] {
    return Array.isArray(a.sceneLog) ? (a.sceneLog as unknown as SceneLogEntryDto[]) : [];
  }

  /** What an exploration has found so far, in gold and gear chance (paid only if it ends well). */
  private foundOf(a: Pick<Adventure, 'templateId' | 'sceneLog' | 'gold' | 'gearChance'>): { gold: number; gearChance: number } {
    const f = sceneFinds(a.templateId, this.logOf(a));
    return { gold: f.gold ? Math.max(1, Math.round((a.gold ?? 0) * f.gold)) : 0, gearChance: f.gear };
  }

  /** A negotiation's state; the current moment's choices need the hero (odds and prices). */
  private sceneOf(a: Adventure, hero?: SceneContext): AdventureSceneDto | null {
    if (!hasScene(adventureKind(a.templateId))) return null;
    const log = this.logOf(a);
    const found = this.foundOf(a);
    if (a.scene === FOUGHT) return { moment: null, choices: [], log, found };
    const moment = sceneMoment(a.templateId, a.scene);
    if (!moment) return { moment: null, choices: [], log, found };
    const choices = momentChoices(moment, sceneHasWeapon(a.templateId), log).map((c) => {
      const price = choicePrice(c, a.gold ?? 0);
      return {
        id: c.id,
        chance: c.check && hero ? checkChance(c.check, hero.attributes, hero.level) : null,
        price,
        affordable: !hero || hero.gold >= price,
      };
    });
    return { moment: moment.id, choices, log, found };
  }

  private toActive(a: Adventure, hero?: SceneContext): ActiveAdventureDto {
    return {
      id: a.id,
      templateId: a.templateId,
      tier: a.tier as AdventureTier,
      specialization: a.specialization as Specialization,
      level: a.level ?? 1,
      departedAt: (a.departedAt ?? a.createdAt).toISOString(),
      arrivesAt: (a.arrivesAt ?? a.createdAt).toISOString(),
      arrived: !!a.arrivesAt && a.arrivesAt <= this.now(),
      defeats: a.defeats,
      retriesLeft: Math.max(0, TAVERN.freeRetries - a.defeats),
      rewards: { xp: a.xp ?? 0, gold: a.gold ?? 0, gearChance: a.gearChance ?? 0 },
      kind: adventureKind(a.templateId),
      foeLevels: a.foeLevels,
      scene: this.sceneOf(a, hero),
    };
  }

  private stored(result: unknown): TavernFightResultDto {
    if (!result) throw new ConflictException(fail(409, 'not_found', 'That battle is already over.'));
    return result as TavernFightResultDto;
  }
}

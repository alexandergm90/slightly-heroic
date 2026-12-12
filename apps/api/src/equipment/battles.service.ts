import { randomInt, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { seedFromString, simulateBattle, type CombatantSpec, type PlayerAction } from '@slightly-heroic/combat';
import {
  addXp,
  DUNGEONS,
  ENCOUNTER_BY_KEY,
  encounterSetup,
  heroStats,
  LOOT_TABLES,
  rollRewards,
  type HeroClass,
} from '@slightly-heroic/game-data';
import type { BattleResultDto, BattleStartDto } from '@slightly-heroic/shared';
import { toHeroDto, WORN } from '../characters/characters.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { fail, InventoryService } from './inventory.service.js';
import { equippedOf, toOwnedItemDto } from './starter.js';

type HeroSpec = Omit<CombatantSpec, 'id' | 'team'>;
/** What a battle row snapshots at the start: the fighting stats plus reward bonuses. */
interface Snapshot {
  spec: HeroSpec;
  cls: HeroClass;
  goldBonus: number;
  xpBonus: number;
}

const MAX_ACTIONS = 3000;
const MAX_BATTLE_MS = 5 * 60_000;

/** Keep only well-formed actions, in time order. Anything odd is dropped, not trusted. */
export function cleanActions(raw: unknown): PlayerAction[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ACTIONS) return null;
  const out: PlayerAction[] = [];
  for (const a of raw as Record<string, unknown>[]) {
    const at = Number(a?.at);
    if (!Number.isFinite(at) || at < 0 || at > MAX_BATTLE_MS) return null;
    if (a.type === 'USE_ABILITY' && typeof a.abilityId === 'string') out.push({ at, type: 'USE_ABILITY', abilityId: a.abilityId.slice(0, 40) });
    else if (a.type === 'SET_TARGET' && typeof a.targetId === 'string') out.push({ at, type: 'SET_TARGET', targetId: a.targetId.slice(0, 40) });
    else if (a.type === 'SET_AUTO' && typeof a.enabled === 'boolean') out.push({ at, type: 'SET_AUTO', enabled: a.enabled });
    else return null;
  }
  return out.sort((x, y) => x.at - y.at);
}

/**
 * Server-checked fights. Start: the server picks the seed and freezes the hero's stats.
 * Finish: the client sends what the player pressed; the server replays the same battle and only
 * a replayed victory pays out, exactly once.
 */
@Injectable()
export class BattlesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  async start(accountId: string, heroId: string, body: unknown): Promise<BattleStartDto<HeroSpec>> {
    const hero = await this.inventory.hero(accountId, heroId);
    const key = String((body as { encounter?: unknown } | null)?.encounter ?? '');
    const encounter = ENCOUNTER_BY_KEY[key];
    if (!encounter) throw new BadRequestException(fail(400, 'bad_encounter', 'No such place.'));
    const dungeon = DUNGEONS.find((d) => d.key === encounter.dungeon);
    if (dungeon && hero.level < dungeon.unlockLevel) {
      throw new ForbiddenException(fail(403, 'locked', `Come back at level ${dungeon.unlockLevel}.`));
    }

    const cls = hero.heroClass as HeroClass;
    const stats = heroStats({ cls, level: hero.level, equipped: equippedOf(hero.items), abilities: hero.abilities, passive: hero.passive });
    const snapshot: Snapshot = { spec: stats.spec, cls, goldBonus: stats.combat.goldBonus, xpBonus: stats.combat.xpBonus };
    const seed = randomInt(1, 2 ** 31 - 1);
    // Walking away from a fight forfeits it.
    await this.prisma.battle.updateMany({ where: { characterId: hero.id, status: 'started' }, data: { status: 'abandoned', finishedAt: new Date() } });
    const battle = await this.prisma.battle.create({
      data: { characterId: hero.id, encounter: key, seed, heroSpec: snapshot as unknown as Prisma.InputJsonValue },
    });
    return { battleId: battle.id, encounter: key, seed, hero: stats.spec };
  }

  async finish(accountId: string, heroId: string, battleId: string, body: unknown): Promise<BattleResultDto> {
    const hero = await this.inventory.hero(accountId, heroId);
    const battle = /^[0-9a-f-]{36}$/i.test(battleId) ? await this.prisma.battle.findFirst({ where: { id: battleId, characterId: hero.id } }) : null;
    if (!battle) throw new NotFoundException(fail(404, 'not_found', 'No such battle.'));
    if (battle.status !== 'started') return this.stored(battle.result);

    const input = (body ?? {}) as { actions?: unknown; autoAbilities?: unknown };
    const actions = cleanActions(input.actions ?? []);
    if (!actions) throw new BadRequestException(fail(400, 'bad_actions', 'That battle log is unreadable.'));
    const encounter = ENCOUNTER_BY_KEY[battle.encounter];
    if (!encounter) throw new BadRequestException(fail(400, 'bad_encounter', 'No such place.'));
    const snap = battle.heroSpec as unknown as Snapshot;

    const replay = simulateBattle(
      encounterSetup(encounter, snap.spec, battle.seed, { autoAbilities: input.autoAbilities !== false, actions }),
    );
    const won = replay.outcome === 'victory';
    const rewards = won ? rollRewards(LOOT_TABLES[encounter.loot]!, seedFromString(battle.id), snap) : null;

    return this.prisma.$transaction(async (tx) => {
      // Claim the battle: only one finish request can move it out of "started".
      const claimed = await tx.battle.updateMany({
        where: { id: battle.id, status: 'started' },
        data: { status: won ? 'won' : 'lost', finishedAt: new Date() },
      });
      if (claimed.count === 0) {
        const again = await tx.battle.findUniqueOrThrow({ where: { id: battle.id } });
        return this.stored(again.result);
      }

      const levelBefore = hero.level;
      let created: Awaited<ReturnType<typeof tx.itemInstance.findMany>> = [];
      if (rewards) {
        const fresh = await tx.character.findUniqueOrThrow({ where: { id: hero.id } });
        const next = addXp(fresh.level, fresh.xp, rewards.xp);
        await tx.character.update({
          where: { id: hero.id },
          data: { level: next.level, xp: next.xp, gold: { increment: rewards.gold } },
        });
        const rows = rewards.items.map((itemId) => ({ id: randomUUID(), characterId: hero.id, itemId, source: battle.id, isNew: true }));
        if (rows.length) await tx.itemInstance.createMany({ data: rows });
        created = rows.length ? await tx.itemInstance.findMany({ where: { id: { in: rows.map((r) => r.id) } } }) : [];
      }
      const after = await tx.character.findUniqueOrThrow({ where: { id: hero.id }, include: WORN });
      const result: BattleResultDto = {
        battleId: battle.id,
        encounter: battle.encounter,
        outcome: replay.outcome,
        rewards: rewards ? { xp: rewards.xp, gold: rewards.gold, items: created.map(toOwnedItemDto) } : null,
        levelBefore,
        levelAfter: after.level,
        hero: toHeroDto(after),
      };
      await tx.battle.update({ where: { id: battle.id }, data: { result: result as unknown as Prisma.InputJsonValue } });
      return result;
    });
  }

  private stored(result: unknown): BattleResultDto {
    if (!result) throw new ConflictException(fail(409, 'not_found', 'That battle is already over.'));
    return result as BattleResultDto;
  }
}

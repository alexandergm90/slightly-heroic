import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { equipProblem, ITEMS, loadoutProblem, passiveProblem, type HeroClass, type LoadoutProblem, type PassiveProblem } from '@slightly-heroic/game-data';
import type { HeroErrorBody, InventoryDto } from '@slightly-heroic/shared';
import { grantStarterKits, toHeroDto, WORN, type CharacterWithItems } from '../characters/characters.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isSlot, toOwnedItemDto } from './starter.js';

export const fail = (statusCode: number, code: HeroErrorBody['code'], message: string): HeroErrorBody => ({ statusCode, code, message });

const PROBLEM_TEXT = {
  unknown_item: 'Nobody knows what that is.',
  wrong_slot: "That doesn't go there.",
  class: 'Your class can’t use that.',
  level: 'You need a higher level for that.',
} as const;

const LOADOUT_TEXT: Record<LoadoutProblem, string> = {
  not_a_list: 'That is not a list of abilities.',
  empty: 'Take at least one ability. Punching only is brave, but no.',
  too_many: 'Three abilities. You only have so many hands.',
  duplicate: 'Same ability twice? Nice try.',
  unknown_ability: 'Your class doesn’t know that one.',
  locked: 'You need a higher level for that.',
};

const PASSIVE_TEXT: Record<PassiveProblem, string> = {
  not_a_passive: 'That is not a passive.',
  unknown_passive: 'Your class doesn’t know that one.',
  locked: 'You need a higher level for that.',
};

/** The bag and what's worn. Every rule is checked here, the client only mirrors it. */
@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** A hero of this account that hasn't been deleted, wearing its items. */
  async hero(accountId: string, heroId: string): Promise<CharacterWithItems> {
    const row = /^[0-9a-f-]{36}$/i.test(heroId)
      ? await this.prisma.character.findFirst({ where: { id: heroId, accountId, deletedAt: null }, include: WORN })
      : null;
    if (!row) throw new NotFoundException(fail(404, 'not_found', 'No such hero on this account.'));
    await grantStarterKits(this.prisma, [row]);
    return row;
  }

  async inventory(accountId: string, heroId: string): Promise<InventoryDto> {
    return this.snapshot((await this.hero(accountId, heroId)).id);
  }

  async equip(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const instanceId = String((body as { itemId?: unknown } | null)?.itemId ?? '');
    const item = await this.owned(hero.id, instanceId);
    const def = ITEMS[item.itemId];
    const problem = equipProblem(item.itemId, def?.slot ?? 'head', { level: hero.level, cls: hero.heroClass as HeroClass });
    if (problem || !def) {
      const code = problem ?? 'unknown_item';
      if (code === 'level' || code === 'class') throw new ForbiddenException(fail(403, code, PROBLEM_TEXT[code]));
      throw new BadRequestException(fail(400, code, PROBLEM_TEXT[code]));
    }
    if (item.equippedSlot !== def.slot) {
      await this.prisma.$transaction([
        this.prisma.itemInstance.updateMany({ where: { characterId: hero.id, equippedSlot: def.slot }, data: { equippedSlot: null } }),
        this.prisma.itemInstance.update({ where: { id: item.id }, data: { equippedSlot: def.slot, isNew: false } }),
      ]);
    }
    return this.snapshot(hero.id);
  }

  async unequip(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const slot = (body as { slot?: unknown } | null)?.slot;
    if (!isSlot(slot)) throw new BadRequestException(fail(400, 'wrong_slot', 'No such slot.'));
    await this.prisma.itemInstance.updateMany({ where: { characterId: hero.id, equippedSlot: slot }, data: { equippedSlot: null } });
    return this.snapshot(hero.id);
  }

  /** Pick the abilities taken into fights (1–3 unlocked ones of the hero's class). */
  async setAbilities(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const ids = (body as { abilities?: unknown } | null)?.abilities;
    const problem = loadoutProblem(hero.heroClass as HeroClass, hero.level, ids);
    if (problem) {
      if (problem === 'locked') throw new ForbiddenException(fail(403, 'locked', LOADOUT_TEXT.locked));
      throw new BadRequestException(fail(400, 'bad_loadout', LOADOUT_TEXT[problem]));
    }
    await this.prisma.character.update({ where: { id: hero.id }, data: { abilities: ids as string[] } });
    return this.snapshot(hero.id);
  }

  /** Pick the passive (one unlocked passive of the hero's class). */
  async setPassive(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const id = (body as { passive?: unknown } | null)?.passive;
    const problem = passiveProblem(hero.heroClass as HeroClass, hero.level, id);
    if (problem) {
      if (problem === 'locked') throw new ForbiddenException(fail(403, 'locked', PASSIVE_TEXT.locked));
      throw new BadRequestException(fail(400, 'bad_passive', PASSIVE_TEXT[problem]));
    }
    await this.prisma.character.update({ where: { id: hero.id }, data: { passive: id as string } });
    return this.snapshot(hero.id);
  }

  /** Sell from the bag. Worn items must be taken off first, so nothing you're wearing vanishes by accident. */
  async sell(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const item = await this.owned(hero.id, String((body as { itemId?: unknown } | null)?.itemId ?? ''));
    if (item.equippedSlot) throw new ConflictException(fail(409, 'equipped', 'Take it off before selling it.'));
    const price = ITEMS[item.itemId]?.sellValue ?? 1;
    await this.prisma.$transaction(async (tx) => {
      // Only the request that actually removes the row gets paid (double taps sell once).
      const { count } = await tx.itemInstance.deleteMany({ where: { id: item.id, characterId: hero.id, equippedSlot: null } });
      if (count === 1) await tx.character.update({ where: { id: hero.id }, data: { gold: { increment: price } } });
    });
    return this.snapshot(hero.id);
  }

  /** Clears "new" markers: the listed items, or all of them. */
  async seen(accountId: string, heroId: string, body: unknown): Promise<InventoryDto> {
    const hero = await this.hero(accountId, heroId);
    const ids = (body as { itemIds?: unknown } | null)?.itemIds;
    const list = Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string').slice(0, 200) : null;
    await this.prisma.itemInstance.updateMany({
      where: { characterId: hero.id, isNew: true, ...(list ? { id: { in: list } } : {}) },
      data: { isNew: false },
    });
    return this.snapshot(hero.id);
  }

  async snapshot(heroId: string): Promise<InventoryDto> {
    const row = await this.prisma.character.findUniqueOrThrow({ where: { id: heroId }, include: WORN });
    const items = await this.prisma.itemInstance.findMany({ where: { characterId: heroId }, orderBy: { acquiredAt: 'desc' } });
    return { hero: toHeroDto(row), items: items.map(toOwnedItemDto) };
  }

  private async owned(heroId: string, instanceId: string) {
    const item = /^[0-9a-f-]{36}$/i.test(instanceId)
      ? await this.prisma.itemInstance.findFirst({ where: { id: instanceId, characterId: heroId } })
      : null;
    if (!item) throw new NotFoundException(fail(404, 'not_owned', "That isn't in your bag."));
    return item;
  }
}

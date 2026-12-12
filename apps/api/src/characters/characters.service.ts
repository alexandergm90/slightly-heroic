import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  cleanName,
  HERO_RECOVERY_DAYS,
  nameKey,
  nameProblem,
  nameVariations,
  STARTER_TITLE,
  type DepartedHeroDto,
  type HeroDto,
  type HeroErrorBody,
  type HeroLookDto,
  type NameCheckResponse,
} from '@slightly-heroic/shared';
import { activeLoadout, activePassive, type HeroClass } from '@slightly-heroic/game-data';
import { equippedOf, starterItems, xpToNext } from '../equipment/starter.js';
import { Prisma, type Character, type ItemInstance } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseLook } from './look.js';

const fail = (statusCode: number, code: HeroErrorBody['code'], message: string, suggestion?: string): HeroErrorBody => ({
  statusCode,
  code,
  message,
  ...(suggestion ? { suggestion } : {}),
});

/** A hero row, optionally with its worn items loaded (`include: WORN`). */
export type CharacterWithItems = Character & { items?: ItemInstance[] };
/** Prisma include for the items a hero is wearing. */
export const WORN = { items: { where: { equippedSlot: { not: null } } } } as const;

export function toHeroDto(c: CharacterWithItems): HeroDto {
  return {
    id: c.id,
    name: c.name,
    title: c.title,
    level: c.level,
    xp: c.xp,
    xpForNextLevel: xpToNext(c.level),
    gold: c.gold,
    look: c.look as unknown as HeroLookDto,
    equipped: equippedOf(c.items),
    abilities: activeLoadout(c.heroClass as HeroClass, c.level, c.abilities),
    passive: activePassive(c.heroClass as HeroClass, c.level, c.passive),
    createdAt: c.createdAt.toISOString(),
    lastPlayedAt: c.lastPlayedAt?.toISOString() ?? null,
  };
}

const RECOVERY_MS = HERO_RECOVERY_DAYS * 24 * 60 * 60_000;

/**
 * Heroes made before equipment existed get their class starter kit the first time they're loaded.
 * The flag (not "has no items") decides, so a hero who sold everything isn't handed a new kit.
 */
export async function grantStarterKits(prisma: PrismaService, rows: CharacterWithItems[]): Promise<void> {
  for (const row of rows) {
    if (row.starterGranted) continue;
    const claimed = await prisma.character.updateMany({ where: { id: row.id, starterGranted: false }, data: { starterGranted: true } });
    row.starterGranted = true;
    if (claimed.count === 0) continue;
    const data = starterItems(row.id, row.heroClass);
    await prisma.itemInstance.createMany({ data });
    row.items = await prisma.itemInstance.findMany({ where: { characterId: row.id, equippedSlot: { not: null } } });
  }
}

function toDepartedDto(c: Character): DepartedHeroDto {
  return { ...toHeroDto(c), deletedAt: c.deletedAt!.toISOString(), purgeAt: new Date(c.deletedAt!.getTime() + RECOVERY_MS).toISOString() };
}

/** Heroes registered at the Guild: names are unique across everyone, ignoring case, accents and punctuation. */
@Injectable()
export class CharactersService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(CharactersService.name);
  private purgeTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    void this.purge();
    this.purgeTimer = setInterval(() => void this.purge(), 60 * 60_000);
    this.purgeTimer.unref?.();
  }

  onModuleDestroy() {
    clearInterval(this.purgeTimer);
  }

  /** Active heroes, last played first (then oldest first). */
  async list(accountId: string): Promise<HeroDto[]> {
    const rows: CharacterWithItems[] = await this.prisma.character.findMany({
      where: { accountId, deletedAt: null },
      orderBy: [{ lastPlayedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'asc' }],
      include: WORN,
    });
    await grantStarterKits(this.prisma, rows);
    return rows.map(toHeroDto);
  }

  /** Deleted heroes still inside their recovery window. */
  async departed(accountId: string): Promise<DepartedHeroDto[]> {
    const rows = await this.prisma.character.findMany({
      where: { accountId, deletedAt: { gt: new Date(Date.now() - RECOVERY_MS) } },
      orderBy: { deletedAt: 'desc' },
    });
    return rows.map(toDepartedDto);
  }

  /** Marks the hero as the one "Continue" resumes. */
  async play(accountId: string, id: string): Promise<HeroDto> {
    const hero = await this.owned(accountId, id);
    if (hero.deletedAt) throw new NotFoundException(fail(404, 'not_found', 'That hero has left the Guild.'));
    const [row] = await this.prisma.$transaction([
      this.prisma.character.update({ where: { id }, data: { lastPlayedAt: new Date() }, include: WORN }),
      this.prisma.account.update({ where: { id: accountId }, data: { lastCharacterId: id } }),
    ]);
    return toHeroDto(row);
  }

  /** Soft delete: the player must type the hero's name. Restorable for HERO_RECOVERY_DAYS. */
  async remove(accountId: string, id: string, body: unknown): Promise<DepartedHeroDto> {
    const hero = await this.owned(accountId, id);
    if (hero.deletedAt) return toDepartedDto(hero);
    const typed = cleanName(String((body as { confirmName?: unknown } | null)?.confirmName ?? ''));
    if (nameKey(typed) !== hero.nameKey) throw new BadRequestException(fail(400, 'wrong_name', `Type ${hero.name} to confirm.`));
    const row = await this.prisma.character.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.prisma.account.updateMany({ where: { id: accountId, lastCharacterId: id }, data: { lastCharacterId: null } });
    return toDepartedDto(row);
  }

  async restore(accountId: string, id: string): Promise<HeroDto> {
    const hero = await this.owned(accountId, id);
    if (!hero.deletedAt) return toHeroDto(hero);
    if (hero.deletedAt.getTime() + RECOVERY_MS < Date.now()) throw new ConflictException(fail(409, 'expired', `${hero.name} left too long ago to bring back.`));
    return toHeroDto(await this.prisma.character.update({ where: { id }, data: { deletedAt: null }, include: WORN }));
  }

  /** Hard-deletes heroes past their recovery window, freeing their names and slots. */
  async purge(): Promise<number> {
    try {
      const { count } = await this.prisma.character.deleteMany({ where: { deletedAt: { lt: new Date(Date.now() - RECOVERY_MS) } } });
      if (count) this.log.log(`Purged ${count} departed hero(es)`);
      return count;
    } catch (err) {
      this.log.warn(`Purge failed: ${String(err)}`);
      return 0;
    }
  }

  private async owned(accountId: string, id: string): Promise<CharacterWithItems> {
    const hero = /^[0-9a-f-]{36}$/i.test(id) ? await this.prisma.character.findFirst({ where: { id, accountId }, include: WORN }) : null;
    if (!hero) throw new NotFoundException(fail(404, 'not_found', 'No such hero on this account.'));
    return hero;
  }

  async checkName(raw: string): Promise<NameCheckResponse> {
    const name = cleanName(raw ?? '');
    const problem = nameProblem(name);
    if (problem) return { available: false, name, code: problem.code, message: problem.message };
    if (!(await this.isTaken(name))) return { available: true, name };
    return { available: false, name, code: 'taken', message: `${name} is already registered.`, suggestion: await this.suggest(name) };
  }

  async create(accountId: string, body: unknown): Promise<HeroDto> {
    const input = (body ?? {}) as { name?: unknown; look?: unknown };
    const name = cleanName(typeof input.name === 'string' ? input.name : '');
    const problem = nameProblem(name);
    if (problem) throw new BadRequestException(fail(400, problem.code, problem.message));
    const look = parseLook(input.look);
    if (!look) throw new BadRequestException(fail(400, 'bad_look', "The clerk can't read that form. Please fill it in again."));

    // Heroes in their recovery window still hold a slot, so delete-and-recreate can't bypass the limit.
    const [used, account] = await Promise.all([
      this.prisma.character.count({ where: { accountId } }),
      this.prisma.account.findUniqueOrThrow({ where: { id: accountId }, select: { characterSlots: true } }),
    ]);
    if (used >= account.characterSlots) throw new ConflictException(fail(409, 'no_slots', 'Your hero slots are full.'));
    if (await this.isTaken(name)) throw new ConflictException(fail(409, 'taken', `${name} is already registered.`, await this.suggest(name)));

    try {
      const row = await this.prisma.character.create({
        data: {
          accountId,
          name,
          nameKey: nameKey(name),
          title: STARTER_TITLE,
          template: look.cls,
          race: look.race,
          gender: look.gender,
          body: look.body,
          heroClass: look.cls,
          look: look as unknown as Prisma.InputJsonValue,
          lastPlayedAt: new Date(),
          starterGranted: true,
          items: { create: starterItems('', look.cls).map(({ characterId: _c, ...item }) => item) },
        },
        include: WORN,
      });
      await this.prisma.account.update({ where: { id: accountId }, data: { lastCharacterId: row.id } });
      return toHeroDto(row);
    } catch (err) {
      // Two players racing for the same name: the unique index decides.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(fail(409, 'taken', `${name} was registered a moment ago.`, await this.suggest(name)));
      }
      throw err;
    }
  }

  private async isTaken(name: string): Promise<boolean> {
    return (await this.prisma.character.count({ where: { nameKey: nameKey(name) } })) > 0;
  }

  /** The first free variation of a taken name ("Cedric Jr", "Cedric Again", ...). */
  private async suggest(name: string): Promise<string | undefined> {
    const options = nameVariations(name);
    if (!options.length) return undefined;
    const taken = await this.prisma.character.findMany({ where: { nameKey: { in: options.map(nameKey) } }, select: { nameKey: true } });
    const used = new Set(taken.map((t) => t.nameKey));
    return options.find((o) => !used.has(nameKey(o)));
  }
}

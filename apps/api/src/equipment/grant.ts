import { randomUUID } from 'node:crypto';
import { addXp } from '@slightly-heroic/game-data';
import type { OwnedItemDto } from '@slightly-heroic/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { toOwnedItemDto } from './starter.js';

/** Pay XP, gold and items to a hero inside a transaction. `source` is recorded on the items (e.g. the battle id). */
export async function grantRewards(
  tx: Prisma.TransactionClient,
  heroId: string,
  rewards: { xp: number; gold: number; items: string[] },
  source: string,
): Promise<OwnedItemDto[]> {
  const fresh = await tx.character.findUniqueOrThrow({ where: { id: heroId } });
  const next = addXp(fresh.level, fresh.xp, rewards.xp);
  await tx.character.update({ where: { id: heroId }, data: { level: next.level, xp: next.xp, gold: { increment: rewards.gold } } });
  const rows = rewards.items.map((itemId) => ({ id: randomUUID(), characterId: heroId, itemId, source, isNew: true }));
  if (!rows.length) return [];
  await tx.itemInstance.createMany({ data: rows });
  const created = await tx.itemInstance.findMany({ where: { id: { in: rows.map((r) => r.id) } } });
  return created.map(toOwnedItemDto);
}

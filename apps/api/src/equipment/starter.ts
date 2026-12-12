import { EQUIP_SLOTS, STARTER_KITS, xpToNext, type HeroClass } from '@slightly-heroic/game-data';
import type { EquippedDto, EquipSlotKey, OwnedItemDto } from '@slightly-heroic/shared';
import type { ItemInstance } from '../generated/prisma/client.js';

/** Rows for a class's starter kit, already equipped (not "new": the hero arrives wearing it). */
export function starterItems(characterId: string, cls: string) {
  const kit = STARTER_KITS[(cls in STARTER_KITS ? cls : 'warrior') as HeroClass];
  return Object.entries(kit).map(([slot, itemId]) => ({
    characterId,
    itemId: itemId!,
    equippedSlot: slot,
    isNew: false,
    source: 'starter',
  }));
}

export function isSlot(s: unknown): s is EquipSlotKey {
  return typeof s === 'string' && (EQUIP_SLOTS as readonly string[]).includes(s);
}

export function equippedOf(items: Pick<ItemInstance, 'itemId' | 'equippedSlot'>[] | undefined): EquippedDto {
  const out: EquippedDto = {};
  for (const i of items ?? []) if (isSlot(i.equippedSlot)) out[i.equippedSlot] = i.itemId;
  return out;
}

export function toOwnedItemDto(i: ItemInstance): OwnedItemDto {
  return {
    id: i.id,
    itemId: i.itemId,
    equippedSlot: isSlot(i.equippedSlot) ? i.equippedSlot : null,
    isNew: i.isNew,
    acquiredAt: i.acquiredAt.toISOString(),
  };
}

export { xpToNext };

import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import type { InventoryDto } from '@slightly-heroic/shared';
import { AccountGuard, AccountId } from '../auth/account.guard.js';
import { InventoryService } from './inventory.service.js';

/** A hero's bag and gear. (Fights live with what they're for: the Tavern and dungeons.) Every route answers with the hero's fresh state. */
@Controller('characters/:id')
@UseGuards(AccountGuard)
export class EquipmentController {
  constructor(private readonly inventory: InventoryService) {}

  /** GET /characters/:id/inventory → every owned item, and the hero (with what's worn). */
  @Get('inventory')
  list(@AccountId() accountId: string, @Param('id') id: string): Promise<InventoryDto> {
    return this.inventory.inventory(accountId, id);
  }

  /** POST /characters/:id/equip { itemId } → wear it (swaps out whatever is in that slot). */
  @Post('equip')
  @HttpCode(200)
  equip(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.equip(accountId, id, body);
  }

  /** POST /characters/:id/unequip { slot } */
  @Post('unequip')
  @HttpCode(200)
  unequip(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.unequip(accountId, id, body);
  }

  /** POST /characters/:id/abilities { abilities: string[] } → the 1–3 abilities taken into fights. */
  @Post('abilities')
  @HttpCode(200)
  setAbilities(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.setAbilities(accountId, id, body);
  }

  /** POST /characters/:id/passive { passive: string } → the passive taken into fights. */
  @Post('passive')
  @HttpCode(200)
  setPassive(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.setPassive(accountId, id, body);
  }

  /** POST /characters/:id/sell { itemId } → 409 if it's being worn. */
  @Post('sell')
  @HttpCode(200)
  sell(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.sell(accountId, id, body);
  }

  /** POST /characters/:id/seen { itemIds? } → clears "new" markers (all when no ids). */
  @Post('seen')
  @HttpCode(200)
  seen(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<InventoryDto> {
    return this.inventory.seen(accountId, id, body);
  }
}

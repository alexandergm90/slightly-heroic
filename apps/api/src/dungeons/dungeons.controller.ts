import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { DungeonChoiceDto, DungeonRoomResultDto, DungeonsDto } from '@slightly-heroic/shared';
import { AccountGuard, AccountId } from '../auth/account.guard.js';
import { RATE_LIMITS } from '../rate-limits.js';
import { DungeonsService } from './dungeons.service.js';

/** Dungeons: shared keys, runs of rooms fought in order. See docs/dungeon-spec.md. */
@Controller('characters/:id/dungeons')
@UseGuards(AccountGuard)
export class DungeonsController {
  constructor(private readonly dungeons: DungeonsService) {}

  /** GET /characters/:id/dungeons → keys, every dungeon's card, the run under way. */
  @Get()
  view(@AccountId() accountId: string, @Param('id') id: string): Promise<DungeonsDto> {
    return this.dungeons.view(accountId, id);
  }

  /** POST /characters/:id/dungeons/enter { dungeon } → spends a key (the first run is free) and starts a run. */
  @Post('enter')
  @HttpCode(200)
  enter(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<DungeonsDto> {
    return this.dungeons.enter(accountId, id, body);
  }

  /** POST /characters/:id/dungeons/fight → the current room's fight: seed and frozen hero stats. */
  @Post('fight')
  @Throttle(RATE_LIMITS.battles)
  fight(@AccountId() accountId: string, @Param('id') id: string) {
    return this.dungeons.fight(accountId, id);
  }

  /** POST /characters/:id/dungeons/fight/:battleId/finish { actions, autoAbilities } → next, cleared, retry or failed. */
  @Post('fight/:battleId/finish')
  @HttpCode(200)
  @Throttle(RATE_LIMITS.battles)
  finish(@AccountId() accountId: string, @Param('id') id: string, @Param('battleId') battleId: string, @Body() body: unknown): Promise<DungeonRoomResultDto> {
    return this.dungeons.finish(accountId, id, battleId, body);
  }

  /** POST /characters/:id/dungeons/choose { choice } → an event room's next moment, a fight, or its ending. */
  @Post('choose')
  @HttpCode(200)
  choose(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<DungeonChoiceDto> {
    return this.dungeons.choose(accountId, id, body);
  }

  /** POST /characters/:id/dungeons/abandon → ends the run (the key is gone). */
  @Post('abandon')
  @HttpCode(200)
  abandon(@AccountId() accountId: string, @Param('id') id: string): Promise<DungeonsDto> {
    return this.dungeons.abandon(accountId, id);
  }
}

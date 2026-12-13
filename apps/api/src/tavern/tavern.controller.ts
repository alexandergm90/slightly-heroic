import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { TavernDto, TavernFightResultDto, TavernRetreatDto, TavernSceneDto } from '@slightly-heroic/shared';
import { AccountGuard, AccountId } from '../auth/account.guard.js';
import { RATE_LIMITS } from '../rate-limits.js';
import { TavernService } from './tavern.service.js';

/** The Tavern: three offers, a timed walk, a fight on arrival. See docs/tavern-spec.md. */
@Controller('characters/:id/tavern')
@UseGuards(AccountGuard)
export class TavernController {
  constructor(private readonly tavern: TavernService) {}

  /** GET /characters/:id/tavern → fatigue, offers, the adventure under way. */
  @Get()
  view(@AccountId() accountId: string, @Param('id') id: string): Promise<TavernDto> {
    return this.tavern.view(accountId, id);
  }

  /** POST /characters/:id/tavern/accept { offerId } → adds the fatigue and starts the walk. */
  @Post('accept')
  @HttpCode(200)
  accept(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<TavernDto> {
    return this.tavern.accept(accountId, id, body);
  }

  /** POST /characters/:id/tavern/meal → Gunther's stew: less fatigue, once a game day. */
  @Post('meal')
  @HttpCode(200)
  meal(@AccountId() accountId: string, @Param('id') id: string): Promise<TavernDto> {
    return this.tavern.meal(accountId, id);
  }

  /** POST /characters/:id/tavern/reroll → three new offers (free once a day, then gold). */
  @Post('reroll')
  @HttpCode(200)
  reroll(@AccountId() accountId: string, @Param('id') id: string): Promise<TavernDto> {
    return this.tavern.reroll(accountId, id);
  }

  /** POST /characters/:id/tavern/fight → once arrived: seed and frozen hero stats. */
  @Post('fight')
  @Throttle(RATE_LIMITS.battles)
  fight(@AccountId() accountId: string, @Param('id') id: string) {
    return this.tavern.fight(accountId, id);
  }

  /** POST /characters/:id/tavern/fight/:battleId/finish { actions, autoAbilities } → won, retry or retreated. */
  @Post('fight/:battleId/finish')
  @HttpCode(200)
  @Throttle(RATE_LIMITS.battles)
  finish(@AccountId() accountId: string, @Param('id') id: string, @Param('battleId') battleId: string, @Body() body: unknown): Promise<TavernFightResultDto> {
    return this.tavern.finish(accountId, id, battleId, body);
  }

  /** POST /characters/:id/tavern/scene { choice } → a negotiation's next step: another moment, a fight, or peace. */
  @Post('scene')
  @HttpCode(200)
  @Throttle(RATE_LIMITS.battles)
  scene(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<TavernSceneDto> {
    return this.tavern.scene(accountId, id, body);
  }

  /** POST /characters/:id/tavern/retreat → give up after arriving: 30% of XP and gold. */
  @Post('retreat')
  @HttpCode(200)
  retreat(@AccountId() accountId: string, @Param('id') id: string): Promise<TavernRetreatDto> {
    return this.tavern.retreat(accountId, id);
  }
}

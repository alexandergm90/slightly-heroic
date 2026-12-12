import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { DepartedHeroDto, HeroDto, NameCheckResponse } from '@slightly-heroic/shared';
import { AccountGuard, AccountId } from '../auth/account.guard.js';
import { RATE_LIMITS } from '../rate-limits.js';
import { CharactersService } from './characters.service.js';

@Controller('characters')
export class CharactersController {
  constructor(private readonly characters: CharactersService) {}

  /** GET /characters/name-available?name=Cedric (no sign-in needed). */
  @Get('name-available')
  @Throttle(RATE_LIMITS.nameCheck)
  nameAvailable(@Query('name') name = ''): Promise<NameCheckResponse> {
    return this.characters.checkName(String(name).slice(0, 64));
  }

  /** GET /characters → the signed-in account's heroes. */
  @Get()
  @UseGuards(AccountGuard)
  list(@AccountId() accountId: string): Promise<HeroDto[]> {
    return this.characters.list(accountId);
  }

  /** POST /characters { name, look } → the new hero. 400 bad name/look, 409 taken or no slots. */
  @Post()
  @UseGuards(AccountGuard)
  @Throttle(RATE_LIMITS.createHero)
  create(@AccountId() accountId: string, @Body() body: unknown): Promise<HeroDto> {
    return this.characters.create(accountId, body);
  }

  /** GET /characters/departed → deleted heroes that can still be restored. */
  @Get('departed')
  @UseGuards(AccountGuard)
  departed(@AccountId() accountId: string): Promise<DepartedHeroDto[]> {
    return this.characters.departed(accountId);
  }

  /** POST /characters/:id/play → marks the hero as last played (Continue, Enter town). */
  @Post(':id/play')
  @UseGuards(AccountGuard)
  @HttpCode(200)
  play(@AccountId() accountId: string, @Param('id') id: string): Promise<HeroDto> {
    return this.characters.play(accountId, id);
  }

  /** DELETE /characters/:id { confirmName } → soft delete, restorable for 7 days. */
  @Delete(':id')
  @UseGuards(AccountGuard)
  @Throttle(RATE_LIMITS.manageHero)
  remove(@AccountId() accountId: string, @Param('id') id: string, @Body() body: unknown): Promise<DepartedHeroDto> {
    return this.characters.remove(accountId, id, body);
  }

  /** POST /characters/:id/restore → brings a departed hero back. */
  @Post(':id/restore')
  @UseGuards(AccountGuard)
  @Throttle(RATE_LIMITS.manageHero)
  @HttpCode(200)
  restore(@AccountId() accountId: string, @Param('id') id: string): Promise<HeroDto> {
    return this.characters.restore(accountId, id);
  }
}

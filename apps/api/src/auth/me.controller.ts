import { Controller, Get, UseGuards } from '@nestjs/common';
import type { AccountDto } from '@slightly-heroic/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AccountGuard, AccountId } from './account.guard.js';

@Controller('me')
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /me → the signed-in account, its slots and the hero "Continue" resumes. */
  @Get()
  @UseGuards(AccountGuard)
  async me(@AccountId() accountId: string): Promise<AccountDto> {
    const a = await this.prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    // Only report a last hero that is still active.
    const last = a.lastCharacterId
      ? await this.prisma.character.findFirst({ where: { id: a.lastCharacterId, accountId, deletedAt: null }, select: { id: true } })
      : null;
    return {
      id: a.id,
      isGuest: a.isGuest,
      displayName: a.displayName,
      email: a.email,
      characterSlots: a.characterSlots,
      lastCharacterId: last?.id ?? null,
    };
  }
}

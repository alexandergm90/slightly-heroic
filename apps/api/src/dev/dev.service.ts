import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { simulateBattle, type BattleResult } from '@slightly-heroic/combat';
import { DEV_HERO, enemySpec, heroSpec } from '@slightly-heroic/game-data';
import { nameKey, type CharacterDto } from '@slightly-heroic/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEV_ACCOUNT_EMAIL, DEV_CHARACTER_NAME } from './dev.constants.js';

/**
 * Development-only helpers: a test account with one character, and a battle
 * endpoint that runs the shared combat engine server-side (same code, same
 * seed → same result as the client).
 */
@Injectable()
export class DevService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DevService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  get enabled(): boolean {
    return this.config.get<string>('NODE_ENV') !== 'production';
  }

  async onApplicationBootstrap(): Promise<void> {
    if (!this.enabled) return;
    try {
      await this.ensureDevAccount();
    } catch (err) {
      // Don't take the API down if the DB isn't up yet; /health will say so.
      this.logger.warn(`Could not seed dev account: ${(err as Error).message}`);
    }
  }

  /** Idempotent: creates the dev account and its character if missing. */
  async ensureDevAccount() {
    const account = await this.prisma.account.upsert({
      where: { email: DEV_ACCOUNT_EMAIL },
      update: {},
      create: { email: DEV_ACCOUNT_EMAIL, displayName: 'Dev Tester', isDev: true },
    });
    const existing = await this.prisma.character.findFirst({ where: { accountId: account.id } });
    if (!existing) {
      await this.prisma.character.create({
        data: { accountId: account.id, name: DEV_CHARACTER_NAME, nameKey: nameKey(DEV_CHARACTER_NAME), template: DEV_HERO.key, gold: 3 },
      });
      this.logger.log(`Seeded dev account ${DEV_ACCOUNT_EMAIL} with ${DEV_CHARACTER_NAME}`);
    }
    return account;
  }

  async getDevCharacter(): Promise<CharacterDto> {
    const character = await this.prisma.character.findFirst({
      where: { account: { email: DEV_ACCOUNT_EMAIL } },
      orderBy: { createdAt: 'asc' },
    });
    if (!character) throw new NotFoundException('Dev character not seeded');
    const { key: _key, ...stats } = DEV_HERO;
    return { ...character, stats };
  }

  simulateGoblinFight(seed: number): BattleResult {
    return simulateBattle({ seed, combatants: [heroSpec(), enemySpec('goblin', 'goblin_1')] });
  }
}

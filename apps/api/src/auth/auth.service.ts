import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { GuestAuthResponse } from '@slightly-heroic/shared';
import { PrismaService } from '../prisma/prisma.service.js';

/** Only the hash is stored, so a leaked database doesn't leak working tokens. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Guest accounts: the app asks for one on first launch and keeps the token. Linking an email or a
 * platform login later upgrades the same account, so nothing is lost.
 */
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async createGuest(): Promise<GuestAuthResponse> {
    const token = randomBytes(32).toString('base64url');
    const account = await this.prisma.account.create({
      data: { displayName: 'Guest', isGuest: true, tokenHash: hashToken(token) },
    });
    return { token, accountId: account.id };
  }

  async accountIdForToken(token: string): Promise<string | null> {
    if (!token) return null;
    const account = await this.prisma.account.findUnique({ where: { tokenHash: hashToken(token) }, select: { id: true } });
    return account?.id ?? null;
  }
}

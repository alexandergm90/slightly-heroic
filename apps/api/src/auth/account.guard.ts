import { CanActivate, createParamDecorator, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';

type AuthedRequest = Request & { accountId?: string };

/** Requires `Authorization: Bearer <token>` from POST /auth/guest. */
@Injectable()
export class AccountGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const accountId = scheme === 'Bearer' && token ? await this.auth.accountIdForToken(token) : null;
    if (!accountId) throw new UnauthorizedException('Sign in as a guest first.');
    req.accountId = accountId;
    return true;
  }
}

/** The signed-in account's id (use behind AccountGuard). */
export const AccountId = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().accountId!);

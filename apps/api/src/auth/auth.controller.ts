import { Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { GuestAuthResponse } from '@slightly-heroic/shared';
import { RATE_LIMITS } from '../rate-limits.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /auth/guest → a new guest account and its token. */
  @Post('guest')
  @Throttle(RATE_LIMITS.guestSignup)
  @HttpCode(201)
  guest(): Promise<GuestAuthResponse> {
    return this.auth.createGuest();
  }
}

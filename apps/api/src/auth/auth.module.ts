import { Global, Module } from '@nestjs/common';
import { AccountGuard } from './account.guard.js';
import { AuthController } from './auth.controller.js';
import { MeController } from './me.controller.js';
import { AuthService } from './auth.service.js';

@Global()
@Module({
  controllers: [AuthController, MeController],
  providers: [AuthService, AccountGuard],
  exports: [AuthService, AccountGuard],
})
export class AuthModule {}

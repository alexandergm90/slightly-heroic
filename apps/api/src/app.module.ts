import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CharactersModule } from './characters/characters.module.js';
import { DevModule } from './dev/dev.module.js';
import { DungeonsModule } from './dungeons/dungeons.module.js';
import { EquipmentModule } from './equipment/equipment.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TavernModule } from './tavern/tavern.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Per client IP, in memory. Routes that are easy to abuse tighten this with @Throttle (see RATE_LIMITS).
    // Swap in a Redis storage when the API runs on more than one instance.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
      errorMessage: 'Too many requests. The clerk asks you to slow down.',
    }),
    PrismaModule,
    HealthModule,
    DevModule,
    AuthModule,
    CharactersModule,
    EquipmentModule,
    TavernModule,
    DungeonsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

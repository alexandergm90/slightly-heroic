import { BadRequestException, Controller, Get, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import { DevService } from './dev.service.js';

@Controller('dev')
export class DevController {
  constructor(private readonly dev: DevService) {}

  private guard() {
    if (!this.dev.enabled) throw new NotFoundException();
  }

  @Get('character')
  character() {
    this.guard();
    return this.dev.getDevCharacter();
  }

  /** GET /dev/battle/1234 → full event log for the playground fight with seed 1234. */
  @Get('battle/:seed')
  battle(@Param('seed', ParseIntPipe) seed: number) {
    this.guard();
    if (seed < 0 || seed > 0xffffffff) throw new BadRequestException('seed must be a 32-bit unsigned int');
    return this.dev.simulateGoblinFight(seed);
  }
}

import { ConfigService } from '@nestjs/config';
import { DevService } from './dev.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('DevService', () => {
  const make = (env?: string) =>
    new DevService({} as PrismaService, { get: vi.fn().mockReturnValue(env) } as unknown as ConfigService);

  it('runs the shared combat engine deterministically', () => {
    const svc = make();
    const a = svc.simulateGoblinFight(1234);
    const b = svc.simulateGoblinFight(1234);
    expect(a).toEqual(b);
    expect(a.events[0]?.type).toBe('BATTLE_START');
    expect(a.events.at(-1)?.type).toBe('BATTLE_END');
  });

  it('is disabled in production', () => {
    expect(make('production').enabled).toBe(false);
    expect(make('development').enabled).toBe(true);
  });
});

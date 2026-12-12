import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { InventoryService } from './inventory.service.js';

/** setAbilities with the hero lookup and snapshot stubbed: only the loadout rules and the write are under test. */
function service(level: number) {
  const update = vi.fn(async () => ({}));
  const svc = new InventoryService({ character: { update } } as unknown as PrismaService);
  vi.spyOn(svc, 'hero').mockResolvedValue({ id: 'h1', heroClass: 'warrior', level } as never);
  vi.spyOn(svc as unknown as { snapshot: () => Promise<unknown> }, 'snapshot').mockResolvedValue({ ok: true });
  return { svc, update };
}

describe('POST /characters/:id/abilities', () => {
  it('saves a valid loadout', async () => {
    const { svc, update } = service(6);
    await expect(svc.setAbilities('a', 'h1', { abilities: ['battle_cry', 'cleave'] })).resolves.toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ where: { id: 'h1' }, data: { abilities: ['battle_cry', 'cleave'] } });
  });

  it('refuses locked abilities with 403', async () => {
    const { svc, update } = service(5);
    await expect(svc.setAbilities('a', 'h1', { abilities: ['battle_cry'] })).rejects.toBeInstanceOf(ForbiddenException);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    [{}],
    [{ abilities: [] }],
    [{ abilities: ['heavy_swing', 'shield_bash', 'second_wind', 'cleave'] }],
    [{ abilities: ['cleave', 'cleave'] }],
    [{ abilities: ['fireball'] }],
    [null],
  ])('refuses %j with 400', async (body) => {
    const { svc, update } = service(10);
    await expect(svc.setAbilities('a', 'h1', body)).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('POST /characters/:id/passive', () => {
  it('saves an unlocked passive', async () => {
    const { svc, update } = service(30);
    await expect(svc.setPassive('a', 'h1', { passive: 'stubborn' })).resolves.toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ where: { id: 'h1' }, data: { passive: 'stubborn' } });
  });

  it('refuses a locked passive with 403', async () => {
    const { svc, update } = service(29);
    await expect(svc.setPassive('a', 'h1', { passive: 'stubborn' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ passive: 'pyromaniac' }], [{ passive: 4 }], [null]])('refuses %j with 400', async (body) => {
    const { svc, update } = service(90);
    await expect(svc.setPassive('a', 'h1', body)).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });
});

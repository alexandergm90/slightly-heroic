import { BadRequestException, ConflictException } from '@nestjs/common';
import { nameKey } from '@slightly-heroic/shared';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CharactersService } from './characters.service.js';

const look = { race: 'goblin', gender: 'female', body: 'broad', cls: 'wizard', skinTone: 1, goblinFace: 0, showHelmet: true, hair: 'blunt_bob', beard: null };

/** A tiny in-memory stand-in for the Prisma calls the service makes. */
function fakePrisma(existing: { accountId: string; name: string }[] = [], slots = 4) {
  type Row = Record<string, unknown> & { id: string; accountId: string; name: string; nameKey: string; deletedAt?: Date | null };
  const rows: Row[] = existing.map((r, i) => ({ id: `00000000-0000-0000-0000-00000000000${i}`, ...r, nameKey: nameKey(r.name), deletedAt: null, look, createdAt: new Date(), lastPlayedAt: null }));
  const where = (w: { accountId?: string; nameKey?: string | { in: string[] } }) =>
    rows.filter(
      (r) =>
        (w.accountId === undefined || r.accountId === w.accountId) &&
        (w.nameKey === undefined || (typeof w.nameKey === 'string' ? r.nameKey === w.nameKey : w.nameKey.in.includes(r.nameKey))),
    );
  const character = {
    count: vi.fn(async ({ where: w }) => where(w).length),
    findMany: vi.fn(async ({ where: w }) => where(w)),
    create: vi.fn(async ({ data }) => {
      const worn = (data.items?.create ?? []).map((i: Record<string, unknown>) => ({ ...i, characterId: 'new' }));
      const row = { ...data, items: worn, id: 'new', level: 1, gold: 0, xp: 0, createdAt: new Date('2026-12-10'), updatedAt: new Date() };
      rows.push(row);
      return row;
    }),
    findFirst: vi.fn(async ({ where: w }) => rows.find((r) => r.id === w.id && r.accountId === w.accountId) ?? null),
    update: vi.fn(async ({ where: w, data }) => Object.assign(rows.find((r) => r.id === w.id)!, data)),
    updateMany: vi.fn(async ({ where: w, data }) => {
      const hit = rows.filter((r) => r.id === w.id && !!r.starterGranted === w.starterGranted);
      for (const r of hit) Object.assign(r, data);
      return { count: hit.length };
    }),
  };
  const items: Record<string, unknown>[] = [];
  const itemInstance = {
    createMany: vi.fn(async ({ data }) => {
      items.push(...data);
      return { count: data.length };
    }),
    findMany: vi.fn(async ({ where: w }) => items.filter((i) => i.characterId === w.characterId)),
  };
  const account = {
    findUniqueOrThrow: vi.fn(async () => ({ characterSlots: slots })),
    update: vi.fn(async () => ({})),
    updateMany: vi.fn(async () => ({ count: 1 })),
  };
  return { prisma: { character, account, itemInstance } as unknown as PrismaService, character, account, rows, items, itemInstance };
}

describe('CharactersService', () => {
  it('returns the saved XP balance for the HUD', async () => {
    const { prisma, rows } = fakePrisma([{ accountId: 'acc', name: 'Snagga' }]);
    rows[0]!.xp = 375;
    const heroes = await new CharactersService(prisma).list('acc');
    expect(heroes[0]?.xp).toBe(375);
  });

  it('hands heroes from before equipment their class starter kit, once', async () => {
    const { prisma, rows, itemInstance } = fakePrisma([{ accountId: 'acc', name: 'Oldie' }]);
    rows[0]!.heroClass = 'ranger';
    rows[0]!.level = 1;
    const svc = new CharactersService(prisma);
    const [hero] = await svc.list('acc');
    expect(hero?.equipped).toMatchObject({ mainHand: 'bent_bow', head: 'ranger_hood' });
    expect(hero?.xpForNextLevel).toBe(100);
    await svc.list('acc');
    expect(itemInstance.createMany).toHaveBeenCalledTimes(1);
  });

  it('creates a hero with the starter title and a normalised name key', async () => {
    const { prisma, character } = fakePrisma();
    const hero = await new CharactersService(prisma).create('acc', { name: '  Snagga ', look });
    expect(hero).toMatchObject({ name: 'Snagga', title: 'the Slightly Heroic', look: { race: 'goblin', cls: 'wizard' } });
    expect(character.create.mock.calls[0]![0].data).toMatchObject({ nameKey: 'snagga', heroClass: 'wizard', race: 'goblin', starterGranted: true });
    expect(hero.equipped).toEqual({ head: 'wizard_hat', chest: 'apprentice_robe', feet: 'robe_hem', mainHand: 'crooked_staff' });
  });

  it('rejects a duplicate name regardless of case and accents, and suggests a free one', async () => {
    const { prisma } = fakePrisma([{ accountId: 'other', name: 'Cédric' }]);
    const svc = new CharactersService(prisma);
    await expect(svc.create('acc', { name: 'cedric', look })).rejects.toBeInstanceOf(ConflictException);
    const check = await svc.checkName('CEDRIC');
    expect(check).toMatchObject({ available: false, code: 'taken', suggestion: 'CEDRIC Jr' });
  });

  it('rejects bad words and a malformed look before touching the database', async () => {
    const { prisma, character } = fakePrisma();
    const svc = new CharactersService(prisma);
    await expect(svc.create('acc', { name: 'Sh1tlord', look })).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.create('acc', { name: 'Maude', look: { ...look, race: 'dragon' } })).rejects.toBeInstanceOf(BadRequestException);
    expect(character.create).not.toHaveBeenCalled();
  });

  it('allows four heroes and stops at the slot limit, counting departed heroes', async () => {
    const { prisma, rows } = fakePrisma(['Borin', 'Helga', 'Wartley'].map((name) => ({ accountId: 'acc', name })));
    const svc = new CharactersService(prisma);
    await expect(svc.create('acc', { name: 'Elowen', look })).resolves.toMatchObject({ name: 'Elowen' });
    rows[0]!.deletedAt = new Date();
    await expect(svc.create('acc', { name: 'Bram', look })).rejects.toMatchObject({ response: { code: 'no_slots' } });
  });

  it('deletes only with the right name typed, and restores within the window', async () => {
    const { prisma, rows } = fakePrisma([{ accountId: 'acc', name: 'Wartley' }]);
    const svc = new CharactersService(prisma);
    const id = rows[0]!.id;
    await expect(svc.remove('acc', id, { confirmName: 'Wartly' })).rejects.toMatchObject({ response: { code: 'wrong_name' } });
    await expect(svc.remove('other', id, { confirmName: 'Wartley' })).rejects.toMatchObject({ response: { code: 'not_found' } });
    const gone = await svc.remove('acc', id, { confirmName: ' wartley ' });
    expect(new Date(gone.purgeAt).getTime() - new Date(gone.deletedAt).getTime()).toBe(7 * 24 * 3600_000);
    await expect(svc.restore('acc', id)).resolves.toMatchObject({ name: 'Wartley' });
    expect(rows[0]!.deletedAt).toBeNull();
    rows[0]!.deletedAt = new Date(Date.now() - 8 * 24 * 3600_000);
    await expect(svc.restore('acc', id)).rejects.toMatchObject({ response: { code: 'expired' } });
  });

  it('stops at a custom slot limit', async () => {
    const { prisma } = fakePrisma([{ accountId: 'acc', name: 'Borin' }], 1);
    await expect(new CharactersService(prisma).create('acc', { name: 'Helga', look })).rejects.toMatchObject({
      response: { code: 'no_slots' },
    });
  });

  it('reports a free name as available', async () => {
    const { prisma } = fakePrisma();
    expect(await new CharactersService(prisma).checkName('Gwen')).toEqual({ available: true, name: 'Gwen' });
  });
});

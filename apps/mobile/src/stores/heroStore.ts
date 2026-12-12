import { create } from 'zustand';
import {
  CHARACTER_SLOTS,
  type AccountDto,
  type BattleResultDto,
  type CreateHeroRequest,
  type DepartedHeroDto,
  type EquipSlotKey,
  type HeroDto,
  type InventoryDto,
  type OwnedItemDto,
} from '@slightly-heroic/shared';
import { api, OfflineError } from '../api/client';

/**
 * The account and its heroes, saved on the server (see src/api/client.ts).
 * `load` runs on launch; `create` is called by character creation and throws ApiError on refusal.
 */
export type Hero = HeroDto;

interface HeroState {
  account: AccountDto | null;
  /** Active heroes, last played first. */
  heroes: Hero[];
  /** Deleted heroes that can still be restored. */
  departed: DepartedHeroDto[];
  /** The selected hero: last played on launch, or just created / picked on the select screen. */
  hero: Hero | null;
  /** The hero Continue resumes (the account's last played). */
  lastPlayed: Hero | null;
  slots: number;
  status: 'idle' | 'loading' | 'ready' | 'offline';
  /** The selected hero's bag (every owned item, worn ones included). Null until loaded. */
  items: OwnedItemDto[] | null;
  /** Which hero `items` belongs to. */
  itemsFor: string | null;
  /** An equip/sell call in flight (buttons wait for it). */
  busy: boolean;
  /** Shown by the level-up popup until dismissed. */
  levelUp: { from: number; to: number } | null;
  loadInventory: (force?: boolean) => Promise<void>;
  equip: (itemId: string) => Promise<void>;
  unequip: (slot: EquipSlotKey) => Promise<void>;
  sell: (itemId: string) => Promise<void>;
  /** Save the abilities taken into fights (1–3, in button order). */
  setAbilities: (abilities: string[]) => Promise<void>;
  /** Equip a passive (Lv 15+). */
  setPassive: (passive: string) => Promise<void>;
  markSeen: (itemIds?: string[]) => Promise<void>;
  /** A finished fight: new hero state, new items, maybe a level-up. */
  applyBattleResult: (r: BattleResultDto) => void;
  dismissLevelUp: () => void;
  /** Fresh hero state from another call (the Tavern): gold, XP, maybe a level-up. */
  applyHero: (hero: HeroDto) => void;
  load: () => Promise<void>;
  create: (req: CreateHeroRequest) => Promise<Hero>;
  select: (id: string) => void;
  /** Enter town with the selected hero (records it as last played). */
  play: (id: string) => Promise<void>;
  remove: (id: string, confirmName: string) => Promise<void>;
  restore: (id: string) => Promise<void>;
}

/** Replace one hero everywhere it's kept. */
const withHero = (s: HeroState, hero: HeroDto) => ({
  hero: s.hero?.id === hero.id ? hero : s.hero,
  lastPlayed: s.lastPlayed?.id === hero.id ? hero : s.lastPlayed,
  heroes: s.heroes.map((h) => (h.id === hero.id ? hero : h)),
});

export const useHero = create<HeroState>((set, get) => ({
  items: null,
  itemsFor: null,
  busy: false,
  levelUp: null,
  account: null,
  heroes: [],
  departed: [],
  hero: null,
  lastPlayed: null,
  slots: CHARACTER_SLOTS,
  status: 'idle',
  async load() {
    if (get().status === 'loading') return;
    set({ status: 'loading' });
    try {
      const [account, heroes, departed] = await Promise.all([api.me(), api.myHeroes(), api.departedHeroes()]);
      const lastPlayed = heroes.find((h) => h.id === account.lastCharacterId) ?? null;
      set({ account, heroes, departed, lastPlayed, hero: lastPlayed ?? heroes[0] ?? null, slots: account.characterSlots, status: 'ready' });
    } catch (err) {
      set({ status: err instanceof OfflineError ? 'offline' : 'ready' });
      if (!(err instanceof OfflineError)) console.warn('Loading heroes failed', err);
    }
  },
  async create(req) {
    const hero = await api.createHero(req);
    set((s) => ({ heroes: [hero, ...s.heroes], hero, lastPlayed: hero, status: 'ready' }));
    return hero;
  },
  select(id) {
    const hero = get().heroes.find((h) => h.id === id);
    if (hero) set({ hero });
  },
  async loadInventory(force) {
    const hero = get().hero;
    if (!hero || (!force && get().itemsFor === hero.id && get().items)) return;
    const inv = await api.inventory(hero.id);
    if (get().hero?.id !== hero.id) return;
    set((s) => ({ ...withHero(s, inv.hero), items: inv.items, itemsFor: hero.id }));
  },
  async equip(itemId) {
    await mutate(set, get, (id) => api.equip(id, itemId));
  },
  async unequip(slot) {
    await mutate(set, get, (id) => api.unequip(id, slot));
  },
  async setAbilities(abilities) {
    await mutate(set, get, (id) => api.setAbilities(id, abilities));
  },
  async setPassive(passive) {
    await mutate(set, get, (id) => api.setPassive(id, passive));
  },
  async sell(itemId) {
    await mutate(set, get, (id) => api.sell(id, itemId));
  },
  async markSeen(itemIds) {
    const s = get();
    if (!s.hero || !s.items?.some((i) => i.isNew && (!itemIds || itemIds.includes(i.id)))) return;
    // Clear the markers at once; the server catches up quietly.
    set({ items: s.items.map((i) => (!itemIds || itemIds.includes(i.id) ? { ...i, isNew: false } : i)) });
    api.markSeen(s.hero.id, itemIds).catch(() => undefined);
  },
  applyBattleResult(r) {
    set((s) => {
      const items = s.itemsFor === r.hero.id && s.items && r.rewards ? [...r.rewards.items, ...s.items.filter((i) => !r.rewards!.items.some((n) => n.id === i.id))] : s.items;
      const levelUp = r.levelAfter > r.levelBefore ? { from: r.levelBefore, to: r.levelAfter } : s.levelUp;
      return { ...withHero(s, r.hero), items, levelUp };
    });
  },
  dismissLevelUp() {
    set({ levelUp: null });
  },
  applyHero(hero) {
    set((s) => {
      const before = s.hero?.id === hero.id ? s.hero.level : hero.level;
      const levelUp = hero.level > before ? { from: before, to: hero.level } : s.levelUp;
      return { ...withHero(s, hero), levelUp };
    });
  },
  async play(id) {
    const hero = await api.playHero(id);
    set((s) => ({ hero, lastPlayed: hero, heroes: [hero, ...s.heroes.filter((h) => h.id !== id)] }));
  },
  async remove(id, confirmName) {
    const gone = await api.deleteHero(id, confirmName);
    set((s) => {
      const heroes = s.heroes.filter((h) => h.id !== id);
      return {
        heroes,
        departed: [gone, ...s.departed],
        hero: s.hero?.id === id ? (heroes[0] ?? null) : s.hero,
        lastPlayed: s.lastPlayed?.id === id ? null : s.lastPlayed,
      };
    });
  },
  async restore(id) {
    const hero = await api.restoreHero(id);
    set((s) => ({ heroes: [...s.heroes, hero], departed: s.departed.filter((h) => h.id !== id), hero }));
  },
}));

/** Run an inventory change on the server and take its answer as the new truth. */
async function mutate(
  set: (p: Partial<HeroState> | ((s: HeroState) => Partial<HeroState>)) => void,
  get: () => HeroState,
  call: (heroId: string) => Promise<InventoryDto>,
) {
  const hero = get().hero;
  if (!hero || get().busy) return;
  set({ busy: true });
  try {
    const inv = await call(hero.id);
    set((s) => ({ ...withHero(s, inv.hero), items: inv.items, itemsFor: hero.id }));
  } finally {
    set({ busy: false });
  }
}

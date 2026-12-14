import { create } from 'zustand';
import type { DungeonChoiceDto, DungeonRoomResultDto, DungeonsDto } from '@slightly-heroic/shared';
import { api, ApiError, OfflineError } from '../api/client';
import { useHero } from './heroStore';

/**
 * Dungeons for the selected hero: keys, the cards, the run under way. The server owns the clock;
 * `dungeonNow()` corrects this phone's clock by the offset seen on the last answer.
 */
interface DungeonState {
  dungeons: DungeonsDto | null;
  /** Which hero `dungeons` belongs to. */
  heroId: string | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  busy: boolean;
  error: string | null;
  offset: number;
  /** The last room result (a fight, or an event settled without one), shown until dismissed. */
  result: DungeonRoomResultDto | null;
  load: (force?: boolean) => Promise<void>;
  enter: (dungeon: string) => Promise<boolean>;
  /** Make a choice in an event room. */
  choose: (choice: string) => Promise<DungeonChoiceDto | null>;
  abandon: () => Promise<boolean>;
  /** Take an answer from elsewhere (a finished room fight). */
  apply: (d: DungeonsDto) => void;
  showResult: (r: DungeonRoomResultDto) => void;
  dismissResult: () => void;
  clearError: () => void;
}

export const useDungeons = create<DungeonState>((set, get) => {
  const take = (d: DungeonsDto, extra: Partial<DungeonState> = {}) => {
    set({ dungeons: d, heroId: d.hero.id, status: 'ready', offset: Date.parse(d.serverTime) - Date.now(), ...extra });
    useHero.getState().applyHero(d.hero);
  };

  async function run<T>(call: (heroId: string) => Promise<T>): Promise<T | null> {
    const hero = useHero.getState().hero;
    if (!hero || get().busy) return null;
    set({ busy: true, error: null });
    try {
      return await call(hero.id);
    } catch (err) {
      set({ error: messageOf(err) });
      if (err instanceof ApiError && err.status === 409) void get().load(true);
      return null;
    } finally {
      set({ busy: false });
    }
  }

  return {
    dungeons: null,
    heroId: null,
    status: 'idle',
    busy: false,
    error: null,
    offset: 0,
    result: null,
    async load(force) {
      const hero = useHero.getState().hero;
      if (!hero) return;
      const s = get();
      if (!force && s.heroId === hero.id && s.dungeons) return;
      if (s.heroId !== hero.id) set({ dungeons: null, result: null });
      set({ status: get().dungeons ? 'ready' : 'loading' });
      try {
        const d = await api.dungeons(hero.id);
        if (useHero.getState().hero?.id === hero.id) take(d);
      } catch (err) {
        set({ status: get().dungeons ? 'ready' : 'error', error: messageOf(err) });
      }
    },
    async enter(dungeon) {
      const d = await run((id) => api.dungeonEnter(id, dungeon));
      if (d) take(d);
      return !!d;
    },
    async choose(choice) {
      const c = await run((id) => api.dungeonChoose(id, choice));
      const r = c?.result;
      if (c && !r) take(c.dungeons);
      if (r) {
        take(r.dungeons, { result: r });
        useHero.getState().applyBattleResult({
          battleId: '',
          encounter: 'dungeon:event',
          outcome: 'victory',
          rewards: r.rewards,
          levelBefore: r.levelBefore,
          levelAfter: r.levelAfter,
          hero: r.dungeons.hero,
        });
      }
      return c;
    },
    async abandon() {
      const d = await run((id) => api.dungeonAbandon(id));
      if (d) take(d);
      return !!d;
    },
    apply(d) {
      take(d);
    },
    showResult(r) {
      take(r.dungeons, { result: r });
    },
    dismissResult() {
      set({ result: null });
    },
    clearError() {
      set({ error: null });
    },
  };
});

/** Now, by the server's clock. */
export const dungeonNow = () => Date.now() + useDungeons.getState().offset;

function messageOf(err: unknown): string {
  if (err instanceof OfflineError) return "Can't reach the Guild. Check your connection.";
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. A goblin shrugs.';
}

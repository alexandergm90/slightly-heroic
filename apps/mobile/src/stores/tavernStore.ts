import { create } from 'zustand';
import type { ActiveAdventureDto, BattleRewardsDto, TavernDto, TavernFightResultDto } from '@slightly-heroic/shared';
import { api, ApiError, OfflineError } from '../api/client';
import { askForArrivalNotices, syncArrivalNotice } from '../tavern/notify';
import { useHero } from './heroStore';

/**
 * The Tipsy Hen for the selected hero. The server owns the clock: `serverNow()` corrects this
 * phone's clock by the offset seen on the last answer, so countdowns stay honest on a wrong clock.
 */
export type LastOutcome = { kind: 'won'; dangerous: boolean } | { kind: 'retreated'; rewards: BattleRewardsDto } | { kind: 'ate' } | null;

interface TavernState {
  tavern: TavernDto | null;
  /** Which hero `tavern` belongs to. */
  heroId: string | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** A call in flight: buttons wait. */
  busy: boolean;
  /** The last refusal, in the server's words. */
  error: string | null;
  /** Server time minus phone time, in ms. */
  offset: number;
  /** How the last adventure ended (Gunther comments on it). */
  last: LastOutcome;
  /** A finished adventure fight, shown as the victory / defeat screen until dismissed. */
  result: { fight: TavernFightResultDto; adventure: ActiveAdventureDto } | null;
  showResult: (fight: TavernFightResultDto, adventure: ActiveAdventureDto) => void;
  dismissResult: () => void;
  load: (force?: boolean) => Promise<void>;
  accept: (offerId: string) => Promise<boolean>;
  reroll: () => Promise<void>;
  /** Gunther's stew: less fatigue, once a game day. */
  meal: () => Promise<boolean>;
  retreat: () => Promise<void>;
  /** A negotiation: make a choice. A peaceful ending shows the result screen. */
  choose: (choiceId: string) => Promise<void>;
  /** Take a Tavern answer from elsewhere (a finished adventure fight). */
  apply: (t: TavernDto, last?: LastOutcome) => void;
  clearError: () => void;
}

export const useTavern = create<TavernState>((set, get) => {
  const take = (t: TavernDto, extra: Partial<TavernState> = {}) => {
    const offset = Date.parse(t.serverTime) - Date.now();
    set({ tavern: t, heroId: t.hero.id, status: 'ready', offset, ...extra });
    useHero.getState().applyHero(t.hero);
    void syncArrivalNotice(t, offset);
  };

  /** Run a call with the busy flag; refusals become `error`. */
  async function run<T>(call: (heroId: string) => Promise<T>): Promise<T | null> {
    const hero = useHero.getState().hero;
    if (!hero || get().busy) return null;
    set({ busy: true, error: null });
    try {
      return await call(hero.id);
    } catch (err) {
      set({ error: messageOf(err) });
      // Whatever went wrong, the server's view is the truth: reload it quietly.
      if (err instanceof ApiError && err.status === 409) void get().load(true);
      return null;
    } finally {
      set({ busy: false });
    }
  }

  return {
    tavern: null,
    heroId: null,
    status: 'idle',
    busy: false,
    error: null,
    offset: 0,
    last: null,
    result: null,
    showResult(fight, adventure) {
      const last: LastOutcome =
        fight.status === 'won'
          ? { kind: 'won', dangerous: adventure.specialization === 'dangerous' }
          : fight.status === 'retreated' && fight.rewards
            ? { kind: 'retreated', rewards: fight.rewards }
            : get().last;
      take(fight.tavern, { result: { fight, adventure }, last });
    },
    dismissResult() {
      set({ result: null });
    },
    async load(force) {
      const hero = useHero.getState().hero;
      if (!hero) return;
      const s = get();
      if (!force && s.heroId === hero.id && s.tavern) return;
      if (s.heroId !== hero.id) set({ tavern: null, last: null, result: null });
      set({ status: get().tavern ? 'ready' : 'loading' });
      try {
        const t = await api.tavern(hero.id);
        if (useHero.getState().hero?.id === hero.id) take(t);
      } catch (err) {
        set({ status: get().tavern ? 'ready' : 'error', error: messageOf(err) });
      }
    },
    async accept(offerId) {
      const t = await run((id) => api.tavernAccept(id, offerId));
      if (!t) return false;
      take(t);
      // The first adventure is when "tell me when they arrive" makes sense; then schedule it.
      void askForArrivalNotices().then((ok) => {
        if (ok) void syncArrivalNotice(t, get().offset);
      });
      return true;
    },
    async reroll() {
      const t = await run((id) => api.tavernReroll(id));
      if (t) take(t);
    },
    async meal() {
      const t = await run((id) => api.tavernMeal(id));
      if (t) take(t, { last: { kind: 'ate' } });
      return !!t;
    },
    async retreat() {
      const r = await run((id) => api.tavernRetreat(id));
      if (r) take(r.tavern, { last: { kind: 'retreated', rewards: r.rewards } });
    },
    async choose(choiceId) {
      const adventure = get().tavern?.active;
      const r = await run((id) => api.tavernScene(id, choiceId));
      if (!r) return;
      if (r.end === 'peace' && r.result && adventure) get().showResult(r.result, adventure);
      else take(r.tavern);
    },
    apply(t, last) {
      take(t, last === undefined ? {} : { last });
    },
    clearError() {
      set({ error: null });
    },
  };
});

/** Now, by the server's clock. */
export const serverNow = () => Date.now() + useTavern.getState().offset;

function messageOf(err: unknown): string {
  if (err instanceof OfflineError) return "Can't reach the Guild. Check your connection.";
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. The barkeep shrugs.';
}

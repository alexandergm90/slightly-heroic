import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type {
  AccountDto,
  BattleFinishRequest,
  DungeonFightStartDto,
  DungeonChoiceDto,
  DungeonRoomResultDto,
  DungeonsDto,
  CreateHeroRequest,
  DepartedHeroDto,
  EquipSlotKey,
  GuestAuthResponse,
  HeroDto,
  HeroErrorBody,
  InventoryDto,
  NameCheckResponse,
  TavernDto,
  TavernFightResultDto,
  TavernFightStartDto,
  TavernRetreatDto,
  TavernSceneDto,
} from '@slightly-heroic/shared';
import { secret } from './storage';

/**
 * The API base URL: EXPO_PUBLIC_API_URL when set, otherwise the machine running the dev server
 * (same host as Metro, port 3000), which works for web, simulators and phones on the same Wi-Fi.
 */
function baseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web') return `http://${globalThis.location?.hostname ?? 'localhost'}:3000`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:3000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}

/** A response the server refused; `body` carries the code (taken, not_allowed, no_slots…). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: Partial<HeroErrorBody> & { message?: string | string[] },
  ) {
    super(Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? `HTTP ${status}`));
  }
}
/** The server couldn't be reached at all. */
export class OfflineError extends Error {}

const TOKEN_KEY = 'slightly-heroic.guest-token';

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new OfflineError("Can't reach the Guild.");
  }
  const body = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body ?? {});
  return body as T;
}

/** The device's guest token, creating a guest account on first use. */
async function guestToken(): Promise<string> {
  const saved = await secret.get(TOKEN_KEY);
  if (saved) return saved;
  const { token } = await request<GuestAuthResponse>('/auth/guest', { method: 'POST' });
  await secret.set(TOKEN_KEY, token);
  return token;
}

/** Signed-in request; a token the server no longer knows (database reset) is replaced once. */
async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await request<T>(path, init, await guestToken());
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401)) throw err;
    await secret.remove(TOKEN_KEY);
    return request<T>(path, init, await guestToken());
  }
}

const post = <T>(path: string, body: unknown) => authed<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  me: () => authed<AccountDto>('/me'),
  myHeroes: () => authed<HeroDto[]>('/characters'),
  departedHeroes: () => authed<DepartedHeroDto[]>('/characters/departed'),
  playHero: (id: string) => authed<HeroDto>(`/characters/${id}/play`, { method: 'POST' }),
  deleteHero: (id: string, confirmName: string) =>
    authed<DepartedHeroDto>(`/characters/${id}`, { method: 'DELETE', body: JSON.stringify({ confirmName }) }),
  restoreHero: (id: string) => authed<HeroDto>(`/characters/${id}/restore`, { method: 'POST' }),
  createHero: (body: CreateHeroRequest) => authed<HeroDto>('/characters', { method: 'POST', body: JSON.stringify(body) }),
  inventory: (heroId: string) => authed<InventoryDto>(`/characters/${heroId}/inventory`),
  equip: (heroId: string, itemId: string) => post<InventoryDto>(`/characters/${heroId}/equip`, { itemId }),
  unequip: (heroId: string, slot: EquipSlotKey) => post<InventoryDto>(`/characters/${heroId}/unequip`, { slot }),
  setAbilities: (heroId: string, abilities: string[]) => post<InventoryDto>(`/characters/${heroId}/abilities`, { abilities }),
  setPassive: (heroId: string, passive: string) => post<InventoryDto>(`/characters/${heroId}/passive`, { passive }),
  sell: (heroId: string, itemId: string) => post<InventoryDto>(`/characters/${heroId}/sell`, { itemId }),
  markSeen: (heroId: string, itemIds?: string[]) => post<InventoryDto>(`/characters/${heroId}/seen`, { itemIds }),
  dungeons: (heroId: string) => authed<DungeonsDto>(`/characters/${heroId}/dungeons`),
  dungeonEnter: (heroId: string, dungeon: string) => post<DungeonsDto>(`/characters/${heroId}/dungeons/enter`, { dungeon }),
  dungeonFight: (heroId: string) => post<DungeonFightStartDto>(`/characters/${heroId}/dungeons/fight`, {}),
  dungeonFinish: (heroId: string, battleId: string, body: BattleFinishRequest) =>
    post<DungeonRoomResultDto>(`/characters/${heroId}/dungeons/fight/${battleId}/finish`, body),
  dungeonChoose: (heroId: string, choice: string) => post<DungeonChoiceDto>(`/characters/${heroId}/dungeons/choose`, { choice }),
  dungeonAbandon: (heroId: string) => post<DungeonsDto>(`/characters/${heroId}/dungeons/abandon`, {}),
  tavern: (heroId: string) => authed<TavernDto>(`/characters/${heroId}/tavern`),
  tavernAccept: (heroId: string, offerId: string) => post<TavernDto>(`/characters/${heroId}/tavern/accept`, { offerId }),
  tavernReroll: (heroId: string) => post<TavernDto>(`/characters/${heroId}/tavern/reroll`, {}),
  tavernMeal: (heroId: string) => post<TavernDto>(`/characters/${heroId}/tavern/meal`, {}),
  tavernRetreat: (heroId: string) => post<TavernRetreatDto>(`/characters/${heroId}/tavern/retreat`, {}),
  tavernScene: (heroId: string, choice: string) => post<TavernSceneDto>(`/characters/${heroId}/tavern/scene`, { choice }),
  tavernFight: (heroId: string) => post<TavernFightStartDto>(`/characters/${heroId}/tavern/fight`, {}),
  tavernFinish: (heroId: string, battleId: string, body: BattleFinishRequest) =>
    post<TavernFightResultDto>(`/characters/${heroId}/tavern/fight/${battleId}/finish`, body),
  checkName: (name: string, signal?: AbortSignal) =>
    request<NameCheckResponse>(`/characters/name-available?name=${encodeURIComponent(name)}`, { signal }),
};

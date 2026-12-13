import type { PlayerAction } from '@slightly-heroic/combat';

const MAX_ACTIONS = 3000;
const MAX_BATTLE_MS = 5 * 60_000;

/** Keep only well-formed actions, in time order. Anything odd is dropped, not trusted. */
export function cleanActions(raw: unknown): PlayerAction[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ACTIONS) return null;
  const out: PlayerAction[] = [];
  for (const a of raw as Record<string, unknown>[]) {
    const at = Number(a?.at);
    if (!Number.isFinite(at) || at < 0 || at > MAX_BATTLE_MS) return null;
    if (a.type === 'USE_ABILITY' && typeof a.abilityId === 'string') out.push({ at, type: 'USE_ABILITY', abilityId: a.abilityId.slice(0, 40) });
    else if (a.type === 'SET_TARGET' && typeof a.targetId === 'string') out.push({ at, type: 'SET_TARGET', targetId: a.targetId.slice(0, 40) });
    else if (a.type === 'SET_AUTO' && typeof a.enabled === 'boolean') out.push({ at, type: 'SET_AUTO', enabled: a.enabled });
    else return null;
  }
  return out.sort((x, y) => x.at - y.at);
}

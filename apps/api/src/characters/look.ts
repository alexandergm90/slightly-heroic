import { HERO_BODIES, HERO_CLASS_KEYS, HERO_GENDERS, HERO_RACES, type HeroLookDto } from '@slightly-heroic/shared';

const COSMETIC_KEYS = ['hair', 'hairColour', 'brow'] as const;
const NULLABLE_KEYS = ['beard', 'accessory'] as const;
const KEY = /^[a-z][a-z0-9_]{0,31}$/;

const oneOf = <T extends string>(xs: readonly T[], v: unknown): v is T => typeof v === 'string' && (xs as readonly string[]).includes(v);
const smallInt = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 20;

/**
 * Checks a look from the client and returns a clean copy (unknown keys dropped), or null.
 * Cosmetic keys only need to look like art keys; the client falls back to defaults for unknown ones.
 */
export function parseLook(input: unknown): HeroLookDto | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  if (!oneOf(HERO_RACES, v.race) || !oneOf(HERO_GENDERS, v.gender) || !oneOf(HERO_BODIES, v.body) || !oneOf(HERO_CLASS_KEYS, v.cls)) return null;
  if (!smallInt(v.skinTone) || !smallInt(v.goblinFace ?? 0) || typeof (v.showHelmet ?? true) !== 'boolean') return null;
  const look: HeroLookDto = {
    race: v.race,
    gender: v.gender,
    body: v.body,
    cls: v.cls,
    skinTone: v.skinTone as number,
    goblinFace: (v.goblinFace as number | undefined) ?? 0,
    showHelmet: (v.showHelmet as boolean | undefined) ?? true,
  };
  for (const k of COSMETIC_KEYS) {
    if (v[k] === undefined) continue;
    if (typeof v[k] !== 'string' || !KEY.test(v[k])) return null;
    look[k] = v[k];
  }
  for (const k of NULLABLE_KEYS) {
    if (v[k] === undefined) continue;
    if (v[k] !== null && (typeof v[k] !== 'string' || !KEY.test(v[k]))) return null;
    look[k] = v[k] as string | null;
  }
  return look;
}

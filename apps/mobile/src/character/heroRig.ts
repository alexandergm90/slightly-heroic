import type { EquippedDto, HeroLookDto } from '@slightly-heroic/shared';
import { ITEMS as GEAR } from '@slightly-heroic/game-data';
import { CLASS_KITS, dress, wornLoadout } from '../combat/equipment';
import type { PuppetRig } from '../combat/rigs';
import { lookChoices, type Draft } from './creation';
import { dressedHero, raceRig } from './races';

const cache = new Map<string, PuppetRig>();

/**
 * The rig for a saved hero, dressed in what they're wearing. Heroes from older servers (no
 * `equipped`) get their class starter outfit.
 *
 * Cached by look + equipment, so every screen gets the same rig object until the hero actually
 * changes clothes: an XP or gold update doesn't rebuild the town or HUD puppets.
 */
export function heroRig(look: HeroLookDto, equipped?: EquippedDto, armed = true): PuppetRig {
  const key = JSON.stringify([look, equipped ?? null, armed]);
  const hit = cache.get(key);
  if (hit) return hit;
  const d = look as unknown as Draft;
  let rig: PuppetRig;
  if (!equipped) {
    rig = dressedHero(d.race, d.gender, d.body, d.cls, 'starter', d.showHelmet, lookChoices(d), armed);
  } else {
    const base = { ...raceRig(d.race, d.gender, d.body, lookChoices(d)), ranged: CLASS_KITS[d.cls].ranged };
    const loadout = wornLoadout(equipped, (id) => GEAR[id]?.visual, d.showHelmet);
    rig = dress(base, 'hero', armed ? loadout : { ...loadout, mainHand: null, offHand: null });
  }
  if (cache.size > 24) cache.delete(cache.keys().next().value!);
  cache.set(key, rig);
  return rig;
}

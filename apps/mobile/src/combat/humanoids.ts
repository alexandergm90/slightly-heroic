import { raceRig } from '../character/races';
import { dress } from './equipment';
import { HUMANOIDS, type HumanoidDef } from './humanoidLooks';
import { RIGS, type PuppetRig } from './rigs';
import { UNDEAD_RIGS } from './undeadRigs';

function build(def: HumanoidDef): PuppetRig {
  const base = raceRig(def.race, def.gender, def.body, def.look);
  const rig: PuppetRig = { ...base, ranged: def.ranged, barks: def.barks, reach: def.reach, ...(def.build ? { build: { ...base.build!, ...def.build } } : {}) };
  if (def.height) rig.height = def.height;
  if (def.faceOverlay) rig.appearance = { ...base.appearance, accessory: def.faceOverlay };
  if (def.specialProps) {
    rig.specialProps = Object.fromEntries(
      Object.entries(def.specialProps).map(([id, mainHand]) => [id, dress(rig, 'hero', { mainHand }).mainHand!]),
    );
  }
  return dress(rig, 'hero', def.loadout);
}

const built = new Map<string, PuppetRig>();

/** The rig an enemy (or summon) is drawn with: a humanoid on the hero body, or one of RIGS. */
export function enemyRig(key: string): PuppetRig {
  const def = HUMANOIDS[key];
  if (!def) return RIGS[key] ?? UNDEAD_RIGS[key] ?? RIGS.goblin!;
  let rig = built.get(key);
  if (!rig) built.set(key, (rig = build(def)));
  return rig;
}

/** Whether a rig key exists (for the content checks). */
export function hasEnemyRig(key: string): boolean {
  return key in HUMANOIDS || key in RIGS || key in UNDEAD_RIGS;
}

export const HUMANOID_KEYS = Object.keys(HUMANOIDS);

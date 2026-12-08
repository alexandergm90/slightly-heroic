import { HERO_RIG, RIGS, type PuppetRig } from './rigs';

export interface Slot {
  id: string;
  rig: PuppetRig;
  size: number;
  /** Home position (feet). */
  x: number;
  y: number;
  /** How close the hero stands to fight this one in melee. */
  reach: number;
}

export interface SceneLayout {
  groundY: number;
  sceneScale: number;
  hero: Slot;
  enemies: Slot[];
}

/**
 * Where everyone stands. Hero on the left, enemies on the right; with more
 * enemies they spread out and step up/down the cave floor so nobody hides
 * behind anybody, and everything scales down a little to fit.
 */
export function layoutScene(
  w: number,
  h: number,
  enemies: { id: string; rig: string; size?: number }[],
): SceneLayout {
  const groundY = h * 0.8;
  const biggest = Math.max(...enemies.map((e) => e.size ?? 1));
  const crowd = enemies.length >= 3 ? 0.8 : enemies.length === 2 ? 0.9 : 1;
  const bossShrink = biggest > 1.3 ? 0.82 : 1;
  const sceneScale = Math.min((h * 0.4) / HERO_RIG.height, w / 330) * crowd * bossShrink;

  // [x as fraction of width, y offset as fraction of height]
  const spots: Record<number, [number, number][]> = {
    1: [[biggest > 1.3 ? 0.72 : 0.68, 0]],
    2: [
      [0.6, 0.02],
      [0.86, -0.05],
    ],
    3: [
      [0.56, 0.035],
      [0.74, -0.045],
      [0.9, 0.05],
    ],
  };
  const chosen = spots[Math.min(enemies.length, 3)]!;

  const hero: Slot = {
    id: 'hero',
    rig: HERO_RIG,
    size: 1,
    x: w * (biggest > 1.3 ? 0.18 : 0.2),
    y: groundY,
    reach: 0,
  };

  return {
    groundY,
    sceneScale,
    hero,
    enemies: enemies.map((e, i) => {
      const [fx, fy] = chosen[i] ?? chosen[chosen.length - 1]!;
      const size = e.size ?? 1;
      return {
        id: e.id,
        rig: RIGS[e.rig] ?? RIGS.goblin!,
        size,
        x: w * fx,
        y: groundY + h * fy,
        reach: (52 + 30 * size) * sceneScale,
      };
    }),
  };
}

/** Top of a character's head on screen. */
export function headTop(slot: Slot, sceneScale: number, y = slot.y): number {
  return y - slot.rig.height * slot.rig.scale * slot.size * sceneScale;
}

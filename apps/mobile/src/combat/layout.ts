import { enemyRig } from './humanoids';
import { HERO_RIG, type PuppetRig } from './rigs';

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
  /** What the encounter is framed as. */
  framing: Framing;
}

export type Framing = 'duel' | 'pair' | 'group' | 'boss';

/** On-screen height of a character, in px. */
export function screenHeight(rig: PuppetRig, size: number, sceneScale: number): number {
  return rig.height * rig.scale * size * sceneScale;
}

/**
 * Camera framing per encounter. Characters are sized relative to the battlefield
 * height so equipment reads clearly:
 *  - duel:  hero ≈ 52% of the scene height
 *  - pair:  hero ≈ 46%
 *  - group: hero ≈ 40%, enemies staggered on two depths
 *  - boss:  the boss ≈ 72%, hero ≈ 40%
 * Narrow/wide screens are also limited by width so nobody gets cut off.
 */
const FRAMES: Record<
  Framing,
  {
    heroFrac: number;
    widthUnits: number;
    ground: number;
    heroX: number;
    spots: [number, number][];
  }
> = {
  // spots: [x as fraction of width, y offset as fraction of height]
  duel: {
    heroFrac: 0.52,
    widthUnits: 225,
    ground: 0.86,
    heroX: 0.27,
    spots: [[0.72, 0]],
  },
  pair: {
    heroFrac: 0.46,
    widthUnits: 250,
    ground: 0.86,
    heroX: 0.2,
    spots: [
      [0.6, 0.015],
      [0.85, -0.045],
    ],
  },
  group: {
    heroFrac: 0.4,
    widthUnits: 280,
    ground: 0.87,
    heroX: 0.16,
    spots: [
      [0.55, 0.02],
      [0.74, -0.06],
      [0.88, 0.03],
    ],
  },
  boss: {
    heroFrac: 0,
    widthUnits: 250,
    ground: 0.88,
    heroX: 0.2,
    spots: [[0.7, 0]],
  },
};

/**
 * Where everyone stands. Hero on the left, enemies on the right; with more
 * enemies they spread out and step up/down the cave floor so nobody hides
 * behind anybody.
 */
export function layoutScene(w: number, h: number, enemies: { id: string; rig: string; size?: number }[]): SceneLayout {
  const biggest = Math.max(...enemies.map((e) => e.size ?? 1));
  const framing: Framing = biggest > 1.3 ? 'boss' : enemies.length >= 3 ? 'group' : enemies.length === 2 ? 'pair' : 'duel';
  const f = FRAMES[framing];
  const groundY = h * f.ground;
  const rigs = enemies.map((e) => enemyRig(e.rig));
  const beastPair = framing === 'pair' && rigs.every((rig) => rig.halfWidth);

  let byHeight: number;
  let widthUnits = f.widthUnits;
  if (framing === 'boss') {
    const rig = rigs[enemies.findIndex((e) => (e.size ?? 1) === biggest)]!;
    byHeight = (h * 0.72) / (rig.height * rig.scale * biggest);
    // A low, broad boss can fill the frame sideways before reaching the usual height.
    if (rig.halfWidth) {
      widthUnits = Math.max(widthUnits, (rig.halfWidth * rig.scale * biggest) / (1 - f.spots[0]![0]));
      byHeight = Math.min(byHeight, (h * 0.55) / HERO_RIG.height);
    }
  } else {
    byHeight = (h * f.heroFrac) / HERO_RIG.height;
    if (beastPair) widthUnits = 390;
    else if (rigs.some((rig) => rig.halfWidth)) widthUnits = framing === 'duel' ? 280 : 340;
  }
  const sceneScale = Math.min(byHeight, w / widthUnits);

  const hero: Slot = {
    id: 'hero',
    rig: HERO_RIG,
    size: 1,
    x: w * f.heroX,
    y: groundY,
    reach: 0,
  };

  return {
    groundY,
    sceneScale,
    framing,
    hero,
    enemies: enemies.map((e, i) => {
      const [fx, fy] = f.spots[i] ?? f.spots[f.spots.length - 1]!;
      const size = e.size ?? 1;
      const rig = rigs[i]!;
      const rear = (rig.halfWidth ?? 0) * rig.scale * size * sceneScale;
      return {
        id: e.id,
        rig,
        size,
        x: Math.min(w * (beastPair && i === 0 ? 0.51 : fx), w - rear),
        y: groundY + h * fy,
        reach: (rig.reach ?? 50 + 28 * size) * sceneScale,
      };
    }),
  };
}

/** Top of a character's head on screen. */
export function headTop(slot: Slot, sceneScale: number, y = slot.y): number {
  return y - slot.rig.height * slot.rig.scale * slot.size * sceneScale;
}

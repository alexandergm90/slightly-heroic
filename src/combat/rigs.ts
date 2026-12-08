/**
 * Modular 2D puppet rigs.
 *
 * Every character is built from the same slots (legs, torso, arms, head,
 * held items, headgear). Each slot is a list of simple shapes drawn in the
 * slot's local space, rotated around the slot's pivot. Swapping equipment
 * later = swapping the shapes in a slot.
 *
 * Coordinates: origin at the feet (centre), character faces RIGHT, y grows
 * downward (Skia), so the head sits at negative y.
 */

export type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r?: number; color: string; outline?: boolean }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string; outline?: boolean }
  | { kind: 'oval'; x: number; y: number; w: number; h: number; color: string; outline?: boolean }
  | { kind: 'path'; d: string; color: string; outline?: boolean; stroke?: number };

export interface Part {
  /** Rotation pivot, in puppet space. */
  pivot: { x: number; y: number };
  shapes: Shape[];
}

export interface PuppetRig {
  /** Overall size multiplier (bosses get big numbers here). */
  scale: number;
  /** Approximate height in puppet units, used to place HP bars / numbers. */
  height: number;
  /** Desynchronises idle breathing between characters. */
  idlePhase: number;
  legBack: Part;
  legFront: Part;
  torso: Part;
  armBack: Part;
  armFront: Part;
  head: Part;
  /** Open eyes, hidden on death. Drawn inside the head. */
  eyes: Shape[];
  /** X-eyes / knocked-out face shown on death. */
  deadEyes: Shape[];
  /** Held in the front hand, in arm space. */
  mainHand?: Shape[];
  /** Held in the back hand, in arm space. */
  offHand?: Shape[];
  /** Hat / helmet, attached to the head. Pops off on death. */
  headgear?: Shape[];
  /** A tooth flies out on death. Essential. */
  losesTooth?: boolean;
}

const OUTLINE = '#2b1d14';
export const OUTLINE_COLOR = OUTLINE;

const deadX = (cx: number, cy: number, s = 3.5): Shape[] => [
  { kind: 'path', d: `M${cx - s} ${cy - s} L${cx + s} ${cy + s} M${cx + s} ${cy - s} L${cx - s} ${cy + s}`, color: OUTLINE, stroke: 2.2 },
];

// ─── Sir Placeholder ────────────────────────────────────────────────────────
// A poorly equipped hero: cooking-pot helmet, rusty sword, a plank for a shield.
const skin = '#f0c8a0';
const tunic = '#5b7fb5';
const trousers = '#6b4f3a';
const boots = '#3d2a1e';

export const HERO_RIG: PuppetRig = {
  scale: 1,
  height: 118,
  idlePhase: 0,
  legBack: {
    pivot: { x: -4, y: -40 },
    shapes: [
      { kind: 'rect', x: -10, y: -42, w: 12, h: 36, r: 4, color: trousers },
      { kind: 'rect', x: -12, y: -10, w: 17, h: 10, r: 4, color: boots },
    ],
  },
  legFront: {
    pivot: { x: 5, y: -40 },
    shapes: [
      { kind: 'rect', x: -1, y: -42, w: 12, h: 36, r: 4, color: trousers },
      { kind: 'rect', x: -2, y: -10, w: 17, h: 10, r: 4, color: boots },
    ],
  },
  torso: {
    pivot: { x: 0, y: -40 },
    shapes: [
      { kind: 'rect', x: -16, y: -80, w: 32, h: 44, r: 9, color: tunic },
      { kind: 'rect', x: -16, y: -46, w: 32, h: 6, r: 2, color: '#4a3020' }, // belt
      { kind: 'rect', x: -3, y: -47, w: 7, h: 8, r: 1, color: '#c9a227' }, // buckle
    ],
  },
  armBack: {
    pivot: { x: -8, y: -74 },
    shapes: [{ kind: 'rect', x: -13, y: -77, w: 10, h: 34, r: 5, color: tunic }],
  },
  offHand: [
    // A plank. With a nail.
    { kind: 'rect', x: -18, y: -58, w: 12, h: 34, r: 2, color: '#a0754a' },
    { kind: 'circle', cx: -12, cy: -52, r: 1.6, color: '#777' },
  ],
  armFront: {
    pivot: { x: 8, y: -74 },
    shapes: [
      { kind: 'rect', x: 3, y: -77, w: 10, h: 32, r: 5, color: tunic },
      { kind: 'circle', cx: 8, cy: -44, r: 5.5, color: skin },
    ],
  },
  mainHand: [
    // Rusty Work Sword, held forward from the fist.
    { kind: 'rect', x: 5, y: -48, w: 6, h: 8, r: 1, color: '#5a3b22' }, // grip
    { kind: 'rect', x: 11, y: -50, w: 4, h: 12, r: 1, color: '#8a6d3b' }, // guard
    { kind: 'path', d: 'M15 -47 L50 -46 L56 -44 L50 -42 L15 -41 Z', color: '#b5a48a' }, // blade
    { kind: 'circle', cx: 30, cy: -44, r: 1.8, color: '#9b5a2a', outline: false }, // rust
    { kind: 'circle', cx: 41, cy: -45, r: 1.3, color: '#9b5a2a', outline: false },
  ],
  head: {
    pivot: { x: 0, y: -82 },
    shapes: [
      { kind: 'circle', cx: 2, cy: -98, r: 17, color: skin },
      { kind: 'circle', cx: 17, cy: -95, r: 4, color: '#e8b088' }, // nose
      { kind: 'path', d: 'M6 -87 Q11 -84 15 -88', color: OUTLINE, stroke: 1.8 }, // hopeful smile
    ],
  },
  eyes: [
    { kind: 'circle', cx: 9, cy: -101, r: 3.6, color: '#fff' },
    { kind: 'circle', cx: 10.5, cy: -101, r: 1.8, color: '#1a1a1a', outline: false },
  ],
  deadEyes: deadX(9, -101),
  headgear: [
    // Cooking pot, slightly too big.
    { kind: 'rect', x: -18, y: -124, w: 38, h: 20, r: 4, color: '#8d939b' },
    { kind: 'rect', x: -22, y: -108, w: 46, h: 5, r: 2, color: '#6d737b' },
    { kind: 'rect', x: 20, y: -121, w: 9, h: 4, r: 2, color: '#3d3d3d' }, // handle
  ],
};

// ─── Goblin ─────────────────────────────────────────────────────────────────
// Small, green, wearing a tie. Disproportionately confident.
const gSkin = '#7fb04a';
const gDark = '#5d8a34';
const rag = '#8a6a4a';

export const GOBLIN_RIG: PuppetRig = {
  scale: 0.9,
  height: 108,
  idlePhase: 1.7,
  legBack: {
    pivot: { x: -4, y: -30 },
    shapes: [
      { kind: 'rect', x: -10, y: -32, w: 10, h: 28, r: 4, color: gDark },
      { kind: 'oval', x: -13, y: -8, w: 18, h: 9, color: gDark },
    ],
  },
  legFront: {
    pivot: { x: 4, y: -30 },
    shapes: [
      { kind: 'rect', x: -1, y: -32, w: 10, h: 28, r: 4, color: gSkin },
      { kind: 'oval', x: -2, y: -8, w: 18, h: 9, color: gSkin },
    ],
  },
  torso: {
    pivot: { x: 0, y: -30 },
    shapes: [
      { kind: 'oval', x: -19, y: -72, w: 38, h: 46, color: gSkin }, // pot belly
      { kind: 'path', d: 'M-17 -42 L17 -42 L14 -27 L-14 -27 Z', color: rag }, // loincloth
      { kind: 'path', d: 'M-2 -70 L4 -70 L6 -50 L1 -44 L-4 -50 Z', color: '#c0392b' }, // the tie
      { kind: 'rect', x: -3, y: -72, w: 8, h: 5, r: 1, color: '#962d22' }, // knot
    ],
  },
  armBack: {
    pivot: { x: -10, y: -64 },
    shapes: [
      { kind: 'rect', x: -14, y: -67, w: 8, h: 30, r: 4, color: gDark },
      { kind: 'circle', cx: -10, cy: -37, r: 5, color: gDark },
    ],
  },
  armFront: {
    pivot: { x: 9, y: -64 },
    shapes: [
      { kind: 'rect', x: 5, y: -67, w: 8, h: 28, r: 4, color: gSkin },
      { kind: 'circle', cx: 9, cy: -38, r: 5.5, color: gSkin },
    ],
  },
  mainHand: [
    // A club, or possibly a table leg.
    { kind: 'path', d: 'M8 -36 L42 -46 Q52 -48 50 -38 Q48 -31 40 -33 L9 -31 Z', color: '#8b5a2b' },
    { kind: 'circle', cx: 44, cy: -40, r: 1.6, color: '#5a3a1a', outline: false },
  ],
  head: {
    pivot: { x: 0, y: -72 },
    shapes: [
      // Ears first so the head overlaps them.
      { kind: 'path', d: 'M-14 -92 L-40 -104 L-16 -82 Z', color: gSkin },
      { kind: 'path', d: 'M6 -96 L22 -122 L16 -90 Z', color: gDark },
      { kind: 'oval', x: -18, y: -110, w: 38, h: 36, color: gSkin },
      { kind: 'path', d: 'M16 -94 Q34 -90 20 -84 Z', color: gDark }, // long nose
      { kind: 'path', d: 'M2 -82 Q12 -74 20 -82 Z', color: '#3a1a1a' }, // confident grin
      { kind: 'rect', x: 8, y: -83, w: 4, h: 4, r: 1, color: '#f5f0dc' }, // the tooth (for now)
      { kind: 'path', d: 'M0 -104 L14 -100', color: OUTLINE, stroke: 2.4 }, // smug brow
    ],
  },
  eyes: [
    { kind: 'oval', x: 3, y: -101, w: 9, h: 7, color: '#fff7c2' },
    { kind: 'circle', cx: 9, cy: -97.5, r: 1.8, color: '#1a1a1a', outline: false },
  ],
  deadEyes: deadX(8, -97),
  losesTooth: true,
};

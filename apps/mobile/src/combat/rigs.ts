import type { PartId } from './art/manifest';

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
  /** An illustrated part. `dx`/`dy` shift art drawn for another body onto this one (see equipment.ts). */
  | { kind: 'image'; part: PartId; dx?: number; dy?: number; tint?: Tint | null; clip?: { x: number; y: number; width: number; height: number } }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r?: number; color: string; outline?: boolean }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string; outline?: boolean }
  | { kind: 'oval'; x: number; y: number; w: number; h: number; color: string; outline?: boolean }
  | { kind: 'path'; d: string; color: string; outline?: boolean; stroke?: number };

/** Painted bodies on the hero frame, without hero skin or underclothes. */
export type UndeadBody = 'skeleton' | 'zombie';
export type Tint = [number, number, number];

export interface Appearance {
  hair?: PartId;
  beard?: PartId;
  face?: PartId;
  /** RGB multipliers. Face inherits the body tint unless overridden. */
  tints?: Partial<Record<'hair' | 'beard' | 'face', Tint>>;
  /** Hair drawn instead of `hair` while headgear is worn, so big hair doesn't poke through hats. */
  hatHair?: PartId;
  /** Long hair and ponytails, in head space but drawn behind the whole body. Kept under hats. */
  hairBack?: PartId;
  /** Fringe over the forehead, drawn over the eyes and under the hat. */
  hairFront?: PartId;
  /** Side locks and braids that stay visible over hats. */
  hairSide?: PartId;
  /** Ears drawn over the headgear (elves). Skin-tinted. */
  ears?: PartId;
  /** Jewellery or a patch, untinted, drawn over the ears and headgear. */
  accessory?: PartId;
}

/**
 * Body proportions on the shared hero frame. Each limb is stretched around its own pivot, and the
 * pivots move with the parts they hang off, so armour overlays and held items follow automatically.
 * 1 = the human frame as drawn. Keep each factor within about ±20% or painted outlines visibly thicken.
 */
export interface Build {
  legLength: number;
  legWidth: number;
  torsoWidth: number;
  torsoLength: number;
  armScale: number;
  headScale: number;
}

export interface Part {
  /** Rotation pivot, in puppet space. */
  pivot: { x: number; y: number };
  shapes: Shape[];
  /** Untinted underclothes over the skin, hidden when armour covers the base. */
  under?: PartId;
  armour?: { part: PartId; coversBase: boolean };
}

export interface PuppetRig {
  fallback?: PuppetRig;
  skin?: Tint;
  appearance?: Appearance;
  cape?: Shape[];
  outfit?: Shape[];
  grip?: Shape[];
  tooth?: Shape[];
  hurt?: Shape[];
  dizzy?: Shape[];
  wide?: Shape[];
  /** Victory face. */
  happy?: Shape[];
  /** Low-HP face. */
  worried?: Shape[];
  rage?: Shape[];
  /** Race and body-type proportions (player heroes only). */
  build?: Build;
  /** Overall size multiplier (bosses get big numbers here). */
  scale: number;
  /** Approximate height in puppet units, used to place HP bars / numbers. */
  height: number;
  /** Horizontal space from the origin to the outermost tail or snout. */
  halfWidth?: number;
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
  /** Override the held item only during the matching windup. */
  specialProps?: Record<string, Shape[]>;
  /** Held in the back hand, in arm space. */
  offHand?: Shape[];
  /** Hat / helmet, attached to the head. Pops off on death. */
  headgear?: Shape[];
  /** A tooth flies out on death. Essential. */
  losesTooth?: boolean;
  /** Centre of the eyes, so they can widen before a big hit. */
  eyeCenter: { x: number; y: number };
  /** Draw-the-bow pose for ranged attackers instead of a melee swing. */
  ranged?: boolean;
  throwsDynamite?: boolean;
  /** Position of the second grip on a two-handed prop, in wrist space. */
  rearGrip?: { x: number; y: number };
  /** Charges specials as a stomping royal tantrum; the crown slips over the eyes when stunned. */
  tantrums?: boolean;
  /** Thrown off (in place of the headgear) when its fight changes phase: Grubbert's crown. */
  phaseProp?: PartId;
  /** How far in front of it a melee attacker stands, in puppet units (default: from its size). */
  reach?: number;
  /** Its own lines, in place of the generic enemy barks. */
  barks?: Barks;
  /** Hovers and bobs instead of standing, with no ground shadow (ghosts, a flying skull). */
  flying?: boolean;
  /** Bone heap colour for a skeleton waiting to reassemble. */
  pileTint?: Tint;
  /** Parts that come off in a split and stay off if destroyed, by the piece's summon id (Sir Restin). */
  pieces?: Record<string, ('head' | 'armFront' | 'mainHand' | 'offHand')[]>;
}

/** What an enemy says: when hurt, beaten, low, winning, charging a special, and stunned mid-charge. */
export interface Barks {
  ouch?: string[];
  death?: string[];
  low?: string[];
  win?: string[];
  charging?: string[];
  stunned?: string[];
  /** On a dodge, when blinded, and when the hero's chicken turns up. */
  dodge?: string[];
  blind?: string[];
  chicken?: string[];
  /** Getting back up (a skeleton reassembling), and falling to pieces. */
  rise?: string[];
  split?: string[];
}

const withBarks = (barks: Barks, rig: PuppetRig): PuppetRig => ({ ...rig, barks });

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

const HERO_BASE: PuppetRig = {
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
  eyeCenter: { x: 9, y: -101 },
  headgear: [
    // Cooking pot, slightly too big.
    { kind: 'rect', x: -18, y: -124, w: 38, h: 20, r: 4, color: '#8d939b' },
    { kind: 'rect', x: -22, y: -108, w: 46, h: 5, r: 2, color: '#6d737b' },
    { kind: 'rect', x: 20, y: -121, w: 9, h: 4, r: 2, color: '#3d3d3d' }, // handle
  ],
};

// ─── Goblins ────────────────────────────────────────────────────────────────
// Small, green, disproportionately confident. One base body, dressed per role.

interface GoblinOptions {
  skin?: string;
  dark?: string;
  idlePhase?: number;
  scale?: number;
  /** Torso extras drawn over the belly (tie, lanyard, cape clasp...). */
  outfit?: Shape[];
  mainHand?: Shape[];
  offHand?: Shape[];
  headgear?: Shape[];
  /** Drawn behind everything (a cape). */
  back?: Shape[];
  ranged?: boolean;
}

function goblin(o: GoblinOptions = {}): PuppetRig {
  const skin = o.skin ?? '#7fb04a';
  const dark = o.dark ?? '#5d8a34';
  const rag = '#8a6a4a';
  return {
    scale: o.scale ?? 0.9,
    height: 108,
    idlePhase: o.idlePhase ?? 1.7,
    legBack: {
      pivot: { x: -4, y: -30 },
      shapes: [
        ...(o.back ?? []),
        { kind: 'rect', x: -10, y: -32, w: 10, h: 28, r: 4, color: dark },
        { kind: 'oval', x: -13, y: -8, w: 18, h: 9, color: dark },
      ],
    },
    legFront: {
      pivot: { x: 4, y: -30 },
      shapes: [
        { kind: 'rect', x: -1, y: -32, w: 10, h: 28, r: 4, color: skin },
        { kind: 'oval', x: -2, y: -8, w: 18, h: 9, color: skin },
      ],
    },
    torso: {
      pivot: { x: 0, y: -30 },
      shapes: [
        { kind: 'oval', x: -19, y: -72, w: 38, h: 46, color: skin }, // pot belly
        { kind: 'path', d: 'M-17 -42 L17 -42 L14 -27 L-14 -27 Z', color: rag }, // loincloth
        ...(o.outfit ?? []),
      ],
    },
    armBack: {
      pivot: { x: -10, y: -64 },
      shapes: [
        { kind: 'rect', x: -14, y: -67, w: 8, h: 30, r: 4, color: dark },
        { kind: 'circle', cx: -10, cy: -37, r: 5, color: dark },
      ],
    },
    offHand: o.offHand,
    armFront: {
      pivot: { x: 9, y: -64 },
      shapes: [
        { kind: 'rect', x: 5, y: -67, w: 8, h: 28, r: 4, color: skin },
        { kind: 'circle', cx: 9, cy: -38, r: 5.5, color: skin },
      ],
    },
    mainHand: o.mainHand,
    head: {
      pivot: { x: 0, y: -72 },
      shapes: [
        // Ears first so the head overlaps them.
        { kind: 'path', d: 'M-14 -92 L-40 -104 L-16 -82 Z', color: skin },
        { kind: 'path', d: 'M6 -96 L22 -122 L16 -90 Z', color: dark },
        { kind: 'oval', x: -18, y: -110, w: 38, h: 36, color: skin },
        { kind: 'path', d: 'M16 -94 Q34 -90 20 -84 Z', color: dark }, // long nose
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
    eyeCenter: { x: 8, y: -97.5 },
    headgear: o.headgear,
    losesTooth: true,
    ranged: o.ranged,
  };
}

const tie: Shape[] = [
  { kind: 'path', d: 'M-2 -70 L4 -70 L6 -50 L1 -44 L-4 -50 Z', color: '#c0392b' },
  { kind: 'rect', x: -3, y: -72, w: 8, h: 5, r: 1, color: '#962d22' },
];
const club: Shape[] = [
  // A club, or possibly a table leg.
  { kind: 'path', d: 'M8 -36 L42 -46 Q52 -48 50 -38 Q48 -31 40 -33 L9 -31 Z', color: '#8b5a2b' },
  { kind: 'circle', cx: 44, cy: -40, r: 1.6, color: '#5a3a1a', outline: false },
];

/** The 1v1 goblin: a tie and a club. */
const GOBLIN_BASE = goblin({ outfit: tie, mainHand: club });

/** Goblin Guard: a dented bucket helmet and a lid for a shield. */
const GUARD_BASE = goblin({
  skin: '#86a84a',
  dark: '#647f32',
  idlePhase: 0.6,
  outfit: [{ kind: 'rect', x: -16, y: -66, w: 32, h: 22, r: 6, color: '#7d7f86' }],
  mainHand: club,
  offHand: [{ kind: 'oval', x: -24, y: -52, w: 12, h: 30, color: '#9aa0a6' }],
  headgear: [
    { kind: 'rect', x: -17, y: -122, w: 34, h: 18, r: 3, color: '#7d7f86' },
    { kind: 'rect', x: -20, y: -108, w: 40, h: 4, r: 2, color: '#5e6066' },
  ],
});

/** Goblin Archer: hood, and a bow that has seen better days. */
const ARCHER_BASE = goblin({
  skin: '#8fbd57',
  dark: '#6a9a3a',
  idlePhase: 2.9,
  ranged: true,
  outfit: [{ kind: 'path', d: 'M-14 -70 L14 -70 L10 -46 L-10 -46 Z', color: '#4e6b3a' }],
  mainHand: [
    { kind: 'path', d: 'M14 -66 Q30 -42 14 -18', color: '#7a4f24', stroke: 3.5 },
    { kind: 'path', d: 'M14 -66 L14 -18', color: '#e8e2cc', stroke: 1 },
  ],
  headgear: [{ kind: 'path', d: 'M-20 -96 Q0 -132 22 -100 L18 -92 Q0 -116 -16 -90 Z', color: '#3f5a2e' }],
});

/** Goblin Intern: lanyard, oversized mug, endless enthusiasm. */
const INTERN_BASE = goblin({
  skin: '#9ccf63',
  dark: '#77a646',
  idlePhase: 4.2,
  scale: 0.8,
  outfit: [
    { kind: 'path', d: 'M-8 -70 L0 -52 L8 -70', color: '#3d6fb5', stroke: 2 },
    { kind: 'rect', x: -5, y: -54, w: 10, h: 12, r: 2, color: '#f4f1e6' },
  ],
  mainHand: [
    { kind: 'rect', x: 4, y: -48, w: 16, h: 18, r: 3, color: '#e9e4d4' }, // mug
    { kind: 'path', d: 'M20 -44 Q27 -40 20 -34', color: OUTLINE, stroke: 2.2 },
    { kind: 'rect', x: 6, y: -45, w: 12, h: 3, r: 1, color: '#6b3e1f', outline: false }, // coffee
  ],
});

/** King Grubbert the Inconvenient: crown, cape, and The Management Stick. */
const KING_BASE: PuppetRig = {
  ...goblin({
    skin: '#6fa040',
    dark: '#527a2c',
    idlePhase: 0.2,
    scale: 0.9,
    back: [{ kind: 'path', d: 'M-14 -70 L14 -70 L26 -4 L-30 -4 Z', color: '#7b2d8b' }],
    outfit: [
      { kind: 'rect', x: -14, y: -72, w: 28, h: 7, r: 3, color: '#f2f2f2' },
      { kind: 'circle', cx: 0, cy: -60, r: 4, color: '#f2c14e' },
    ],
    mainHand: [
      { kind: 'rect', x: 6, y: -60, w: 5, h: 42, r: 2, color: '#6b4423' },
      { kind: 'circle', cx: 8.5, cy: -62, r: 7, color: '#f2c14e' },
      { kind: 'circle', cx: 8.5, cy: -62, r: 3, color: '#c0392b', outline: false },
    ],
    headgear: [
      {
        kind: 'path',
        d: 'M-16 -106 L-18 -126 L-9 -116 L0 -130 L9 -116 L18 -126 L16 -106 Z',
        color: '#f2c14e',
      },
      { kind: 'circle', cx: 0, cy: -114, r: 2.5, color: '#3d6fb5', outline: false },
    ],
  }),
  height: 120,
  tantrums: true,
};

// The illustrated rigs share the same animation contract as the vector fallback.
function illustrated(
  base: PuppetRig,
  /** Rats are drawn on the goblin's frame (same boxes, same joints). */
  body: 'hero' | 'goblin' | 'giant_rat' | 'sewer_rat',
  {
    weapon,
    gear,
    shield,
    outfit,
    cape,
    skin,
  }: {
    weapon?: PartId;
    gear?: PartId;
    shield?: PartId;
    outfit?: PartId;
    cape?: PartId;
    skin?: PuppetRig['skin'];
  },
): PuppetRig {
  const img = (part?: PartId): Shape[] => (part ? [{ kind: 'image', part }] : []);
  const hero = body === 'hero';
  const limb = (slot: 'legBack' | 'legFront' | 'armBack' | 'armFront' | 'head' | 'torso', x: number, y: number): Part => ({
    pivot: { x, y },
    shapes: img(`characters/${body}/${slot}`),
    // The hero's body is bare skin; underclothes are a separate, untinted layer.
    under: hero && slot !== 'head' ? (`characters/hero/under_${slot}` as PartId) : undefined,
  });
  return {
    ...base,
    fallback: base,
    skin,
    cape: base.cape?.length && !cape ? base.cape : img(cape),
    outfit: img(outfit),
    legBack: limb('legBack', -5, hero ? -39 : -30),
    legFront: limb('legFront', 5, hero ? -39 : -30),
    torso: limb('torso', 0, hero ? -40 : -30),
    head: limb('head', 0, hero ? -79 : -71),
    armFront: limb('armFront', -14, hero ? -71 : -63),
    armBack: limb('armBack', 10, hero ? -71 : -63),
    mainHand: img(weapon),
    grip: img(`characters/${body}/grip`),
    offHand: img(shield),
    headgear: img(gear),
    eyeCenter: hero ? { x: 9, y: -97 } : { x: 8, y: -93 },
    eyes: img(`characters/${body}/eyes_open`),
    deadEyes: img(`characters/${body}/eyes_dead`),
    hurt: img(`characters/${body}/eyes_hurt`),
    dizzy: img(`characters/${body}/eyes_dizzy`),
    wide: img(`characters/${body}/eyes_wide`),
    happy: img(`characters/${body}/eyes_happy`),
    worried: img(`characters/${body}/eyes_worried`),
    tooth: hero ? undefined : img('characters/goblin/tooth'),
    rage: base.tantrums ? img('characters/goblin/rage') : undefined,
  };
}

// The human rig has no equipment. Appearance stays attached when hats fly off.
export const HERO_RIG: PuppetRig = {
  ...illustrated(HERO_BASE, 'hero', {}),
  appearance: {
    hair: 'characters/hero/hair',
    hatHair: 'characters/hero/hair_hat',
    beard: 'characters/hero/beard',
    face: 'characters/hero/face',
  },
};
export const GOBLIN_RIG = illustrated(GOBLIN_BASE, 'goblin', {
  weapon: 'items/goblin_club',
  outfit: 'characters/goblin/tie',
});
export const GOBLIN_GUARD_RIG = illustrated(GUARD_BASE, 'goblin', {
  weapon: 'items/goblin_club',
  gear: 'items/bucket_helmet',
  shield: 'items/pot_lid_shield',
  outfit: 'characters/goblin_guard/outfit',
  skin: [0.87, 0.9, 1],
});
export const GOBLIN_ARCHER_RIG = illustrated(ARCHER_BASE, 'goblin', {
  weapon: 'items/worn_bow',
  gear: 'items/green_hood',
  outfit: 'characters/goblin_archer/outfit',
  skin: [0.8, 1, 1.15],
});
const INTERN_BARKS: Barks = {
  ouch: ['Is this in my contract?!', "I'm just the intern!"],
  death: ['My internship!', 'Do I still get the reference letter?'],
};
export const GOBLIN_INTERN_RIG: PuppetRig = withBarks(INTERN_BARKS, illustrated(INTERN_BASE, 'goblin', {
  weapon: 'items/coffee_mug',
  outfit: 'characters/goblin_intern/outfit',
  skin: [1, 1.09, 1.2],
}));
// The rear fist is centred on (32, -48), the front grip on (-6, -41).
function carried(part: PartId): Shape[] {
  return [
    { kind: 'image', part, dx: 38, dy: -7, tint: null },
    { kind: 'image', part: 'characters/goblin/grip', dx: 38, dy: -7 },
  ];
}
export const MINER_RIG = illustrated({ ...GOBLIN_BASE, height: 126, scale: 0.96, rearGrip: { x: 32, y: -48 } }, 'goblin', {
  gear: 'characters/goblin_miner/helmet',
  outfit: 'characters/goblin_miner/outfit',
  weapon: 'characters/goblin_miner/pickaxe',
});
export const DYNAMITE_RIG: PuppetRig = {
  ...illustrated(INTERN_BASE, 'goblin', {
    gear: 'characters/dynamite_intern/goggles',
    outfit: 'characters/dynamite_intern/outfit',
  }),
  offHand: carried('characters/dynamite_intern/stick'),
  ranged: true,
  throwsDynamite: true,
};
export const ROYAL_GUARD_RIG: PuppetRig = {
  ...illustrated({ ...GUARD_BASE, height: 135 }, 'goblin', {
    gear: 'characters/royal_guard/helmet',
    outfit: 'characters/royal_guard/outfit',
  }),
  offHand: carried('characters/royal_guard/halberd'),
};
const crownedKing = illustrated(KING_BASE, 'goblin', {
  weapon: 'items/management_stick',
  gear: 'items/grubbert_crown',
  outfit: 'characters/king_grubbert/outfit',
  cape: 'items/grubbert_cape',
  skin: [0.75, 0.92, 0.95],
});

export const KING_GRUBBERT_RIG: PuppetRig = {
  ...crownedKing,
  head: { ...crownedKing.head, shapes: [{ kind: 'image', part: 'characters/king_grubbert/head_bald' }] },
  phaseProp: 'characters/king_grubbert/crown_toss',
  barks: {
    low: ['My royal knees!', 'Guards! GUARDS?!', 'This is treason!'],
    death: ['This is... inconvenient.'],
    win: ['Long live ME!'],
    charging: ['I AM THE KING!', 'BOW, PEASANT!', 'ROYAL DECREE: OW!', 'MY CAVE! MY RULES!'],
    stunned: ['Who turned off the lights?!'],
  },
};

// ─── Four-legged rigs (prototype) ───────────────────────────────────────────
//
// The vector fallback also defines the joints of the painted beasts. The hind legs are the legs and
// the front legs are the arms (so a melee swing is a paw strike and a lunge); the tail is the cape
// layer; the head hangs forward off the shoulders. The animation contract is the humanoids'.

interface QuadrupedOptions {
  fur: string;
  dark: string;
  belly: string;
  /** Body length and height. */
  length: number;
  depth: number;
  /** Hip-to-ground. */
  leg: number;
  idlePhase: number;
  scale?: number;
  head: Shape[];
  tail: Shape[];
  /** Over the body: a ruff, bristles, a saddle of fur. */
  extra?: Shape[];
  eye: { x: number; y: number };
}

function quadruped(o: QuadrupedOptions): PuppetRig {
  const hip = -o.leg;
  const back = hip - o.depth * 0.55;
  const rear = -o.length * 0.42;
  const front = o.length * 0.36;
  const limb = (x: number, color: string, w: number): Shape[] => [
    { kind: 'rect', x: x - w / 2, y: hip - 4, w, h: o.leg + 1, r: w / 2.5, color },
    { kind: 'oval', x: x - w / 2 - 1, y: -6, w: w + 6, h: 7, color },
  ];
  return {
    scale: o.scale ?? 1,
    height: -back + o.depth * 0.9,
    idlePhase: o.idlePhase,
    cape: o.tail,
    legBack: { pivot: { x: rear - 5, y: hip }, shapes: limb(rear - 5, o.dark, 8) },
    legFront: { pivot: { x: rear + 3, y: hip }, shapes: limb(rear + 3, o.fur, 9) },
    torso: {
      pivot: { x: 0, y: hip },
      shapes: [
        { kind: 'oval', x: -o.length / 2, y: back, w: o.length, h: o.depth, color: o.fur },
        { kind: 'oval', x: -o.length * 0.3, y: back + o.depth * 0.55, w: o.length * 0.6, h: o.depth * 0.45, color: o.belly, outline: false },
        ...(o.extra ?? []),
      ],
    },
    armBack: { pivot: { x: front - 4, y: hip - 2 }, shapes: limb(front - 4, o.dark, 8) },
    armFront: { pivot: { x: front + 4, y: hip - 2 }, shapes: limb(front + 4, o.fur, 9) },
    head: { pivot: { x: o.length * 0.42, y: back + o.depth * 0.3 }, shapes: o.head },
    eyes: [
      { kind: 'oval', x: o.eye.x - 3.5, y: o.eye.y - 2.5, w: 7, h: 5, color: '#fff2b0' },
      { kind: 'circle', cx: o.eye.x + 1, cy: o.eye.y, r: 1.6, color: '#1a1a1a', outline: false },
    ],
    deadEyes: deadX(o.eye.x, o.eye.y, 3),
    eyeCenter: o.eye,
  };
}

/** Darkwood Wolf: lean, grey, ears up, a tail that has opinions. */
const WOLF: QuadrupedOptions = {
  fur: '#6d7380',
  dark: '#4a4f5a',
  belly: '#a3a9b4',
  length: 64,
  depth: 24,
  leg: 24,
  idlePhase: 0.9,
  eye: { x: 40, y: -55 },
  tail: [{ kind: 'path', d: 'M-28 -40 Q-48 -46 -54 -62 Q-44 -52 -26 -48 Z', color: '#5b606b' }],
  extra: [{ kind: 'path', d: 'M12 -38 Q24 -42 30 -30 Q24 -20 10 -22 Z', color: '#868c98', outline: false }], // the ruff
  head: [
    { kind: 'path', d: 'M28 -62 L31 -76 L37 -63 Z', color: '#4a4f5a' }, // far ear
    { kind: 'oval', x: 24, y: -66, w: 24, h: 20, color: '#6d7380' },
    { kind: 'path', d: 'M34 -66 L38 -80 L43 -64 Z', color: '#6d7380' }, // near ear
    { kind: 'path', d: 'M44 -58 L62 -53 Q64 -48 58 -47 L44 -47 Z', color: '#6d7380' }, // snout
    { kind: 'circle', cx: 61, cy: -52, r: 2.6, color: '#1e1e24' }, // nose
    { kind: 'path', d: 'M46 -47 L58 -47', color: OUTLINE, stroke: 1.6 },
    { kind: 'path', d: 'M50 -47 L51.5 -43.5 L53 -47 Z', color: '#f5f0dc', outline: false }, // fang
    { kind: 'path', d: 'M35 -61 L45 -59', color: OUTLINE, stroke: 2 }, // the scowl
  ],
};

/** Wild Boar: a barrel with legs, bristles and tusks, and no reverse gear. */
const BOAR: QuadrupedOptions = {
  fur: '#7a5236',
  dark: '#583a25',
  belly: '#9a6f4f',
  length: 74,
  depth: 34,
  leg: 18,
  idlePhase: 2.3,
  scale: 1.05,
  eye: { x: 42, y: -41 },
  tail: [{ kind: 'path', d: 'M-36 -34 Q-46 -36 -44 -28 Q-40 -32 -36 -30 Z', color: '#583a25' }],
  extra: [
    // Bristles down the spine.
    { kind: 'path', d: 'M-22 -34 L-18 -43 L-13 -35 L-9 -45 L-4 -36 L0 -46 L4 -36 L9 -45 L13 -35 L18 -43 L22 -33 Z', color: '#3e2818' },
  ],
  head: [
    { kind: 'path', d: 'M30 -49 L33 -59 L39 -49 Z', color: '#583a25' }, // ear
    { kind: 'path', d: 'M24 -51 Q46 -55 56 -41 L60 -33 Q50 -25 28 -24 Z', color: '#7a5236' }, // head
    { kind: 'oval', x: 54, y: -39, w: 10, h: 11, color: '#c48a72' }, // snout
    { kind: 'circle', cx: 58, cy: -34, r: 1.3, color: '#3a1a1a', outline: false },
    { kind: 'circle', cx: 61, cy: -34, r: 1.3, color: '#3a1a1a', outline: false },
    { kind: 'path', d: 'M50 -29 Q58 -33 57 -43 Q55 -33 49 -31 Z', color: '#f5efd8' }, // tusk
    { kind: 'path', d: 'M37 -46 L47 -43', color: OUTLINE, stroke: 2.2 }, // the glare
  ],
};

/** Paint over the fallback skeleton, including the seven independent expressions. */
function paintedBeast(
  base: PuppetRig,
  body: 'wolf' | 'boar',
  height: number,
  options: { head?: PartId; extra?: PartId; tint?: Tint } = {},
): PuppetRig {
  const img = (part: PartId): Shape[] => [{ kind: 'image', part, tint: options.tint }];
  const limb = (key: 'armFront' | 'armBack' | 'legFront' | 'legBack'): Part => ({
    pivot: base[key].pivot,
    shapes: img(`characters/${body}/${key}`),
  });
  const expression = (name: 'open' | 'wide' | 'worried' | 'happy' | 'hurt' | 'dizzy' | 'dead'): Shape[] => [
    { kind: 'image', part: `characters/${body}/eyes_${name}` },
  ];
  return {
    ...base,
    fallback: base,
    height,
    halfWidth: body === 'wolf' ? 68 : 73,
    cape: img(`characters/${body}/tail`),
    legBack: limb('legBack'),
    legFront: limb('legFront'),
    armBack: limb('armBack'),
    armFront: limb('armFront'),
    torso: { pivot: base.torso.pivot, shapes: img(`characters/${body}/torso`) },
    outfit: options.extra ? [{ kind: 'image', part: options.extra }] : undefined,
    head: {
      pivot: base.head.pivot,
      shapes: options.head ? [{ kind: 'image', part: options.head }] : img(`characters/${body}/head`),
    },
    eyes: expression('open'),
    wide: expression('wide'),
    worried: expression('worried'),
    happy: expression('happy'),
    hurt: expression('hurt'),
    dizzy: expression('dizzy'),
    deadEyes: expression('dead'),
  };
}

// Animals don't talk: every line they have is a noise, so none of them falls back to the generic (spoken) barks.
const WOLF_NOISES: Barks = {
  ouch: ['Yelp!', 'Arf?!', 'Grrr...'],
  death: ['*whimper*', 'Awoo... oo...'],
  low: ['*whine*', 'Grrrrr!'],
  win: ['Awooooo!', '*happy panting*'],
  dodge: ['Grr!', '*snaps*'],
  blind: ['*sneeze*', 'Arf?!'],
  chicken: ['*drools*', 'Woof?!'],
  stunned: ['*dizzy whine*'],
};
const ALPHA_NOISES: Barks = { ...WOLF_NOISES, low: ['GRRRRR!'], win: ['AWOOOOOO!'], charging: ['Awoooooo...'] };
const PUP_NOISES: Barks = { ...WOLF_NOISES, ouch: ['Yip!', 'Eep!'], death: ['*tiny whimper*'], win: ['Yip yip!', '*tail wag*'] };
const BOAR_NOISES: Barks = {
  ouch: ['SQUEE!', 'Oink?!', '*snort*'],
  death: ['*sad oink*', 'Hrnnk...'],
  low: ['*furious snorting*'],
  win: ['*victory snort*', 'OINK!'],
  dodge: ['Hrmph!', '*snort*'],
  blind: ['*sneezing snort*'],
  chicken: ['*suspicious sniff*', 'Oink?'],
  charging: ['*snort snort*', '*paws the ground*'],
  stunned: ['*dazed oink*'],
};
const OLD_TUSK_NOISES: Barks = { ...BOAR_NOISES, low: ['HRRRNK!'], win: ['*old, tired snort*'], charging: ['HRRRRNK!', '*rolls in the mud*'] };
const RAT_NOISES: Barks = {
  ouch: ['Squeak!', 'Eek!'],
  death: ['*squeak*...', '*faint squeak*'],
  low: ['*angry chittering*'],
  win: ['*triumphant squeak*'],
  dodge: ['*chitter*', 'Squeak!'],
  blind: ['*sneeze*'],
  chicken: ['EEK!', '*terrified squeak*'],
};

export const DARKWOOD_WOLF_RIG = withBarks(WOLF_NOISES, paintedBeast(quadruped(WOLF), 'wolf', 76));
export const WILD_BOAR_RIG = withBarks(BOAR_NOISES, paintedBeast(quadruped(BOAR), 'boar', 60));

/** The Alpha: bigger, darker, a scar and a ruff with ambitions. */
export const ALPHA_RIG = withBarks(ALPHA_NOISES, paintedBeast(quadruped({
  ...WOLF,
  fur: '#4f5562',
  dark: '#363a44',
  scale: 1.15,
  idlePhase: 0.4,
  extra: [{ kind: 'path', d: 'M8 -40 Q24 -48 32 -30 Q26 -16 6 -20 Z', color: '#6a707c', outline: false }],
  head: [...WOLF.head, { kind: 'path', d: 'M33 -66 L41 -54', color: '#c0392b', stroke: 1.8 }],
}), 'wolf', 79, {
  head: 'characters/wolf/alpha_head',
  extra: 'characters/wolf/ruff',
  tint: [0.78, 0.79, 0.85],
}));
/** Wolf pups: half a wolf, twice the enthusiasm. */
export const WOLF_PUP_RIG = withBarks(PUP_NOISES, paintedBeast(quadruped({ ...WOLF, fur: '#8a909b', belly: '#c3c8d0', scale: 0.6, idlePhase: 1.9 }), 'wolf', 80, {
  head: 'characters/wolf/pup_head',
  tint: [1.24, 1.21, 1.17],
}));
/** The Razorback: armoured bristles, all the way down. */
export const RAZORBACK_RIG = withBarks(BOAR_NOISES, paintedBeast(quadruped({
  ...BOAR,
  fur: '#5e4636',
  idlePhase: 1.2,
  extra: [{ kind: 'path', d: 'M-30 -31 L-26 -46 L-20 -33 L-15 -50 L-9 -35 L-3 -53 L3 -36 L9 -52 L15 -35 L21 -48 L27 -32 Z', color: '#8b8f96' }],
}), 'boar', 70, {
  extra: 'characters/boar/bristles',
  tint: [0.82, 0.87, 0.94],
}));
/** Old Tusk: grey, enormous, one tusk broken off in something he won't talk about. */
export const OLD_TUSK_RIG = withBarks(OLD_TUSK_NOISES, paintedBeast(quadruped({
  ...BOAR,
  fur: '#7d7870',
  dark: '#5a564f',
  belly: '#9d978d',
  idlePhase: 0.7,
  head: BOAR.head.map((sh) => (sh.kind === 'path' && sh.color === '#f5efd8' ? { ...sh, d: 'M50 -29 Q55 -31 55 -36 Q53 -32 49 -31 Z' } : sh)),
}), 'boar', 65, {
  head: 'characters/boar/old_head',
  extra: 'characters/boar/mud',
  tint: [0.94, 1.32, 1.71],
}));

/** Rats: goblin joints, their own art, a tail behind (as the cape layer). The prop is painted into armBack. */
const ratBase = (skin: string, dark: string, idlePhase: number, tail: PartId): PuppetRig => ({
  ...goblin({ skin, dark, idlePhase }),
  cape: [{ kind: 'image', part: tail }],
});
export const GIANT_RAT_RIG = withBarks(RAT_NOISES, illustrated(ratBase('#8a7f78', '#6b625c', 0.9, 'characters/giant_rat/tail'), 'giant_rat', {}));
export const SEWER_RAT_RIG = withBarks(RAT_NOISES, illustrated(ratBase('#6f6a5a', '#54503f', 3.4, 'characters/sewer_rat/tail'), 'sewer_rat', {}));

// Named encounters keep their base skeleton and layer one accessory over it.
// The accessory is one registered sprite. Split its two regions at an empty
// row so the prop follows the correct joint instead of moving with the hat.
// When no row is empty, `side` cuts the band from `side.top` to `y` at x =
// `side.x` instead. The hat keeps what is left of that line, the prop what is right.
function accessory(part: PartId, y: number, side?: { x: number; top: number }) {
  const clip = (x: number, top: number, right: number, bottom: number): Shape => ({
    kind: 'image', part, tint: null, clip: { x, y: top, width: right - x, height: bottom - top },
  });
  if (!side) return { hat: [clip(-80, -150, 80, y)], prop: [clip(-80, y, 80, 0)] };
  return {
    hat: [clip(-80, -150, 80, side.top), clip(-80, side.top, side.x, y)],
    prop: [clip(side.x, side.top, 80, y), clip(-80, y, 80, 0)],
  };
}
const security = accessory('characters/accessories/head_of_security', -80);
const monarch = accessory('characters/accessories/rat_monarch', -85);
const supervisor = accessory('characters/accessories/night_supervisor', -80);
// The moustache ends at y -74.1 and the hammer's top corner starts at -74.5, right of x 31.
const foreman = accessory('characters/accessories/foreman_grit', -74, { x: 31, top: -90 });
const variants: Record<string, PuppetRig> = {
  'Head of Security': { ...GOBLIN_GUARD_RIG, mainHand: [], headgear: security.hat, outfit: [...GOBLIN_GUARD_RIG.outfit!, ...security.prop] },
  'Rat Monarch': { ...GIANT_RAT_RIG, headgear: monarch.hat, cape: [...GIANT_RAT_RIG.cape!, ...monarch.prop] },
  'Night Supervisor': { ...GOBLIN_RIG, mainHand: [], headgear: supervisor.hat, offHand: supervisor.prop },
  'Foreman Grit': { ...GOBLIN_RIG, mainHand: foreman.prop, headgear: foreman.hat },
  "Grubbert's Bodyguard": { ...GOBLIN_GUARD_RIG, appearance: { accessory: 'characters/accessories/grubberts_bodyguard' } },
};

export function encounterRig(base: string, name?: string) {
  return name && Object.hasOwn(variants, name) ? name : base;
}

export const RIGS: Record<string, PuppetRig> = {
  ...variants,
  goblin_miner: MINER_RIG,
  dynamite_intern: DYNAMITE_RIG,
  royal_guard: ROYAL_GUARD_RIG,
  hero: HERO_RIG,
  goblin: GOBLIN_RIG,
  goblin_guard: GOBLIN_GUARD_RIG,
  goblin_archer: GOBLIN_ARCHER_RIG,
  goblin_intern: GOBLIN_INTERN_RIG,
  king_grubbert: KING_GRUBBERT_RIG,
  darkwood_wolf: DARKWOOD_WOLF_RIG,
  wild_boar: WILD_BOAR_RIG,
  the_alpha: ALPHA_RIG,
  wolf_pup: WOLF_PUP_RIG,
  razorback: RAZORBACK_RIG,
  old_tusk: OLD_TUSK_RIG,
  giant_rat: GIANT_RAT_RIG,
  sewer_rat: SEWER_RAT_RIG,
};

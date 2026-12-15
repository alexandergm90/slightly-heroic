import type { Barks, PuppetRig, Shape } from './rigs';

/** rigs.ts's OUTLINE_COLOR (a type-only import keeps this loadable by the node checks). */
const OUTLINE = '#2b1d14';

/**
 * The Forgotten Crypt's undead (docs/crypt-spec.md §8.1–8.2), prototyped in plain shapes before any
 * art is ordered: a skeleton and a zombie body on the hero's frame, and the flying family (ghosts,
 * Sir Restin's skull), which hovers on a wispy tail instead of standing on legs.
 */

const deadX = (cx: number, cy: number, s = 3.5): Shape[] => [
  { kind: 'path', d: `M${cx - s} ${cy - s} L${cx + s} ${cy + s} M${cx + s} ${cy - s} L${cx - s} ${cy + s}`, color: OUTLINE, stroke: 2.2 },
];
const none = { pivot: { x: 0, y: -40 }, shapes: [] as Shape[] };

// ─── Skeletons ──────────────────────────────────────────────────────────────

interface BodyOptions {
  idlePhase?: number;
  scale?: number;
  height?: number;
  outfit?: Shape[];
  mainHand?: Shape[];
  offHand?: Shape[];
  headgear?: Shape[];
  /** Drawn behind everything (a quiver, a cape). */
  back?: Shape[];
  ranged?: boolean;
  barks?: Barks;
  /** Parts that can come off and stay off (Sir Restin): by the summon that carries them away. */
  pieces?: PuppetRig['pieces'];
}

const BONE = '#e9e3cd';
const BONE_DARK = '#bfb698';
const GLOW = '#9fe8ff';

function skeleton(o: BodyOptions = {}): PuppetRig {
  return {
    scale: o.scale ?? 1,
    height: o.height ?? 116,
    idlePhase: o.idlePhase ?? 2.3,
    legBack: {
      pivot: { x: -4, y: -40 },
      shapes: [
        ...(o.back ?? []),
        { kind: 'rect', x: -7, y: -42, w: 5, h: 36, r: 2, color: BONE_DARK },
        { kind: 'oval', x: -11, y: -8, w: 15, h: 7, color: BONE_DARK },
      ],
    },
    legFront: {
      pivot: { x: 5, y: -40 },
      shapes: [
        { kind: 'rect', x: 3, y: -42, w: 5, h: 36, r: 2, color: BONE },
        { kind: 'circle', cx: 5.5, cy: -24, r: 3.5, color: BONE }, // knee
        { kind: 'oval', x: 1, y: -8, w: 15, h: 7, color: BONE },
      ],
    },
    torso: {
      pivot: { x: 0, y: -40 },
      shapes: [
        { kind: 'rect', x: -2.5, y: -80, w: 5, h: 40, r: 2, color: BONE_DARK }, // spine
        { kind: 'oval', x: -15, y: -82, w: 30, h: 28, color: BONE }, // ribcage
        { kind: 'path', d: 'M-11 -74 Q0 -70 11 -74 M-12 -67 Q0 -63 12 -67 M-10 -60 Q0 -57 10 -60', color: BONE_DARK, stroke: 2 },
        { kind: 'oval', x: -12, y: -48, w: 24, h: 11, color: BONE }, // pelvis
        ...(o.outfit ?? []),
      ],
    },
    armBack: {
      pivot: { x: -9, y: -76 },
      shapes: [
        { kind: 'rect', x: -11, y: -78, w: 4.5, h: 32, r: 2, color: BONE_DARK },
        { kind: 'circle', cx: -9, cy: -45, r: 4, color: BONE_DARK },
      ],
    },
    offHand: o.offHand,
    armFront: {
      pivot: { x: 9, y: -76 },
      shapes: [
        { kind: 'rect', x: 6.5, y: -78, w: 4.5, h: 32, r: 2, color: BONE },
        { kind: 'circle', cx: 8.5, cy: -61, r: 3, color: BONE }, // elbow
        { kind: 'circle', cx: 8.5, cy: -44, r: 4.5, color: BONE },
      ],
    },
    mainHand: o.mainHand,
    head: {
      pivot: { x: 0, y: -82 },
      shapes: [
        { kind: 'circle', cx: 2, cy: -100, r: 15, color: BONE },
        { kind: 'rect', x: -5, y: -91, w: 18, h: 9, r: 3, color: BONE }, // jaw
        { kind: 'path', d: 'M-1 -86 L13 -86 M2 -90 L2 -83 M6 -90 L6 -83 M10 -90 L10 -83', color: BONE_DARK, stroke: 1.4 }, // teeth
        { kind: 'path', d: 'M13 -96 L16 -92 L11 -92 Z', color: OUTLINE }, // nose hole
      ],
    },
    eyes: [
      { kind: 'circle', cx: 8, cy: -102, r: 4.6, color: '#2b1d14', outline: false },
      { kind: 'circle', cx: 9, cy: -102, r: 1.7, color: GLOW, outline: false },
    ],
    deadEyes: deadX(8, -102),
    eyeCenter: { x: 8, y: -102 },
    headgear: o.headgear,
    ranged: o.ranged,
    barks: o.barks,
    pieces: o.pieces,
  };
}

const cardigan = (color: string): Shape[] => [
  { kind: 'path', d: 'M-16 -82 L-4 -82 L-2 -48 L-15 -48 Z', color },
  { kind: 'path', d: 'M16 -82 L4 -82 L2 -48 L15 -48 Z', color },
  { kind: 'circle', cx: 3.5, cy: -70, r: 1.4, color: '#d8c27a', outline: false },
  { kind: 'circle', cx: 3.5, cy: -60, r: 1.4, color: '#d8c27a', outline: false },
];
const walkingStick: Shape[] = [
  { kind: 'rect', x: 7, y: -48, w: 4, h: 46, r: 2, color: '#7a5a3a' },
  { kind: 'path', d: 'M9 -48 Q9 -58 18 -56', color: '#7a5a3a', stroke: 4 },
];
const flatCap: Shape[] = [
  { kind: 'path', d: 'M-14 -110 Q2 -122 18 -110 L26 -108 L-14 -106 Z', color: '#5d5a4a' },
];
const boneBow: Shape[] = [
  { kind: 'path', d: 'M12 -70 Q30 -44 12 -18', color: BONE_DARK, stroke: 4 },
  { kind: 'path', d: 'M12 -70 L12 -18', color: '#d8d0b8', stroke: 1 },
];

const PENSIONER_BARKS: Barks = {
  ouch: ['My hip!', 'Mind the joints!', 'I was in the war, you know.'],
  death: ['Back in my day...', 'Wake me for lunch.'],
  low: ['Six hundred years, and THIS?'],
  win: ['Still got it.', 'Kids today.'],
  rise: ['Not so fast.', "I haven't clocked off!", 'Where was I?'],
  dodge: ['Too slow, sonny.'],
  chicken: ['A CHICKEN? In MY crypt?'],
};
const ARCHER_BARKS: Barks = {
  ouch: ['Zero hours! Zero!', 'I want a union rep!'],
  death: ['Do I still get paid for today?'],
  rise: ['Back on shift.', "They don't pay me enough for this."],
  win: ['Bullseye. Literally.'],
};
const LONG_SERVICE_BARKS: Barks = {
  ouch: ['Two hundred years at this desk!', 'I have a certificate!'],
  death: ['Is there cake?'],
  rise: ['Another year of service!', 'You cannot fire me. I have tenure.'],
  win: ['Employee of the century.'],
};

export const SKELETON_PENSIONER_RIG = skeleton({ outfit: cardigan('#6f7a55'), mainHand: walkingStick, headgear: flatCap, barks: PENSIONER_BARKS });
export const SKELETON_ARCHER_RIG = skeleton({
  idlePhase: 3.4,
  ranged: true,
  back: [{ kind: 'rect', x: -16, y: -82, w: 8, h: 30, r: 3, color: '#6b4a2e' }],
  outfit: [{ kind: 'path', d: 'M-14 -82 L14 -54', color: '#6b4a2e', stroke: 3 }],
  mainHand: boneBow,
  barks: ARCHER_BARKS,
});
export const LONG_SERVICE_RIG = skeleton({
  idlePhase: 0.9,
  outfit: [
    ...cardigan('#7a3f4a'),
    { kind: 'circle', cx: -8, cy: -70, r: 5, color: '#e3b23c' }, // the medal
    { kind: 'path', d: 'M-10 -80 L-8 -74 L-6 -80', color: '#3b6fb5', stroke: 2 },
  ],
  mainHand: walkingStick,
  headgear: [{ kind: 'path', d: 'M-12 -112 L2 -136 L16 -112 Z', color: '#e3b23c' }], // a party hat
  barks: LONG_SERVICE_BARKS,
});

// ─── Sir Restin Pieces ──────────────────────────────────────────────────────

const greatHelm: Shape[] = [
  { kind: 'rect', x: -15, y: -122, w: 34, h: 32, r: 6, color: '#9aa2ab' },
  { kind: 'rect', x: 4, y: -108, w: 15, h: 3, r: 1, color: '#2b1d14' }, // the visor slit
  { kind: 'path', d: 'M0 -122 Q-6 -138 -18 -140 Q-10 -128 -6 -122 Z', color: '#b8343a' }, // a sad plume
];
const tabard: Shape[] = [
  { kind: 'path', d: 'M-14 -82 L14 -82 L12 -40 L-12 -40 Z', color: '#3d4f8a' },
  { kind: 'path', d: 'M0 -76 L5 -66 L0 -56 L-5 -66 Z', color: '#e3b23c' },
];
const lance: Shape[] = [
  { kind: 'rect', x: 4, y: -50, w: 10, h: 10, r: 2, color: '#7a5a3a' },
  { kind: 'path', d: 'M10 -48 L78 -54 L10 -42 Z', color: '#b9b0a0' },
  { kind: 'path', d: 'M14 -50 L14 -40', color: '#e3b23c', stroke: 4 },
];
const kiteShield: Shape[] = [
  { kind: 'path', d: 'M-26 -72 L-4 -72 L-4 -52 Q-6 -34 -15 -26 Q-24 -34 -26 -52 Z', color: '#3d4f8a' },
  { kind: 'path', d: 'M-15 -68 L-15 -32 M-24 -56 L-6 -56', color: '#e3b23c', stroke: 3 },
];
const RESTIN_BARKS: Barks = {
  ouch: ['A scratch!', 'Is that the best you have?', 'Mind the armour, it was my father\'s.'],
  low: ['None shall pass. I have very clear instructions.', "Admittedly, they're six hundred years old."],
  death: ['Tell them... I was never notified...'],
  win: ['Duty done. Again.', 'Next!'],
  charging: ['Have at thee!', 'For the family vault!', 'En garde!'],
  stunned: ['Rude.'],
  split: ['Oh, for the love of—', 'Has anyone seen my legs?'],
  rise: ["I haven't finished my shift.", "I'm not dead. I'm on a break."],
};

export const SIR_RESTIN_RIG = skeleton({
  idlePhase: 0.4,
  height: 140,
  outfit: tabard,
  mainHand: lance,
  offHand: kiteShield,
  headgear: greatHelm,
  barks: RESTIN_BARKS,
  // He comes back without what you broke: headless, an empty sleeve, no shield.
  pieces: { restin_skull: ['head'], restin_sword_arm: ['armFront', 'mainHand'], restin_shield: ['offHand'] },
});

// ─── Flying family ──────────────────────────────────────────────────────────

/** A flying rig: no legs, a hover and a bob (Puppet), and no ground shadow. */
function flyer(o: { torso: Shape[]; head?: Shape[]; armFront?: Shape[]; armBack?: Shape[]; eyes?: Shape[]; eyeCenter?: { x: number; y: number }; height: number; idlePhase: number; scale?: number; barks?: Barks; mainHand?: Shape[]; headgear?: Shape[] }): PuppetRig {
  return {
    scale: o.scale ?? 1,
    height: o.height,
    idlePhase: o.idlePhase,
    flying: true,
    legBack: none,
    legFront: none,
    torso: { pivot: { x: 0, y: -40 }, shapes: o.torso },
    armBack: { pivot: { x: -9, y: -74 }, shapes: o.armBack ?? [] },
    armFront: { pivot: { x: 9, y: -74 }, shapes: o.armFront ?? [] },
    head: { pivot: { x: 0, y: -82 }, shapes: o.head ?? [] },
    eyes: o.eyes ?? [],
    deadEyes: o.eyeCenter ? deadX(o.eyeCenter.x, o.eyeCenter.y) : [],
    eyeCenter: o.eyeCenter ?? { x: 0, y: -60 },
    mainHand: o.mainHand,
    headgear: o.headgear,
    barks: o.barks,
  };
}

const SHEET = 'rgba(226,236,246,0.9)';
const SHEET_DARK = 'rgba(180,196,214,0.9)';

function ghost(o: { sheet?: string; dark?: string; idlePhase?: number; extra?: Shape[]; headgear?: Shape[]; barks?: Barks }): PuppetRig {
  const sheet = o.sheet ?? SHEET;
  const dark = o.dark ?? SHEET_DARK;
  return flyer({
    height: 112,
    idlePhase: o.idlePhase ?? 1.1,
    torso: [
      // A sheet that trails into a wisp.
      { kind: 'path', d: 'M-17 -86 Q-26 -50 -14 -24 Q-8 -12 -2 -24 Q4 -6 10 -22 Q18 -8 20 -28 Q26 -56 15 -86 Z', color: sheet },
      ...(o.extra ?? []),
    ],
    armBack: [{ kind: 'path', d: 'M-10 -78 Q-26 -66 -28 -54 Q-20 -60 -10 -66 Z', color: dark }],
    armFront: [{ kind: 'path', d: 'M10 -78 Q26 -68 30 -56 Q20 -60 10 -66 Z', color: sheet }],
    head: [
      { kind: 'circle', cx: 1, cy: -98, r: 18, color: sheet },
      { kind: 'oval', x: 6, y: -91, w: 8, h: 10, color: '#2b1d14' }, // "Ooooo"
    ],
    eyes: [
      { kind: 'oval', x: 3, y: -108, w: 6, h: 9, color: '#2b1d14', outline: false },
      { kind: 'oval', x: 12, y: -108, w: 6, h: 9, color: '#2b1d14', outline: false },
    ],
    eyeCenter: { x: 9, y: -104 },
    headgear: o.headgear,
    barks: o.barks,
  });
}

const GHOST_BARKS: Barks = {
  ouch: ['Oooo-OW!', 'That went right through me. Rude.'],
  death: ['Finally... the light...', 'Ooooo... oh.'],
  win: ['Boo. Booooo.'],
  dodge: ['Through me! Ha!'],
  charging: ['Oooooooo...', 'OOOOOOOOO!'],
  chicken: ['A haunted chicken?!'],
};
const TENANT_BARKS: Barks = {
  ...GHOST_BARKS,
  ouch: ['I have a lease!', 'Get OUT of my room!'],
  death: ['My deposit...'],
  charging: ['WAAAAAAIL!', 'The rent is DUE!'],
};

export const HAUNTING_GHOST_RIG = ghost({ barks: GHOST_BARKS });
export const WAILING_TENANT_RIG = ghost({
  sheet: 'rgba(232,214,240,0.9)',
  dark: 'rgba(196,172,210,0.9)',
  idlePhase: 2.6,
  // Curlers, and a shawl she's worn since the lease began.
  extra: [{ kind: 'path', d: 'M-18 -84 Q0 -72 18 -84 L16 -70 Q0 -62 -16 -70 Z', color: '#b05c8a' }],
  headgear: [
    { kind: 'circle', cx: -8, cy: -114, r: 4, color: '#f2a2c0' },
    { kind: 'circle', cx: 2, cy: -117, r: 4, color: '#f2a2c0' },
    { kind: 'circle', cx: 12, cy: -114, r: 4, color: '#f2a2c0' },
  ],
  barks: TENANT_BARKS,
});

// Sir Restin's pieces: his own parts, flying off to fight on their own.
export const RESTIN_SKULL_RIG = flyer({
  height: 64,
  idlePhase: 0.7,
  scale: 1.1,
  torso: [],
  head: [
    { kind: 'circle', cx: 2, cy: -52, r: 15, color: BONE },
    { kind: 'rect', x: -5, y: -43, w: 18, h: 9, r: 3, color: BONE },
    { kind: 'path', d: 'M-1 -38 L13 -38 M2 -42 L2 -35 M6 -42 L6 -35 M10 -42 L10 -35', color: BONE_DARK, stroke: 1.4 },
  ],
  eyes: [
    { kind: 'circle', cx: 8, cy: -54, r: 4.6, color: '#2b1d14', outline: false },
    { kind: 'circle', cx: 9, cy: -54, r: 1.7, color: GLOW, outline: false },
  ],
  eyeCenter: { x: 8, y: -54 },
  headgear: [{ kind: 'path', d: 'M-14 -60 Q2 -78 18 -60 L18 -56 L-14 -56 Z', color: '#9aa2ab' }],
  barks: { ouch: ['My face!'], death: ['I can see my house from here.'], win: ['Chomp.'] },
});
export const RESTIN_SWORD_ARM_RIG = flyer({
  height: 60,
  idlePhase: 1.9,
  torso: [
    { kind: 'rect', x: -14, y: -46, w: 26, h: 5, r: 2, color: BONE },
    { kind: 'circle', cx: 14, cy: -43.5, r: 5, color: BONE },
    { kind: 'rect', x: 16, y: -48, w: 4, h: 10, r: 1, color: '#e3b23c' },
    { kind: 'path', d: 'M20 -46 L58 -45 L64 -43.5 L58 -42 L20 -41 Z', color: '#c9c1b0' },
  ],
  barks: { ouch: ['(angry rattling)'], death: ['(sad rattling)'] },
});
export const RESTIN_SHIELD_RIG = flyer({
  height: 70,
  idlePhase: 3.1,
  torso: [
    { kind: 'path', d: 'M-14 -66 L14 -66 L14 -42 Q11 -22 0 -14 Q-11 -22 -14 -42 Z', color: '#3d4f8a' },
    { kind: 'path', d: 'M0 -62 L0 -20 M-11 -48 L11 -48', color: '#e3b23c', stroke: 3 },
  ],
  barks: { ouch: ['(a dull clang)'], death: ['(a final clang)'] },
});

// ─── Zombies ────────────────────────────────────────────────────────────────

const FLESH = '#a3b47f';
const FLESH_DARK = '#7e8d5f';

function zombie(o: BodyOptions & { shirt?: string; trousers?: string; reaching?: boolean } = {}): PuppetRig {
  const shirt = o.shirt ?? '#6c708c';
  const trousers = o.trousers ?? '#4b4038';
  return {
    scale: o.scale ?? 1,
    height: o.height ?? 116,
    idlePhase: o.idlePhase ?? 3.7,
    legBack: {
      pivot: { x: -4, y: -40 },
      shapes: [
        ...(o.back ?? []),
        { kind: 'rect', x: -10, y: -42, w: 12, h: 36, r: 4, color: trousers },
        { kind: 'oval', x: -12, y: -9, w: 16, h: 9, color: FLESH_DARK },
      ],
    },
    legFront: {
      pivot: { x: 5, y: -40 },
      shapes: [
        { kind: 'rect', x: -1, y: -42, w: 12, h: 36, r: 4, color: trousers },
        { kind: 'path', d: 'M-1 -16 L11 -16 L9 -8 L1 -10 Z', color: FLESH }, // the trouser leg gave up
        { kind: 'oval', x: -2, y: -9, w: 16, h: 9, color: FLESH },
      ],
    },
    torso: {
      pivot: { x: 0, y: -40 },
      shapes: [
        { kind: 'rect', x: -16, y: -82, w: 32, h: 44, r: 8, color: shirt },
        { kind: 'path', d: 'M-6 -60 L2 -52 L-4 -46', color: FLESH_DARK, stroke: 2 }, // a tear
        ...(o.outfit ?? []),
      ],
    },
    armBack: {
      pivot: { x: -8, y: -76 },
      shapes: o.reaching
        ? [{ kind: 'rect', x: -8, y: -80, w: 30, h: 9, r: 4, color: FLESH_DARK }, { kind: 'circle', cx: 24, cy: -75.5, r: 5, color: FLESH_DARK }]
        : [{ kind: 'rect', x: -13, y: -79, w: 10, h: 34, r: 5, color: shirt }, { kind: 'circle', cx: -8, cy: -44, r: 5, color: FLESH_DARK }],
    },
    offHand: o.offHand,
    armFront: {
      pivot: { x: 8, y: -76 },
      shapes: o.reaching
        ? [{ kind: 'rect', x: 6, y: -78, w: 32, h: 9, r: 4, color: FLESH }, { kind: 'circle', cx: 40, cy: -73.5, r: 5.5, color: FLESH }]
        : [{ kind: 'rect', x: 3, y: -79, w: 10, h: 33, r: 5, color: shirt }, { kind: 'circle', cx: 8, cy: -44, r: 5.5, color: FLESH }],
    },
    mainHand: o.mainHand,
    head: {
      pivot: { x: 0, y: -82 },
      shapes: [
        { kind: 'circle', cx: 2, cy: -99, r: 16, color: FLESH },
        { kind: 'path', d: 'M-8 -112 L-2 -106 M-6 -114 L-8 -108 M-2 -114 L-4 -108', color: OUTLINE, stroke: 1.2 }, // stitches
        { kind: 'path', d: 'M5 -88 Q11 -85 16 -89 L14 -86', color: OUTLINE, stroke: 1.8 }, // slack mouth
      ],
    },
    eyes: [
      { kind: 'circle', cx: 6, cy: -101, r: 4.2, color: '#f4f0d8' },
      { kind: 'circle', cx: 14, cy: -100, r: 3, color: '#f4f0d8' },
      { kind: 'circle', cx: 7, cy: -100, r: 1.2, color: '#1a1a1a', outline: false },
      { kind: 'circle', cx: 14.5, cy: -99.5, r: 1, color: '#1a1a1a', outline: false },
    ],
    deadEyes: deadX(9, -100),
    eyeCenter: { x: 9, y: -100 },
    headgear: o.headgear,
    barks: o.barks,
  };
}

const ZOMBIE_BARKS: Barks = {
  ouch: ['Uuurgh.', 'Mmmmh. Ow.'],
  death: ['Uuuuuh... finally.', 'Clocking... off...'],
  low: ['Braaai... break. I need a break.'],
  win: ['Mmmh. Lunch.'],
  charging: ['Hnnnnngh...', 'Cuddle...'],
  stunned: ['Hnh?'],
};
const TEMP_BARKS: Barks = { ...ZOMBIE_BARKS, ouch: ['Hey! I was eating that!'], win: ['Seconds!'], charging: ['Buffet time...', 'Mmmmh... snack...'] };
const MORT_BARKS: Barks = {
  ouch: ['Watch the shovel!', 'I buried better than you.'],
  low: ["I'll need a bigger hole."],
  death: ['Bury me... properly... for once...'],
  win: ['Another one for the plot.'],
  charging: ['Hold still.', 'This will only take a dig.'],
  stunned: ['Mmf.'],
};

export const SHAMBLING_ZOMBIE_RIG = zombie({
  reaching: true,
  // The agency's lanyard: TEMP.
  outfit: [
    { kind: 'path', d: 'M-7 -82 L0 -64 L7 -82', color: '#c0392b', stroke: 2 },
    { kind: 'rect', x: -5, y: -66, w: 10, h: 8, r: 1, color: '#f4f1e6' },
  ],
  barks: ZOMBIE_BARKS,
});
export const RAVENOUS_TEMP_RIG = zombie({
  reaching: true,
  shirt: '#8a5a4a',
  idlePhase: 1.3,
  // A bib, generously stained.
  outfit: [
    { kind: 'path', d: 'M-12 -80 L12 -80 L10 -52 Q0 -46 -10 -52 Z', color: '#f2efe4' },
    { kind: 'circle', cx: -3, cy: -66, r: 3, color: '#8a2a2a', outline: false },
    { kind: 'circle', cx: 5, cy: -59, r: 2, color: '#8a2a2a', outline: false },
  ],
  barks: TEMP_BARKS,
});
export const MORT_RIG = zombie({
  shirt: '#5b4a3a',
  trousers: '#3a3a44',
  idlePhase: 0.5,
  height: 124,
  outfit: [{ kind: 'path', d: 'M-14 -76 L14 -76 L13 -40 L-13 -40 Z', color: '#7a6a52' }], // apron
  mainHand: [
    { kind: 'rect', x: 6, y: -92, w: 4, h: 60, r: 2, color: '#7a5a3a' },
    { kind: 'path', d: 'M2 -32 L14 -32 L16 -14 Q8 -6 0 -14 Z', color: '#8d939b' },
  ],
  headgear: flatCap,
  barks: MORT_BARKS,
});

export const UNDEAD_RIGS: Record<string, PuppetRig> = {
  skeleton_pensioner: SKELETON_PENSIONER_RIG,
  skeleton_archer: SKELETON_ARCHER_RIG,
  long_service_skeleton: LONG_SERVICE_RIG,
  shambling_zombie: SHAMBLING_ZOMBIE_RIG,
  ravenous_temp: RAVENOUS_TEMP_RIG,
  mort: MORT_RIG,
  haunting_ghost: HAUNTING_GHOST_RIG,
  wailing_tenant: WAILING_TENANT_RIG,
  sir_restin: SIR_RESTIN_RIG,
  restin_skull: RESTIN_SKULL_RIG,
  restin_sword_arm: RESTIN_SWORD_ARM_RIG,
  restin_shield: RESTIN_SHIELD_RIG,
};

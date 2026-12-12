import { CLASS_KITS, classLoadout, dress, type HeroClassKey, type Loadout } from '../combat/equipment';
import { HERO_RIG, type Appearance, type Build, type PuppetRig, type Shape, type Tint } from '../combat/rigs';
import type { PartId } from '../combat/art/manifest';

/**
 * Playable races and body types, all on the shared hero frame (one set of armour art).
 * A race = a build preset + a head + a skin tint. Purely cosmetic.
 * Race heads live in `characters/hero_<race>/` and reuse the human eye set.
 */

export type RaceKey = 'human' | 'dwarf' | 'elf' | 'goblin';
export type Gender = 'male' | 'female';
export type BodyType = 'slim' | 'broad';

export const GENDERS: Gender[] = ['male', 'female'];

export const RACES: RaceKey[] = ['human', 'dwarf', 'elf', 'goblin'];
export const BODY_TYPES: BodyType[] = ['slim', 'broad'];

const SAME: Build = { legLength: 1, legWidth: 1, torsoWidth: 1, torsoLength: 1, armScale: 1, headScale: 1 };

export const RACE_INFO: Record<RaceKey, { name: string; blurb: string; build: Build; scale: number }> = {
  human: { name: 'Human', blurb: 'Questionably competent', build: SAME, scale: 1 },
  dwarf: {
    name: 'Dwarf',
    blurb: 'Stubborn and excessively confident',
    build: { legLength: 0.74, legWidth: 1.15, torsoWidth: 1.2, torsoLength: 0.9, armScale: 1.05, headScale: 1.06 },
    scale: 1,
  },
  elf: {
    name: 'Elf',
    blurb: 'Smug and unnecessarily elegant',
    build: { legLength: 1.1, legWidth: 0.9, torsoWidth: 0.88, torsoLength: 1.06, armScale: 0.97, headScale: 0.95 },
    scale: 1,
  },
  goblin: {
    name: 'Goblin',
    blurb: 'Morally flexible',
    build: { legLength: 0.86, legWidth: 0.95, torsoWidth: 0.95, torsoLength: 0.92, armScale: 1, headScale: 1 },
    scale: 0.9,
  },
};

/** Stacked on top of the race preset. */
const BODY_ADJUST: Record<BodyType, Partial<Build>> = {
  slim: { torsoWidth: 0.88, legWidth: 0.9, legLength: 1.04, armScale: 0.97 },
  broad: { torsoWidth: 1.24, legWidth: 1.14, legLength: 0.96, torsoLength: 0.96, armScale: 1.08, headScale: 1.03 },
};

export function buildFor(race: RaceKey, body: BodyType): Build {
  const r = RACE_INFO[race].build;
  const a = BODY_ADJUST[body];
  const out = { ...r };
  for (const k of Object.keys(a) as (keyof Build)[]) out[k] = r[k] * (a[k] ?? 1);
  return out;
}

/** Skin tints (RGB multipliers on the painted skin). The first is each race's default. */
export const SKIN_TONES: Record<RaceKey, Tint[]> = {
  human: [
    [1, 1, 1],
    [0.93, 0.84, 0.8],
    [0.92, 0.82, 0.64],
    [0.78, 0.64, 0.56],
    [0.6, 0.45, 0.38],
    [0.46, 0.33, 0.27],
  ],
  dwarf: [
    [1, 0.95, 0.92],
    [1.02, 0.86, 0.78],
    [0.9, 0.78, 0.72],
    [0.68, 0.53, 0.45],
    [0.52, 0.38, 0.31],
  ],
  elf: [
    [1, 1.02, 1.05],
    [0.9, 0.94, 1.08],
    [0.88, 0.97, 0.94],
    [0.72, 0.66, 0.78],
    [0.5, 0.44, 0.62],
  ],
  // Turns the human skin colour into the goblin green.
  goblin: [
    [0.71, 1.1, 0.62],
    [0.6, 1.0, 0.7],
    [0.8, 1.05, 0.45],
    [0.88, 1.12, 0.5],
    [0.55, 0.82, 0.5],
  ],
};

const HUMAN_LOOK = HERO_RIG.appearance!;

// ─── Hair ───────────────────────────────────────────────────────────────────
// Every style is drawn in orange and recoloured with a hair tint. Switching style replaces all hair slots.

type HairLayers = Pick<Appearance, 'hair' | 'hatHair' | 'hairBack' | 'hairFront' | 'hairSide'>;
const style = (name: string, extra: ('back' | 'front' | 'side')[] = []): HairLayers => {
  const id = (layer: string) => `characters/hair/${name}/${layer}` as PartId;
  return {
    hair: id('cap'),
    hatHair: id('cap_hat'),
    hairBack: extra.includes('back') ? id('back') : undefined,
    hairFront: extra.includes('front') ? id('front') : undefined,
    hairSide: extra.includes('side') ? id('side') : undefined,
  };
};

export const HAIRSTYLES = {
  bald: {},
  short_mop: { hair: HUMAN_LOOK.hair, hatHair: HUMAN_LOOK.hatHair },
  messy_ponytail: style('messy_ponytail', ['back', 'front']),
  ginger_braids: style('ginger_braids', ['back', 'side']),
  elegant_long: style('elegant_long', ['back']),
  wild_ponytail: style('wild_ponytail', ['back']),
  blunt_bob: style('blunt_bob'),
  short_curls: style('short_curls'),
} satisfies Record<string, HairLayers>;
export type HairstyleKey = keyof typeof HAIRSTYLES;
export const HAIRSTYLE_KEYS = Object.keys(HAIRSTYLES) as HairstyleKey[];

/** Hair colours as RGB multipliers on the orange source art. */
export const HAIR_COLOURS = {
  black: [0.18, 0.3, 1.12],
  espresso: [0.31, 0.38, 0.82],
  chestnut: [0.77, 0.67, 0.91],
  auburn: [0.65, 0.41, 0.88],
  ginger: [1, 1, 1],
  honey: [1.09, 1.66, 2.1],
  platinum: [1.01, 1.95, 4.1],
  silver: [0.88, 1.62, 4.3],
  plum: [0.43, 0.34, 1.38],
  rose: [0.94, 0.84, 3.5],
  sea: [0.22, 0.95, 3.8],
  moss: [0.38, 1.2, 1.71],
} satisfies Record<string, Tint>;
export type HairColourKey = keyof typeof HAIR_COLOURS;

export const BROWS = ['arched', 'bristling', 'aloof', 'kinked', 'blunt', 'split'] as const;
export type BrowKey = (typeof BROWS)[number];

export const ACCESSORIES = ['gold_hoop', 'nose_ring', 'teal_drop', 'ear_cuffs', 'cheek_patch'] as const;
export type AccessoryKey = (typeof ACCESSORIES)[number];

/** Beards any head can wear (drawn on the shared head contract). */
export const BEARDS = {
  moustache: 'characters/hero/beard',
  braided: 'characters/hero_dwarf/beard',
} satisfies Record<string, PartId>;
export type BeardKey = keyof typeof BEARDS;

/** Player goblin faces, so they read differently from the enemies. */
export const GOBLIN_FACES: PartId[] = ['characters/hero_goblin/face', 'characters/hero_goblin/face_2', 'characters/hero_goblin/face_3'];

// ─── Heads ──────────────────────────────────────────────────────────────────

interface HeadPreset {
  folder: string;
  head: PartId;
  face: PartId;
  hair: HairstyleKey;
  hairColour: HairColourKey;
  beard?: PartId;
  ears?: PartId;
  /** Female heads draw brows and eyes separately (their face sprite has no brows). */
  eyes?: PartId;
  brow?: BrowKey;
  /** Suggested jewellery for the race (positioned for that head). */
  accessory?: AccessoryKey;
}

/** All heads share the human neck, eye position and hat anchor. */
const HEADS: Record<RaceKey, Record<Gender, HeadPreset>> = {
  human: {
    male: { folder: 'hero', head: 'characters/hero/head', face: 'characters/hero/face', beard: 'characters/hero/beard', hair: 'short_mop', hairColour: 'ginger' },
    female: {
      folder: 'hero_f',
      head: 'characters/hero_f/head',
      face: 'characters/hero_f/face',
      eyes: 'characters/hero_f/eyes_open',
      brow: 'arched',
      hair: 'messy_ponytail',
      hairColour: 'chestnut',
      accessory: 'gold_hoop',
    },
  },
  dwarf: {
    male: {
      folder: 'hero_dwarf',
      head: 'characters/hero_dwarf/head',
      face: 'characters/hero_dwarf/face',
      beard: 'characters/hero_dwarf/beard',
      hair: 'bald',
      hairColour: 'ginger',
    },
    female: {
      folder: 'hero_dwarf_f',
      head: 'characters/hero_dwarf_f/head',
      face: 'characters/hero_dwarf_f/face',
      eyes: 'characters/hero_dwarf_f/eyes_open',
      brow: 'bristling',
      hair: 'ginger_braids',
      hairColour: 'ginger',
      accessory: 'nose_ring',
    },
  },
  elf: {
    male: {
      folder: 'hero_elf',
      head: 'characters/hero_elf/head',
      face: 'characters/hero_elf/face',
      ears: 'characters/hero_elf/ears',
      hair: 'short_mop',
      hairColour: 'ginger',
    },
    female: {
      folder: 'hero_elf_f',
      head: 'characters/hero_elf_f/head',
      face: 'characters/hero_elf_f/face',
      ears: 'characters/hero_elf_f/ears',
      eyes: 'characters/hero_elf_f/eyes_open',
      brow: 'aloof',
      hair: 'elegant_long',
      hairColour: 'honey',
      accessory: 'teal_drop',
    },
  },
  goblin: {
    male: { folder: 'hero_goblin', head: 'characters/hero_goblin/head', face: 'characters/hero_goblin/face', hair: 'bald', hairColour: 'ginger' },
    female: {
      folder: 'hero_goblin_f',
      head: 'characters/hero_goblin_f/head',
      face: 'characters/hero_goblin_f/face',
      eyes: 'characters/hero_goblin_f/eyes_open',
      brow: 'kinked',
      hair: 'wild_ponytail',
      hairColour: 'plum',
      accessory: 'ear_cuffs',
    },
  },
};

export function defaultLook(race: RaceKey, gender: Gender): HeadPreset {
  return HEADS[race][gender];
}

/** Player choices on top of the race/gender defaults. */
export interface LookChoices {
  skinTone?: number;
  hair?: HairstyleKey;
  hairColour?: HairColourKey;
  brow?: BrowKey;
  /** `null` = no jewellery. Omitted = the race's suggestion (female heads only). */
  accessory?: AccessoryKey | null;
  /** Replaces the face sprite (e.g. GOBLIN_FACES). */
  face?: PartId;
  /** `null` = clean-shaven. Omitted = the race/gender default. */
  beard?: BeardKey | null;
}

const img = (part: PartId): Shape => ({ kind: 'image', part, tint: null });

export function raceRig(race: RaceKey, gender: Gender, body: BodyType, choices: LookChoices = {}): PuppetRig {
  const info = RACE_INFO[race];
  const preset = HEADS[race][gender];
  const tones = SKIN_TONES[race];
  const hair = HAIRSTYLES[choices.hair ?? preset.hair];
  const accessory = choices.accessory === undefined ? preset.accessory : choices.accessory;
  const rig: PuppetRig = {
    ...HERO_RIG,
    build: buildFor(race, body),
    scale: info.scale,
    skin: tones[Math.min(choices.skinTone ?? 0, tones.length - 1)],
    head: { ...HERO_RIG.head, shapes: [{ kind: 'image', part: preset.head }] },
    appearance: {
      ...hair,
      face: choices.face ?? preset.face,
      beard: choices.beard === undefined ? preset.beard : choices.beard ? BEARDS[choices.beard] : undefined,
      ears: preset.ears,
      accessory: accessory ? (`characters/accessories/${accessory}` as PartId) : undefined,
      // Beards follow the hair colour.
      tints: { hair: HAIR_COLOURS[choices.hairColour ?? preset.hairColour], beard: HAIR_COLOURS[choices.hairColour ?? preset.hairColour] },
    },
  };
  // Female faces have no brows: draw the brow with every eye state that doesn't bring its own.
  if (preset.eyes) {
    const brow = img(`characters/brows/${choices.brow ?? preset.brow ?? 'arched'}` as PartId);
    rig.eyes = [brow, img(preset.eyes)];
    rig.hurt = [brow, ...(HERO_RIG.hurt ?? [])];
    rig.dizzy = [brow, ...(HERO_RIG.dizzy ?? [])];
    rig.deadEyes = [brow, ...HERO_RIG.deadEyes];
  }
  if (gender === 'female') {
    rig.torso = { ...HERO_RIG.torso, shapes: [{ kind: 'image', part: 'characters/hero/torso_f' }], under: 'characters/hero/under_torso_f' };
  }
  return rig;
}

export type OutfitChoice = 'starter' | 'leather' | 'royal' | 'bare';
export const OUTFITS: OutfitChoice[] = ['starter', 'leather', 'royal', 'bare'];

export function heroLoadout(cls: HeroClassKey, outfit: OutfitChoice, hat: boolean): Loadout {
  const kit = CLASS_KITS[cls];
  const l: Loadout =
    outfit === 'bare'
      ? { ...kit.weapons, head: kit.hat, chest: null, legs: null }
      : classLoadout(cls, outfit === 'starter' ? 0 : outfit === 'leather' ? 1 : 2);
  return hat ? l : { ...l, head: null };
}

/** A fully dressed hero for the preview. */
export function dressedHero(
  race: RaceKey,
  gender: Gender,
  body: BodyType,
  cls: HeroClassKey,
  outfit: OutfitChoice,
  hat: boolean,
  choices: LookChoices = {},
  /** false: hands empty (close-ups while customising the face). */
  armed = true,
) {
  const rig = { ...raceRig(race, gender, body, choices), ranged: CLASS_KITS[cls].ranged };
  const loadout = heroLoadout(cls, outfit, hat);
  return dress(rig, 'hero', armed ? loadout : { ...loadout, mainHand: null, offHand: null });
}

import { nameProblem as sharedNameProblem, STARTER_TITLE as SHARED_STARTER_TITLE, type HeroLookDto } from '@slightly-heroic/shared';
import type { HeroClassKey } from '../combat/equipment';
import {
  ACCESSORIES,
  BEARDS,
  BODY_TYPES,
  BROWS,
  defaultLook,
  GENDERS,
  GOBLIN_FACES,
  HAIR_COLOURS,
  HAIRSTYLE_KEYS,
  RACES,
  SKIN_TONES,
  type AccessoryKey,
  type BeardKey,
  type BodyType,
  type BrowKey,
  type Gender,
  type HairColourKey,
  type HairstyleKey,
  type LookChoices,
  type RaceKey,
} from './races';

/**
 * Character creation: the choices a player makes at the Adventurers' Guild, their defaults, the
 * clerk's commentary and name rules. Pure data and functions; the screen lives in CharacterCreation.tsx.
 */

export const CLASSES: HeroClassKey[] = ['warrior', 'rogue', 'ranger', 'wizard'];

export type RatingKey = 'damage' | 'durability' | 'control';
export const RATINGS: { key: RatingKey; label: string }[] = [
  { key: 'damage', label: 'Damage' },
  { key: 'control', label: 'Control' },
  { key: 'durability', label: 'Durability' },
];

export interface ClassInfo {
  name: string;
  pitch: string;
  /** 1–3, shown as segmented meters. */
  ratings: Record<RatingKey, 1 | 2 | 3>;
}

export const CLASS_INFO: Record<HeroClassKey, ClassInfo> = {
  warrior: { name: 'Warrior', pitch: 'Solves problems by hitting them. Surprisingly effective.', ratings: { damage: 2, durability: 3, control: 2 } },
  rogue: { name: 'Rogue', pitch: 'Believes every fight should be unfair.', ratings: { damage: 3, durability: 1, control: 2 } },
  ranger: { name: 'Ranger', pitch: 'Skilled with a bow. Occasionally delegates to poultry.', ratings: { damage: 3, durability: 2, control: 2 } },
  wizard: { name: 'Wizard', pitch: 'Academically qualified to cause property damage.', ratings: { damage: 3, durability: 1, control: 3 } },
};

/**
 * Which rating each starting ability belongs to. The Class tab lines the abilities up under
 * Damage, Control and Durability in that order (display only; combat keeps game-data's order).
 */
export const ABILITY_ROLE: Record<string, RatingKey> = {
  heavy_swing: 'damage',
  second_wind: 'durability',
  shield_bash: 'control',
  twin_strike: 'damage',
  evasion: 'durability',
  dirty_trick: 'control',
  fireball: 'damage',
  arcane_barrier: 'durability',
  frost_nova: 'control',
  piercing_shot: 'damage',
  distracting_chicken: 'durability',
  arrow_volley: 'control',
};
const ROLE_ORDER: RatingKey[] = RATINGS.map((r) => r.key);
export const byRole = <T extends { id: string }>(abilities: readonly T[]): T[] =>
  [...abilities].sort((a, b) => ROLE_ORDER.indexOf(ABILITY_ROLE[a.id] ?? 'damage') - ROLE_ORDER.indexOf(ABILITY_ROLE[b.id] ?? 'damage'));

/** What each starting ability does, in the Guild's words (numbers match game-data). */
export const ABILITY_TEXT: Record<string, string> = {
  heavy_swing: 'A big two-handed wallop for over double damage.',
  shield_bash: 'Smack them with the chicken. Stuns for 2 seconds.',
  second_wind: 'A deep breath and a flex. Heals 30% of your health.',
  twin_strike: 'Two quick stabs before anyone notices.',
  dirty_trick: 'Sand in the eyes. The enemy is blinded and misses more.',
  evasion: 'Suddenly very hard to hit, for a few seconds.',
  fireball: 'Big damage, and the target keeps burning.',
  frost_nova: 'Chills every enemy at once and freezes them briefly.',
  arcane_barrier: 'A shimmering shield that soaks up a third of incoming damage.',
  piercing_shot: 'An arrow that goes through the first enemy and into the next.',
  arrow_volley: 'Arrows rain down on every enemy.',
  distracting_chicken: 'Releases an Angry Chicken. It fights. It is angry.',
};

export const RACE_LABEL: Record<RaceKey, { name: string; blurb: string }> = {
  human: { name: 'Human', blurb: 'Questionably competent' },
  dwarf: { name: 'Dwarf', blurb: 'Stubborn and excessively confident' },
  elf: { name: 'Elf', blurb: 'Smug and unnecessarily elegant' },
  goblin: { name: 'Goblin', blurb: 'Morally flexible' },
};

export const HAIRSTYLE_LABEL: Record<HairstyleKey, string> = {
  bald: 'Bald',
  short_mop: 'Short mop',
  messy_ponytail: 'Messy ponytail',
  ginger_braids: 'Braids',
  elegant_long: 'Long and smug',
  wild_ponytail: 'Wild ponytail',
  blunt_bob: 'Blunt bob',
  short_curls: 'Short curls',
};
export const BEARD_LABEL: Record<BeardKey, string> = { moustache: 'Moustache', braided: 'Braided beard' };
export const BROW_LABEL: Record<BrowKey, string> = {
  arched: 'Arched',
  bristling: 'Bristling',
  aloof: 'Aloof',
  kinked: 'Kinked',
  blunt: 'Blunt',
  split: 'Split',
};
export const ACCESSORY_LABEL: Record<AccessoryKey, string> = {
  gold_hoop: 'Gold hoop',
  nose_ring: 'Nose ring',
  teal_drop: 'Teal drop',
  ear_cuffs: 'Ear cuffs',
  cheek_patch: 'Cheek patch',
};
export const HAIR_COLOUR_SWATCH: Record<HairColourKey, string> = {
  black: '#2b2326',
  espresso: '#4a2c1c',
  chestnut: '#b84d1f',
  auburn: '#9c2f1e',
  ginger: '#ef7322',
  honey: '#f5c049',
  platinum: '#f2e6b8',
  silver: '#c8c4c6',
  plum: '#6a2730',
  rose: '#e0679a',
  sea: '#2f6fa8',
  moss: '#5a8a3a',
};

/** The look fields that belong to a head. Remembered per race and gender, so switching back restores them. */
export type HeadLook = Pick<Draft, 'skinTone' | 'hair' | 'hairColour' | 'brow' | 'beard' | 'accessory' | 'goblinFace'>;
export type LookMemory = Partial<Record<string, HeadLook>>;
const headKey = (race: RaceKey, gender: Gender) => `${race}/${gender}`;

/** Switch race or gender, stashing the current look and restoring whatever this head wore last time. */
export function switchHead(d: Draft, race: RaceKey, gender: Gender, memory: LookMemory): { draft: Draft; memory: LookMemory } {
  const { skinTone, hair, hairColour, brow, beard, accessory, goblinFace } = d;
  const next = { ...memory, [headKey(d.race, d.gender)]: { skinTone, hair, hairColour, brow, beard, accessory, goblinFace } };
  const saved = next[headKey(race, gender)];
  return { draft: saved ? { ...d, race, gender, ...saved } : withHead(d, race, gender), memory: next };
}

/** Everything the player picks. Optional fields fall back to the race/gender defaults. */
export interface Draft {
  race: RaceKey;
  gender: Gender;
  body: BodyType;
  cls: HeroClassKey;
  skinTone: number;
  hair?: HairstyleKey;
  hairColour?: HairColourKey;
  brow?: BrowKey;
  beard?: BeardKey | null;
  accessory?: AccessoryKey | null;
  /** Index into GOBLIN_FACES (goblins only). */
  goblinFace: number;
  showHelmet: boolean;
}

export const DEFAULT_DRAFT: Draft = {
  race: 'human',
  gender: 'male',
  body: 'slim',
  cls: 'warrior',
  skinTone: 0,
  goblinFace: 0,
  showHelmet: true,
};

/** Switching race or gender resets the features that only make sense for the old head. */
export function withHead(d: Draft, race: RaceKey, gender: Gender): Draft {
  return {
    ...d,
    race,
    gender,
    skinTone: Math.min(d.skinTone, SKIN_TONES[race].length - 1),
    hair: undefined,
    hairColour: undefined,
    brow: undefined,
    beard: undefined,
    accessory: undefined,
    goblinFace: 0,
  };
}

export function lookChoices(d: Draft): LookChoices {
  return {
    skinTone: d.skinTone,
    hair: d.hair,
    hairColour: d.hairColour,
    brow: d.brow,
    beard: d.beard,
    accessory: d.accessory,
    face: d.race === 'goblin' && d.gender === 'male' ? GOBLIN_FACES[d.goblinFace] : undefined,
  };
}

/** Resolved values for the appearance tab (defaults filled in). */
export function resolved(d: Draft) {
  const preset = defaultLook(d.race, d.gender);
  return {
    hair: d.hair ?? preset.hair,
    hairColour: d.hairColour ?? preset.hairColour,
    brow: preset.eyes ? (d.brow ?? preset.brow ?? 'arched') : undefined,
    beard: d.beard === undefined ? (Object.entries(BEARDS).find(([, id]) => id === preset.beard)?.[0] as BeardKey | undefined) ?? null : d.beard,
    accessory: d.accessory === undefined ? (preset.accessory ?? null) : d.accessory,
    /** Female faces draw brows separately, so only they offer brow choices. */
    hasBrows: !!preset.eyes,
  };
}

const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;

/**
 * "Shuffle looks": new face, hair, beard, skin tone and extras for the current hero. Race, gender,
 * build and class stay as picked.
 */
export function randomDraft(d: Draft): Draft {
  const { race, gender } = d;
  const male = gender === 'male';
  return {
    ...d,
    skinTone: Math.floor(Math.random() * SKIN_TONES[race].length),
    hair: Math.random() < 0.5 ? undefined : pick(HAIRSTYLE_KEYS),
    hairColour: pick(Object.keys(HAIR_COLOURS) as HairColourKey[]),
    brow: male ? undefined : pick(BROWS),
    beard: male ? pick([null, ...(Object.keys(BEARDS) as BeardKey[])]) : null,
    accessory: Math.random() < 0.4 ? pick(ACCESSORIES) : null,
    goblinFace: Math.floor(Math.random() * GOBLIN_FACES.length),
  };
}

// ─── Names ──────────────────────────────────────────────────────────────────

const FIRST: Record<RaceKey, Record<Gender, string[]>> = {
  human: {
    male: ['Bram', 'Cedric', 'Alfred', 'Gareth', 'Norbert', 'Percival', 'Hamish', 'Clive'],
    female: ['Maude', 'Edna', 'Gwen', 'Hilda', 'Agnes', 'Beatrix', 'Prudence', 'Mildred'],
  },
  dwarf: {
    male: ['Thorgrim', 'Borin', 'Durgan', 'Grumli', 'Hrolf', 'Ironbelly', 'Brokk', 'Dain'],
    female: ['Helga', 'Brunhild', 'Dagna', 'Grima', 'Thora', 'Rikka', 'Ingrid', 'Bodil'],
  },
  elf: {
    male: ['Elrandil', 'Faelor', 'Lirael', 'Thalion', 'Aerendyl', 'Sylvanor', 'Caelum', 'Ithil'],
    female: ['Elowen', 'Lúthiel', 'Sariel', 'Aelyth', 'Nimriel', 'Ysolde', 'Faelith', 'Vaelora'],
  },
  goblin: {
    male: ['Snik', 'Grub', 'Muckle', 'Zog', 'Nibbs', 'Skreek', 'Gobbo', 'Wartley'],
    female: ['Snagga', 'Mudge', 'Grizzle', 'Nettle', 'Skwee', 'Bogwyn', 'Zizzy', 'Grot'],
  },
};
export const TITLES = [
  'the Slightly Heroic',
  'the Inconvenient',
  'Chicken Whisperer',
  'the Almost Useful',
  'the Tax Evader',
];
export const STARTER_TITLE = SHARED_STARTER_TITLE;

export function randomName(race: RaceKey, gender: Gender, avoid?: string): string {
  const names = FIRST[race][gender].filter((n) => n !== avoid);
  return pick(names);
}

export { NAME_MAX, NAME_MIN } from '@slightly-heroic/shared';

/** Instant feedback while typing (same rules as the server, which also checks duplicates). */
export function nameProblem(raw: string): string | null {
  return sharedNameProblem(raw)?.message ?? null;
}

/** The look as sent to the server (unset choices left out, so the race defaults apply). */
export function toLook(d: Draft): HeroLookDto {
  const look: HeroLookDto = { race: d.race, gender: d.gender, body: d.body, cls: d.cls, skinTone: d.skinTone, goblinFace: d.goblinFace, showHelmet: d.showHelmet };
  if (d.hair !== undefined) look.hair = d.hair;
  if (d.hairColour !== undefined) look.hairColour = d.hairColour;
  if (d.brow !== undefined) look.brow = d.brow;
  if (d.beard !== undefined) look.beard = d.beard;
  if (d.accessory !== undefined) look.accessory = d.accessory;
  return look;
}

// ─── The clerk ──────────────────────────────────────────────────────────────

export type ClerkMood = 'talk' | 'unimpressed';
export interface ClerkLine {
  text: string;
  mood: ClerkMood;
}

const say = (text: string, mood: ClerkMood = 'talk'): ClerkLine => ({ text, mood });

export const CLERK_LINES = {
  welcome: [say('Next victim, please!'), say("Name, race, profession. Quickly, the queue's out the door."), say('Another hero. Wonderful.', 'unimpressed')],
  experience: [say('Previous experience? Breathing counts.'), say('Any dependants? Asking for the insurance.', 'unimpressed')],
  race: {
    human: [say('Human. Bold choice. Statistically.'), say('Ah, the default option.', 'unimpressed')],
    dwarf: [say('Mind the desk, it was expensive.'), say("You'll need a box to sign. We have a box.", 'unimpressed')],
    elf: [say("No, we don't have a vegan option.", 'unimpressed'), say('Please stop looking at me like that.')],
    goblin: [
      say("Didn't we arrest you yesterday?", 'unimpressed'),
      say("I'm counting the quills after you leave.", 'unimpressed'),
      say('A goblin? Let me find the other form.', 'unimpressed'),
    ],
  } satisfies Record<RaceKey, ClerkLine[]>,
  cls: {
    warrior: [say('Previous combat experience? Never mind. Next.', 'unimpressed'), say("That's a saucepan. Fine. It's fine.")],
    rogue: [say("I'll be keeping my purse in the drawer.", 'unimpressed'), say("Those are kitchen knives. I'm not asking.")],
    ranger: [say('Is that chicken registered?', 'unimpressed'), say('The bow is bent. You know the bow is bent.')],
    wizard: [
      say('Please sign the fire damage waiver.'),
      say('And the other fire damage waiver.', 'unimpressed'),
      say('Another wizard. Wonderful. We just rebuilt.', 'unimpressed'),
    ],
  } satisfies Record<HeroClassKey, ClerkLine[]>,
  randomise: [say('Oh dear.', 'unimpressed'), say('Did you mean to do that?', 'unimpressed')],
  attack: [say('Not near the desk!', 'unimpressed'), say('Very good. Now put it away.', 'unimpressed')],
  helmetOff: [say("Ah. That's what's under there.", 'unimpressed')],
  appearance: [say('Take your time. I am paid by the hour.', 'unimpressed'), say("Lovely. I've seen worse. Recently, but still.")],
  name: [say('I see. And how do you spell that?'), say("I'll write it in pencil.", 'unimpressed'), say('Is that your actual name?', 'unimpressed')],
  badName: [say("That's not a name, that's a sneeze.", 'unimpressed')],
  nameTaken: [say("Taken. There's a hero by that name already. Allegedly.", 'unimpressed'), say("We've got one of those. I'll put you down as the other one.")],
  build: {
    slim: [say('Aerodynamic. Good for running away.')],
    broad: [say("You'll want the wide door.", 'unimpressed'), say('Sturdy. The chairs are not.', 'unimpressed')],
  } satisfies Record<BodyType, ClerkLine[]>,
  ability: [say('Not indoors!', 'unimpressed'), say("That's coming out of your deposit.", 'unimpressed'), say('Yes, yes. Very impressive.', 'unimpressed')],
  poke: [say('Please stop showing off.', 'unimpressed'), say("Don't encourage them.", 'unimpressed'), say('Yes, they move. Marvellous.')],
  begin: [say('Welcome to the Guild. Please try not to die on the paperwork.')],
  idle: [say('Any day now.', 'unimpressed'), say('*stamps something loudly*'), say('Previous experience? Breathing counts.'), say("The Guild closes at five. Today's five.", 'unimpressed')],
};

export function clerkLine(lines: ClerkLine[], last?: string): ClerkLine {
  const options = lines.length > 1 ? lines.filter((l) => l.text !== last) : lines;
  return pick(options);
}

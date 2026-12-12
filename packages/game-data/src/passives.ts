import type { PassiveSpec } from '@slightly-heroic/combat';
import type { HeroClass } from './combatants.js';
import type { PassivePercents, StatBonuses } from './items.js';

/**
 * Passives: one equipped at a time, in its own slot. Plain stat passives are folded into the hero's
 * stats like gear; the rest ride into the fight as engine passives (see PassiveSpec in @slightly-heroic/combat).
 */
export interface PassiveDef {
  id: string;
  name: string;
  /** One short line for the Abilities tab. */
  text: string;
  stats?: StatBonuses;
  percents?: PassivePercents;
  /** Changes to the hero's summons. */
  summon?: { hpPct?: number; durationMs?: number };
  engine?: Omit<PassiveSpec, 'id' | 'name'>;
}

/** The slot opens at the first; one more unlocks every 15 levels. */
export const PASSIVE_LEVELS = [15, 30, 45, 60, 75, 90];

export const PASSIVES = {
  // Warrior
  thick_skull: { id: 'thick_skull', name: 'Thick Skull', text: '+10% max HP.', percents: { hpPct: 0.1 } },
  stubborn: {
    id: 'stubborn',
    name: 'Stubborn',
    text: 'The first time you drop below 30% HP, take 40% less damage for 6s.',
    engine: { onLowHp: { belowHp: 0.3, statuses: [{ id: 'fortified', durationMs: 6000, percent: 0.4 }] } },
  },
  big_swings: {
    id: 'big_swings',
    name: 'Big Swings',
    text: 'Every 4th basic attack deals double damage.',
    engine: { everyNthBasic: { n: 4, multiplier: 2 } },
  },
  shield_practice: { id: 'shield_practice', name: 'Shield Practice', text: '+15% block chance.', stats: { block: 0.15 } },
  bad_loser: { id: 'bad_loser', name: 'Bad Loser', text: 'Blocking a hit strikes back for 60% damage.', engine: { counterOnBlock: 0.6 } },
  stubborn_streak: {
    id: 'stubborn_streak',
    name: 'Stubborn Streak',
    text: 'Your critical hits make the target bleed.',
    engine: { onCritApply: { id: 'bleed', durationMs: 3000, tickPercent: 0.2 } },
  },

  // Rogue
  light_fingers: { id: 'light_fingers', name: 'Light Fingers', text: '+15% gold from fights.', percents: { goldPct: 0.15 } },
  opportunist: {
    id: 'opportunist',
    name: 'Opportunist',
    text: '+40% damage to stunned or blinded enemies.',
    engine: { damageBonus: { multiplier: 1.4, vs: { stunned: true, statuses: ['blind'] } } },
  },
  coated_blades: {
    id: 'coated_blades',
    name: 'Coated Blades',
    text: 'Your critical hits add a poison stack.',
    engine: { onCritApply: { id: 'poison', durationMs: 6000, tickPercent: 0.12 } },
  },
  slippery: { id: 'slippery', name: 'Slippery', text: '+8% dodge chance.', stats: { dodge: 0.08 } },
  quick_hands: { id: 'quick_hands', name: 'Quick Hands', text: 'Abilities recharge 15% faster.', percents: { cooldownPct: 0.15 } },
  encore: {
    id: 'encore',
    name: 'Encore',
    text: 'After you dodge, everything crits for 2s.',
    engine: { onDodge: [{ id: 'focused', durationMs: 2000, percent: 1 }] },
  },

  // Wizard
  thick_glasses: {
    id: 'thick_glasses',
    name: 'Thick Glasses',
    text: 'Abilities deal 12% more damage.',
    engine: { damageBonus: { multiplier: 1.12, abilitiesOnly: true } },
  },
  pre_warmed: {
    id: 'pre_warmed',
    name: 'Pre-Warmed',
    text: 'Start every fight behind a barrier worth 15% of your HP.',
    engine: { onStart: [{ id: 'barrier', durationMs: 15000, absorbPercent: 0.15 }] },
  },
  pyromaniac: {
    id: 'pyromaniac',
    name: 'Pyromaniac',
    text: 'Your burns last 50% longer and hit 25% harder.',
    engine: { dotBoost: { status: 'burn', durationMultiplier: 1.5, damageMultiplier: 1.25 } },
  },
  absent_minded: {
    id: 'absent_minded',
    name: 'Absent-Minded',
    text: "10% chance an ability doesn't go on cooldown.",
    engine: { cooldownRefundChance: 0.1 },
  },
  overthinker: { id: 'overthinker', name: 'Overthinker', text: 'Abilities recharge 15% faster.', percents: { cooldownPct: 0.15 } },
  show_off: { id: 'show_off', name: 'Show-off', text: '+20% critical chance on abilities.', engine: { abilityCritChance: 0.2 } },

  // Ranger
  early_riser: { id: 'early_riser', name: 'Early Riser', text: '+10% attack speed.', stats: { attackSpeed: 0.1 } },
  chicken_whisperer: {
    id: 'chicken_whisperer',
    name: 'Chicken Whisperer',
    text: 'Chickens have 50% more HP and stay 3s longer.',
    summon: { hpPct: 0.5, durationMs: 3000 },
  },
  patient_hunter: {
    id: 'patient_hunter',
    name: 'Patient Hunter',
    text: 'The first damaging ability of each fight deals double damage.',
    engine: { damageBonus: { multiplier: 2, firstAbilityOnly: true } },
  },
  keen_eye: { id: 'keen_eye', name: 'Keen Eye', text: '+8% critical chance.', stats: { critChance: 0.08 } },
  take_the_shot: {
    id: 'take_the_shot',
    name: 'Take the Shot',
    text: 'Each kill takes 3s off every cooldown.',
    engine: { onKillCooldownCutMs: 3000 },
  },
  volley_expert: {
    id: 'volley_expert',
    name: 'Volley Expert',
    text: 'Abilities that hit every enemy deal 30% more damage.',
    engine: { damageBonus: { multiplier: 1.3, areaOnly: true } },
  },
} satisfies Record<string, PassiveDef>;

export type PassiveKey = keyof typeof PASSIVES;

const unlocks = (ids: PassiveKey[]) => ids.map((id, i) => ({ id, level: PASSIVE_LEVELS[i]! }));

export const PASSIVE_UNLOCKS: Record<HeroClass, { id: PassiveKey; level: number }[]> = {
  warrior: unlocks(['thick_skull', 'stubborn', 'big_swings', 'shield_practice', 'bad_loser', 'stubborn_streak']),
  rogue: unlocks(['light_fingers', 'opportunist', 'coated_blades', 'slippery', 'quick_hands', 'encore']),
  wizard: unlocks(['thick_glasses', 'pre_warmed', 'pyromaniac', 'absent_minded', 'overthinker', 'show_off']),
  ranger: unlocks(['early_riser', 'chicken_whisperer', 'patient_hunter', 'keen_eye', 'take_the_shot', 'volley_expert']),
};

const passiveUnlocksOf = (cls: HeroClass) => PASSIVE_UNLOCKS[cls] ?? [];

export function unlockedPassives(cls: HeroClass, level: number): PassiveKey[] {
  return passiveUnlocksOf(cls)
    .filter((u) => u.level <= level)
    .map((u) => u.id);
}

export function passivesUnlockedBetween(cls: HeroClass, from: number, to: number): PassiveKey[] {
  return passiveUnlocksOf(cls)
    .filter((u) => u.level > from && u.level <= to)
    .map((u) => u.id);
}

export type PassiveProblem = 'not_a_passive' | 'unknown_passive' | 'locked';

/** Why this passive can't be equipped, or null if it can. */
export function passiveProblem(cls: HeroClass, level: number, id: unknown): PassiveProblem | null {
  if (typeof id !== 'string') return 'not_a_passive';
  const u = passiveUnlocksOf(cls).find((x) => x.id === id);
  if (!u) return 'unknown_passive';
  if (u.level > level) return 'locked';
  return null;
}

/** The equipped passive: the saved one if still allowed, else the first unlocked, else none (below Lv 15). */
export function activePassive(cls: HeroClass, level: number, saved?: string | null): PassiveKey | null {
  const unlocked = unlockedPassives(cls, level);
  return unlocked.find((id) => id === saved) ?? unlocked[0] ?? null;
}

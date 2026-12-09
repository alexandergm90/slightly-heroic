import type { AbilitySpec, BattleSetup, CombatantSpec } from '@slightly-heroic/combat';

/** Templates without an instance id; the battle setup assigns ids. */
export type CombatantTemplate = Omit<CombatantSpec, 'id' | 'team'> & {
  key: string;
  /** Which puppet rig the client draws. */
  rig: string;
  /** Visual size multiplier (bosses are big). */
  size?: number;
};

// ─── Abilities ──────────────────────────────────────────────────────────────

export const ABILITIES = {
  heavy_swing: {
    id: 'heavy_swing',
    name: 'Heavy Swing',
    cooldownMs: 6000,
    windupMs: 520,
    damageMultiplier: 2.2,
  },
  shield_bash: {
    id: 'shield_bash',
    name: 'Shield Bash',
    cooldownMs: 10000,
    windupMs: 260,
    damageMultiplier: 0.6,
    stunMs: 2000,
  },
  second_wind: {
    id: 'second_wind',
    name: 'Second Wind',
    cooldownMs: 20000,
    windupMs: 450,
    healPercent: 0.3,
    targetSelf: true,
    initialCooldownMs: 4000,
  },

  // Rogue: fast, crit-heavy, dodges the big moments rather than stopping them.
  twin_strike: {
    id: 'twin_strike',
    name: 'Twin Strike',
    cooldownMs: 5000,
    windupMs: 280,
    damageMultiplier: 1.3,
    hits: 2,
    hitIntervalMs: 170,
  },
  dirty_trick: {
    id: 'dirty_trick',
    name: 'Dirty Trick',
    cooldownMs: 9000,
    windupMs: 240,
    damageMultiplier: 0.5,
    status: { id: 'blind', durationMs: 4500 },
  },
  evasion: {
    id: 'evasion',
    name: 'Evasion',
    cooldownMs: 12000,
    windupMs: 150,
    targetSelf: true,
    selfStatus: { id: 'evasive', durationMs: 3500 },
    autoBelowHp: 0.9,
    initialCooldownMs: 2000,
  },

  // Wizard: ranged burst, crowd control, and a shield instead of armour.
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    cooldownMs: 6000,
    windupMs: 700,
    damageMultiplier: 2.1,
    status: { id: 'burn', durationMs: 4000, tickDamage: 6, tickMs: 1000 },
  },
  frost_nova: {
    id: 'frost_nova',
    name: 'Frost Nova',
    cooldownMs: 12000,
    windupMs: 450,
    damageMultiplier: 0.6,
    area: true,
    stunMs: 1500,
    status: { id: 'chill', durationMs: 5000 },
  },
  arcane_barrier: {
    id: 'arcane_barrier',
    name: 'Arcane Barrier',
    cooldownMs: 13000,
    windupMs: 300,
    targetSelf: true,
    selfStatus: { id: 'barrier', durationMs: 8000, absorbPercent: 0.35 },
    autoBelowHp: 0.95,
    initialCooldownMs: 3000,
  },

  // Ranger: steady ranged damage, volleys for groups, and poultry-based crowd management.
  piercing_shot: {
    id: 'piercing_shot',
    name: 'Piercing Shot',
    cooldownMs: 6000,
    windupMs: 650,
    damageMultiplier: 2,
    pierce: 1,
  },
  arrow_volley: {
    id: 'arrow_volley',
    name: 'Arrow Volley',
    cooldownMs: 10000,
    windupMs: 600,
    damageMultiplier: 0.9,
    area: true,
  },
  distracting_chicken: {
    id: 'distracting_chicken',
    name: 'Distracting Chicken',
    cooldownMs: 13000,
    windupMs: 400,
    targetSelf: true,
    initialCooldownMs: 2500,
    summon: {
      id: 'chicken',
      name: 'Angry Chicken',
      maxHp: 60,
      damageMin: 2,
      damageMax: 4,
      attackIntervalMs: 1000,
      windupMs: 300,
      durationMs: 7000,
      taunt: true,
    },
  },
} satisfies Record<string, AbilitySpec>;

export type AbilityKey = keyof typeof ABILITIES;

/** Presentation tier: rare and epic abilities get their own windup aura and impact effects. */
export type AbilityRarity = 'common' | 'rare' | 'epic';
export const ABILITY_RARITY: Record<string, AbilityRarity> = {
  heavy_swing: 'common',
  shield_bash: 'common',
  second_wind: 'common',
  twin_strike: 'common',
  dirty_trick: 'common',
  evasion: 'common',
  fireball: 'common',
  frost_nova: 'common',
  arcane_barrier: 'common',
  piercing_shot: 'common',
  arrow_volley: 'common',
  distracting_chicken: 'common',
};

// ─── Heroes ─────────────────────────────────────────────────────────────────

/** Development hero: poorly equipped, mildly optimistic. */
export const DEV_HERO: CombatantTemplate = {
  key: 'dev_hero',
  rig: 'hero',
  name: 'Sir Placeholder',
  maxHp: 150,
  damageMin: 12,
  damageMax: 18,
  attackIntervalMs: 1800,
  critChance: 0.12,
  dodgeChance: 0.06,
  blockChance: 0.1,
  abilities: [ABILITIES.heavy_swing, ABILITIES.shield_bash, ABILITIES.second_wind],
};

export type HeroClass = 'warrior' | 'rogue' | 'wizard' | 'ranger';

/** The four starter classes. Same dungeon, different ways of surviving it. */
export const HERO_CLASSES: Record<HeroClass, CombatantTemplate & { label: string; blurb: string }> = {
  warrior: { ...DEV_HERO, key: 'warrior', label: 'Warrior', blurb: 'Sword and shield. Blocks, stuns, outlasts.' },
  rogue: {
    key: 'rogue',
    rig: 'hero',
    label: 'Rogue',
    blurb: 'Two daggers, fast hits, big crits. Dodges what it cannot stop.',
    name: 'Sir Placeholder',
    maxHp: 140,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 1050,
    windupMs: 260,
    critChance: 0.25,
    critMultiplier: 2,
    dodgeChance: 0.15,
    abilities: [ABILITIES.twin_strike, ABILITIES.dirty_trick, ABILITIES.evasion],
  },
  wizard: {
    key: 'wizard',
    rig: 'hero',
    label: 'Wizard',
    blurb: 'Fire, frost and a shiny shield. Fragile, but rarely touched.',
    name: 'Sir Placeholder',
    style: 'ranged',
    maxHp: 130,
    damageMin: 13,
    damageMax: 18,
    attackIntervalMs: 1900,
    windupMs: 600,
    critChance: 0.1,
    dodgeChance: 0.04,
    abilities: [ABILITIES.fireball, ABILITIES.frost_nova, ABILITIES.arcane_barrier],
  },
  ranger: {
    key: 'ranger',
    rig: 'hero',
    label: 'Ranger',
    blurb: 'Bow from a safe distance, volleys for crowds, and one very angry chicken.',
    name: 'Sir Placeholder',
    style: 'ranged',
    maxHp: 140,
    damageMin: 12,
    damageMax: 17,
    attackIntervalMs: 1600,
    windupMs: 550,
    critChance: 0.15,
    dodgeChance: 0.1,
    abilities: [ABILITIES.piercing_shot, ABILITIES.arrow_volley, ABILITIES.distracting_chicken],
  },
};

// ─── Enemies ────────────────────────────────────────────────────────────────

export const ENEMIES = {
  goblin: {
    key: 'goblin',
    rig: 'goblin',
    name: 'Goblin',
    maxHp: 210,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 2200,
    critChance: 0.05,
    dodgeChance: 0.05,
    special: {
      id: 'overconfident_wallop',
      name: 'Overconfident Wallop',
      chargeMs: 2500,
      cooldownMs: 9000,
      firstAtMs: 3500,
      damageMultiplier: 3.2,
    },
  },
  goblin_brute: {
    key: 'goblin_brute',
    rig: 'goblin_guard',
    name: 'Goblin Guard',
    maxHp: 150,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 2300,
    critChance: 0.05,
    blockChance: 0.1,
  },
  goblin_archer: {
    key: 'goblin_archer',
    rig: 'goblin_archer',
    name: 'Goblin Archer',
    style: 'ranged',
    maxHp: 90,
    damageMin: 6,
    damageMax: 10,
    attackIntervalMs: 1600,
    critChance: 0.08,
    dodgeChance: 0.12,
  },
  goblin_intern: {
    key: 'goblin_intern',
    rig: 'goblin_intern',
    name: 'Goblin Intern',
    maxHp: 75,
    damageMin: 4,
    damageMax: 7,
    attackIntervalMs: 2000,
    dodgeChance: 0.08,
    size: 0.85,
  },
  king_grubbert: {
    key: 'king_grubbert',
    rig: 'king_grubbert',
    name: 'King Grubbert the Inconvenient',
    maxHp: 720,
    damageMin: 12,
    damageMax: 17,
    attackIntervalMs: 2600,
    windupMs: 520,
    critChance: 0.05,
    blockChance: 0.08,
    size: 1.8,
    special: {
      id: 'royal_tantrum',
      name: 'Royal Tantrum',
      chargeMs: 3000,
      cooldownMs: 10000,
      firstAtMs: 5000,
      damageMultiplier: 3.5,
    },
  },
} satisfies Record<string, CombatantTemplate>;

export type EnemyKey = keyof typeof ENEMIES;

// ─── Builders ───────────────────────────────────────────────────────────────

function strip(t: CombatantTemplate): Omit<CombatantSpec, 'id' | 'team'> {
  const { key: _key, rig: _rig, size: _size, ...stats } = t as CombatantTemplate & { label?: string; blurb?: string };
  delete (stats as { label?: string }).label;
  delete (stats as { blurb?: string }).blurb;
  return stats;
}

export function heroSpec(t: CombatantTemplate = DEV_HERO, id = 'hero'): CombatantSpec {
  return { ...strip(t), id, team: 'hero' };
}

export function enemySpec(key: EnemyKey, id: string): CombatantSpec {
  return { ...strip(ENEMIES[key]), id, team: 'enemy' };
}

// ─── Playground scenarios ───────────────────────────────────────────────────

export interface Scenario {
  key: string;
  label: string;
  description: string;
  enemies: { key: EnemyKey; id: string }[];
}

export const SCENARIOS: Scenario[] = [
  {
    key: '1v1',
    label: '1v1',
    description: 'A goblin who occasionally winds up an Overconfident Wallop.',
    enemies: [{ key: 'goblin', id: 'goblin_1' }],
  },
  {
    key: '1v2',
    label: '1v2',
    description: 'A goblin guard up front, an archer at the back.',
    enemies: [
      { key: 'goblin_brute', id: 'guard_1' },
      { key: 'goblin_archer', id: 'archer_1' },
    ],
  },
  {
    key: '1v3',
    label: '1v3',
    description: 'Three interns. Unpaid, but enthusiastic.',
    enemies: [
      { key: 'goblin_intern', id: 'intern_1' },
      { key: 'goblin_intern', id: 'intern_2' },
      { key: 'goblin_intern', id: 'intern_3' },
    ],
  },
  {
    key: 'mixed',
    label: 'Mixed',
    description: 'A guard holding the line while two archers take potshots.',
    enemies: [
      { key: 'goblin_brute', id: 'guard_1' },
      { key: 'goblin_archer', id: 'archer_1' },
      { key: 'goblin_archer', id: 'archer_2' },
    ],
  },
  {
    key: 'boss',
    label: 'Boss',
    description: 'King Grubbert. Watch for the Royal Tantrum.',
    enemies: [{ key: 'king_grubbert', id: 'grubbert' }],
  },
];

export function scenarioSetup(
  scenario: Scenario,
  seed: number,
  opts: Pick<BattleSetup, 'autoAbilities' | 'actions'> & { heroClass?: HeroClass } = {},
): BattleSetup {
  const { heroClass = 'warrior', ...rest } = opts;
  return {
    seed,
    ...rest,
    combatants: [heroSpec(HERO_CLASSES[heroClass]), ...scenario.enemies.map((e) => enemySpec(e.key, e.id))],
  };
}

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
    // The wizard's only defence: big enough to matter in a long boss fight (docs/dungeon-spec.md §3),
    // not so big it carries one (darkwood-spec §11: at 40% every 12 s it decided both Forest bosses).
    cooldownMs: 13500,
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
    name: 'Fowl Play',
    cooldownMs: 11000,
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
      durationMs: 8000,
      taunt: true,
    },
  },

  // ── Unlocked later (Lv 3 / 5 / 8). Built only from effects the engine already has. ──

  cleave: {
    id: 'cleave',
    name: 'Cleave',
    cooldownMs: 8000,
    windupMs: 480,
    damageMultiplier: 1.2,
    area: true,
  },
  battle_cry: {
    id: 'battle_cry',
    name: 'Battle Cry',
    cooldownMs: 18000,
    windupMs: 350,
    targetSelf: true,
    initialCooldownMs: 1500,
    selfStatus: [
      { id: 'empowered', durationMs: 6000, percent: 0.3 },
      { id: 'hasted', durationMs: 6000, percent: 0.2 },
    ],
  },
  iron_skin: {
    id: 'iron_skin',
    name: 'Iron Skin',
    cooldownMs: 16000,
    windupMs: 250,
    targetSelf: true,
    selfStatus: { id: 'fortified', durationMs: 5000, percent: 0.45 },
    // Saved for when it's needed: wasted at full health.
    autoBelowHp: 0.85,
  },
  unreasonable_shove: {
    id: 'unreasonable_shove',
    name: 'Unreasonable Shove',
    cooldownMs: 12000,
    windupMs: 380,
    damageMultiplier: 1.5,
    stunMs: 2500,
    pierce: 1,
    pierceMultiplier: 0.8,
  },

  shiv_flurry: {
    id: 'shiv_flurry',
    name: 'Shiv Flurry',
    cooldownMs: 8000,
    windupMs: 260,
    damageMultiplier: 0.75,
    hits: 4,
    hitIntervalMs: 130,
  },
  pocket_sand: {
    id: 'pocket_sand',
    name: 'Pocket Sand',
    cooldownMs: 13000,
    windupMs: 260,
    damageMultiplier: 0.3,
    area: true,
    status: { id: 'blind', durationMs: 3500 },
  },
  sugar_rush: {
    id: 'sugar_rush',
    name: 'Sugar Rush',
    cooldownMs: 16000,
    windupMs: 150,
    targetSelf: true,
    initialCooldownMs: 1500,
    selfStatus: { id: 'hasted', durationMs: 5000, percent: 0.6 },
  },
  hidden_blade: {
    id: 'hidden_blade',
    name: 'Hidden Blade',
    cooldownMs: 14000,
    windupMs: 220,
    damageMultiplier: 3.4,
    initialCooldownMs: 3000,
  },

  arc_spark: {
    id: 'arc_spark',
    name: 'Arc Spark',
    cooldownMs: 7000,
    windupMs: 450,
    damageMultiplier: 1.3,
    stunMs: 400,
    pierce: 2,
    pierceMultiplier: 0.8,
  },
  ignite_everything: {
    id: 'ignite_everything',
    name: 'Ignite Everything',
    cooldownMs: 11000,
    windupMs: 650,
    damageMultiplier: 0.5,
    area: true,
    status: { id: 'burn', durationMs: 6000, tickDamage: 5, tickMs: 1000 },
  },
  read_the_manual: {
    id: 'read_the_manual',
    name: 'Read the Manual',
    cooldownMs: 18000,
    windupMs: 400,
    targetSelf: true,
    initialCooldownMs: 1500,
    selfStatus: { id: 'empowered', durationMs: 6000, percent: 0.4 },
  },
  small_meteor: {
    id: 'small_meteor',
    name: 'Small Meteor',
    cooldownMs: 18000,
    windupMs: 1100,
    damageMultiplier: 2.2,
    area: true,
    stunMs: 1000,
    initialCooldownMs: 4000,
  },

  pinning_shot: {
    id: 'pinning_shot',
    name: 'Pinning Shot',
    cooldownMs: 10000,
    windupMs: 500,
    damageMultiplier: 1,
    stunMs: 1800,
  },
  fire_arrow: {
    id: 'fire_arrow',
    name: 'Fire Arrow',
    cooldownMs: 7000,
    windupMs: 600,
    damageMultiplier: 1.5,
    status: { id: 'burn', durationMs: 5000, tickDamage: 6, tickMs: 1000 },
  },
  trail_mix: {
    id: 'trail_mix',
    name: 'Trail Mix',
    cooldownMs: 18000,
    windupMs: 300,
    targetSelf: true,
    initialCooldownMs: 1500,
    selfStatus: [
      { id: 'hasted', durationMs: 6000, percent: 0.4 },
      { id: 'empowered', durationMs: 6000, percent: 0.15 },
    ],
  },
  second_chicken: {
    id: 'second_chicken',
    name: 'Second Chicken',
    cooldownMs: 20000,
    windupMs: 450,
    targetSelf: true,
    initialCooldownMs: 6000,
    // Same summon id as Fowl Play: one chicken on the field at a time, this one just angrier.
    summon: {
      id: 'chicken',
      name: 'Even Angrier Chicken',
      maxHp: 110,
      damageMin: 4,
      damageMax: 7,
      attackIntervalMs: 850,
      windupMs: 280,
      durationMs: 9000,
      taunt: true,
    },
  },

  // ── Lv 35–95: the later abilities (see docs/ability-roadmap.md). ──

  // Warrior
  nasty_gash: {
    id: 'nasty_gash',
    name: 'Nasty Gash',
    cooldownMs: 9000,
    windupMs: 420,
    damageMultiplier: 1,
    status: { id: 'bleed', durationMs: 6000, tickPercent: 0.25 },
  },
  finish_the_job: {
    id: 'finish_the_job',
    name: 'Finish the Job',
    cooldownMs: 10000,
    windupMs: 450,
    damageMultiplier: 1.2,
    bonusVs: { multiplier: 3, belowHp: 0.3 },
    autoForBonus: true,
  },
  grudge: {
    id: 'grudge',
    name: 'Grudge',
    cooldownMs: 14000,
    windupMs: 200,
    targetSelf: true,
    selfStatus: { id: 'grudge', durationMs: 5000, percent: 0.8 },
  },
  second_helping: {
    id: 'second_helping',
    name: 'Second Helping',
    cooldownMs: 18000,
    windupMs: 300,
    targetSelf: true,
    selfStatus: { id: 'lifesteal', durationMs: 7000, percent: 0.35 },
  },
  absolutely_not: {
    id: 'absolutely_not',
    name: 'Absolutely Not',
    cooldownMs: 0,
    windupMs: 0,
    trigger: 'fatal',
    selfStatus: { id: 'fortified', durationMs: 3000, percent: 0.8 },
  },

  // Rogue
  poisoned_shivs: {
    id: 'poisoned_shivs',
    name: 'Poisoned Shivs',
    cooldownMs: 10000,
    windupMs: 260,
    damageMultiplier: 0.6,
    hits: 3,
    hitIntervalMs: 140,
    status: { id: 'poison', durationMs: 6000, tickPercent: 0.12 },
  },
  cheap_shot: {
    id: 'cheap_shot',
    name: 'Cheap Shot',
    cooldownMs: 12000,
    windupMs: 240,
    damageMultiplier: 0.4,
    stunMs: 1500,
    status: { id: 'vulnerable', durationMs: 5000, percent: 0.25 },
  },
  back_pocket_knife: {
    id: 'back_pocket_knife',
    name: 'Back Pocket Knife',
    cooldownMs: 9000,
    windupMs: 240,
    damageMultiplier: 1.8,
    alwaysCrit: true,
  },
  collect_the_debt: {
    id: 'collect_the_debt',
    name: 'Collect the Debt',
    cooldownMs: 12000,
    windupMs: 300,
    damageMultiplier: 0.5,
    detonate: { status: 'poison', bonus: 0.5 },
    // Only worth it on a poisoned target.
    bonusVs: { multiplier: 1, statuses: ['poison'] },
    autoForBonus: true,
  },
  lights_out: {
    id: 'lights_out',
    name: 'Lights Out',
    cooldownMs: 20000,
    windupMs: 150,
    targetSelf: true,
    selfStatus: [
      { id: 'focused', durationMs: 6000, percent: 0.4 },
      { id: 'empowered', durationMs: 6000, percent: 0.2 },
    ],
  },

  // Wizard
  pointy_icicle: {
    id: 'pointy_icicle',
    name: 'Pointy Icicle',
    cooldownMs: 7000,
    windupMs: 500,
    damageMultiplier: 1.5,
    bonusVs: { multiplier: 2, statuses: ['chill'] },
  },
  oops_combustion: {
    id: 'oops_combustion',
    name: 'Oops, Combustion',
    cooldownMs: 12000,
    windupMs: 550,
    area: true,
    detonate: { status: 'burn', bonus: 0.5 },
    bonusVs: { multiplier: 1, statuses: ['burn'] },
    autoForBonus: true,
  },
  skip_ahead: {
    id: 'skip_ahead',
    name: 'Skip Ahead',
    cooldownMs: 22000,
    windupMs: 300,
    targetSelf: true,
    cooldownCutMs: 5000,
    initialCooldownMs: 4000,
  },
  unstable_power: {
    id: 'unstable_power',
    name: 'Unstable Power',
    cooldownMs: 20000,
    windupMs: 300,
    targetSelf: true,
    selfStatus: [
      { id: 'empowered', durationMs: 6000, percent: 0.6 },
      { id: 'vulnerable', durationMs: 6000, percent: 0.3 },
    ],
  },
  medium_meteor: {
    id: 'medium_meteor',
    name: 'Medium Meteor',
    cooldownMs: 25000,
    windupMs: 1800,
    damageMultiplier: 5,
    area: true,
    stunMs: 2000,
    initialCooldownMs: 5000,
  },

  // Ranger
  panic_shooting: {
    id: 'panic_shooting',
    name: 'Panic Shooting',
    cooldownMs: 12000,
    windupMs: 450,
    damageMultiplier: 0.65,
    hits: 5,
    hitIntervalMs: 150,
  },
  big_red_circle: {
    id: 'big_red_circle',
    name: 'Big Red Circle',
    cooldownMs: 12000,
    windupMs: 400,
    damageMultiplier: 0.3,
    status: { id: 'vulnerable', durationMs: 6000, percent: 0.25 },
  },
  suspicious_arrow: {
    id: 'suspicious_arrow',
    name: 'Suspicious Arrow',
    cooldownMs: 10000,
    windupMs: 550,
    damageMultiplier: 0.8,
    status: { id: 'poison', durationMs: 6000, tickPercent: 0.12, stacks: 3 },
  },
  through_the_visor: {
    id: 'through_the_visor',
    name: 'Through the Visor',
    cooldownMs: 9000,
    windupMs: 600,
    damageMultiplier: 2,
    armorPierce: 0.7,
  },
  squint_really_hard: {
    id: 'squint_really_hard',
    name: 'Squint Really Hard',
    cooldownMs: 20000,
    windupMs: 200,
    targetSelf: true,
    selfStatus: { id: 'focused', durationMs: 4000, percent: 1 },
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
  cleave: 'common',
  battle_cry: 'common',
  iron_skin: 'common',
  sugar_rush: 'common',
  read_the_manual: 'common',
  trail_mix: 'common',
  nasty_gash: 'common',
  poisoned_shivs: 'common',
  pointy_icicle: 'common',
  panic_shooting: 'common',
  finish_the_job: 'rare',
  grudge: 'rare',
  second_helping: 'rare',
  cheap_shot: 'rare',
  back_pocket_knife: 'rare',
  collect_the_debt: 'rare',
  oops_combustion: 'rare',
  skip_ahead: 'rare',
  unstable_power: 'rare',
  big_red_circle: 'rare',
  suspicious_arrow: 'rare',
  through_the_visor: 'rare',
  absolutely_not: 'epic',
  lights_out: 'epic',
  medium_meteor: 'epic',
  squint_really_hard: 'epic',
  unreasonable_shove: 'rare',
  shiv_flurry: 'common',
  pocket_sand: 'common',
  hidden_blade: 'rare',
  arc_spark: 'common',
  ignite_everything: 'common',
  small_meteor: 'rare',
  pinning_shot: 'common',
  fire_arrow: 'common',
  second_chicken: 'rare',
};

/**
 * Unlock levels, the same for every class: three at the start, quick ones early, then one every
 * 15 levels from 20 (passives fill the levels in between: see PASSIVE_LEVELS).
 */
export const ABILITY_LEVELS = [1, 1, 1, 3, 6, 10, 20, 35, 50, 65, 80, 95];
const unlocks = (ids: AbilityKey[]) => ids.map((id, i) => ({ id, level: ABILITY_LEVELS[i]! }));

/** Every class has twelve abilities, unlocked at ABILITY_LEVELS. */
export const ABILITY_UNLOCKS: Record<HeroClass, { id: AbilityKey; level: number }[]> = {
  warrior: unlocks(['heavy_swing', 'shield_bash', 'second_wind', 'cleave', 'battle_cry', 'iron_skin', 'unreasonable_shove', 'nasty_gash', 'finish_the_job', 'grudge', 'second_helping', 'absolutely_not']),
  rogue: unlocks(['twin_strike', 'dirty_trick', 'evasion', 'shiv_flurry', 'pocket_sand', 'sugar_rush', 'hidden_blade', 'poisoned_shivs', 'cheap_shot', 'back_pocket_knife', 'collect_the_debt', 'lights_out']),
  wizard: unlocks(['fireball', 'frost_nova', 'arcane_barrier', 'arc_spark', 'ignite_everything', 'read_the_manual', 'small_meteor', 'pointy_icicle', 'oops_combustion', 'skip_ahead', 'unstable_power', 'medium_meteor']),
  ranger: unlocks(['piercing_shot', 'arrow_volley', 'distracting_chicken', 'pinning_shot', 'fire_arrow', 'trail_mix', 'second_chicken', 'panic_shooting', 'big_red_circle', 'suspicious_arrow', 'through_the_visor', 'squint_really_hard']),
};

/** How many abilities a hero takes into a fight. */
export const MAX_ACTIVE_ABILITIES = 3;

/** Unlock list for a class; empty for an unknown class (a bad DB value shouldn't crash anything). */
const unlocksOf = (cls: HeroClass) => ABILITY_UNLOCKS[cls] ?? [];

export function unlockedAbilities(cls: HeroClass, level: number): AbilityKey[] {
  return unlocksOf(cls)
    .filter((u) => u.level <= level)
    .map((u) => u.id);
}

/** Abilities that unlock after `from` up to and including `to` (for the level-up popup). */
export function abilitiesUnlockedBetween(cls: HeroClass, from: number, to: number): AbilityKey[] {
  return unlocksOf(cls)
    .filter((u) => u.level > from && u.level <= to)
    .map((u) => u.id);
}

/** The next ability still locked at this level, if any. */
export function nextAbilityUnlock(cls: HeroClass, level: number): { id: AbilityKey; level: number } | null {
  return unlocksOf(cls).find((u) => u.level > level) ?? null;
}

export type LoadoutProblem = 'not_a_list' | 'empty' | 'too_many' | 'duplicate' | 'unknown_ability' | 'locked';

/** Why a chosen loadout isn't allowed, or null if it is. The server uses this; the client mirrors it. */
export function loadoutProblem(cls: HeroClass, level: number, ids: unknown): LoadoutProblem | null {
  if (!Array.isArray(ids)) return 'not_a_list';
  if (ids.length === 0) return 'empty';
  if (ids.length > MAX_ACTIVE_ABILITIES) return 'too_many';
  if (new Set(ids).size !== ids.length) return 'duplicate';
  for (const id of ids) {
    const u = typeof id === 'string' ? unlocksOf(cls).find((x) => x.id === id) : undefined;
    if (!u) return 'unknown_ability';
    if (u.level > level) return 'locked';
  }
  return null;
}

/**
 * The abilities the hero actually fights with. A saved loadout is used as far as it's still valid
 * (unknown or locked ids are dropped); with nothing usable left, the first three unlocked.
 */
export function activeLoadout(cls: HeroClass, level: number, saved?: readonly string[] | null): AbilityKey[] {
  const unlocked = unlockedAbilities(cls, level);
  const kept: AbilityKey[] = [];
  for (const id of saved ?? []) {
    const k = unlocked.find((u) => u === id);
    if (k && !kept.includes(k) && kept.length < MAX_ACTIVE_ABILITIES) kept.push(k);
  }
  return kept.length ? kept : unlocked.slice(0, MAX_ACTIVE_ABILITIES);
}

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
    // Tuned with all four of his mechanics so a full Mine run (he's level 8 there) is cleared by about half
    // of ordinarily geared level 6 heroes, 70% at level 7 and 95% at level 8 (progression.test.ts,
    // docs/dungeon-spec.md §3). Below level 6 he wins: the run is not built for underdogs.
    maxHp: 720,
    damageMin: 11,
    damageMax: 15,
    attackIntervalMs: 2600,
    windupMs: 520,
    critChance: 0.05,
    blockChance: 0.08,
    size: 1.8,
    // Stuns still interrupt his tantrums, but last half as long on him.
    stunResist: 0.5,
    // His signature fight (docs/dungeon-spec.md §5): two specials in turn, guards at 60%, a tantrum
    // for the ages at 30%.
    specials: [
      {
        id: 'royal_tantrum',
        name: 'Royal Tantrum',
        chargeMs: 3000,
        cooldownMs: 10000,
        firstAtMs: 5000,
        damageMultiplier: 3,
      },
      {
        id: 'royal_decree',
        name: 'Royal Decree',
        chargeMs: 1800,
        cooldownMs: 9000,
        firstAtMs: 5000,
        damageMultiplier: 0.8,
        // Paperwork: the hero hits softer for a while.
        status: { id: 'weakened', durationMs: 6000, percent: 0.25 },
      },
      {
        id: 'call_the_guards',
        name: 'Guards! GUARDS?!',
        chargeMs: 2200,
        cooldownMs: 6000,
        firstAtMs: 0,
        targetSelf: true,
        belowHp: 0.6,
        once: true,
        summon: {
          id: 'royal_guard',
          name: 'Royal Guard',
          rig: 'royal_guard',
          count: 2,
          maxHp: 95,
          damageMin: 4,
          damageMax: 7,
          attackIntervalMs: 2200,
          windupMs: 420,
          durationMs: 600000,
        },
      },
    ],
    passives: [
      {
        id: 'crown_toss',
        name: 'Crown Toss',
        onLowHp: {
          belowHp: 0.3,
          name: 'King Grubbert throws his crown!',
          statuses: [
            { id: 'empowered', durationMs: 600000, percent: 0.25 },
            { id: 'hasted', durationMs: 600000, percent: 0.2 },
          ],
        },
      },
    ],
  },
  // The Abandoned Mine's miners.
  goblin_miner: {
    key: 'goblin_miner',
    rig: 'goblin_miner',
    name: 'Goblin Miner',
    maxHp: 170,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 2400,
    critChance: 0.05,
    blockChance: 0.05,
    special: {
      id: 'overtime_swing',
      name: 'Overtime Swing',
      chargeMs: 2600,
      cooldownMs: 10000,
      firstAtMs: 4500,
      damageMultiplier: 2.6,
    },
  },
  dynamite_intern: {
    key: 'dynamite_intern',
    rig: 'dynamite_intern',
    name: 'Dynamite Intern',
    style: 'ranged',
    maxHp: 70,
    damageMin: 4,
    damageMax: 7,
    attackIntervalMs: 2100,
    dodgeChance: 0.1,
    size: 0.85,
    // Lights a fuse, throws it, and leaves you smouldering. Stun him to put it out.
    special: {
      id: 'short_fuse',
      name: 'Short Fuse',
      chargeMs: 2800,
      cooldownMs: 11000,
      firstAtMs: 5000,
      damageMultiplier: 1.6,
      status: { id: 'burn', durationMs: 4000, tickPercent: 0.25 },
    },
  },
  // ─── The Darkwood Forest (docs/darkwood-spec.md §2) ──────────────────────
  darkwood_wolf: {
    key: 'darkwood_wolf',
    rig: 'darkwood_wolf',
    name: 'Darkwood Wolf',
    maxHp: 120,
    damageMin: 5,
    damageMax: 8,
    attackIntervalMs: 1400,
    critChance: 0.12,
    dodgeChance: 0.08,
    // Go for the Ankles: its critical bites leave you bleeding.
    passives: [{ id: 'go_for_the_ankles', name: 'Go for the Ankles', onCritApply: { id: 'bleed', durationMs: 4000, tickPercent: 0.3 } }],
  },
  wild_boar: {
    key: 'wild_boar',
    rig: 'wild_boar',
    name: 'Wild Boar',
    maxHp: 250,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2700,
    damageReduction: 0.1,
    special: { id: 'boar_charge', name: 'Charge', chargeMs: 2600, cooldownMs: 10000, firstAtMs: 4000, damageMultiplier: 2.2, stunMs: 1000 },
  },
  bandit_cutpurse: {
    key: 'bandit_cutpurse',
    rig: 'bandit_cutpurse',
    name: 'Bandit Cutpurse',
    maxHp: 110,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1600,
    dodgeChance: 0.15,
    special: { id: 'pocket_flurry', name: 'Pocket Flurry', chargeMs: 1600, cooldownMs: 9000, firstAtMs: 3500, damageMultiplier: 0.6, hits: 3, hitIntervalMs: 180, dodgeable: true },
  },
  bandit_crossbowman: {
    key: 'bandit_crossbowman',
    rig: 'bandit_crossbowman',
    name: 'Bandit Crossbowman',
    maxHp: 90,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 2600,
    style: 'ranged',
    special: {
      id: 'pinning_bolt',
      name: 'Pinning Bolt',
      chargeMs: 2200,
      cooldownMs: 11000,
      firstAtMs: 4500,
      damageMultiplier: 1.5,
      status: { id: 'chill', durationMs: 4000 },
    },
  },
  // Elites: the standards re-dressed, each with a twist (used at rank 'elite').
  the_alpha: {
    key: 'the_alpha',
    rig: 'the_alpha',
    name: 'The Alpha',
    maxHp: 120,
    damageMin: 5,
    damageMax: 8,
    attackIntervalMs: 1400,
    critChance: 0.12,
    dodgeChance: 0.08,
    passives: [{ id: 'go_for_the_ankles', name: 'Go for the Ankles', onCritApply: { id: 'bleed', durationMs: 4000, tickPercent: 0.3 } }],
    // Howl: at half health the pups come running. A phase transition, so no stun stops it.
    special: {
      id: 'howl',
      name: 'Howl',
      chargeMs: 1400,
      cooldownMs: 6000,
      firstAtMs: 0,
      targetSelf: true,
      belowHp: 0.5,
      once: true,
      phase: true,
      summon: { id: 'wolf_pup', name: 'Wolf Pup', rig: 'wolf_pup', count: 2, maxHp: 40, damageMin: 3, damageMax: 5, attackIntervalMs: 1200, windupMs: 300, durationMs: 600000 },
    },
  },
  bandit_lieutenant: {
    key: 'bandit_lieutenant',
    rig: 'bandit_lieutenant',
    name: 'Bandit Lieutenant',
    maxHp: 110,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1600,
    dodgeChance: 0.15,
    special: { id: 'pocket_flurry', name: 'Pocket Flurry', chargeMs: 1600, cooldownMs: 9000, firstAtMs: 3500, damageMultiplier: 0.6, hits: 3, hitIntervalMs: 180, dodgeable: true },
    // Showboating: every dodge goes to his head.
    passives: [{ id: 'showboating', name: 'Showboating', onDodge: [{ id: 'empowered', durationMs: 4000, percent: 0.2 }] }],
  },
  razorback: {
    key: 'razorback',
    rig: 'razorback',
    name: 'The Razorback',
    maxHp: 250,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2700,
    damageReduction: 0.1,
    special: { id: 'boar_charge', name: 'Charge', chargeMs: 2600, cooldownMs: 10000, firstAtMs: 4000, damageMultiplier: 2.2, stunMs: 1000 },
    passives: [{ id: 'bristles', name: 'Bristles', reflect: 0.08 }],
  },
  // Room 5's mini-boss (used at rank 'miniboss': ×2 HP, ×1.25 damage).
  old_tusk: {
    key: 'old_tusk',
    rig: 'old_tusk',
    name: 'Old Tusk',
    maxHp: 250,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2700,
    damageReduction: 0.15,
    stunResist: 0.3,
    size: 1.35,
    specials: [
      { id: 'unstoppable_charge', name: 'Unstoppable Charge', chargeMs: 3000, cooldownMs: 11000, firstAtMs: 4500, damageMultiplier: 2.8, stunMs: 1500 },
      // Mud Wallow: a heal you can stun away for good.
      { id: 'mud_wallow', name: 'Mud Wallow', chargeMs: 2500, cooldownMs: 6000, firstAtMs: 0, targetSelf: true, belowHp: 0.5, once: true, consumedOnInterrupt: true, healPercent: 0.15 },
    ],
    passives: [
      {
        id: 'old_grudge',
        name: 'Old Grudge',
        onLowHp: { belowHp: 0.3, name: 'Old Tusk remembers something.', statuses: [{ id: 'hasted', durationMs: 600000, percent: 0.25 }] },
      },
    ],
  },
  junior_tax_assessor: {
    key: 'junior_tax_assessor',
    rig: 'junior_tax_assessor',
    name: 'Junior Tax Assessor',
    maxHp: 110,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1600,
    // The boss's big idea at a price you can afford: your buffs, gone.
    special: { id: 'preliminary_audit', name: 'Preliminary Audit', chargeMs: 2000, cooldownMs: 10000, firstAtMs: 4000, damageMultiplier: 0, dispel: true },
  },
  // The boss. He doesn't fight. He invoices.
  tax_collector: {
    key: 'tax_collector',
    rig: 'tax_collector',
    name: 'The Tax Collector',
    // Tuned with all four mechanics (darkwood-spec §9 and §11). The Forest's foeStrength scales his
    // damage further; progression.test.ts holds the whole run to the clear-chance targets.
    maxHp: 850,
    damageMin: 13,
    damageMax: 17,
    attackIntervalMs: 2500,
    windupMs: 480,
    critChance: 0.05,
    size: 1.5,
    stunResist: 0.5,
    specialGapMs: 3000,
    specials: [
      {
        id: 'itemised_bill',
        name: 'Itemised Bill',
        chargeMs: 2400,
        cooldownMs: 9000,
        firstAtMs: 4000,
        damageMultiplier: 0.5,
        hits: 6,
        hitIntervalMs: 220,
        dodgeable: true,
        hitLabels: ['Road tax', 'Equipment tax', 'Breathing tax', 'Administrative fee', 'Processing fee', 'Fee processing fee'],
      },
      {
        id: 'audit',
        name: 'Audit',
        chargeMs: 2000,
        cooldownMs: 12000,
        firstAtMs: 8000,
        damageMultiplier: 0,
        dispel: true,
        status: { id: 'vulnerable', durationMs: 4000, percent: 0.2 },
      },
      {
        id: 'debt_collectors',
        name: 'Debt Collectors',
        chargeMs: 1800,
        cooldownMs: 6000,
        firstAtMs: 0,
        targetSelf: true,
        belowHp: 0.5,
        once: true,
        phase: true,
        summon: { id: 'debt_collector', name: 'Debt Collector', rig: 'debt_collector', count: 2, maxHp: 60, damageMin: 4, damageMax: 6, attackIntervalMs: 2400, windupMs: 420, blockChance: 0.08, durationMs: 600000 },
      },
      {
        id: 'writes_off_losses',
        name: 'Writes Off Losses',
        chargeMs: 3500,
        cooldownMs: 6000,
        firstAtMs: 0,
        targetSelf: true,
        belowHp: 0.25,
        once: true,
        consumedOnInterrupt: true,
        healPercent: 0.1,
      },
    ],
  },
  // ─── The Forgotten Crypt (docs/crypt-spec.md §2) ─────────────────────────
  skeleton_pensioner: {
    key: 'skeleton_pensioner',
    rig: 'skeleton_pensioner',
    name: 'Skeleton Pensioner',
    maxHp: 150,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1800,
    blockChance: 0.1,
    reassemble: { times: 1, delayMs: 4000, hpPercent: 0.4, breakPercent: 0.15 },
  },
  skeleton_archer: {
    key: 'skeleton_archer',
    rig: 'skeleton_archer',
    name: 'Skeleton Archer',
    maxHp: 90,
    damageMin: 8,
    damageMax: 11,
    attackIntervalMs: 2400,
    style: 'ranged',
    reassemble: { times: 1, delayMs: 4000, hpPercent: 0.4, breakPercent: 0.15 },
    special: { id: 'bone_arrow', name: 'Bone Arrow', chargeMs: 2000, cooldownMs: 10000, firstAtMs: 4000, damageMultiplier: 1.6, status: { id: 'bleed', durationMs: 4000, tickPercent: 0.3 } },
  },
  shambling_zombie: {
    key: 'shambling_zombie',
    rig: 'shambling_zombie',
    name: 'Shambling Zombie',
    maxHp: 280,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2800,
    passives: [{ id: 'undead_healing', name: 'Undead Healing', regen: { percent: 0.01, everyMs: 1000 } }],
    special: { id: 'grab', name: 'Grab', chargeMs: 2400, cooldownMs: 10000, firstAtMs: 4500, damageMultiplier: 1.8, stunMs: 1000 },
  },
  haunting_ghost: {
    key: 'haunting_ghost',
    rig: 'haunting_ghost',
    name: 'Haunting Ghost',
    maxHp: 100,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1600,
    // Incorporeal: swords go through it, spells don't.
    damageTaken: { basicAttack: 0.5 },
    special: { id: 'chilling_wail', name: 'Chilling Wail', chargeMs: 1800, cooldownMs: 9000, firstAtMs: 3500, damageMultiplier: 0.8, status: { id: 'chill', durationMs: 4000 } },
  },
  // Elites (used at rank 'elite').
  long_service_skeleton: {
    key: 'long_service_skeleton',
    rig: 'long_service_skeleton',
    name: 'The Long-Service Skeleton',
    maxHp: 150,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1800,
    blockChance: 0.1,
    // Another year of service: up twice, a little prouder each time.
    reassemble: { times: 2, delayMs: 4000, hpPercent: 0.4, breakPercent: 0.15, onRise: [{ id: 'empowered', durationMs: 0, percent: 0.1 }] },
  },
  wailing_tenant: {
    key: 'wailing_tenant',
    rig: 'wailing_tenant',
    name: 'The Wailing Tenant',
    maxHp: 100,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1600,
    damageTaken: { basicAttack: 0.5 },
    special: {
      id: 'tenants_wail',
      name: 'Chilling Wail',
      chargeMs: 1800,
      cooldownMs: 9000,
      firstAtMs: 3500,
      damageMultiplier: 0.8,
      // Her curse lifts when she goes.
      status: [{ id: 'chill', durationMs: 4000 }, { id: 'cursed', durationMs: 6000, percent: 0.5, linked: true }],
    },
  },
  ravenous_temp: {
    key: 'ravenous_temp',
    rig: 'ravenous_temp',
    name: 'The Ravenous Temp',
    maxHp: 280,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2800,
    passives: [
      // Half the Zombie's knitting: Feeding is his trick (crypt-spec §10, balance).
      { id: 'undead_healing', name: 'Undead Healing', regen: { percent: 0.0075, everyMs: 1000 } },
      { id: 'feeding', name: 'Feeding', lifesteal: 0.4 },
    ],
    special: { id: 'grab', name: 'Grab', chargeMs: 2400, cooldownMs: 10000, firstAtMs: 4500, damageMultiplier: 1.8, stunMs: 1000 },
  },
  necromancers_recruiter: {
    key: 'necromancers_recruiter',
    rig: 'necromancers_recruiter',
    name: "Necromancer's Recruiter",
    maxHp: 150,
    damageMin: 6,
    damageMax: 9,
    attackIntervalMs: 1800,
    // The boss's two ideas, cheap: a curse, and getting someone back on their feet.
    specials: [
      { id: 'curse_of_unrest', name: 'Curse of Unrest', chargeMs: 2000, cooldownMs: 10000, firstAtMs: 3500, damageMultiplier: 0, status: { id: 'cursed', durationMs: 5000, percent: 0.5, linked: true } },
      { id: 'rehire', name: 'Rehire', chargeMs: 2500, cooldownMs: 6000, firstAtMs: 0, targetSelf: true, once: true, consumedOnInterrupt: true, revive: { hpPercent: 0.5 } },
    ],
  },
  // Room 5's mini-boss (rank 'miniboss': ×2 HP, ×1.25 damage).
  mort: {
    key: 'mort',
    rig: 'mort',
    name: 'Mort, the Night Gravedigger',
    maxHp: 280,
    damageMin: 9,
    damageMax: 13,
    attackIntervalMs: 2800,
    stunResist: 0.3,
    size: 1.3,
    specials: [
      { id: 'shovel_to_the_face', name: 'Shovel to the Face', chargeMs: 3000, cooldownMs: 10000, firstAtMs: 4500, damageMultiplier: 2.6, stunMs: 1500, dodgeable: true },
      {
        id: 'fresh_recruits',
        name: 'Fresh Recruits',
        chargeMs: 1800,
        cooldownMs: 6000,
        firstAtMs: 0,
        targetSelf: true,
        belowHp: 0.5,
        once: true,
        phase: true,
        summon: { id: 'recruit', name: 'Skeleton Pensioner', rig: 'skeleton_pensioner', count: 2, maxHp: 150, damageMin: 3, damageMax: 5, attackIntervalMs: 1800, windupMs: 380, blockChance: 0.1, durationMs: 600000 },
      },
    ],
    // Overtime: heals while the recruits are up.
    passives: [{ id: 'overtime', name: 'Overtime', regen: { percent: 0.01, everyMs: 1000, whileSummons: true } }],
  },
  // The boss. Six hundred years dead, still on duty.
  sir_restin: {
    key: 'sir_restin',
    rig: 'sir_restin',
    name: 'Sir Restin Pieces',
    maxHp: 950,
    damageMin: 13,
    damageMax: 17,
    attackIntervalMs: 2500,
    windupMs: 480,
    critChance: 0.05,
    size: 1.5,
    stunResist: 0.5,
    specialGapMs: 3000,
    specials: [
      { id: 'ceremonial_joust', name: 'Ceremonial Joust', chargeMs: 2600, cooldownMs: 10000, firstAtMs: 4000, damageMultiplier: 2.4, stunMs: 1000, blockable: true, piercesBarrier: true },
      { id: 'grave_oath', name: 'Grave Oath', chargeMs: 2000, cooldownMs: 14000, firstAtMs: 8000, damageMultiplier: 0, status: { id: 'cursed', durationMs: 6000, percent: 0.5, linked: true } },
    ],
    // Falls to Pieces: at half health, the pieces fight on while he looks for his legs.
    splitPhase: {
      belowHp: 0.5,
      durationMs: 10000,
      hpLossPerPiece: 0.1,
      pieces: [
        { id: 'restin_skull', name: 'Skull', rig: 'restin_skull', maxHp: 70, damageMin: 4, damageMax: 6, attackIntervalMs: 1500, windupMs: 300, durationMs: 0, damageTaken: { basicAttack: 0.5 } },
        { id: 'restin_sword_arm', name: 'Sword Arm', rig: 'restin_sword_arm', maxHp: 50, damageMin: 3, damageMax: 5, attackIntervalMs: 900, windupMs: 250, durationMs: 0 },
        { id: 'restin_shield', name: 'Shield', rig: 'restin_shield', maxHp: 100, damageMin: 2, damageMax: 3, attackIntervalMs: 2600, windupMs: 400, durationMs: 0, blockChance: 0.3 },
      ],
    },
    // Not Dead Yet: he hasn't finished his shift.
    reassemble: { times: 1, delayMs: 3000, hpPercent: 0.25, breakPercent: 0.05 },
  },
  // Tavern adventures (sewers and farms).
  giant_rat: {
    key: 'giant_rat',
    rig: 'giant_rat',
    name: 'Giant Rat',
    maxHp: 190,
    damageMin: 8,
    damageMax: 11,
    attackIntervalMs: 2000,
    critChance: 0.05,
    dodgeChance: 0.06,
    size: 1.05,
    special: {
      id: 'cheese_frenzy',
      name: 'Cheese Frenzy',
      chargeMs: 2200,
      cooldownMs: 9000,
      firstAtMs: 4000,
      damageMultiplier: 2.8,
    },
  },
  sewer_rat: {
    key: 'sewer_rat',
    rig: 'sewer_rat',
    name: 'Sewer Rat',
    maxHp: 85,
    damageMin: 4,
    damageMax: 7,
    attackIntervalMs: 1500,
    dodgeChance: 0.12,
    size: 0.8,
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
    key: 'forest',
    label: 'Forest',
    description: 'Something in the Bushes: a Wild Boar and a Darkwood Wolf (the four-legged prototype).',
    enemies: [
      { key: 'wild_boar', id: 'boar_1' },
      { key: 'darkwood_wolf', id: 'wolf_1' },
    ],
  },
  {
    key: 'bandits',
    label: 'Bandits',
    description: 'A Preliminary Assessment: a nervous trainee, a cutpurse and a crossbowman.',
    enemies: [
      { key: 'bandit_cutpurse', id: 'cutpurse_1' },
      { key: 'junior_tax_assessor', id: 'assessor' },
      { key: 'bandit_crossbowman', id: 'crossbow_1' },
    ],
  },
  {
    key: 'collector',
    label: 'Collector',
    description: "The Tax Collector. He doesn't fight. He invoices.",
    enemies: [{ key: 'tax_collector', id: 'tax_collector' }],
  },
  {
    key: 'crypt',
    label: 'Crypt',
    description: 'The Waiting Room, give or take: a pensioner who gets back up, an archer and a ghost.',
    enemies: [
      { key: 'skeleton_pensioner', id: 'pensioner_1' },
      { key: 'haunting_ghost', id: 'ghost_1' },
      { key: 'skeleton_archer', id: 'archer_1' },
    ],
  },
  {
    key: 'recruitment',
    label: 'Recruiter',
    description: 'The Recruitment Drive: a zombie, a pensioner, and a man who can rehire them.',
    enemies: [
      { key: 'shambling_zombie', id: 'zombie_1' },
      { key: 'necromancers_recruiter', id: 'recruiter' },
      { key: 'skeleton_pensioner', id: 'pensioner_1' },
    ],
  },
  {
    key: 'restin',
    label: 'Restin',
    description: 'Sir Restin Pieces. Six hundred years dead, still on duty.',
    enemies: [{ key: 'sir_restin', id: 'sir_restin' }],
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

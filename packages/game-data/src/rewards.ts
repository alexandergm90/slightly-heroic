import { createRng, type BattleSetup, type CombatantSpec, type Rng } from '@slightly-heroic/combat';
import { ENEMIES, enemySpec, type EnemyKey, type HeroClass } from './combatants.js';
import { ITEMS } from './items.js';

/**
 * Encounters, loot tables and reward rolls. New dungeons are data: add encounters and loot
 * tables here (or in a new file that registers into these maps); nothing else changes.
 */

// ─── Loot tables ────────────────────────────────────────────────────────────

export interface LootDrop {
  item: string;
  weight: number;
}

/** One roll: with `chance`, pick one item from `pool` by weight (only items the hero's class can use). */
export interface LootRoll {
  chance: number;
  pool: LootDrop[];
}

export interface LootTable {
  xp: number;
  gold: [number, number];
  /** Items that always drop. */
  items?: string[];
  rolls: LootRoll[];
}

const pool = (...entries: [string, number][]): LootDrop[] => entries.map(([item, weight]) => ({ item, weight }));

const MINE_COMMON = pool(
  ['slightly_dented_helmet', 10],
  ['suspiciously_clean_gloves', 10],
  ['copper_ring_probably', 8],
  ['lucky_rat_tooth', 8],
  ['a_plank', 6],
);
const MINE_UNCOMMON = pool(
  ['bucket_of_courage', 6],
  ['patched_leather_jerkin', 6],
  ['questionable_leather_boots', 6],
  ['amulet_of_mild_inconvenience', 5],
  ['goblin_club', 5],
  ['rusty_dagger', 5],
  ['dog_eared_spellbook', 5],
  ['worn_goblin_bow', 5],
);
const SHIFT_UNCOMMON = pool(
  ['suspiciously_green_hood', 6],
  ['oven_mitts_of_warding', 6],
  ['band_of_mild_competence', 6],
  ['spare_rusty_dagger', 5],
  ['quiver_of_mostly_arrows', 5],
  ['pot_lid_shield', 5],
);
const RARES = pool(
  ['goblin_supervisor_helmet', 5],
  ['tin_can_cuirass', 4],
  ['tin_greaves', 4],
  ['gloves_of_firm_handshakes', 4],
  ['ring_of_poor_decisions', 4],
  ['staff_of_occasional_sparks', 4],
  ['hunters_bow', 4],
  ['pendant_of_unearned_confidence', 1],
);
/** King Grubbert's own things: only he drops these. */
const GRUBBERT = pool(
  ['management_stick', 10],
  ['royal_letter_opener', 10],
  ['sceptre_of_delegation', 10],
  ['grubberts_poultry_whistle', 10],
  ['signet_of_middle_management', 8],
);

/** The Mine's pools, reused by the Abandoned Mine's rooms (dungeons.ts) until its own catalog lands. */
export const MINE_POOLS = { common: MINE_COMMON, uncommon: MINE_UNCOMMON, shiftUncommon: SHIFT_UNCOMMON, rares: RARES, grubbert: GRUBBERT, crown: pool(['grubbert_crown', 1]) };

export const LOOT_TABLES: Record<string, LootTable> = {
  mine_1: { xp: 25, gold: [4, 8], rolls: [{ chance: 0.45, pool: MINE_COMMON }] },
  mine_2: { xp: 32, gold: [5, 10], rolls: [{ chance: 0.45, pool: MINE_COMMON }, { chance: 0.15, pool: MINE_UNCOMMON }] },
  mine_3: { xp: 45, gold: [7, 13], rolls: [{ chance: 0.4, pool: MINE_COMMON }, { chance: 0.3, pool: MINE_UNCOMMON }] },
  mine_4: { xp: 58, gold: [9, 16], rolls: [{ chance: 0.35, pool: MINE_UNCOMMON }, { chance: 0.15, pool: SHIFT_UNCOMMON }] },
  mine_boss: {
    xp: 110,
    gold: [25, 40],
    rolls: [{ chance: 1, pool: GRUBBERT }, { chance: 0.4, pool: MINE_UNCOMMON }, { chance: 0.08, pool: RARES }],
  },
  shift_1: { xp: 90, gold: [14, 22], rolls: [{ chance: 0.45, pool: SHIFT_UNCOMMON }, { chance: 0.1, pool: RARES }] },
  shift_2: { xp: 115, gold: [16, 26], rolls: [{ chance: 0.4, pool: SHIFT_UNCOMMON }, { chance: 0.15, pool: RARES }] },
  shift_3: { xp: 140, gold: [18, 30], rolls: [{ chance: 0.35, pool: SHIFT_UNCOMMON }, { chance: 0.2, pool: RARES }] },
  shift_4: { xp: 170, gold: [20, 34], rolls: [{ chance: 0.3, pool: SHIFT_UNCOMMON }, { chance: 0.25, pool: RARES }] },
  shift_boss: {
    xp: 320,
    gold: [60, 90],
    rolls: [
      { chance: 1, pool: RARES },
      { chance: 0.6, pool: GRUBBERT },
      { chance: 0.25, pool: pool(['grubbert_crown', 1]) },
    ],
  },
};

// ─── Encounters ─────────────────────────────────────────────────────────────

export interface Dungeon {
  key: string;
  name: string;
  blurb: string;
  /** Recommended level range, shown on the World page. */
  levels: [number, number];
  /** Hero level needed to enter. */
  unlockLevel: number;
}

export const DUNGEONS: Dungeon[] = [
  { key: 'old_mine', name: 'The Old Mine', blurb: 'Goblins who claim they bought it legally.', levels: [1, 5], unlockLevel: 1 },
  {
    key: 'night_shift',
    name: 'The Old Mine: Night Shift',
    blurb: 'Same goblins, worse mood. Grubbert is working late.',
    levels: [6, 10],
    unlockLevel: 5,
  },
];

export interface Encounter {
  key: string;
  dungeon: string;
  /** 1-based room number inside the dungeon. */
  room: number;
  name: string;
  description: string;
  /** Enemy level: scales their health and damage. */
  level: number;
  enemies: EncounterEnemy[];
  loot: string;
  boss?: boolean;
}

/** Elites and mini-bosses: a base enemy with more health and damage, and its own name. */
export type EnemyRank = 'elite' | 'miniboss';

export interface EncounterEnemy {
  key: EnemyKey;
  id: string;
  rank?: EnemyRank;
  /** Shown instead of the base enemy's name ("Foreman Grit"). */
  name?: string;
}

export const RANK_SCALING: Record<EnemyRank, { hp: number; damage: number }> = {
  elite: { hp: 1.35, damage: 1.15 },
  miniboss: { hp: 2.0, damage: 1.25 },
};

const e = (key: EnemyKey, id: string) => ({ key, id });

export const ENCOUNTERS: Encounter[] = [
  { key: 'mine_1', dungeon: 'old_mine', room: 1, level: 1, loot: 'mine_1', name: 'Orientation', description: 'Three interns. Unpaid, but enthusiastic.', enemies: [e('goblin_intern', 'intern_1'), e('goblin_intern', 'intern_2'), e('goblin_intern', 'intern_3')] },
  { key: 'mine_2', dungeon: 'old_mine', room: 2, level: 2, loot: 'mine_2', name: 'The Foreman', description: 'A goblin who occasionally winds up an Overconfident Wallop.', enemies: [e('goblin', 'goblin_1')] },
  { key: 'mine_3', dungeon: 'old_mine', room: 3, level: 3, loot: 'mine_3', name: 'Security Desk', description: 'A guard up front, an archer at the back.', enemies: [e('goblin_brute', 'guard_1'), e('goblin_archer', 'archer_1')] },
  { key: 'mine_4', dungeon: 'old_mine', room: 4, level: 4, loot: 'mine_4', name: 'Shift Change', description: 'A guard holding the line while two archers take potshots.', enemies: [e('goblin_brute', 'guard_1'), e('goblin_archer', 'archer_1'), e('goblin_archer', 'archer_2')] },
  { key: 'mine_boss', dungeon: 'old_mine', room: 5, level: 5, loot: 'mine_boss', boss: true, name: 'King Grubbert', description: 'King Grubbert. Watch for the Royal Tantrum.', enemies: [e('king_grubbert', 'grubbert')] },
  { key: 'shift_1', dungeon: 'night_shift', room: 1, level: 6, loot: 'shift_1', name: 'Overtime Interns', description: 'Tired, cranky and still unpaid.', enemies: [e('goblin_intern', 'intern_1'), e('goblin_intern', 'intern_2'), e('goblin_intern', 'intern_3')] },
  { key: 'shift_2', dungeon: 'night_shift', room: 2, level: 7, loot: 'shift_2', name: 'Night Foreman', description: 'He has had four coffees.', enemies: [e('goblin', 'goblin_1'), e('goblin_intern', 'intern_1')] },
  { key: 'shift_3', dungeon: 'night_shift', room: 3, level: 8, loot: 'shift_3', name: 'Double Security', description: 'Twice the guards, half the patience.', enemies: [e('goblin_brute', 'guard_1'), e('goblin_brute', 'guard_2'), e('goblin_archer', 'archer_1')] },
  { key: 'shift_4', dungeon: 'night_shift', room: 4, level: 9, loot: 'shift_4', name: 'The Night Crew', description: 'Everyone who could not get a day job.', enemies: [e('goblin', 'goblin_1'), e('goblin_intern', 'intern_1'), e('goblin_archer', 'archer_1')] },
  { key: 'shift_boss', dungeon: 'night_shift', room: 5, level: 10, loot: 'shift_boss', boss: true, name: 'Grubbert, Working Late', description: 'He has not been home in days. It shows.', enemies: [e('king_grubbert', 'grubbert')] },
];

export const ENCOUNTER_BY_KEY: Record<string, Encounter> = Object.fromEntries(ENCOUNTERS.map((x) => [x.key, x]));

/** Enemy growth per level above 1. */
export const ENEMY_SCALING = { hp: 0.25, damage: 0.18 };

export function enemySpecAt(key: EnemyKey, id: string, level: number, rank?: EnemyRank, name?: string): CombatantSpec {
  const s = enemySpec(key, id);
  const r = rank ? RANK_SCALING[rank] : { hp: 1, damage: 1 };
  const hp = (1 + ENEMY_SCALING.hp * (level - 1)) * r.hp;
  const dmg = (1 + ENEMY_SCALING.damage * (level - 1)) * r.damage;
  return {
    ...s,
    ...(name ? { name } : {}),
    maxHp: Math.round(s.maxHp * hp),
    damageMin: Math.round(s.damageMin * dmg),
    damageMax: Math.round(s.damageMax * dmg),
  };
}

/** The battle for an encounter. `hero` comes from heroStats(...).spec. */
export function encounterSetup(
  encounter: Encounter,
  hero: Omit<CombatantSpec, 'id' | 'team'>,
  seed: number,
  opts: Pick<BattleSetup, 'autoAbilities' | 'actions'> = {},
): BattleSetup {
  return {
    seed,
    ...opts,
    combatants: [{ ...hero, id: 'hero', team: 'hero' }, ...encounter.enemies.map((x) => enemySpecAt(x.key, x.id, encounter.level, x.rank, x.name))],
  };
}

/** Enemy display names, for the victory screen and logs. */
export function encounterEnemyNames(encounter: Encounter): string[] {
  return encounter.enemies.map((x) => x.name ?? ENEMIES[x.key].name);
}

// ─── Reward rolls ───────────────────────────────────────────────────────────

export interface Rewards {
  xp: number;
  gold: number;
  /** Item definition ids that dropped. */
  items: string[];
}

export function canUse(itemId: string, cls: HeroClass): boolean {
  const classes = ITEMS[itemId]?.classes;
  return !classes || classes.includes(cls);
}

function pick(rng: Rng, entries: LootDrop[]): string | null {
  const total = entries.reduce((n, x) => n + x.weight, 0);
  if (total <= 0) return null;
  let roll = rng.next() * total;
  for (const x of entries) {
    roll -= x.weight;
    if (roll < 0) return x.item;
  }
  return entries[entries.length - 1]!.item;
}

/** Roll a loot table for a hero. Same seed → same rewards. */
export function rollRewards(
  table: LootTable,
  seed: number,
  hero: { cls: HeroClass; goldBonus?: number; xpBonus?: number },
): Rewards {
  const rng = createRng(seed);
  const gold = Math.round(rng.int(table.gold[0], table.gold[1]) * (1 + (hero.goldBonus ?? 0)));
  const xp = Math.round(table.xp * (1 + (hero.xpBonus ?? 0)));
  const items = [...(table.items ?? [])].filter((id) => canUse(id, hero.cls));
  items.push(...rollLoot(rng, table.rolls, hero.cls));
  return { xp, gold, items };
}

/** Each roll in turn: with its chance, one item from its pool (only items the class can use). */
export function rollLoot(rng: Rng, rolls: readonly LootRoll[], cls: HeroClass): string[] {
  const items: string[] = [];
  for (const roll of rolls) {
    if (!rng.chance(roll.chance)) continue;
    const id = pick(rng, roll.pool.filter((x) => ITEMS[x.item] && canUse(x.item, cls)));
    if (id) items.push(id);
  }
  return items;
}

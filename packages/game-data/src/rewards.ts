import { createRng, type BattleSetup, type CombatantSpec, type Rng, type SpecialSpec, type StatusSpec } from '@slightly-heroic/combat';
import { ENEMIES, enemySpec, type EnemyKey, type HeroClass } from './combatants.js';
import { ITEMS } from './items.js';

/**
 * Encounters (a fight's enemies and level), loot pools and loot rolls, shared by dungeons
 * (dungeons.ts) and Tavern adventures (tavern.ts).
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
  /**
   * Dungeons with drop sources: a room where none of the pool can drop rolls the whole pool instead
   * (docs/darkwood-spec.md §6). A strict roll gives nothing there, so its items only ever drop at
   * their sources (rares).
   */
  strict?: boolean;
}

const pool = (...entries: [string, number][]): LootDrop[] => entries.map(([item, weight]) => ({ item, weight }));

const MINE_COMMON = pool(
  ['slightly_dented_helmet', 10],
  ['suspiciously_clean_gloves', 10],
  ['copper_ring_probably', 8],
  ['lucky_rat_tooth', 8],
  ['a_plank', 6],
  ['rusty_shortsword', 8],
  ['cracked_mining_helmet', 8],
  ['dusty_work_boots', 8],
  ['lantern_of_mild_illumination', 6],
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
  ['rat_hide_boots', 6],
  ['reinforced_overalls', 6],
  ['ring_of_cheese_rind', 5],
  ['candle_hard_hat', 5],
  ['foremans_gloves', 5],
  ['union_pin', 5],
  ['pickaxe_of_mild_industry', 4],
  ['fuse_snipper', 4],
  ['sling_of_questionable_aim', 4],
  ['unlit_dynamite_wand', 4],
  ['shovel_of_reasonable_force', 4],
  ['lockpick_mostly_a_knife', 4],
  ['candle_on_a_stick', 4],
  ['rat_gut_shortbow', 4],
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
  ['backup_backup_dagger', 4],
  ['quiver_of_mostly_dynamite', 4],
  ['foremans_clipboard', 4],
  ['night_shift_signet', 4],
  ['union_approved_pickaxe', 3],
  ['rat_monarchs_toothpick', 3],
  ['divining_rod', 3],
  ['dynamite_tipped_longbow', 3],
  ['mine_cart_lid', 3],
  ['hi_vis_vest', 3],
  ['lamp_helmet_of_foresight', 2],
  ['blast_proof_mittens', 2],
  ['steel_toe_boots', 2],
);
/** King Grubbert's own things: only he drops these. */
const GRUBBERT = pool(
  ['management_stick', 10],
  ['royal_letter_opener', 10],
  ['sceptre_of_delegation', 10],
  ['grubberts_poultry_whistle', 10],
  ['signet_of_middle_management', 8],
  ['grubberts_lunchbox', 8],
  ['grubberts_golden_tooth', 4],
  ['grubberts_ermine_cloak', 3],
);

/** The Darkwood Forest's collection, levels 11–19 (docs/darkwood-spec.md §6). Almost every item has a source (dungeons.ts). */
export const FOREST_POOLS = {
  common: pool(['bandits_bandana', 10], ['moth_eaten_wolf_pelt', 10], ['muddy_hunting_boots', 10], ['foragers_hatchet', 8]),
  uncommon: pool(
    ['boar_tusk_buckler', 6],
    ['cutpurses_gloves', 6],
    ['spare_dagger_not_yours', 6],
    ['ring_of_questionable_ownership', 5],
    ['leather_brigandine', 5],
    ['mushroom_cap_hood', 5],
    ['woodcutters_axe', 5],
    ['bandits_shiv', 5],
    ['staff_of_overgrowth', 5],
    ['crossbow_of_making_a_point', 5],
  ),
  rares: pool(
    ['alphas_fang_necklace', 4],
    ['old_tusks_tusk', 3],
    ['razorback_greaves', 4],
    ['staff_of_eminent_domain', 3],
    ['poachers_longbow', 3],
    ['dagger_of_plausible_deniability', 3],
    ['druids_moss_robe', 3],
    ['tome_of_forest_law', 3],
    ['quiver_of_borrowed_arrows', 3],
    ['gauntlets_of_firm_repossession', 3],
    ['helm_of_the_unpaid_hedge_knight', 2],
  ),
  /** The Tax Collector's own: only he drops these (his ring is the legendary, rolled on its own). */
  collector: pool(['ink_stained_gloves', 10], ['pendant_of_compound_interest', 4], ['collectors_feathered_hat', 4], ['coat_of_many_pockets', 3]),
};

/** The Forgotten Crypt's pools (docs/crypt-spec.md §6), levels 21–29. */
export const CRYPT_POOLS = {
  common: pool(['shroud_hood', 10], ['pensioners_slippers', 10], ['gravediggers_spade', 8], ['rusty_scalpel', 8], ['candelabra_of_mourning', 8], ['funeral_bow', 8]),
  uncommon: pool(
    ['bone_club_of_seniority', 5],
    ['coffin_nail_dagger', 5],
    ['staff_of_final_notice', 5],
    ['ribcage_longbow', 5],
    ['coffin_lid', 6],
    ['zombie_hide_jerkin', 6],
    ['mourners_gloves', 6],
    ['ring_of_eternal_rest', 5],
    ['epitaph_amulet', 5],
    ['grave_dirt_boots', 6],
  ),
  rares: pool(
    ['shovel_of_the_night_shift', 3],
    ['recruiters_letter_opener', 3],
    ['wand_of_necromantic_paperwork', 3],
    ['long_service_bow', 3],
    ['undertakers_frock_coat', 3],
    ['veil_of_the_wailing_tenant', 3],
    ['ravenous_fang_ring', 3],
    ['pouch_of_grave_salt', 4],
    ['morts_muddy_gauntlets', 3],
  ),
  /** Sir Restin's own: only he drops these (his ring is the legendary, rolled on its own). */
  restin: pool(['pensioners_pocket_watch', 10], ['spurs_of_the_final_joust', 6], ['sir_restins_visor', 4], ['breastplate_of_past_glory', 3]),
};

/** The Abandoned Mine's pools (dungeons.ts): its own collection, levels 1–9 (docs/dungeon-spec.md §6). */
export const MINE_POOLS = { common: MINE_COMMON, uncommon: MINE_UNCOMMON, shiftUncommon: SHIFT_UNCOMMON, rares: RARES, grubbert: GRUBBERT };

// ─── Encounters ─────────────────────────────────────────────────────────────

/**
 * A run flag's change to one kind of enemy in a fight (docs/darkwood-spec.md §5). Data only: the
 * engine sees an ordinary enemy spec.
 */
export interface EnemyTweak {
  enemy: EnemyKey;
  /** The special's first cast fizzles, and this is said instead. */
  fizzleFirst?: { special: string; text: string };
  /** The special summons this many fewer. */
  fewerSummons?: { special: string; by: number };
  /** Statuses the enemy starts the fight with. */
  onStart?: StatusSpec[];
  /** It can't reassemble: this is said instead when it would (the Crypt's blessed grave). */
  cancelReassemble?: string;
}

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
  /** Changes from the run's flags. */
  tweaks?: EnemyTweak[];
  /** The dungeon's tuning of its foes' health and damage (1 = as their level gives). */
  strength?: FoeStrength;
}

/** Multipliers on a dungeon's foes (their summons too), for tuning a dungeon without moving its levels. */
export interface FoeStrength {
  hp: number;
  damage: number;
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

/** Enemy growth per level above 1. */
export const ENEMY_SCALING = { hp: 0.25, damage: 0.18 };

export function enemySpecAt(key: EnemyKey, id: string, level: number, rank?: EnemyRank, name?: string): CombatantSpec {
  const s = enemySpec(key, id);
  const r = rank ? RANK_SCALING[rank] : { hp: 1, damage: 1 };
  const hp = (1 + ENEMY_SCALING.hp * (level - 1)) * r.hp;
  const dmg = (1 + ENEMY_SCALING.damage * (level - 1)) * r.damage;
  // Summoned adds grow with their summoner's level (not its rank).
  const lv = { hp: 1 + ENEMY_SCALING.hp * (level - 1), dmg: 1 + ENEMY_SCALING.damage * (level - 1) };
  const scaleSummons = (x: SpecialSpec): SpecialSpec =>
    x.summon
      ? {
          ...x,
          summon: {
            ...x.summon,
            maxHp: Math.round(x.summon.maxHp * lv.hp),
            damageMin: Math.round(x.summon.damageMin * lv.dmg),
            damageMax: Math.round(x.summon.damageMax * lv.dmg),
          },
        }
      : x;
  // A split's pieces are the enemy's own parts: they grow with its level and rank.
  const piece = <T extends { maxHp: number; damageMin: number; damageMax: number }>(x: T): T => ({
    ...x,
    maxHp: Math.round(x.maxHp * hp),
    damageMin: Math.round(x.damageMin * dmg),
    damageMax: Math.round(x.damageMax * dmg),
  });
  return {
    ...s,
    ...(name ? { name } : {}),
    maxHp: Math.round(s.maxHp * hp),
    damageMin: Math.round(s.damageMin * dmg),
    damageMax: Math.round(s.damageMax * dmg),
    ...(s.special ? { special: scaleSummons(s.special) } : {}),
    ...(s.specials ? { specials: s.specials.map(scaleSummons) } : {}),
    ...(s.splitPhase ? { splitPhase: { ...s.splitPhase, pieces: s.splitPhase.pieces.map(piece) } } : {}),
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
    combatants: [
      { ...hero, id: 'hero', team: 'hero' },
      ...encounter.enemies.map((x) =>
        strengthened(
          (encounter.tweaks ?? []).filter((t) => t.enemy === x.key).reduce(tweaked, enemySpecAt(x.key, x.id, encounter.level, x.rank, x.name)),
          encounter.strength,
        ),
      ),
    ],
  };
}

/** An enemy spec with its dungeon's strength applied (to its summons as well). */
export function strengthened(spec: CombatantSpec, s: FoeStrength | undefined): CombatantSpec {
  if (!s) return spec;
  const scale = <T extends { maxHp: number; damageMin: number; damageMax: number }>(x: T): T => ({
    ...x,
    maxHp: Math.round(x.maxHp * s.hp),
    damageMin: Math.round(x.damageMin * s.damage),
    damageMax: Math.round(x.damageMax * s.damage),
  });
  const special = (x: SpecialSpec): SpecialSpec => (x.summon ? { ...x, summon: scale(x.summon) } : x);
  return {
    ...scale(spec),
    ...(spec.special ? { special: special(spec.special) } : {}),
    ...(spec.specials ? { specials: spec.specials.map(special) } : {}),
    ...(spec.splitPhase ? { splitPhase: { ...spec.splitPhase, pieces: spec.splitPhase.pieces.map(scale) } } : {}),
  };
}

/** An enemy spec with one run-flag tweak applied. */
export function tweaked(spec: CombatantSpec, t: EnemyTweak): CombatantSpec {
  const each = (x: SpecialSpec): SpecialSpec => {
    let y = x;
    if (t.fizzleFirst?.special === x.id) y = { ...y, fizzleFirst: t.fizzleFirst.text };
    if (t.fewerSummons?.special === x.id && y.summon) y = { ...y, summon: { ...y.summon, count: Math.max(0, (y.summon.count ?? 1) - t.fewerSummons.by) } };
    return y;
  };
  return {
    ...spec,
    ...(spec.special ? { special: each(spec.special) } : {}),
    ...(spec.specials ? { specials: spec.specials.map(each) } : {}),
    ...(t.onStart?.length ? { passives: [...(spec.passives ?? []), { id: `flag:${t.enemy}`, name: 'Run flag', onStart: t.onStart }] } : {}),
    ...(t.cancelReassemble && spec.reassemble ? { reassemble: { ...spec.reassemble, blockedText: t.cancelReassemble } } : {}),
  };
}

/** Enemy display names, for the victory screen and logs. */
export function encounterEnemyNames(encounter: Encounter): string[] {
  return encounter.enemies.map((x) => x.name ?? ENEMIES[x.key].name);
}

// ─── Reward rolls ───────────────────────────────────────────────────────────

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

import type { HeroClass } from './combatants.js';

/**
 * The item catalog: every piece of equipment in the game, defined once with fixed stats.
 *
 * Definitions (this file) are separate from owned items: a player owns *instances*
 * (`{ id, itemId }` rows on the server) that point at a definition here. To add content,
 * add an entry to ITEM_LIST and reference its id from a loot table. No other code changes.
 */

export const EQUIP_SLOTS = ['head', 'chest', 'hands', 'feet', 'mainHand', 'offHand', 'ring', 'amulet'] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export const SLOT_LABEL: Record<EquipSlot, string> = {
  head: 'Head',
  chest: 'Chest',
  hands: 'Hands',
  feet: 'Feet',
  mainHand: 'Main hand',
  offHand: 'Off hand',
  ring: 'Ring',
  amulet: 'Amulet',
};

/** Inventory filter groups. */
export type ItemCategory = 'weapons' | 'armour' | 'jewellery';
export const SLOT_CATEGORY: Record<EquipSlot, ItemCategory> = {
  head: 'armour',
  chest: 'armour',
  hands: 'armour',
  feet: 'armour',
  mainHand: 'weapons',
  offHand: 'weapons',
  ring: 'jewellery',
  amulet: 'jewellery',
};

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
export const RARITY_INFO: Record<Rarity, { label: string; color: string; rank: number }> = {
  common: { label: 'Common', color: '#a7a9ab', rank: 0 },
  uncommon: { label: 'Uncommon', color: '#5cc44f', rank: 1 },
  rare: { label: 'Rare', color: '#4a90ff', rank: 2 },
  epic: { label: 'Epic', color: '#b065ff', rank: 3 },
  legendary: { label: 'Legendary', color: '#ff9a1f', rank: 4 },
};

export const ATTRIBUTES = ['str', 'dex', 'int', 'vit', 'luk'] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
export type Attributes = Record<Attribute, number>;

/** Flat combat bonuses an item (or a temporary effect) can give. Chances are 0..1 fractions. */
export interface StatBonuses {
  hp?: number;
  /** Defense rating; turned into damage reduction by the stats system. */
  armor?: number;
  /** Added to both ends of the damage range. */
  damage?: number;
  critChance?: number;
  /** Added to the crit multiplier (0.1 = +10% crit damage). */
  critDamage?: number;
  dodge?: number;
  block?: number;
  /** Fraction faster basic attacks (0.1 = 10% faster). */
  attackSpeed?: number;
}

/** Percentage modifiers, only found on passives. */
export interface PassivePercents {
  damagePct?: number;
  hpPct?: number;
  goldPct?: number;
  xpPct?: number;
  /** Shorter ability cooldowns (0.1 = 10% shorter). */
  cooldownPct?: number;
}

/** A tweak to one of the hero's abilities, applied when the item is worn. */
export interface AbilityTweak {
  ability: string;
  damageMultiplier?: number;
  stunMs?: number;
  healPercent?: number;
  /** Multiplier on the ability's summon HP. */
  summonHpPct?: number;
  /** Hits this much harder (×) against targets below a share of max HP, or at full health. */
  bonusVs?: { multiplier: number; belowHp?: number; fullHp?: boolean };
  /** Reaches this many more targets (an ability that already passes through). */
  pierce?: number;
  /** Finishing an enemy, or breaking its pile, with this ability restores this share of max HP. */
  killHeal?: number;
}

export interface ItemPassive {
  name: string;
  /** One short line for the item panel. */
  text: string;
  percents?: PassivePercents;
  ability?: AbilityTweak;
  /** Effects that act in the fight itself. */
  fight?: ItemFightEffect;
}

/** An item effect the combat engine plays out (it becomes one of the hero's passives). */
export interface ItemFightEffect {
  /** Starts every fight with a barrier of this share of max HP (0..1). */
  startBarrier?: number;
  /** The first this-many harmful effects from enemies in each fight don't apply. */
  statusWard?: number;
  /** Heals for this share of the direct damage dealt. */
  lifesteal?: number;
  /** Restores this share of max HP every `everyMs`. */
  regen?: { percent: number; everyMs: number };
  /** Hits make enemies heal `percent` less for `durationMs`; an enemy that falls Hallowed stays down. */
  hallowed?: { percent: number; durationMs: number };
  /** Once per dungeon run (or Tavern adventure): fatal damage downs you instead, and you get up after `delayMs` at `hpPercent`. */
  cheatDeath?: { hpPercent: number; delayMs: number };
  /** Stuns on you are this much shorter (0..1). */
  stunResist?: number;
  /** Curses on you last this many times as long. */
  curseDuration?: number;
  /** Hits this much harder (×) while at or below `belowHp` of max HP. */
  lowHpDamage?: { belowHp: number; multiplier: number };
  /** The first damaging ability in each fight hits this much harder (×). */
  firstAbilityDamage?: number;
}

/**
 * Every item effect in the game, by key: what it does, for the next dungeons' designers. A test keeps
 * it in step with the items (an effect no item uses, or an item effect missing here, fails).
 */
export const ITEM_EFFECTS: Partial<Record<keyof ItemFightEffect | `ability.${Exclude<keyof AbilityTweak, 'ability'>}` | `percents.${keyof PassivePercents}`, string>> = {
  startBarrier: 'Starts every fight with a barrier.',
  statusWard: "The first harmful effects in each fight don't apply.",
  lifesteal: 'Heals for a share of the damage dealt.',
  regen: 'Regenerates a share of max HP over time.',
  hallowed: "Enemies hit heal less for a while, and don't get back up if they fall.",
  cheatDeath: 'Once per run, fatal damage downs you instead; you get back up.',
  stunResist: 'Stuns on you are shorter.',
  curseDuration: 'Curses on you are shorter.',
  lowHpDamage: 'More damage while low on health.',
  firstAbilityDamage: 'The first damaging ability in each fight hits harder.',
  'ability.damageMultiplier': 'One ability hits harder.',
  'ability.stunMs': 'One ability stuns for longer.',
  'ability.summonHpPct': "One ability's summon is tougher.",
  'ability.bonusVs': 'One ability hits harder against low-health or untouched targets.',
  'ability.pierce': 'One ability reaches more targets.',
  'ability.killHeal': 'Finishing an enemy with one ability heals you.',
  'percents.damagePct': 'More damage.',
  'percents.hpPct': 'More max HP.',
  'percents.goldPct': 'More gold.',
  'percents.xpPct': 'More XP.',
  'percents.cooldownPct': 'Shorter ability cooldowns.',
};

/**
 * The worn drawings the client has, by id, with the slot each is drawn for (apps/mobile/src/combat/
 * equipment.ts ITEMS must list exactly these; its legs layer is the feet slot). An item's `visual`
 * names one; gloves, rings and amulets are never drawn.
 */
export const WORN_ART = {
  starter_tunic: 'chest',
  starter_boots: 'feet',
  cooking_pot_helmet: 'head',
  rusty_work_sword: 'mainHand',
  plank_shield: 'offHand',
  goblin_supervisor_helmet: 'head',
  patched_leather_jerkin: 'chest',
  patched_leather_trousers: 'feet',
  tin_can_cuirass: 'chest',
  tin_greaves: 'feet',
  saucepan_helmet: 'head',
  chicken_shield: 'offHand',
  kitchen_knife: 'mainHand',
  kitchen_knife_small: 'offHand',
  bent_bow: 'mainHand',
  apprentice_robe: 'chest',
  robe_hem: 'feet',
  scoundrel_leathers: 'chest',
  soft_boots: 'feet',
  woodland_jerkin: 'chest',
  trail_breeches: 'feet',
  rusty_dagger: 'mainHand',
  rusty_dagger_off: 'offHand',
  crooked_staff: 'mainHand',
  wizard_hat: 'head',
  rogue_bandana: 'head',
  ranger_hood: 'head',
  hunters_bow: 'mainHand',
  worn_bow: 'mainHand',
  green_hood: 'head',
  bucket_helmet: 'head',
  goblin_club: 'mainHand',
  pot_lid_shield: 'offHand',
  management_stick: 'mainHand',
  grubbert_crown: 'head',
  rusty_shortsword: 'mainHand',
  pickaxe_of_mild_industry: 'mainHand',
  union_approved_pickaxe: 'mainHand',
  fuse_snipper: 'mainHand',
  rat_monarchs_toothpick: 'mainHand',
  sling_of_questionable_aim: 'mainHand',
  dynamite_tipped_longbow: 'mainHand',
  unlit_dynamite_wand: 'mainHand',
  divining_rod: 'mainHand',
  backup_backup_dagger: 'offHand',
  mine_cart_lid: 'offHand',
  dog_eared_spellbook: 'offHand',
  lantern_of_mild_illumination: 'offHand',
  foremans_clipboard: 'offHand',
  quiver_of_mostly_arrows: 'offHand',
  quiver_of_mostly_dynamite: 'offHand',
  grubberts_lunchbox: 'offHand',
  cracked_mining_helmet: 'head',
  candle_hard_hat: 'head',
  lamp_helmet_of_foresight: 'head',
  reinforced_overalls: 'chest',
  hi_vis_vest: 'chest',
  grubberts_ermine_cloak: 'chest',
  dusty_work_boots: 'feet',
  rat_hide_boots: 'feet',
  steel_toe_boots: 'feet',
  // Darkwood gear and the Mine's level-5 weapons
  foragers_hatchet: 'mainHand',
  woodcutters_axe: 'mainHand',
  old_tusks_tusk: 'mainHand',
  bandits_shiv: 'mainHand',
  dagger_of_plausible_deniability: 'mainHand',
  staff_of_overgrowth: 'mainHand',
  staff_of_eminent_domain: 'mainHand',
  crossbow_of_making_a_point: 'mainHand',
  poachers_longbow: 'mainHand',
  shovel_of_reasonable_force: 'mainHand',
  lockpick_mostly_a_knife: 'mainHand',
  candle_on_a_stick: 'mainHand',
  rat_gut_shortbow: 'mainHand',
  boar_tusk_buckler: 'offHand',
  spare_dagger_not_yours: 'offHand',
  tome_of_forest_law: 'offHand',
  quiver_of_borrowed_arrows: 'offHand',
  bandits_bandana: 'head',
  mushroom_cap_hood: 'head',
  helm_of_the_unpaid_hedge_knight: 'head',
  collectors_feathered_hat: 'head',
  moth_eaten_wolf_pelt: 'chest',
  leather_brigandine: 'chest',
  druids_moss_robe: 'chest',
  coat_of_many_pockets: 'chest',
  muddy_hunting_boots: 'feet',
  razorback_greaves: 'feet',
  // The Forgotten Crypt
  gravediggers_spade: 'mainHand',
  bone_club_of_seniority: 'mainHand',
  shovel_of_the_night_shift: 'mainHand',
  rusty_scalpel: 'mainHand',
  coffin_nail_dagger: 'mainHand',
  recruiters_letter_opener: 'mainHand',
  candelabra_of_mourning: 'mainHand',
  staff_of_final_notice: 'mainHand',
  wand_of_necromantic_paperwork: 'mainHand',
  funeral_bow: 'mainHand',
  ribcage_longbow: 'mainHand',
  long_service_bow: 'mainHand',
  coffin_lid: 'offHand',
  shroud_hood: 'head',
  veil_of_the_wailing_tenant: 'head',
  sir_restins_visor: 'head',
  zombie_hide_jerkin: 'chest',
  undertakers_frock_coat: 'chest',
  breastplate_of_past_glory: 'chest',
  pensioners_slippers: 'feet',
  grave_dirt_boots: 'feet',
  spurs_of_the_final_joust: 'feet',
} as const satisfies Record<string, EquipSlot>;
export type WornArtId = keyof typeof WORN_ART;

/** Slots the hero's body draws. */
export const DRAWN_SLOTS: readonly EquipSlot[] = ['head', 'chest', 'feet', 'mainHand', 'offHand'];

/**
 * Items wearing another item's drawing until their own is painted (docs/dungeon-art-prompt.md,
 * "Worn art"). Remove an id when its art lands and its `visual` points at it.
 */
export const WORN_STAND_INS: ReadonlySet<string> = new Set();

/** Items with a visible equipment slot still waiting for a drawing. */
export const AWAITING_WORN_ART: ReadonlySet<string> = new Set();

export interface ItemDef {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  /** Required character level. Also the start of the item's intended range. */
  level: number;
  /** Only these classes can equip it. Omitted = everyone. */
  classes?: HeroClass[];
  description: string;
  flavor?: string;
  /** Icon key; the client maps it to art. */
  icon: string;
  /**
   * Its worn drawing: one of the client's equipment layers (apps/mobile/src/combat/equipment.ts).
   * Items without art of their own borrow a stand-in (marked in WORN_STAND_INS).
   */
  visual?: WornArtId;
  /** Main-hand weapons: the base damage range. */
  weapon?: { min: number; max: number };
  attributes?: Partial<Attributes>;
  stats?: StatBonuses;
  passive?: ItemPassive;
  sellValue: number;
  /** Starter gear and boss-only drops, for UI badges. */
  tag?: 'starter' | 'boss';
}

/** Gold a merchant pays: grows with rarity and level, but stays modest. */
export function worth(rarity: Rarity, level: number): number {
  const base = [3, 8, 20, 45, 90][RARITY_INFO[rarity].rank]!;
  return Math.round(base * (1 + (level - 1) * 0.25));
}

type Def = Omit<ItemDef, 'sellValue' | 'icon'> & { sellValue?: number; icon?: string };
const W = ['warrior'] as HeroClass[];
const R = ['rogue'] as HeroClass[];
const Z = ['wizard'] as HeroClass[];
const G = ['ranger'] as HeroClass[];

export const ITEM_LIST: Def[] = [
  // ─── Starter kits (level 1, common) ──────────────────────────────────────
  {
    id: 'saucepan_helmet', name: 'Saucepan Helmet', slot: 'head', rarity: 'common', level: 1, tag: 'starter', visual: 'saucepan_helmet',
    description: 'Still smells faintly of soup.', stats: { armor: 2 }, attributes: { vit: 1 },
  },
  {
    id: 'rogue_bandana', name: 'Knotted Bandana', slot: 'head', rarity: 'common', level: 1, tag: 'starter', visual: 'rogue_bandana',
    description: 'Tied very mysteriously.', stats: { armor: 1 }, attributes: { dex: 1 },
  },
  {
    id: 'wizard_hat', name: 'Slightly Pointy Hat', slot: 'head', rarity: 'common', level: 1, tag: 'starter', visual: 'wizard_hat',
    description: 'Regulation pointiness was not achieved.', stats: { armor: 1 }, attributes: { int: 1 },
  },
  {
    id: 'ranger_hood', name: 'Ranger Hood', slot: 'head', rarity: 'common', level: 1, tag: 'starter', visual: 'ranger_hood',
    description: 'Excellent for brooding at the edge of town.', stats: { armor: 1 }, attributes: { dex: 1 },
  },
  {
    id: 'starter_tunic', name: 'Quilted Starter Tunic', slot: 'chest', rarity: 'common', level: 1, tag: 'starter', visual: 'starter_tunic',
    description: 'Quilted by a well-meaning aunt.', stats: { armor: 4, hp: 10 },
  },
  {
    id: 'scoundrel_leathers', name: 'Scoundrel Leathers', slot: 'chest', rarity: 'common', level: 1, tag: 'starter', visual: 'scoundrel_leathers',
    description: 'Lots of pockets. Most of them empty.', stats: { armor: 3, hp: 5, dodge: 0.01 },
  },
  {
    id: 'apprentice_robe', name: 'Apprentice Robe', slot: 'chest', rarity: 'common', level: 1, tag: 'starter', visual: 'apprentice_robe',
    description: 'Comes with a free scorch mark.', stats: { armor: 2, hp: 5 }, attributes: { int: 1 },
  },
  {
    id: 'woodland_jerkin', name: 'Woodland Jerkin', slot: 'chest', rarity: 'common', level: 1, tag: 'starter', visual: 'woodland_jerkin',
    description: 'Green, so the trees accept you.', stats: { armor: 3, hp: 8 },
  },
  {
    id: 'starter_boots', name: 'Work Trousers and Boots', slot: 'feet', rarity: 'common', level: 1, tag: 'starter', visual: 'starter_boots',
    description: 'Sturdy, sensible, deeply unheroic.', stats: { armor: 2 },
  },
  {
    id: 'soft_boots', name: 'Soft Boots', slot: 'feet', rarity: 'common', level: 1, tag: 'starter', visual: 'soft_boots',
    description: 'For sneaking. Squeak only slightly.', stats: { armor: 1, dodge: 0.01 },
  },
  {
    id: 'robe_hem', name: 'Robe Hem', slot: 'feet', rarity: 'common', level: 1, tag: 'starter', visual: 'robe_hem',
    description: 'The bottom half of the robe. Sold separately, for some reason.', stats: { armor: 1, hp: 5 },
  },
  {
    id: 'trail_breeches', name: 'Trail Breeches', slot: 'feet', rarity: 'common', level: 1, tag: 'starter', visual: 'trail_breeches',
    description: 'Mud-resistant. Mud disagrees.', stats: { armor: 2 },
  },
  {
    id: 'rusty_work_sword', name: 'Rusty Work Sword', slot: 'mainHand', rarity: 'common', level: 1, classes: W, tag: 'starter', visual: 'rusty_work_sword',
    description: 'Previously used to open crates.', weapon: { min: 10, max: 15 },
  },
  {
    id: 'chicken_shield', name: 'Chicken Shield', slot: 'offHand', rarity: 'common', level: 1, classes: W, tag: 'starter', visual: 'chicken_shield',
    description: 'A shield with a chicken painted on it. The chicken looks braver than you.', stats: { armor: 2, block: 0.1 },
  },
  {
    id: 'kitchen_knife', name: 'Kitchen Knife', slot: 'mainHand', rarity: 'common', level: 1, classes: R, tag: 'starter', visual: 'kitchen_knife',
    description: 'Borrowed from the tavern. Indefinitely.', weapon: { min: 6, max: 9 },
  },
  {
    id: 'kitchen_knife_small', name: 'Smaller Kitchen Knife', slot: 'offHand', rarity: 'common', level: 1, classes: R, tag: 'starter', visual: 'kitchen_knife_small',
    description: 'For the finer cuts.', stats: { damage: 1, critChance: 0.01 },
  },
  {
    id: 'crooked_staff', name: 'Crooked Staff', slot: 'mainHand', rarity: 'common', level: 1, classes: Z, tag: 'starter', visual: 'crooked_staff',
    description: 'Magic flows through it. Eventually.', weapon: { min: 11, max: 15 },
  },
  {
    id: 'bent_bow', name: 'Bent Bow', slot: 'mainHand', rarity: 'common', level: 1, classes: G, tag: 'starter', visual: 'bent_bow',
    description: 'Shoots slightly to the left. Aim slightly to the right.', weapon: { min: 10, max: 14 },
  },

  // ─── Armour ──────────────────────────────────────────────────────────────
  {
    id: 'slightly_dented_helmet', name: 'Slightly Dented Helmet', slot: 'head', rarity: 'common', level: 2, visual: 'cooking_pot_helmet',
    description: 'The dent is load-bearing.', stats: { armor: 7 }, attributes: { vit: 1 },
  },
  {
    id: 'bucket_of_courage', name: 'Bucket of Courage', slot: 'head', rarity: 'uncommon', level: 3, visual: 'bucket_helmet',
    description: 'Limited visibility, unlimited confidence.', stats: { armor: 5, hp: 9 }, attributes: { str: 1 },
  },
  {
    id: 'suspiciously_green_hood', name: 'Suspiciously Green Hood', slot: 'head', rarity: 'uncommon', level: 4, visual: 'green_hood',
    description: 'A goblin is looking for this.', stats: { armor: 5, dodge: 0.03 }, attributes: { dex: 3 },
  },
  {
    id: 'goblin_supervisor_helmet', name: "Goblin Supervisor's Helmet", slot: 'head', rarity: 'rare', level: 6, visual: 'goblin_supervisor_helmet',
    description: 'Wearing it makes you want to schedule meetings.', flavor: '"Per my last war cry..."',
    stats: { armor: 5, hp: 11 }, attributes: { str: 1, vit: 2 },
  },
  {
    id: 'grubbert_crown', name: "Grubbert's Royal Crown", slot: 'head', rarity: 'legendary', level: 9, visual: 'grubbert_crown', tag: 'boss',
    description: 'Too big for anyone. Worn anyway.', flavor: 'Heavy is the head. Mostly because of the crown.',
    stats: { armor: 4, hp: 12, critChance: 0.01 }, attributes: { str: 1, dex: 1, int: 1, luk: 1 },
    passive: { name: 'Royal Entitlement', text: '+15% gold and +5% damage.', percents: { goldPct: 0.15, damagePct: 0.05 } },
  },
  {
    id: 'patched_leather_jerkin', name: 'Patched Leather Jerkin', slot: 'chest', rarity: 'uncommon', level: 3, visual: 'patched_leather_jerkin',
    description: 'More patch than jerkin.', stats: { armor: 7, hp: 15 }, attributes: { vit: 1 },
  },
  {
    id: 'tin_can_cuirass', name: 'Tin Can Cuirass', slot: 'chest', rarity: 'rare', level: 6, visual: 'tin_can_cuirass',
    description: 'Hammered from 48 bean tins. You can still read the labels.', stats: { armor: 9, hp: 19 }, attributes: { str: 1, vit: 2 },
  },
  {
    id: 'questionable_leather_boots', name: 'Questionable Leather Boots', slot: 'feet', rarity: 'uncommon', level: 3, visual: 'patched_leather_trousers',
    description: 'Do not ask what the leather was.', stats: { armor: 7, dodge: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'tin_greaves', name: 'Tin Greaves', slot: 'feet', rarity: 'rare', level: 7, visual: 'tin_greaves',
    description: 'You clank. Enemies hear you coming and feel sorry for you.', stats: { armor: 6, hp: 11 }, attributes: { vit: 2 },
  },
  {
    id: 'suspiciously_clean_gloves', name: 'Suspiciously Clean Gloves', slot: 'hands', rarity: 'common', level: 2,
    description: 'Nobody has ever done anything in these.', stats: { armor: 7, critChance: 0.04 },
  },
  {
    id: 'oven_mitts_of_warding', name: 'Oven Mitts of Warding', slot: 'hands', rarity: 'uncommon', level: 4,
    description: 'Protect against fire, hot pans and handshakes.', stats: { armor: 4, hp: 9 }, attributes: { vit: 1 },
  },
  {
    id: 'gloves_of_firm_handshakes', name: 'Gloves of Firm Handshakes', slot: 'hands', rarity: 'rare', level: 7,
    description: 'Every deal you make is slightly better.', stats: { armor: 3, damage: 1, attackSpeed: 0.03 }, attributes: { str: 1, dex: 1 },
  },

  // ─── Jewellery ───────────────────────────────────────────────────────────
  {
    id: 'copper_ring_probably', name: 'Copper Ring (Probably)', slot: 'ring', rarity: 'common', level: 1,
    description: 'Turns your finger green. Lucky?', stats: { hp: 8 }, attributes: { luk: 1 },
  },
  {
    id: 'band_of_mild_competence', name: 'Band of Mild Competence', slot: 'ring', rarity: 'uncommon', level: 4,
    description: 'You feel adequate.', stats: { hp: 8 }, attributes: { str: 1, dex: 1, int: 1 },
  },
  {
    id: 'ring_of_poor_decisions', name: 'Ring of Poor Decisions', slot: 'ring', rarity: 'rare', level: 5,
    description: 'Big swings. Bigger regrets.', flavor: 'Seemed like a good idea at the time.',
    stats: { critChance: 0.06, critDamage: 0.2, dodge: 0 }, attributes: { luk: 3 },
  },
  {
    id: 'signet_of_middle_management', name: 'Signet of Middle Management', slot: 'ring', rarity: 'epic', level: 5, tag: 'boss',
    description: "Grubbert's ring. Stamps everything as approved.", flavor: 'Delegation is a form of attack.',
    stats: { armor: 2, hp: 6 }, attributes: { str: 1, dex: 1, int: 1 },
    passive: { name: 'Delegation', text: 'Abilities recharge 10% faster.', percents: { cooldownPct: 0.1 } },
  },
  {
    id: 'lucky_rat_tooth', name: 'Lucky Rat Tooth', slot: 'amulet', rarity: 'common', level: 2,
    description: 'The rat was not lucky.', stats: { hp: 10 }, attributes: { luk: 2 },
  },
  {
    id: 'amulet_of_mild_inconvenience', name: 'Amulet of Mild Inconvenience', slot: 'amulet', rarity: 'uncommon', level: 3,
    description: "Enemies find you slightly annoying to hit.", stats: { dodge: 0.03, hp: 10 },
  },
  {
    id: 'pendant_of_unearned_confidence', name: 'Pendant of Unearned Confidence', slot: 'amulet', rarity: 'epic', level: 7,
    description: 'You have no idea what you are doing, and it is working.', attributes: { luk: 2 },
    passive: { name: 'Fake It', text: '+10% max HP and +10% XP.', percents: { hpPct: 0.1, xpPct: 0.1 } },
  },

  // ─── Warrior weapons ─────────────────────────────────────────────────────
  {
    id: 'goblin_club', name: 'Confiscated Goblin Club', slot: 'mainHand', rarity: 'uncommon', level: 3, classes: W, visual: 'goblin_club',
    description: 'Has a name carved in it. The name is "Club".', weapon: { min: 13, max: 19 }, attributes: { str: 1 },
  },
  {
    id: 'a_plank', name: 'A Plank', slot: 'offHand', rarity: 'common', level: 2, classes: W, visual: 'plank_shield',
    description: 'It is a plank.', stats: { armor: 6, block: 0.14 },
  },
  {
    id: 'pot_lid_shield', name: 'Pot Lid Bulwark', slot: 'offHand', rarity: 'uncommon', level: 5, classes: W, visual: 'pot_lid_shield',
    description: 'Still has a little bit of stew on it.', stats: { armor: 6, block: 0.13, hp: 9 },
  },
  {
    id: 'management_stick', name: 'The Management Stick', slot: 'mainHand', rarity: 'epic', level: 5, classes: W, visual: 'management_stick', tag: 'boss',
    description: 'Used to point at things that need doing.', flavor: 'Motivates goblins. Mostly by hitting them.',
    weapon: { min: 17, max: 25 }, attributes: { str: 3, vit: 1 },
    passive: { name: 'Performance Review', text: 'Shield Bash stuns 1s longer and hits harder.', ability: { ability: 'shield_bash', stunMs: 1000, damageMultiplier: 0.4 } },
  },

  // ─── Rogue weapons ───────────────────────────────────────────────────────
  {
    id: 'rusty_dagger', name: 'Rusty Dagger', slot: 'mainHand', rarity: 'uncommon', level: 3, classes: R, visual: 'rusty_dagger',
    description: 'Tetanus is a status effect.', weapon: { min: 8, max: 12 }, stats: { critChance: 0.01 },
  },
  {
    id: 'spare_rusty_dagger', name: 'Spare Rusty Dagger', slot: 'offHand', rarity: 'uncommon', level: 4, classes: R, visual: 'rusty_dagger_off',
    description: 'In case the first one gets stuck.', stats: { damage: 1, critChance: 0.01 }, attributes: { dex: 1 },
  },
  {
    id: 'royal_letter_opener', name: 'Royal Letter Opener', slot: 'mainHand', rarity: 'epic', level: 5, classes: R, visual: 'kitchen_knife', tag: 'boss',
    description: 'Opens letters, locks and goblins.', flavor: 'Return to sender.',
    weapon: { min: 11, max: 16 }, stats: { critDamage: 0.15 }, attributes: { dex: 3, luk: 1 },
    passive: { name: 'Return to Sender', text: 'Twin Strike hits 25% harder.', ability: { ability: 'twin_strike', damageMultiplier: 0.35 } },
  },

  // ─── Wizard weapons ──────────────────────────────────────────────────────
  {
    id: 'dog_eared_spellbook', name: 'Dog-Eared Spellbook', slot: 'offHand', rarity: 'uncommon', level: 3, classes: Z, visual: 'dog_eared_spellbook',
    description: 'Several important pages are bookmarked with toast.', stats: { hp: 14 }, attributes: { int: 5 },
  },
  {
    id: 'staff_of_occasional_sparks', name: 'Staff of Occasional Sparks', slot: 'mainHand', rarity: 'rare', level: 4, classes: Z, visual: 'crooked_staff',
    description: 'Sparks occasionally. Mostly at the wrong moment.', weapon: { min: 14, max: 19 }, stats: { critChance: 0.02 }, attributes: { int: 1 },
  },
  {
    id: 'sceptre_of_delegation', name: 'Sceptre of Delegation', slot: 'mainHand', rarity: 'epic', level: 5, classes: Z, visual: 'management_stick', tag: 'boss',
    description: 'Grubbert used it to point at problems until they became your problems.',
    weapon: { min: 18, max: 25 }, attributes: { int: 3, vit: 1 },
    passive: { name: 'Hot Potato', text: 'Fireball hits 30% harder.', ability: { ability: 'fireball', damageMultiplier: 0.6 } },
  },

  // ─── Ranger weapons ──────────────────────────────────────────────────────
  {
    id: 'worn_goblin_bow', name: 'Worn Goblin Bow', slot: 'mainHand', rarity: 'uncommon', level: 3, classes: G, visual: 'worn_bow',
    description: 'Small, but surprisingly bitter.', weapon: { min: 12, max: 17 }, attributes: { dex: 1 },
  },
  {
    id: 'quiver_of_mostly_arrows', name: 'Quiver of Mostly Arrows', slot: 'offHand', rarity: 'uncommon', level: 4, classes: G, visual: 'quiver_of_mostly_arrows',
    description: 'Some of them are sticks.', stats: { damage: 1, attackSpeed: 0.06 }, attributes: { dex: 1 },
  },
  {
    id: 'hunters_bow', name: "Hunter's Bow", slot: 'mainHand', rarity: 'rare', level: 6, classes: G, visual: 'hunters_bow',
    description: 'Straight and true. Unlike its previous owner.', weapon: { min: 16, max: 22 }, stats: { critChance: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'grubberts_poultry_whistle', name: "Grubbert's Poultry Whistle", slot: 'amulet', rarity: 'epic', level: 5, classes: G, tag: 'boss',
    description: 'One toot and every chicken in the valley takes it personally.', stats: { hp: 12 }, attributes: { dex: 2, luk: 2 },
    passive: { name: 'Chicken Lord', text: 'Fowl Play summons a chicken twice as tough.', ability: { ability: 'distracting_chicken', summonHpPct: 1 } },
  },
  // ─── The Abandoned Mine's own (phase 6): every one tied to who drops it (dungeons.ts loot.enemies) ───
  // Commons
  {
    id: 'rusty_shortsword', name: 'Rusty Shortsword', slot: 'mainHand', rarity: 'common', level: 2, classes: W, visual: 'rusty_shortsword',
    description: 'Short, rusty, and technically a sword.', weapon: { min: 12, max: 17 }, attributes: { str: 1 },
  },
  {
    id: 'cracked_mining_helmet', name: 'Cracked Mining Helmet', slot: 'head', rarity: 'common', level: 3, visual: 'cracked_mining_helmet',
    description: 'The crack lets the ideas in.', stats: { armor: 6, hp: 8 },
  },
  {
    id: 'dusty_work_boots', name: 'Dusty Work Boots', slot: 'feet', rarity: 'common', level: 2, visual: 'dusty_work_boots',
    description: 'Previously worn by an intern. Previously worn out by an intern.', stats: { armor: 6 }, attributes: { vit: 1 },
  },
  {
    id: 'lantern_of_mild_illumination', name: 'Lantern of Mild Illumination', slot: 'offHand', rarity: 'common', level: 2, classes: Z, visual: 'lantern_of_mild_illumination',
    description: 'Lights up the room. Some of it.', stats: { hp: 9 }, attributes: { int: 2 },
  },
  // Uncommons, levels 5–7
  {
    id: 'rat_hide_boots', name: 'Rat-Hide Boots', slot: 'feet', rarity: 'uncommon', level: 5, visual: 'rat_hide_boots',
    description: 'Still faintly squeaky.', stats: { armor: 6, dodge: 0.03 }, attributes: { dex: 3 },
  },
  {
    id: 'reinforced_overalls', name: 'Reinforced Overalls', slot: 'chest', rarity: 'uncommon', level: 5, visual: 'reinforced_overalls',
    description: 'The reinforcement is mostly patches of other overalls.', stats: { armor: 10, hp: 16 }, attributes: { vit: 1 },
  },
  {
    id: 'ring_of_cheese_rind', name: 'Ring of Cheese Rind', slot: 'ring', rarity: 'uncommon', level: 5,
    description: 'The rats wanted it back. You can tell.', stats: { hp: 15 }, attributes: { luk: 3 },
  },
  {
    id: 'candle_hard_hat', name: 'Candle Hard Hat', slot: 'head', rarity: 'uncommon', level: 6, visual: 'candle_hard_hat',
    description: 'Safety first. Fire second.', stats: { armor: 7, hp: 14 }, attributes: { int: 1 },
  },
  {
    id: 'foremans_gloves', name: "Foreman's Gloves", slot: 'hands', rarity: 'uncommon', level: 6,
    description: 'Never touched a pickaxe. Pointed at plenty.', stats: { armor: 5, hp: 9 }, attributes: { str: 1, vit: 1 },
  },
  {
    id: 'union_pin', name: 'Union Pin', slot: 'amulet', rarity: 'uncommon', level: 6,
    description: 'Local 404: Goblins Not Found.', stats: { hp: 14, armor: 2 }, attributes: { vit: 1 },
  },
  {
    id: 'pickaxe_of_mild_industry', name: 'Pickaxe of Mild Industry', slot: 'mainHand', rarity: 'uncommon', level: 6, classes: W, visual: 'pickaxe_of_mild_industry',
    description: 'Works hard. Hardly works.', weapon: { min: 17, max: 24 }, attributes: { str: 2 },
  },
  {
    id: 'fuse_snipper', name: 'Fuse Snipper', slot: 'mainHand', rarity: 'uncommon', level: 6, classes: R, visual: 'fuse_snipper',
    description: 'Cuts fuses. Usually in time.', weapon: { min: 11, max: 15 }, stats: { critChance: 0.02 }, attributes: { dex: 1 },
  },
  {
    id: 'sling_of_questionable_aim', name: 'Sling of Questionable Aim', slot: 'mainHand', rarity: 'uncommon', level: 6, classes: G, visual: 'sling_of_questionable_aim',
    description: 'It hits something every time. Not always the something you meant.', weapon: { min: 15, max: 21 }, attributes: { dex: 1 },
  },
  {
    id: 'unlit_dynamite_wand', name: 'Unlit Dynamite (as a Wand)', slot: 'mainHand', rarity: 'uncommon', level: 6, classes: Z, visual: 'unlit_dynamite_wand',
    description: 'Please do not light the wand.', weapon: { min: 17, max: 23 }, attributes: { int: 1 },
  },
  // Level 5: one weapon per class between the level-3 and level-6 ones, so a hero who falls behind on
  // gear isn't left holding a level-3 weapon at the boss (darkwood-spec §11).
  {
    id: 'shovel_of_reasonable_force', name: 'Shovel of Reasonable Force', slot: 'mainHand', rarity: 'uncommon', level: 5, classes: W, visual: 'shovel_of_reasonable_force',
    description: 'Digs holes. Also fills them, with goblins.', weapon: { min: 16, max: 22 }, attributes: { str: 1 },
  },
  {
    id: 'lockpick_mostly_a_knife', name: 'Lockpick (Mostly a Knife)', slot: 'mainHand', rarity: 'uncommon', level: 5, classes: R, visual: 'lockpick_mostly_a_knife',
    description: 'Opens locks. And goblins. Mostly goblins.', weapon: { min: 10, max: 14 }, stats: { critChance: 0.02 },
  },
  {
    id: 'candle_on_a_stick', name: 'Candle on a Stick', slot: 'mainHand', rarity: 'uncommon', level: 5, classes: Z, visual: 'candle_on_a_stick',
    description: 'Technically a light source. Technically a staff.', weapon: { min: 15, max: 21 }, attributes: { int: 1 },
  },
  {
    id: 'rat_gut_shortbow', name: 'Rat-Gut Shortbow', slot: 'mainHand', rarity: 'uncommon', level: 5, classes: G, visual: 'rat_gut_shortbow',
    description: 'The string is a rat. Was a rat. Do not ask the rat.', weapon: { min: 14, max: 20 }, attributes: { dex: 1 },
  },
  // Rares, levels 7–9
  {
    id: 'backup_backup_dagger', name: 'Backup Backup Dagger', slot: 'offHand', rarity: 'rare', level: 7, classes: R, visual: 'backup_backup_dagger',
    description: 'For when the backup dagger needs a backup.', stats: { damage: 2, critChance: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'quiver_of_mostly_dynamite', name: 'Quiver of Mostly Dynamite', slot: 'offHand', rarity: 'rare', level: 7, classes: G, visual: 'quiver_of_mostly_dynamite',
    description: 'Some of them are arrows.', stats: { damage: 2, attackSpeed: 0.05 }, attributes: { dex: 2 },
  },
  {
    id: 'foremans_clipboard', name: "Foreman's Clipboard", slot: 'offHand', rarity: 'rare', level: 7, classes: Z, visual: 'foremans_clipboard',
    description: 'Every spell needs a form. This one has all the forms.', stats: { hp: 22, critChance: 0.04 }, attributes: { int: 3, vit: 1 },
  },
  {
    id: 'night_shift_signet', name: 'Night Shift Signet', slot: 'ring', rarity: 'rare', level: 7,
    description: 'Awarded for showing up. At night.', stats: { critChance: 0.04, attackSpeed: 0.04 }, attributes: { str: 1, dex: 1, int: 1 },
  },
  {
    id: 'union_approved_pickaxe', name: 'Union-Approved Pickaxe', slot: 'mainHand', rarity: 'rare', level: 8, classes: W, visual: 'union_approved_pickaxe',
    description: 'Certified for up to eight hours of swinging, with breaks.', weapon: { min: 21, max: 29 }, stats: { critChance: 0.02 }, attributes: { str: 2, vit: 1 },
  },
  {
    id: 'rat_monarchs_toothpick', name: "Rat Monarch's Toothpick", slot: 'mainHand', rarity: 'rare', level: 8, classes: R, visual: 'rat_monarchs_toothpick',
    description: 'Royal hygiene, sharpened.', weapon: { min: 14, max: 19 }, stats: { critDamage: 0.15 }, attributes: { dex: 2 },
  },
  {
    id: 'divining_rod', name: 'Divining Rod (Points at Gold)', slot: 'mainHand', rarity: 'rare', level: 8, classes: Z, visual: 'divining_rod',
    description: 'Mostly points at your purse.', weapon: { min: 21, max: 28 }, stats: { critChance: 0.02 }, attributes: { int: 2, luk: 1 },
  },
  {
    id: 'dynamite_tipped_longbow', name: 'Dynamite-Tipped Longbow', slot: 'mainHand', rarity: 'rare', level: 8, classes: G, visual: 'dynamite_tipped_longbow',
    description: 'Ranged combat, with extra range.', weapon: { min: 19, max: 26 }, stats: { damage: 1 }, attributes: { dex: 2 },
  },
  {
    id: 'mine_cart_lid', name: 'Mine Cart Lid', slot: 'offHand', rarity: 'rare', level: 8, classes: W, visual: 'mine_cart_lid',
    description: 'The cart is still looking for it.', stats: { armor: 9, block: 0.15, hp: 14 },
  },
  {
    id: 'hi_vis_vest', name: 'Hi-Vis Vest of Safety', slot: 'chest', rarity: 'rare', level: 8, visual: 'hi_vis_vest',
    description: 'Every enemy can see you now. That was the idea?', stats: { armor: 11, hp: 23, dodge: 0.02 }, attributes: { vit: 2 },
  },
  {
    id: 'lamp_helmet_of_foresight', name: 'Lamp Helmet of Foresight', slot: 'head', rarity: 'rare', level: 9, visual: 'lamp_helmet_of_foresight',
    description: 'Sees about four feet into the future.', stats: { armor: 8, hp: 17, dodge: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'blast_proof_mittens', name: 'Blast-Proof Mittens', slot: 'hands', rarity: 'rare', level: 9,
    description: 'Tested extensively by an intern.', stats: { armor: 6, hp: 16 }, attributes: { vit: 2, int: 1 },
  },
  {
    id: 'steel_toe_boots', name: 'Steel-Toe Boots', slot: 'feet', rarity: 'rare', level: 9, visual: 'steel_toe_boots',
    description: 'Drop a rock on them. Go on.', stats: { armor: 7, hp: 15 }, attributes: { vit: 1, str: 1 },
  },
  // Grubbert's own
  {
    id: 'grubberts_lunchbox', name: "Grubbert's Lunchbox", slot: 'offHand', rarity: 'rare', level: 8, tag: 'boss', visual: 'grubberts_lunchbox',
    description: 'Labelled "THE KING\'S. DO NOT EAT." Somebody did.', stats: { hp: 35 }, attributes: { vit: 3, luk: 1 },
  },
  {
    id: 'grubberts_golden_tooth', name: "Grubbert's Golden Tooth", slot: 'amulet', rarity: 'epic', level: 8, tag: 'boss',
    description: 'Apparently, dental insurance was part of the benefits package.', stats: { critChance: 0.02 }, attributes: { luk: 2, vit: 2 },
    passive: { name: 'Dental Plan', text: '+6% max HP.', percents: { hpPct: 0.06 } },
  },
  {
    id: 'grubberts_ermine_cloak', name: "Grubbert's Ermine Cloak", slot: 'chest', rarity: 'epic', level: 9, tag: 'boss', visual: 'grubberts_ermine_cloak',
    description: 'Real ermine. Probably. Smells like rat.', stats: { armor: 10, hp: 26 }, attributes: { vit: 1, luk: 1 },
    passive: { name: 'Royal Allowance', text: '+10% gold.', percents: { goldPct: 0.1 } },
  },

  // ─── The Darkwood Forest (docs/darkwood-spec.md §6), levels 11–19 ─────────
  // Commons
  {
    id: 'bandits_bandana', name: "Bandit's Bandana", slot: 'head', rarity: 'common', level: 11, visual: 'bandits_bandana',
    description: 'Hides your face. Not your accent.', stats: { armor: 7, hp: 11, dodge: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'moth_eaten_wolf_pelt', name: 'Moth-Eaten Wolf Pelt', slot: 'chest', rarity: 'common', level: 11, visual: 'moth_eaten_wolf_pelt',
    description: 'The moths got there first. Then the wolf. Then you.', stats: { armor: 14, hp: 28 },
  },
  {
    id: 'muddy_hunting_boots', name: 'Muddy Hunting Boots', slot: 'feet', rarity: 'common', level: 11, visual: 'muddy_hunting_boots',
    description: 'Half of the forest floor comes with them.', stats: { armor: 11, dodge: 0.03 },
  },
  {
    id: 'foragers_hatchet', name: "Forager's Hatchet", slot: 'mainHand', rarity: 'common', level: 12, classes: W, visual: 'foragers_hatchet',
    description: 'For kindling. And disagreements.', weapon: { min: 24, max: 33 },
  },
  // Uncommons
  {
    id: 'boar_tusk_buckler', name: 'Boar-Tusk Buckler', slot: 'offHand', rarity: 'uncommon', level: 13, classes: W, visual: 'boar_tusk_buckler',
    description: 'The boar wants it back.', stats: { armor: 12, block: 0.16, hp: 16 },
  },
  {
    id: 'cutpurses_gloves', name: "Cutpurse's Gloves", slot: 'hands', rarity: 'uncommon', level: 12,
    description: "Several of the fingers are someone else's.", stats: { armor: 10, critChance: 0.05 }, attributes: { dex: 3 },
  },
  {
    id: 'spare_dagger_not_yours', name: 'Spare Dagger (Not Yours)', slot: 'offHand', rarity: 'uncommon', level: 12, classes: R, visual: 'spare_dagger_not_yours',
    description: "Found in your boot. You don't own that boot.", stats: { damage: 2, critChance: 0.02, attackSpeed: 0.03 },
  },
  {
    id: 'ring_of_questionable_ownership', name: 'Ring of Questionable Ownership', slot: 'ring', rarity: 'uncommon', level: 13,
    description: 'It was like this when I found it.', stats: { hp: 15, critChance: 0.04 }, attributes: { luk: 3 },
    passive: { name: 'Finders Keepers', text: '+5% gold.', percents: { goldPct: 0.05 } },
  },
  {
    id: 'leather_brigandine', name: 'Leather Brigandine', slot: 'chest', rarity: 'uncommon', level: 14, visual: 'leather_brigandine',
    description: "Rivets, leather, and somebody's initials.", stats: { armor: 16, hp: 35 }, attributes: { vit: 2 },
  },
  {
    id: 'mushroom_cap_hood', name: 'Mushroom Cap Hood', slot: 'head', rarity: 'uncommon', level: 14, visual: 'mushroom_cap_hood',
    description: 'Smells earthy. Hums at night.', stats: { armor: 10, hp: 26 }, attributes: { int: 3 },
  },
  {
    id: 'woodcutters_axe', name: "Woodcutter's Axe", slot: 'mainHand', rarity: 'uncommon', level: 14, classes: W, visual: 'woodcutters_axe',
    description: 'Cuts trees. Mostly trees.', weapon: { min: 29, max: 40 }, attributes: { str: 2 },
  },
  {
    id: 'bandits_shiv', name: "Bandit's Shiv", slot: 'mainHand', rarity: 'uncommon', level: 13, classes: R, visual: 'bandits_shiv',
    description: 'Sharpened on a tax receipt.', weapon: { min: 18, max: 24 }, stats: { critChance: 0.03 }, attributes: { dex: 1 },
  },
  {
    id: 'staff_of_overgrowth', name: 'Staff of Overgrowth', slot: 'mainHand', rarity: 'uncommon', level: 14, classes: Z, visual: 'staff_of_overgrowth',
    description: 'It keeps growing leaves. Nobody asked.', weapon: { min: 28, max: 38 }, attributes: { int: 2 },
  },
  {
    id: 'crossbow_of_making_a_point', name: 'Crossbow of Making a Point', slot: 'mainHand', rarity: 'uncommon', level: 14, classes: G, visual: 'crossbow_of_making_a_point',
    description: 'It makes it very quickly.', weapon: { min: 26, max: 35 }, attributes: { dex: 2 },
  },
  // Rares
  {
    id: 'alphas_fang_necklace', name: "Alpha's Fang Necklace", slot: 'amulet', rarity: 'rare', level: 15,
    description: 'Still slightly growly.', stats: { critChance: 0.06 }, attributes: { str: 1, dex: 1 },
    passive: { name: 'Top Dog', text: '+6% damage.', percents: { damagePct: 0.06 } },
  },
  {
    id: 'old_tusks_tusk', name: "Old Tusk's Tusk", slot: 'mainHand', rarity: 'rare', level: 15, classes: W, visual: 'old_tusks_tusk',
    description: 'The other half. He wants this one too.', weapon: { min: 33, max: 45 }, stats: { critChance: 0.02 }, attributes: { str: 3 },
    passive: { name: 'Grudge Match', text: 'Heavy Swing hits 30% harder.', ability: { ability: 'heavy_swing', damageMultiplier: 0.66 } },
  },
  {
    id: 'razorback_greaves', name: 'Razorback Greaves', slot: 'feet', rarity: 'rare', level: 16, visual: 'razorback_greaves',
    description: 'Bristly on the inside, sadly.', stats: { armor: 12, hp: 25 }, attributes: { vit: 2 },
  },
  {
    id: 'staff_of_eminent_domain', name: 'Staff of Eminent Domain', slot: 'mainHand', rarity: 'rare', level: 16, classes: Z, visual: 'staff_of_eminent_domain',
    description: 'Everything it points at now belongs to the Crown.', weapon: { min: 33, max: 44 }, attributes: { int: 3 },
    passive: { name: 'Compulsory Purchase', text: 'Fireball hits 30% harder.', ability: { ability: 'fireball', damageMultiplier: 0.63 } },
  },
  {
    id: 'poachers_longbow', name: "Poacher's Longbow", slot: 'mainHand', rarity: 'rare', level: 16, classes: G, visual: 'poachers_longbow',
    description: 'Licensed. Probably.', weapon: { min: 31, max: 41 }, attributes: { dex: 3 },
    passive: { name: 'Clean Shot', text: 'Piercing Shot hits 30% harder.', ability: { ability: 'piercing_shot', damageMultiplier: 0.6 } },
  },
  {
    id: 'dagger_of_plausible_deniability', name: 'Dagger of Plausible Deniability', slot: 'mainHand', rarity: 'rare', level: 16, classes: R, visual: 'dagger_of_plausible_deniability',
    description: 'Whose dagger?', weapon: { min: 22, max: 29 }, stats: { critDamage: 0.15 }, attributes: { dex: 3 },
    passive: { name: "Wasn't Me", text: 'Dirty Trick hits 40% harder.', ability: { ability: 'dirty_trick', damageMultiplier: 0.2 } },
  },
  {
    id: 'druids_moss_robe', name: "Druid's Moss Robe", slot: 'chest', rarity: 'rare', level: 17, visual: 'druids_moss_robe',
    description: "Waterproof, if you're a frog.", stats: { armor: 21, hp: 52 }, attributes: { int: 4, vit: 1 },
  },
  {
    id: 'tome_of_forest_law', name: 'Tome of Forest Law', slot: 'offHand', rarity: 'rare', level: 17, classes: Z, visual: 'tome_of_forest_law',
    description: 'Every page just says "no".', stats: { hp: 50, critChance: 0.06 }, attributes: { int: 5 },
    passive: { name: 'By the Book', text: 'Frost Nova freezes 0.5s longer.', ability: { ability: 'frost_nova', stunMs: 500 } },
  },
  {
    id: 'quiver_of_borrowed_arrows', name: 'Quiver of Borrowed Arrows', slot: 'offHand', rarity: 'rare', level: 17, classes: G, visual: 'quiver_of_borrowed_arrows',
    description: 'Each arrow is signed by someone else.', stats: { damage: 4, attackSpeed: 0.09 }, attributes: { dex: 4 },
  },
  {
    id: 'gauntlets_of_firm_repossession', name: 'Gauntlets of Firm Repossession', slot: 'hands', rarity: 'rare', level: 18,
    description: 'They come for what is owed.', stats: { armor: 12, hp: 26 }, attributes: { str: 3, vit: 1 },
  },
  {
    id: 'helm_of_the_unpaid_hedge_knight', name: 'Helm of the Unpaid Hedge Knight', slot: 'head', rarity: 'rare', level: 19, visual: 'helm_of_the_unpaid_hedge_knight',
    description: "He'll be back for it once he's paid.", stats: { armor: 14, hp: 34 }, attributes: { vit: 3 },
  },
  // The Tax Collector's own
  {
    id: 'ink_stained_gloves', name: 'Ink-Stained Gloves', slot: 'hands', rarity: 'rare', level: 17, tag: 'boss',
    description: 'Every finger has signed something regrettable.', stats: { armor: 14, critChance: 0.04 }, attributes: { int: 3, luk: 3 },
    passive: { name: 'Paper Cuts', text: '+8% gold.', percents: { goldPct: 0.08 } },
  },
  {
    id: 'pendant_of_compound_interest', name: 'Pendant of Compound Interest', slot: 'amulet', rarity: 'epic', level: 18, tag: 'boss',
    description: 'It grows slowly. Then all at once.', stats: { hp: 32, critChance: 0.04 }, attributes: { luk: 4, vit: 3 },
    passive: { name: 'It Adds Up', text: '+10% XP.', percents: { xpPct: 0.1 } },
  },
  {
    id: 'collectors_feathered_hat', name: "The Collector's Feathered Hat", slot: 'head', rarity: 'epic', level: 18, tag: 'boss', visual: 'collectors_feathered_hat',
    description: 'The feather is from a very expensive bird.', stats: { armor: 14, hp: 29 }, attributes: { int: 3, luk: 2 },
    passive: { name: 'Paperwork, Faster', text: 'Abilities recharge 8% faster.', percents: { cooldownPct: 0.08 } },
  },
  {
    id: 'coat_of_many_pockets', name: 'Coat of Many Pockets', slot: 'chest', rarity: 'epic', level: 19, tag: 'boss', visual: 'coat_of_many_pockets',
    description: "Most of the pockets are full of other people's money.", stats: { armor: 21, hp: 43 }, attributes: { vit: 3, luk: 2 },
    passive: { name: 'Deep Pockets', text: 'Start every fight with a barrier of 10% of your max HP.', fight: { startBarrier: 0.1 } },
  },
  {
    id: 'ring_of_absolute_exemption', name: 'The Ring of Absolute Exemption', slot: 'ring', rarity: 'legendary', level: 19, tag: 'boss',
    description: 'Whoever wears it pays nothing. Ever.', flavor: 'Not even attention.',
    stats: { hp: 27, critChance: 0.04 }, attributes: { str: 2, dex: 2, int: 2, luk: 4 },
    passive: { name: 'Exempt', text: "The first harmful effect in each fight doesn't apply.", fight: { statusWard: 1 } },
  },
  // ─── The Forgotten Crypt (docs/crypt-spec.md §6), levels 21–29 ───────────
  // Commons
  {
    id: 'gravediggers_spade', name: "Gravedigger's Spade", slot: 'mainHand', rarity: 'common', level: 21, classes: W, visual: 'gravediggers_spade',
    description: 'Digs graves. Fills them. Full service.', weapon: { min: 36, max: 50 },
  },
  {
    id: 'rusty_scalpel', name: 'Rusty Scalpel', slot: 'mainHand', rarity: 'common', level: 21, classes: R, visual: 'rusty_scalpel',
    description: 'Used for the agency\'s medicals. "Still breathing? Disqualified."', weapon: { min: 24, max: 32 }, stats: { critChance: 0.02 },
  },
  {
    id: 'candelabra_of_mourning', name: 'Candelabra of Mourning', slot: 'mainHand', rarity: 'common', level: 22, classes: Z, visual: 'candelabra_of_mourning',
    description: 'Three candles. Two of them haunted.', weapon: { min: 36, max: 49 }, attributes: { int: 2 },
  },
  {
    id: 'funeral_bow', name: 'Funeral Bow (Ribbon Included)', slot: 'mainHand', rarity: 'common', level: 22, classes: G, visual: 'funeral_bow',
    description: 'The black ribbon is tasteful. The arrows are not.', weapon: { min: 34, max: 46 }, attributes: { dex: 2 },
  },
  {
    id: 'shroud_hood', name: 'Shroud Hood', slot: 'head', rarity: 'common', level: 21, visual: 'shroud_hood',
    description: "Slightly see-through. That's the point.", stats: { armor: 8, hp: 44, dodge: 0.03 },
  },
  {
    id: 'pensioners_slippers', name: "Pensioner's Slippers", slot: 'feet', rarity: 'common', level: 21, visual: 'pensioners_slippers',
    description: 'Six hundred years of shuffling.', stats: { armor: 13, hp: 26 }, attributes: { vit: 2 },
  },
  // Uncommons
  {
    id: 'bone_club_of_seniority', name: 'Bone Club of Seniority', slot: 'mainHand', rarity: 'uncommon', level: 23, classes: W, visual: 'bone_club_of_seniority',
    description: 'Made from someone more senior.', weapon: { min: 42, max: 58 }, attributes: { str: 2 },
  },
  {
    id: 'coffin_nail_dagger', name: 'Coffin-Nail Dagger', slot: 'mainHand', rarity: 'uncommon', level: 23, classes: R, visual: 'coffin_nail_dagger',
    description: 'Hammered straight. Mostly.', weapon: { min: 28, max: 37 }, stats: { critChance: 0.03 }, attributes: { dex: 1 },
  },
  {
    id: 'staff_of_final_notice', name: 'Staff of Final Notice', slot: 'mainHand', rarity: 'uncommon', level: 24, classes: Z, visual: 'staff_of_final_notice',
    description: "It's printed in red. That's never good.", weapon: { min: 42, max: 57 }, attributes: { int: 2 },
  },
  {
    id: 'ribcage_longbow', name: 'Ribcage Longbow', slot: 'mainHand', rarity: 'uncommon', level: 24, classes: G, visual: 'ribcage_longbow',
    description: "The string is a tendon. Don't ask whose.", weapon: { min: 39, max: 53 }, attributes: { dex: 2 },
  },
  {
    id: 'coffin_lid', name: 'Coffin Lid', slot: 'offHand', rarity: 'uncommon', level: 24, classes: W, visual: 'coffin_lid',
    description: 'Comes with a nameplate. Not yours.', stats: { armor: 23, block: 0.23, hp: 29 },
  },
  {
    id: 'zombie_hide_jerkin', name: 'Zombie-Hide Jerkin', slot: 'chest', rarity: 'uncommon', level: 23, visual: 'zombie_hide_jerkin',
    description: 'It holds together. It mostly smells.', stats: { armor: 30, hp: 64 },
  },
  {
    id: 'mourners_gloves', name: "Mourner's Gloves", slot: 'hands', rarity: 'uncommon', level: 22,
    description: 'Black lace, firm grip.', stats: { armor: 10, critChance: 0.07, hp: 24 }, attributes: { dex: 3 },
  },
  {
    id: 'ring_of_eternal_rest', name: 'Ring of Eternal Rest', slot: 'ring', rarity: 'uncommon', level: 24,
    description: 'Naps included.', stats: { hp: 43, armor: 5 }, attributes: { vit: 4 },
  },
  {
    id: 'epitaph_amulet', name: 'Epitaph Amulet', slot: 'amulet', rarity: 'uncommon', level: 23,
    description: 'Here lies: you. Eventually.', stats: { critChance: 0.1, hp: 54 }, attributes: { int: 4 },
  },
  {
    id: 'grave_dirt_boots', name: 'Grave-Dirt Boots', slot: 'feet', rarity: 'uncommon', level: 24, visual: 'grave_dirt_boots',
    description: 'Pre-buried, for convenience.', stats: { armor: 13, hp: 65 },
  },
  // Rares
  {
    id: 'shovel_of_the_night_shift', name: 'Shovel of the Night Shift', slot: 'mainHand', rarity: 'rare', level: 26, classes: W, visual: 'shovel_of_the_night_shift',
    description: 'Clocked in 1347. Never clocked out.', weapon: { min: 50, max: 69 }, attributes: { str: 3 },
    passive: { name: 'Overtime', text: 'A Heavy Swing that finishes an enemy (or breaks a pile) restores 5% of your max HP.', ability: { ability: 'heavy_swing', killHeal: 0.05 } },
  },
  {
    id: 'recruiters_letter_opener', name: "Recruiter's Letter Opener", slot: 'mainHand', rarity: 'rare', level: 26, classes: R, visual: 'recruiters_letter_opener',
    description: 'Opens letters. And people.', weapon: { min: 33, max: 44 }, stats: { critDamage: 0.15 }, attributes: { dex: 3 },
    passive: { name: 'Terms and Conditions', text: 'Twin Strike deals 40% more to targets below 35% HP.', ability: { ability: 'twin_strike', bonusVs: { multiplier: 1.4, belowHp: 0.35 } } },
  },
  {
    id: 'wand_of_necromantic_paperwork', name: 'Wand of Necromantic Paperwork', slot: 'mainHand', rarity: 'rare', level: 26, classes: Z, visual: 'wand_of_necromantic_paperwork',
    description: 'Every spell is filed in triplicate.', weapon: { min: 48, max: 65 }, attributes: { int: 3 },
    passive: { name: 'Carbon Copy', text: 'Arc Spark hits one more target.', ability: { ability: 'arc_spark', pierce: 1 } },
  },
  {
    id: 'long_service_bow', name: 'Long-Service Bow', slot: 'mainHand', rarity: 'rare', level: 27, classes: G, visual: 'long_service_bow',
    description: 'Awarded for six centuries of missing on purpose.', weapon: { min: 46, max: 63 }, attributes: { dex: 3 },
    passive: { name: 'Opening Shot', text: 'Piercing Shot deals 50% more to enemies at full health.', ability: { ability: 'piercing_shot', bonusVs: { multiplier: 1.5, fullHp: true } } },
  },
  {
    id: 'undertakers_frock_coat', name: "Undertaker's Frock Coat", slot: 'chest', rarity: 'rare', level: 26, visual: 'undertakers_frock_coat',
    description: 'Fits everyone, eventually.', stats: { armor: 28, hp: 69 }, attributes: { vit: 2 },
    passive: { name: 'Measured for It', text: 'Regenerate 1% of your max HP every 2s.', fight: { regen: { percent: 0.01, everyMs: 2000 } } },
  },
  {
    id: 'veil_of_the_wailing_tenant', name: 'Veil of the Wailing Tenant', slot: 'head', rarity: 'rare', level: 27, visual: 'veil_of_the_wailing_tenant',
    description: 'Keeps out the wailing. Mostly yours.', stats: { armor: 15, hp: 70 }, attributes: { int: 3 },
    passive: { name: 'Muffled', text: 'Curses on you last half as long.', fight: { curseDuration: 0.5 } },
  },
  {
    id: 'ravenous_fang_ring', name: 'Ravenous Fang Ring', slot: 'ring', rarity: 'rare', level: 27,
    description: 'It bit the last owner. Affectionately.', stats: { hp: 42, critChance: 0.06 }, attributes: { str: 4 },
    passive: { name: 'Still Hungry', text: 'Heal for 4% of the damage you deal.', fight: { lifesteal: 0.04 } },
  },
  {
    id: 'pouch_of_grave_salt', name: 'Pouch of Grave Salt', slot: 'amulet', rarity: 'rare', level: 25,
    description: 'Sprinkle liberally. Apologise later.', stats: { critChance: 0.1, hp: 58 }, attributes: { luk: 2 },
    passive: { name: 'Hallowed', text: 'Your hits make enemies heal 50% less for 3s, and an enemy that falls Hallowed stays down.', fight: { hallowed: { percent: 0.5, durationMs: 3000 } } },
  },
  {
    id: 'morts_muddy_gauntlets', name: "Mort's Muddy Gauntlets", slot: 'hands', rarity: 'rare', level: 25,
    description: 'Six hundred years of digging, and not one blister.', stats: { armor: 14, hp: 67 }, attributes: { str: 3 },
  },
  // Sir Restin's own
  {
    id: 'pensioners_pocket_watch', name: "The Pensioner's Pocket Watch", slot: 'amulet', rarity: 'rare', level: 27, tag: 'boss',
    description: "It stopped in 1347. It's still right twice a day.", stats: { hp: 66, critChance: 0.1 }, attributes: { luk: 2 },
    passive: { name: 'Borrowed Time', text: 'Abilities recharge 6% faster.', percents: { cooldownPct: 0.06 } },
  },
  {
    id: 'spurs_of_the_final_joust', name: 'Spurs of the Final Joust', slot: 'feet', rarity: 'rare', level: 28, tag: 'boss', visual: 'spurs_of_the_final_joust',
    description: 'They still jingle. Ominously.', stats: { armor: 13, hp: 70 }, attributes: { dex: 2 },
    passive: { name: 'Last Charge', text: 'Your first damaging ability in each fight hits 25% harder.', fight: { firstAbilityDamage: 1.25 } },
  },
  {
    id: 'sir_restins_visor', name: "Sir Restin's Visor", slot: 'head', rarity: 'epic', level: 28, tag: 'boss', visual: 'sir_restins_visor',
    description: 'It squeaks. He never oiled it. He never had to.', stats: { armor: 19, hp: 72 }, attributes: { vit: 2 },
    passive: { name: 'Rattled, Not Shaken', text: 'Stuns on you last 30% shorter.', fight: { stunResist: 0.3 } },
  },
  {
    id: 'breastplate_of_past_glory', name: 'Breastplate of Past Glory', slot: 'chest', rarity: 'epic', level: 29, tag: 'boss', visual: 'breastplate_of_past_glory',
    description: 'Polished for six centuries. Dented in one afternoon.', stats: { armor: 36, hp: 73 }, attributes: { str: 3, vit: 3 },
    passive: { name: 'Glory Days', text: '+15% damage while below 50% HP.', fight: { lowHpDamage: { belowHp: 0.5, multiplier: 1.15 } } },
  },
  {
    id: 'the_clerical_error', name: 'The Clerical Error', slot: 'ring', rarity: 'legendary', level: 29, tag: 'boss',
    description: 'According to the records, you died in 1347. Nobody has processed it.', flavor: 'Please do not bring it to their attention.',
    stats: { hp: 56, critChance: 0.07 }, attributes: { str: 2, dex: 2, int: 2, vit: 3 },
    passive: { name: 'Not Processed', text: 'Once per dungeon run, fatal damage downs you instead: you get back up 2s later at 25% HP.', fight: { cheatDeath: { hpPercent: 0.25, delayMs: 2000 } } },
  },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  ITEM_LIST.map((d) => [d.id, { ...d, icon: d.icon ?? d.id, sellValue: d.sellValue ?? worth(d.rarity, d.level) }]),
);

export function getItem(id: string): ItemDef {
  const def = ITEMS[id];
  if (!def) throw new Error(`Unknown item ${id}`);
  return def;
}

/** Each class's starting kit, equipped on a fresh hero. */
export const STARTER_KITS: Record<HeroClass, Partial<Record<EquipSlot, string>>> = {
  warrior: { head: 'saucepan_helmet', chest: 'starter_tunic', feet: 'starter_boots', mainHand: 'rusty_work_sword', offHand: 'chicken_shield' },
  rogue: { head: 'rogue_bandana', chest: 'scoundrel_leathers', feet: 'soft_boots', mainHand: 'kitchen_knife', offHand: 'kitchen_knife_small' },
  wizard: { head: 'wizard_hat', chest: 'apprentice_robe', feet: 'robe_hem', mainHand: 'crooked_staff' },
  ranger: { head: 'ranger_hood', chest: 'woodland_jerkin', feet: 'trail_breeches', mainHand: 'bent_bow' },
};

export type EquipProblem = 'unknown_item' | 'wrong_slot' | 'level' | 'class';

/** Why a hero can't wear an item in a slot, or null if they can. Used by the server and the UI alike. */
export function equipProblem(itemId: string, slot: EquipSlot, hero: { level: number; cls: HeroClass }): EquipProblem | null {
  const def = ITEMS[itemId];
  if (!def) return 'unknown_item';
  if (def.slot !== slot) return 'wrong_slot';
  if (def.classes && !def.classes.includes(hero.cls)) return 'class';
  if (hero.level < def.level) return 'level';
  return null;
}

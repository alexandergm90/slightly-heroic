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
}

export interface ItemPassive {
  name: string;
  /** One short line for the item panel. */
  text: string;
  percents?: PassivePercents;
  ability?: AbilityTweak;
}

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
  /** Cosmetic item id in the client's equipment layers (apps/mobile/src/combat/equipment.ts). */
  visual?: string;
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

const ITEM_LIST: Def[] = [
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
    description: 'The dent is load-bearing.', stats: { armor: 4 }, attributes: { vit: 1 },
  },
  {
    id: 'bucket_of_courage', name: 'Bucket of Courage', slot: 'head', rarity: 'uncommon', level: 3, visual: 'bucket_helmet',
    description: 'Limited visibility, unlimited confidence.', stats: { armor: 5, hp: 10 }, attributes: { str: 1 },
  },
  {
    id: 'suspiciously_green_hood', name: 'Suspiciously Green Hood', slot: 'head', rarity: 'uncommon', level: 4, visual: 'green_hood',
    description: 'A goblin is looking for this.', stats: { armor: 3, dodge: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'goblin_supervisor_helmet', name: "Goblin Supervisor's Helmet", slot: 'head', rarity: 'rare', level: 6, visual: 'goblin_supervisor_helmet',
    description: 'Wearing it makes you want to schedule meetings.', flavor: '"Per my last war cry..."',
    stats: { armor: 7, hp: 15 }, attributes: { str: 1, vit: 2 },
  },
  {
    id: 'grubbert_crown', name: "Grubbert's Royal Crown", slot: 'head', rarity: 'legendary', level: 9, visual: 'grubbert_crown', tag: 'boss',
    description: 'Too big for anyone. Worn anyway.', flavor: 'Heavy is the head. Mostly because of the crown.',
    stats: { armor: 8, hp: 25, critChance: 0.03 }, attributes: { str: 2, dex: 2, int: 2, luk: 3 },
    passive: { name: 'Royal Entitlement', text: '+15% gold and +5% damage.', percents: { goldPct: 0.15, damagePct: 0.05 } },
  },
  {
    id: 'patched_leather_jerkin', name: 'Patched Leather Jerkin', slot: 'chest', rarity: 'uncommon', level: 3, visual: 'patched_leather_jerkin',
    description: 'More patch than jerkin.', stats: { armor: 7, hp: 15 }, attributes: { vit: 1 },
  },
  {
    id: 'tin_can_cuirass', name: 'Tin Can Cuirass', slot: 'chest', rarity: 'rare', level: 6, visual: 'tin_can_cuirass',
    description: 'Hammered from 48 bean tins. You can still read the labels.', stats: { armor: 12, hp: 25 }, attributes: { str: 1, vit: 2 },
  },
  {
    id: 'questionable_leather_boots', name: 'Questionable Leather Boots', slot: 'feet', rarity: 'uncommon', level: 3, visual: 'patched_leather_trousers',
    description: 'Do not ask what the leather was.', stats: { armor: 4, dodge: 0.01 }, attributes: { dex: 1 },
  },
  {
    id: 'tin_greaves', name: 'Tin Greaves', slot: 'feet', rarity: 'rare', level: 7, visual: 'tin_greaves',
    description: 'You clank. Enemies hear you coming and feel sorry for you.', stats: { armor: 8, hp: 15 }, attributes: { vit: 2 },
  },
  {
    id: 'suspiciously_clean_gloves', name: 'Suspiciously Clean Gloves', slot: 'hands', rarity: 'common', level: 2,
    description: 'Nobody has ever done anything in these.', stats: { armor: 2, critChance: 0.01 },
  },
  {
    id: 'oven_mitts_of_warding', name: 'Oven Mitts of Warding', slot: 'hands', rarity: 'uncommon', level: 4,
    description: 'Protect against fire, hot pans and handshakes.', stats: { armor: 4, hp: 10 }, attributes: { vit: 1 },
  },
  {
    id: 'gloves_of_firm_handshakes', name: 'Gloves of Firm Handshakes', slot: 'hands', rarity: 'rare', level: 7,
    description: 'Every deal you make is slightly better.', stats: { armor: 5, damage: 2, attackSpeed: 0.04 }, attributes: { str: 1, dex: 1 },
  },

  // ─── Jewellery ───────────────────────────────────────────────────────────
  {
    id: 'copper_ring_probably', name: 'Copper Ring (Probably)', slot: 'ring', rarity: 'common', level: 1,
    description: 'Turns your finger green. Lucky?', attributes: { luk: 1 },
  },
  {
    id: 'band_of_mild_competence', name: 'Band of Mild Competence', slot: 'ring', rarity: 'uncommon', level: 4,
    description: 'You feel adequate.', stats: { damage: 1 }, attributes: { str: 1, dex: 1, int: 1 },
  },
  {
    id: 'ring_of_poor_decisions', name: 'Ring of Poor Decisions', slot: 'ring', rarity: 'rare', level: 5,
    description: 'Big swings. Bigger regrets.', flavor: 'Seemed like a good idea at the time.',
    stats: { critChance: 0.06, critDamage: 0.2, dodge: -0.03 }, attributes: { luk: 3 },
  },
  {
    id: 'signet_of_middle_management', name: 'Signet of Middle Management', slot: 'ring', rarity: 'epic', level: 5, tag: 'boss',
    description: "Grubbert's ring. Stamps everything as approved.", flavor: 'Delegation is a form of attack.',
    stats: { damage: 2, armor: 3 }, attributes: { str: 2, dex: 2, int: 2 },
    passive: { name: 'Delegation', text: 'Abilities recharge 10% faster.', percents: { cooldownPct: 0.1 } },
  },
  {
    id: 'lucky_rat_tooth', name: 'Lucky Rat Tooth', slot: 'amulet', rarity: 'common', level: 2,
    description: 'The rat was not lucky.', attributes: { luk: 2 },
  },
  {
    id: 'amulet_of_mild_inconvenience', name: 'Amulet of Mild Inconvenience', slot: 'amulet', rarity: 'uncommon', level: 3,
    description: "Enemies find you slightly annoying to hit.", stats: { dodge: 0.03, hp: 10 },
  },
  {
    id: 'pendant_of_unearned_confidence', name: 'Pendant of Unearned Confidence', slot: 'amulet', rarity: 'epic', level: 7,
    description: 'You have no idea what you are doing, and it is working.', stats: { hp: 20, critChance: 0.03 }, attributes: { vit: 2, luk: 2 },
    passive: { name: 'Fake It', text: '+10% max HP and +10% XP.', percents: { hpPct: 0.1, xpPct: 0.1 } },
  },

  // ─── Warrior weapons ─────────────────────────────────────────────────────
  {
    id: 'goblin_club', name: 'Confiscated Goblin Club', slot: 'mainHand', rarity: 'uncommon', level: 3, classes: W, visual: 'goblin_club',
    description: 'Has a name carved in it. The name is "Club".', weapon: { min: 13, max: 19 }, attributes: { str: 1 },
  },
  {
    id: 'a_plank', name: 'A Plank', slot: 'offHand', rarity: 'common', level: 2, classes: W, visual: 'plank_shield',
    description: 'It is a plank.', stats: { armor: 5, block: 0.11 },
  },
  {
    id: 'pot_lid_shield', name: 'Pot Lid Bulwark', slot: 'offHand', rarity: 'uncommon', level: 5, classes: W, visual: 'pot_lid_shield',
    description: 'Still has a little bit of stew on it.', stats: { armor: 7, block: 0.14, hp: 10 },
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
    description: 'In case the first one gets stuck.', stats: { damage: 2, critChance: 0.02 }, attributes: { dex: 1 },
  },
  {
    id: 'royal_letter_opener', name: 'Royal Letter Opener', slot: 'mainHand', rarity: 'epic', level: 5, classes: R, visual: 'kitchen_knife', tag: 'boss',
    description: 'Opens letters, locks and goblins.', flavor: 'Return to sender.',
    weapon: { min: 11, max: 16 }, stats: { critDamage: 0.15 }, attributes: { dex: 3, luk: 1 },
    passive: { name: 'Return to Sender', text: 'Twin Strike hits 25% harder.', ability: { ability: 'twin_strike', damageMultiplier: 0.35 } },
  },

  // ─── Wizard weapons ──────────────────────────────────────────────────────
  {
    id: 'dog_eared_spellbook', name: 'Dog-Eared Spellbook', slot: 'offHand', rarity: 'uncommon', level: 3, classes: Z,
    description: 'Several important pages are bookmarked with toast.', stats: { hp: 5 }, attributes: { int: 2 },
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
    id: 'quiver_of_mostly_arrows', name: 'Quiver of Mostly Arrows', slot: 'offHand', rarity: 'uncommon', level: 4, classes: G,
    description: 'Some of them are sticks.', stats: { damage: 1, attackSpeed: 0.04 }, attributes: { dex: 1 },
  },
  {
    id: 'hunters_bow', name: "Hunter's Bow", slot: 'mainHand', rarity: 'rare', level: 6, classes: G, visual: 'hunters_bow',
    description: 'Straight and true. Unlike its previous owner.', weapon: { min: 16, max: 22 }, stats: { critChance: 0.02 }, attributes: { dex: 2 },
  },
  {
    id: 'grubberts_poultry_whistle', name: "Grubbert's Poultry Whistle", slot: 'amulet', rarity: 'epic', level: 5, classes: G, tag: 'boss',
    description: 'One toot and every chicken in the valley takes it personally.', stats: { hp: 15 }, attributes: { dex: 2, luk: 2 },
    passive: { name: 'Chicken Lord', text: 'Fowl Play summons a chicken twice as tough.', ability: { ability: 'distracting_chicken', summonHpPct: 1 } },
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

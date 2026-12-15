import type { AbilitySpec, CombatantSpec, PassiveSpec } from '@slightly-heroic/combat';
import { ABILITIES, ABILITY_UNLOCKS, activeLoadout, HERO_CLASSES, type HeroClass } from './combatants.js';
import {
  ATTRIBUTES,
  ITEMS,
  type Attribute,
  type Attributes,
  type EquipSlot,
  type ItemDef,
  type PassivePercents,
  type StatBonuses,
} from './items.js';
import { activePassive, PASSIVES, type PassiveDef } from './passives.js';
import { ENEMY_SCALING } from './rewards.js';

/**
 * The one place hero stats are calculated. The Hero screen, the client's live battle and the
 * server's replay check all call `heroStats`, so what the sheet shows is what the fight uses.
 *
 *   final attribute = class base + level growth + equipment + temporary
 *   final stat      = class base + attribute effects + equipment + temporary, then passives (%)
 */

export const ATTRIBUTE_INFO: Record<Attribute, { label: string; short: string; text: string }> = {
  str: { label: 'Strength', short: 'STR', text: 'Increases Warrior damage and improves Defense for all classes.' },
  dex: {
    label: 'Dexterity',
    short: 'DEX',
    text: 'Increases Rogue and Ranger damage, and improves critical chance and dodge for all classes.',
  },
  int: { label: 'Intelligence', short: 'INT', text: 'Increases Wizard damage and shortens ability cooldowns for all classes.' },
  vit: { label: 'Vitality', short: 'VIT', text: 'Increases health.' },
  luk: { label: 'Luck', short: 'LUK', text: 'Improves critical hits and finds a little extra gold.' },
};

/** Per-class numbers. Kept in one table so balance changes never touch the formulas. */
export interface ClassProgression {
  /** The attribute that scales this class's damage. */
  main: Attribute;
  base: Attributes;
  /** Attributes gained per level after the first. */
  growth: Attributes;
  hp: number;
  hpPerLevel: number;
  crit: number;
  critMultiplier: number;
  dodge: number;
}

export const CLASS_PROGRESSION: Record<HeroClass, ClassProgression> = {
  warrior: {
    main: 'str',
    base: { str: 8, dex: 4, int: 2, vit: 7, luk: 3 },
    growth: { str: 2, dex: 1, int: 0, vit: 2, luk: 0 },
    hp: 105,
    hpPerLevel: 10,
    crit: 0.1,
    critMultiplier: 1.75,
    dodge: 0.05,
  },
  rogue: {
    main: 'dex',
    base: { str: 3, dex: 8, int: 2, vit: 5, luk: 5 },
    growth: { str: 0, dex: 2, int: 0, vit: 1, luk: 2 },
    hp: 105,
    hpPerLevel: 9,
    crit: 0.2,
    critMultiplier: 2,
    dodge: 0.13,
  },
  wizard: {
    main: 'int',
    base: { str: 2, dex: 4, int: 8, vit: 4, luk: 4 },
    growth: { str: 0, dex: 1, int: 2, vit: 1, luk: 1 },
    hp: 105,
    hpPerLevel: 8,
    crit: 0.08,
    critMultiplier: 1.75,
    dodge: 0.03,
  },
  ranger: {
    main: 'dex',
    base: { str: 3, dex: 8, int: 3, vit: 5, luk: 4 },
    growth: { str: 1, dex: 2, int: 0, vit: 1, luk: 1 },
    hp: 105,
    hpPerLevel: 9,
    crit: 0.12,
    critMultiplier: 1.75,
    dodge: 0.085,
  },
};

/** What one attribute point is worth. */
export const PER_POINT = {
  mainDamage: 0.02,
  strArmor: 1,
  dexCrit: 0.003,
  dexDodge: 0.002,
  intCooldown: 0.005,
  vitHp: 5,
  lukCrit: 0.002,
  lukCritDamage: 0.01,
  lukGold: 0.01,
};

export const CAPS = { crit: 0.6, dodge: 0.4, block: 0.5, damageReduction: 0.5, attackSpeed: 0.5, cooldown: 0.4 };
/**
 * Economy bonuses from gear, summed over every item, stop here (docs/darkwood-spec.md §6): they
 * never stop being useful, so old economy gear mustn't outlive its level. Luck, the class passive
 * and run blessings come on top.
 */
export const GEAR_CAPS = { goldPct: 0.5, xpPct: 0.3, cooldownPct: 0.25 } as const;

/** The gear's economy percentages after GEAR_CAPS, and what the caps cut off (for the sheet). */
export function gearPercents(items: readonly ItemDef[]): { pct: Required<PassivePercents>; over: Partial<Record<keyof typeof GEAR_CAPS, number>> } {
  const pct: Required<PassivePercents> = { damagePct: 0, hpPct: 0, goldPct: 0, xpPct: 0, cooldownPct: 0 };
  for (const item of items) {
    const p = item.passive?.percents;
    if (p) for (const k of Object.keys(pct) as (keyof PassivePercents)[]) pct[k] += p[k] ?? 0;
  }
  const over: Partial<Record<keyof typeof GEAR_CAPS, number>> = {};
  for (const k of Object.keys(GEAR_CAPS) as (keyof typeof GEAR_CAPS)[]) {
    if (pct[k] > GEAR_CAPS[k]) {
      over[k] = r3(pct[k] - GEAR_CAPS[k]);
      pct[k] = GEAR_CAPS[k];
    }
  }
  return { pct, over };
}
/** Defense → damage reduction: armor / (armor + armorK(level)). */
export const ARMOR_K = 100;
/** How much harder armour gets to stack per hero level past 20 (crypt-spec §10). */
export const ARMOR_K_PER_LEVEL = 16;
/**
 * The armour that halves damage at a level. Flat through the Mine and the Forest; past Lv 20 it
 * grows, so later gear's bigger armour numbers don't drive every class to the cap and erase the
 * Warrior's edge.
 */
export function armorK(level: number): number {
  return ARMOR_K + ARMOR_K_PER_LEVEL * Math.max(0, level - 20);
}
/** A status meant to last the whole fight. */
const FIGHT_LONG_MS = 10 * 60 * 1000;
/** Bare hands, if the main hand is empty. */
export const FISTS = { min: 2, max: 4 };

/** The final numbers the hero fights with (plus a few for the sheet). Chances are 0..1. */
export interface CombatStats {
  maxHp: number;
  damageMin: number;
  damageMax: number;
  /** Rounded damage per basic hit, for the sheet. */
  attackIntervalMs: number;
  armor: number;
  damageReduction: number;
  critChance: number;
  critMultiplier: number;
  dodgeChance: number;
  blockChance: number;
  /** Ability cooldowns are multiplied by this. */
  cooldownScale: number;
  goldBonus: number;
  xpBonus: number;
}

export interface Breakdown {
  base: Attributes;
  level: Attributes;
  equipment: Attributes;
  temporary: Attributes;
  total: Attributes;
}

export interface HeroStats {
  attributes: Breakdown;
  combat: CombatStats;
  /** The same hero without any equipment, so the sheet can show what gear adds. */
  bare: CombatStats;
  /** Ready for the combat engine (abilities with gear tweaks and cooldowns applied). */
  spec: Omit<CombatantSpec, 'id' | 'team'>;
}

export interface HeroBuild {
  cls: HeroClass;
  level: number;
  /** Item definition id per slot. */
  equipped: Partial<Record<EquipSlot, string>>;
  /** The chosen abilities (up to 3), in button order. Missing or invalid falls back to the first three unlocked. */
  abilities?: readonly string[] | null;
  /** The chosen passive (Lv 15+). Missing or invalid falls back to the first unlocked. */
  passive?: string | null;
  /** Short-lived buffs or debuffs (potions, curses...). None exist yet; the plumbing is here. */
  temporary?: { attributes?: Partial<Attributes>; stats?: StatBonuses };
  /** The run's cheat-death charge (The Clerical Error) is used up. */
  cheatDeathSpent?: boolean;
}

const zero = (): Attributes => ({ str: 0, dex: 0, int: 0, vit: 0, luk: 0 });
const addAttrs = (into: Attributes, add?: Partial<Attributes>, times = 1) => {
  if (add) for (const a of ATTRIBUTES) into[a] += (add[a] ?? 0) * times;
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function equippedItems(equipped: HeroBuild['equipped']): ItemDef[] {
  return Object.values(equipped)
    .filter((id): id is string => !!id && !!ITEMS[id])
    .map((id) => ITEMS[id]!);
}

export function attributesFor(build: HeroBuild): Breakdown {
  const prog = CLASS_PROGRESSION[build.cls];
  const base = { ...prog.base };
  const level = zero();
  addAttrs(level, prog.growth, Math.max(0, build.level - 1));
  const equipment = zero();
  for (const item of equippedItems(build.equipped)) addAttrs(equipment, item.attributes);
  const temporary = zero();
  addAttrs(temporary, build.temporary?.attributes);
  const total = zero();
  for (const a of ATTRIBUTES) total[a] = base[a] + level[a] + equipment[a] + temporary[a];
  return { base, level, equipment, temporary, total };
}

function combatFrom(build: HeroBuild, total: Attributes, items: ItemDef[]): CombatStats {
  const prog = CLASS_PROGRESSION[build.cls];
  const tmpl = HERO_CLASSES[build.cls];
  const gear: Required<StatBonuses> = { hp: 0, armor: 0, damage: 0, critChance: 0, critDamage: 0, dodge: 0, block: 0, attackSpeed: 0 };
  const { pct } = gearPercents(items);
  const add = (s?: StatBonuses) => {
    if (s) for (const k of Object.keys(gear) as (keyof StatBonuses)[]) gear[k] += s[k] ?? 0;
  };
  for (const item of items) add(item.stats);
  const passive = passiveOf(build);
  add(passive?.stats);
  if (passive?.percents) for (const k of Object.keys(pct) as (keyof PassivePercents)[]) pct[k] += passive.percents[k] ?? 0;
  add(build.temporary?.stats);

  const weapon = items.find((i) => i.slot === 'mainHand')?.weapon ?? FISTS;
  const dmgScale = (1 + total[prog.main] * PER_POINT.mainDamage) * (1 + pct.damagePct);
  const damageMin = Math.max(1, Math.round((weapon.min + gear.damage) * dmgScale));
  const damageMax = Math.max(damageMin, Math.round((weapon.max + gear.damage) * dmgScale));

  const maxHp = Math.round((prog.hp + prog.hpPerLevel * (build.level - 1) + total.vit * PER_POINT.vitHp + gear.hp) * (1 + pct.hpPct));
  const armor = Math.max(0, gear.armor + total.str * PER_POINT.strArmor);
  const damageReduction = Math.min(CAPS.damageReduction, armor / (armor + armorK(build.level)));

  const speed = Math.min(CAPS.attackSpeed, Math.max(-0.5, gear.attackSpeed));
  const windup = tmpl.windupMs ?? (tmpl.style === 'ranged' ? 650 : 380);
  const attackIntervalMs = Math.max(windup + 150, Math.round(tmpl.attackIntervalMs / (1 + speed)));

  const clamp = (v: number, cap: number) => Math.min(cap, Math.max(0, v));
  const cooldownCut = clamp(total.int * PER_POINT.intCooldown + pct.cooldownPct, CAPS.cooldown);

  return {
    maxHp,
    damageMin,
    damageMax,
    attackIntervalMs,
    armor,
    damageReduction: r3(damageReduction),
    critChance: r3(clamp(prog.crit + total.dex * PER_POINT.dexCrit + total.luk * PER_POINT.lukCrit + gear.critChance, CAPS.crit)),
    critMultiplier: r3(prog.critMultiplier + total.luk * PER_POINT.lukCritDamage + gear.critDamage),
    dodgeChance: r3(clamp(prog.dodge + total.dex * PER_POINT.dexDodge + gear.dodge, CAPS.dodge)),
    blockChance: r3(clamp(gear.block, CAPS.block)),
    cooldownScale: r3(1 - cooldownCut),
    goldBonus: r3(total.luk * PER_POINT.lukGold + pct.goldPct),
    xpBonus: r3(pct.xpPct),
  };
}

/** The equipped passive's definition, if the hero has one. */
export function passiveOf(build: HeroBuild): PassiveDef | undefined {
  const id = activePassive(build.cls, build.level, build.passive);
  return id ? PASSIVES[id] : undefined;
}

/** The hero's active abilities with cooldown scaling and any gear tweaks applied. */
function abilitiesFor(build: HeroBuild, combat: CombatStats, items: ItemDef[]): AbilitySpec[] {
  return activeLoadout(build.cls, build.level, build.abilities).map((id) => tuned(ABILITIES[id], combat, items, passiveOf(build), build.level));
}

/**
 * All six of the class's abilities (locked ones too), as this hero would fight with them:
 * for the Abilities tab, which shows the ones not in the loadout with real numbers.
 */
export function classAbilities(build: HeroBuild): { spec: AbilitySpec; level: number }[] {
  const items = equippedItems(build.equipped);
  const combat = combatFrom(build, attributesFor(build).total, items);
  const passive = passiveOf(build);
  return (ABILITY_UNLOCKS[build.cls] ?? []).map((u) => ({ spec: tuned(ABILITIES[u.id], combat, items, passive, build.level), level: u.level }));
}

function tuned(a: AbilitySpec, combat: CombatStats, items: ItemDef[], passive: PassiveDef | undefined, level: number): AbilitySpec {
  const out: AbilitySpec = { ...a, cooldownMs: Math.round(a.cooldownMs * combat.cooldownScale) };
  // Summons grow with the hero, as enemies' adds grow with theirs (a level 1 chicken can't hold off a level 8 king).
  if (out.summon) {
    const grow = { hp: 1 + ENEMY_SCALING.hp * (level - 1), dmg: 1 + ENEMY_SCALING.damage * (level - 1) };
    out.summon = {
      ...out.summon,
      maxHp: Math.round(out.summon.maxHp * grow.hp),
      damageMin: Math.round(out.summon.damageMin * grow.dmg),
      damageMax: Math.round(out.summon.damageMax * grow.dmg),
    };
  }
  for (const item of items) {
    const t = item.passive?.ability;
    if (!t || t.ability !== a.id) continue;
    if (t.damageMultiplier) out.damageMultiplier = r3((out.damageMultiplier ?? 0) + t.damageMultiplier);
    if (t.stunMs) out.stunMs = (out.stunMs ?? 0) + t.stunMs;
    if (t.healPercent) out.healPercent = r3((out.healPercent ?? 0) + t.healPercent);
    if (t.summonHpPct && out.summon) out.summon = { ...out.summon, maxHp: Math.round(out.summon.maxHp * (1 + t.summonHpPct)) };
    if (t.bonusVs) out.bonusVs = { ...t.bonusVs };
    if (t.pierce) out.pierce = (out.pierce ?? 0) + t.pierce;
  }
  const ps = passive?.summon;
  if (ps && out.summon) {
    out.summon = {
      ...out.summon,
      maxHp: Math.round(out.summon.maxHp * (1 + (ps.hpPct ?? 0))),
      durationMs: out.summon.durationMs + (ps.durationMs ?? 0),
    };
  }
  return out;
}

export function heroStats(build: HeroBuild): HeroStats {
  const attributes = attributesFor(build);
  const items = equippedItems(build.equipped);
  const combat = combatFrom(build, attributes.total, items);
  // Bare = no gear; the passive stays (it's the hero's, not the gear's).
  const bareBuild: HeroBuild = { cls: build.cls, level: build.level, equipped: {}, passive: build.passive };
  const bare = combatFrom(bareBuild, attributesFor(bareBuild).total, []);
  const tmpl = HERO_CLASSES[build.cls];
  const spec: HeroStats['spec'] = {
    name: tmpl.name,
    style: tmpl.style,
    windupMs: tmpl.windupMs,
    maxHp: combat.maxHp,
    damageMin: combat.damageMin,
    damageMax: combat.damageMax,
    attackIntervalMs: combat.attackIntervalMs,
    critChance: combat.critChance,
    critMultiplier: combat.critMultiplier,
    dodgeChance: combat.dodgeChance,
    blockChance: combat.blockChance,
    damageReduction: combat.damageReduction,
    abilities: abilitiesFor(build, combat, items),
  };
  const passive = passiveOf(build);
  const passives: PassiveSpec[] = passive?.engine ? [{ id: passive.id, name: passive.name, ...passive.engine }] : [];
  // Gear effects that act in the fight (a starting barrier, a ward), as passives of their own.
  for (const item of items) {
    const f = item.passive?.fight;
    if (!f) continue;
    passives.push({
      id: `item:${item.id}`,
      name: item.passive!.name,
      ...(f.startBarrier ? { onStart: [{ id: 'barrier', durationMs: FIGHT_LONG_MS, absorbPercent: f.startBarrier }] } : {}),
      ...(f.statusWard ? { statusWard: f.statusWard } : {}),
      ...(f.lifesteal ? { lifesteal: f.lifesteal } : {}),
      ...(f.regen ? { regen: { ...f.regen } } : {}),
      ...(f.hallowed ? { onHitApply: { id: 'hallowed' as const, durationMs: f.hallowed.durationMs, percent: f.hallowed.percent } } : {}),
      ...(f.cheatDeath ? { cheatDeath: { ...f.cheatDeath } } : {}),
      ...(f.stunResist ? { stunResist: f.stunResist } : {}),
      ...(f.curseDuration ? { statusDuration: { cursed: f.curseDuration } } : {}),
      ...(f.lowHpDamage ? { damageBonus: { multiplier: f.lowHpDamage.multiplier, selfBelowHp: f.lowHpDamage.belowHp } } : {}),
      ...(f.firstAbilityDamage ? { damageBonus: { multiplier: f.firstAbilityDamage, firstAbilityOnly: true } } : {}),
    });
  }
  for (const item of items) {
    const t = item.passive?.ability;
    if (t?.killHeal) passives.push({ id: `item:${item.id}:kill`, name: item.passive!.name, onKillHeal: { percent: t.killHeal, abilityId: t.ability } });
  }
  if (passives.length) spec.passives = passives;
  if (build.cheatDeathSpent && passives.some((p) => p.cheatDeath)) spec.cheatDeathSpent = true;
  return { attributes, combat, bare, spec };
}

/** The stats an item would change if it replaced what's in its slot: for the comparison panel. */
export function compareEquip(
  build: HeroBuild,
  itemId: string,
): { before: CombatStats; after: CombatStats; beforeAttrs: Attributes; afterAttrs: Attributes } {
  const item = ITEMS[itemId];
  if (!item) throw new Error(`Unknown item ${itemId}`);
  const before = heroStats(build);
  const after = heroStats({ ...build, equipped: { ...build.equipped, [item.slot]: itemId } });
  return { before: before.combat, after: after.combat, beforeAttrs: before.attributes.total, afterAttrs: after.attributes.total };
}

import {
  ATTRIBUTE_INFO,
  ATTRIBUTES,
  heroStats,
  ITEMS,
  type Attributes,
  type CombatStats,
  type EquipSlot,
  type HeroBuild,
  type HeroClass,
  type ItemDef,
  type StatBonuses,
} from '@slightly-heroic/game-data';
import type { HeroDto } from '@slightly-heroic/shared';
import type { StatKey } from './art';

export const CLASS_LABEL: Record<HeroClass, string> = { warrior: 'Warrior', rogue: 'Rogue', wizard: 'Wizard', ranger: 'Ranger' };

export function buildOf(hero: Pick<HeroDto, 'level' | 'look' | 'equipped' | 'abilities' | 'passive'>): HeroBuild {
  return { cls: hero.look.cls as HeroClass, level: hero.level, equipped: (hero.equipped ?? {}) as HeroBuild['equipped'], abilities: hero.abilities, passive: hero.passive };
}

/** The hero's stats, as the fight will use them (same function the server and the engine use). */
export function statsOf(hero: Pick<HeroDto, 'level' | 'look' | 'equipped' | 'abilities' | 'passive'>) {
  return heroStats(buildOf(hero));
}

const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
const signed = (v: number, text: string) => `${v >= 0 ? '+' : '−'}${text}`;

/** An item's own bonuses as short lines: "+12 HP", "+3% Crit", "+2 STR". */
export function bonusLines(item: ItemDef): { text: string; bad?: boolean }[] {
  const out: { text: string; bad?: boolean }[] = [];
  if (item.weapon) out.push({ text: `${item.weapon.min}–${item.weapon.max} Damage` });
  const s: StatBonuses = item.stats ?? {};
  const add = (v: number | undefined, f: (n: number) => string) => {
    if (v) out.push({ text: signed(v, f(Math.abs(v))), bad: v < 0 });
  };
  add(s.damage, (n) => `${n} Damage`);
  add(s.hp, (n) => `${n} HP`);
  add(s.armor, (n) => `${n} Defense`);
  add(s.critChance, (n) => `${pct(n)} Critical chance`);
  add(s.critDamage, (n) => `${pct(n)} Critical damage`);
  add(s.dodge, (n) => `${pct(n)} Dodge`);
  add(s.block, (n) => `${pct(n)} Block`);
  add(s.attackSpeed, (n) => `${pct(n)} Attack speed`);
  for (const a of ATTRIBUTES) add(item.attributes?.[a], (n) => `${n} ${ATTRIBUTE_INFO[a].short}`);
  return out;
}

/** The combat numbers the sheet shows, in order. `better` says which direction is an upgrade. */
export const COMBAT_ROWS: { key: StatKey; label: string; value: (c: CombatStats) => number; show: (c: CombatStats) => string; better: 1 | -1 }[] = [
  { key: 'hp', label: 'Health', value: (c) => c.maxHp, show: (c) => `${c.maxHp}`, better: 1 },
  { key: 'dmg', label: 'Damage', value: (c) => c.damageMin + c.damageMax, show: (c) => `${c.damageMin}–${c.damageMax}`, better: 1 },
  { key: 'speed', label: 'Attack interval', value: (c) => c.attackIntervalMs, show: (c) => `${(c.attackIntervalMs / 1000).toFixed(2)}s`, better: -1 },
  { key: 'def', label: 'Defense', value: (c) => c.armor, show: (c) => `${c.armor}`, better: 1 },
  { key: 'dr', label: 'Damage reduction', value: (c) => c.damageReduction, show: (c) => pct(c.damageReduction), better: 1 },
  { key: 'crit', label: 'Critical chance', value: (c) => c.critChance, show: (c) => pct(c.critChance, 1), better: 1 },
  { key: 'critx', label: 'Critical damage', value: (c) => c.critMultiplier, show: (c) => pct(c.critMultiplier), better: 1 },
  { key: 'dodge', label: 'Dodge', value: (c) => c.dodgeChance, show: (c) => pct(c.dodgeChance, 1), better: 1 },
  { key: 'block', label: 'Block', value: (c) => c.blockChance, show: (c) => pct(c.blockChance, 1), better: 1 },
  { key: 'cd', label: 'Cooldowns', value: (c) => c.cooldownScale, show: (c) => `−${pct(1 - c.cooldownScale, 1)}`, better: -1 },
  { key: 'gold', label: 'Bonus gold', value: (c) => c.goldBonus, show: (c) => `+${pct(c.goldBonus)}`, better: 1 },
  { key: 'xp', label: 'Bonus XP', value: (c) => c.xpBonus, show: (c) => `+${pct(c.xpBonus)}`, better: 1 },
];

export interface Change {
  label: string;
  from: string;
  to: string;
  /** 1 better, -1 worse. */
  dir: 1 | -1;
}

/** What wearing `itemId` instead of the current item would change, stat by stat. */
export function changesFor(build: HeroBuild, itemId: string, remove = false): Change[] {
  const item = ITEMS[itemId]!;
  const before = heroStats(build);
  const equipped = { ...build.equipped } as Partial<Record<EquipSlot, string>>;
  if (remove) delete equipped[item.slot];
  else equipped[item.slot] = itemId;
  const after = heroStats({ ...build, equipped });
  const out: Change[] = [];
  for (const row of COMBAT_ROWS) {
    const a = row.value(before.combat);
    const b = row.value(after.combat);
    if (Math.abs(a - b) < 1e-9) continue;
    out.push({ label: row.label, from: row.show(before.combat), to: row.show(after.combat), dir: (Math.sign(b - a) * row.better) as 1 | -1 });
  }
  for (const a of ATTRIBUTES) {
    const x = before.attributes.total[a];
    const y = after.attributes.total[a];
    if (x !== y) out.push({ label: ATTRIBUTE_INFO[a].label, from: `${x}`, to: `${y}`, dir: y > x ? 1 : -1 });
  }
  return out;
}

export function attributeTotal(a: Attributes) {
  return ATTRIBUTES.reduce((n, k) => n + a[k], 0);
}

import { describe, expect, it } from 'vitest';
import { simulateBattle } from '@slightly-heroic/combat';
import {
  addXp,
  compareEquip,
  ENCOUNTERS,
  encounterSetup,
  equipProblem,
  heroStats,
  ITEMS,
  LOOT_TABLES,
  RARITY_INFO,
  rollRewards,
  STARTER_KITS,
  xpToNext,
  CAPS,
  type HeroClass,
} from './index';

const classes: HeroClass[] = ['warrior', 'rogue', 'wizard', 'ranger'];

describe('item catalog', () => {
  it('every item is consistent', () => {
    for (const [id, item] of Object.entries(ITEMS)) {
      expect(item.id).toBe(id);
      expect(item.sellValue).toBeGreaterThan(0);
      expect(item.level).toBeGreaterThanOrEqual(1);
      expect(item.level).toBeLessThanOrEqual(10);
      if (item.slot === 'mainHand') expect(item.weapon, id).toBeDefined();
      else expect(item.weapon, id).toBeUndefined();
      // Rarer items do more: legendaries and most epics carry a passive, commons never do.
      if (item.rarity === 'common') expect(item.passive, id).toBeUndefined();
      if (item.rarity === 'legendary') expect(item.passive, id).toBeDefined();
    }
  });

  it('stat values stay modest', () => {
    for (const item of Object.values(ITEMS)) {
      for (const v of Object.values(item.attributes ?? {})) expect(Math.abs(v)).toBeLessThanOrEqual(5);
      expect(item.stats?.hp ?? 0).toBeLessThanOrEqual(30);
      expect(item.stats?.critChance ?? 0).toBeLessThanOrEqual(0.1);
      expect(item.weapon?.max ?? 0).toBeLessThanOrEqual(40);
    }
  });

  it('starter kits are wearable at level 1 by their class', () => {
    for (const cls of classes) {
      for (const [slot, id] of Object.entries(STARTER_KITS[cls])) {
        expect(equipProblem(id!, slot as never, { level: 1, cls })).toBeNull();
      }
    }
  });

  it('loot tables only reference real items', () => {
    for (const table of Object.values(LOOT_TABLES)) {
      for (const roll of table.rolls) for (const d of roll.pool) expect(ITEMS[d.item], d.item).toBeDefined();
    }
    for (const enc of ENCOUNTERS) expect(LOOT_TABLES[enc.loot], enc.key).toBeDefined();
  });

  it('boss items only drop from bosses', () => {
    const bossItems = new Set(Object.values(ITEMS).filter((i) => i.tag === 'boss').map((i) => i.id));
    for (const enc of ENCOUNTERS.filter((e) => !e.boss)) {
      for (const roll of LOOT_TABLES[enc.loot]!.rolls) for (const d of roll.pool) expect(bossItems.has(d.item), `${enc.key} ${d.item}`).toBe(false);
    }
  });

  it('rarity order', () => {
    expect(Object.values(RARITY_INFO).map((r) => r.rank)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('equip rules', () => {
  it('refuses the wrong slot, class or level', () => {
    expect(equipProblem('rusty_work_sword', 'offHand', { level: 10, cls: 'warrior' })).toBe('wrong_slot');
    expect(equipProblem('rusty_work_sword', 'mainHand', { level: 10, cls: 'wizard' })).toBe('class');
    expect(equipProblem('tin_can_cuirass', 'chest', { level: 5, cls: 'wizard' })).toBe('level');
    expect(equipProblem('tin_can_cuirass', 'chest', { level: 6, cls: 'wizard' })).toBeNull();
    expect(equipProblem('nope', 'chest', { level: 6, cls: 'wizard' })).toBe('unknown_item');
  });
});

describe('hero stats', () => {
  it('a level 1 warrior in the starter kit matches the old hand-tuned numbers', () => {
    const s = heroStats({ cls: 'warrior', level: 1, equipped: STARTER_KITS.warrior });
    expect(s.combat.maxHp).toBeGreaterThanOrEqual(145);
    expect(s.combat.maxHp).toBeLessThanOrEqual(160);
    expect(s.combat.damageMin).toBe(12);
    expect(s.combat.damageMax).toBe(17);
    expect(s.combat.blockChance).toBe(0.1);
    expect(s.spec.abilities?.map((a) => a.id)).toEqual(['heavy_swing', 'shield_bash', 'second_wind']);
  });

  it('separates base, level, equipment and temporary attributes', () => {
    const s = heroStats({
      cls: 'rogue',
      level: 3,
      equipped: { head: 'rogue_bandana' },
      temporary: { attributes: { luk: 2 } },
    });
    const a = s.attributes;
    expect(a.base.dex).toBe(8);
    expect(a.level.dex).toBe(4);
    expect(a.equipment.dex).toBe(1);
    expect(a.temporary.luk).toBe(2);
    expect(a.total.dex).toBe(13);
    expect(a.total.luk).toBe(a.base.luk + a.level.luk + 2);
  });

  it('levels make the hero stronger', () => {
    for (const cls of classes) {
      const l1 = heroStats({ cls, level: 1, equipped: STARTER_KITS[cls] }).combat;
      const l5 = heroStats({ cls, level: 5, equipped: STARTER_KITS[cls] }).combat;
      expect(l5.maxHp).toBeGreaterThan(l1.maxHp);
      expect(l5.damageMax).toBeGreaterThan(l1.damageMax);
    }
  });

  it('equipping changes the combat spec the engine gets', () => {
    const before = heroStats({ cls: 'warrior', level: 3, equipped: STARTER_KITS.warrior });
    const after = heroStats({ cls: 'warrior', level: 3, equipped: { ...STARTER_KITS.warrior, mainHand: 'goblin_club', chest: 'patched_leather_jerkin' } });
    expect(after.spec.damageMax).toBeGreaterThan(before.spec.damageMax);
    expect(after.spec.maxHp).toBeGreaterThan(before.spec.maxHp);
    expect(after.spec.damageReduction).toBeGreaterThan(before.spec.damageReduction!);
  });

  it('unequipping everything leaves bare hands', () => {
    const s = heroStats({ cls: 'warrior', level: 1, equipped: {} });
    expect(s.combat.damageMax).toBeLessThan(8);
    expect(s.combat).toEqual(s.bare);
  });

  it('passives tweak abilities and percentages', () => {
    const base = heroStats({ cls: 'warrior', level: 5, equipped: { mainHand: 'rusty_work_sword' } });
    const stick = heroStats({ cls: 'warrior', level: 5, equipped: { mainHand: 'management_stick' } });
    const bash = (s: typeof base) => s.spec.abilities!.find((a) => a.id === 'shield_bash')!;
    expect(bash(stick).stunMs).toBe(bash(base).stunMs! + 1000);
    const ranger = heroStats({ cls: 'ranger', level: 5, equipped: { amulet: 'grubberts_poultry_whistle' } });
    const chicken = ranger.spec.abilities!.find((a) => a.id === 'distracting_chicken')!;
    expect(chicken.summon!.maxHp).toBe(120);
    const signet = heroStats({ cls: 'wizard', level: 5, equipped: { ring: 'signet_of_middle_management' } });
    const plain = heroStats({ cls: 'wizard', level: 5, equipped: {} });
    expect(signet.spec.abilities![0]!.cooldownMs).toBeLessThan(plain.spec.abilities![0]!.cooldownMs);
  });

  it('respects caps and the engine accepts every build', () => {
    for (const cls of classes) {
      const all = Object.fromEntries(
        Object.values(ITEMS)
          .filter((i) => !i.classes || i.classes.includes(cls))
          .map((i) => [i.slot, i.id]),
      );
      const s = heroStats({ cls, level: 30, equipped: all, temporary: { stats: { critChance: 2, dodge: 2, armor: 9999 } } });
      expect(s.combat.critChance).toBeLessThanOrEqual(CAPS.crit);
      expect(s.combat.dodgeChance).toBeLessThanOrEqual(CAPS.dodge);
      expect(s.combat.damageReduction).toBeLessThanOrEqual(CAPS.damageReduction);
      expect(() => simulateBattle(encounterSetup(ENCOUNTERS[0]!, s.spec, 1))).not.toThrow();
    }
  });

  it('compares an item with what is equipped', () => {
    const build = { cls: 'warrior' as const, level: 3, equipped: STARTER_KITS.warrior };
    const c = compareEquip(build, 'goblin_club');
    expect(c.after.damageMax).toBeGreaterThan(c.before.damageMax);
    expect(c.afterAttrs.str).toBe(c.beforeAttrs.str + 1);
  });
});

describe('experience', () => {
  it('follows the table, then keeps growing', () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(9)).toBe(1000);
    expect(xpToNext(10)).toBeGreaterThan(1000);
    expect(xpToNext(11)).toBeGreaterThan(xpToNext(10));
  });

  it('levels up once', () => {
    expect(addXp(1, 90, 25)).toEqual({ level: 2, xp: 15, levelsGained: 1 });
  });

  it('handles several level-ups from one reward', () => {
    expect(addXp(1, 0, 100 + 150 + 220 + 5)).toEqual({ level: 4, xp: 5, levelsGained: 3 });
  });

  it('no level-up when short', () => {
    expect(addXp(3, 10, 5)).toEqual({ level: 3, xp: 15, levelsGained: 0 });
  });
});

describe('rewards', () => {
  it('are deterministic per seed', () => {
    const t = LOOT_TABLES.mine_3!;
    expect(rollRewards(t, 42, { cls: 'rogue' })).toEqual(rollRewards(t, 42, { cls: 'rogue' }));
  });

  it('bosses always drop one of their own items, usable by the class', () => {
    for (const cls of classes) {
      for (let seed = 1; seed < 40; seed++) {
        const r = rollRewards(LOOT_TABLES.mine_boss!, seed, { cls });
        const own = r.items.filter((id) => ITEMS[id]!.tag === 'boss');
        expect(own.length).toBeGreaterThanOrEqual(1);
        for (const id of r.items) expect(!ITEMS[id]!.classes || ITEMS[id]!.classes!.includes(cls)).toBe(true);
      }
    }
  });

  it('gold and XP bonuses apply', () => {
    const t = LOOT_TABLES.mine_1!;
    const plain = rollRewards(t, 9, { cls: 'warrior' });
    const lucky = rollRewards(t, 9, { cls: 'warrior', goldBonus: 1, xpBonus: 0.5 });
    expect(lucky.gold).toBe(plain.gold * 2);
    expect(lucky.xp).toBe(Math.round(plain.xp * 1.5));
  });
});

describe('encounters', () => {
  it('each room is beatable by a hero of its level in sensible gear', () => {
    const rank = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    for (const cls of classes) {
      for (const enc of ENCOUNTERS) {
        const eq: Record<string, string> = { ...STARTER_KITS[cls] };
        for (const it of Object.values(ITEMS)) {
          if (it.tag === 'boss' || it.level > enc.level || rank[it.rarity] > (enc.level < 5 ? 1 : 2)) continue;
          if (it.classes && !it.classes.includes(cls)) continue;
          const cur = eq[it.slot] ? ITEMS[eq[it.slot]!]! : null;
          if (!cur || it.level * 10 + rank[it.rarity] > cur.level * 10 + rank[cur.rarity]) eq[it.slot] = it.id;
        }
        const spec = heroStats({ cls, level: enc.level, equipped: eq }).spec;
        let wins = 0;
        for (let seed = 1; seed <= 10; seed++) if (simulateBattle(encounterSetup(enc, spec, seed * 7919, { autoAbilities: true })).outcome === 'victory') wins++;
        expect(wins, `${cls} ${enc.key}`).toBeGreaterThanOrEqual(7);
      }
    }
  });
});

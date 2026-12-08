import type { CombatantSpec } from '@slightly-heroic/combat';

/** Templates without an instance id; the battle setup assigns ids. */
export type CombatantTemplate = Omit<CombatantSpec, 'id' | 'team'> & { key: string };

/** Development hero: poorly equipped, mildly optimistic. */
export const DEV_HERO: CombatantTemplate = {
  key: 'dev_hero',
  name: 'Sir Placeholder',
  maxHp: 150,
  damageMin: 12,
  damageMax: 18,
  attackIntervalMs: 1800,
};

export const ENEMIES = {
  goblin: {
    key: 'goblin',
    name: 'Goblin',
    maxHp: 90,
    damageMin: 8,
    damageMax: 12,
    attackIntervalMs: 2200,
  },
  goblin_archer: {
    key: 'goblin_archer',
    name: 'Goblin Archer',
    maxHp: 65,
    damageMin: 6,
    damageMax: 10,
    attackIntervalMs: 1600,
  },
} satisfies Record<string, CombatantTemplate>;

export type EnemyKey = keyof typeof ENEMIES;

export function heroSpec(t: CombatantTemplate = DEV_HERO, id = 'hero'): CombatantSpec {
  const { key: _key, ...stats } = t;
  return { ...stats, id, team: 'hero' };
}

export function enemySpec(key: EnemyKey, id: string): CombatantSpec {
  const { key: _key, ...stats } = ENEMIES[key];
  return { ...stats, id, team: 'enemy' };
}

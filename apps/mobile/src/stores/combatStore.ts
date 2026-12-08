import { create } from 'zustand';
import {
  simulateBattle,
  type AttackEvent,
  type BattleOutcome,
  type BattleResult,
} from '@slightly-heroic/combat';
import { enemySpec, heroSpec } from '@slightly-heroic/game-data';

export interface Floater {
  id: number;
  targetId: string;
  text: string;
  critical: boolean;
}

interface CombatState {
  /** Increments on every (re)start so views can reset their animations. */
  runId: number;
  seed: number;
  result: BattleResult;
  hp: Record<string, number>;
  maxHp: Record<string, number>;
  names: Record<string, string>;
  floaters: Floater[];
  outcome: BattleOutcome | null;

  start: (seed?: number) => void;
  applyAttack: (e: AttackEvent) => void;
  removeFloater: (id: number) => void;
  finish: (outcome: BattleOutcome) => void;
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

function buildBattle(seed: number) {
  // The engine resolves the whole fight up front; the screen just plays it back.
  const result = simulateBattle({
    seed,
    combatants: [heroSpec(), enemySpec('goblin', 'goblin_1')],
  });
  const start = result.events[0];
  if (start?.type !== 'BATTLE_START') throw new Error('Battle log must open with BATTLE_START');
  const hp: Record<string, number> = {};
  const maxHp: Record<string, number> = {};
  const names: Record<string, string> = {};
  for (const c of start.combatants) {
    hp[c.id] = c.hp;
    maxHp[c.id] = c.maxHp;
    names[c.id] = c.name;
  }
  return { seed, result, hp, maxHp, names };
}

let floaterId = 0;

export const useCombatStore = create<CombatState>((set) => ({
  runId: 0,
  ...buildBattle(randomSeed()),
  floaters: [],
  outcome: null,

  start: (seed = randomSeed()) =>
    set((s) => ({ ...buildBattle(seed), runId: s.runId + 1, floaters: [], outcome: null })),

  applyAttack: (e) =>
    set((s) => ({
      hp: { ...s.hp, [e.targetId]: e.targetHp },
      floaters: [
        ...s.floaters,
        { id: ++floaterId, targetId: e.targetId, text: `-${e.damage}`, critical: e.critical },
      ],
    })),

  removeFloater: (id) => set((s) => ({ floaters: s.floaters.filter((f) => f.id !== id) })),

  finish: (outcome) => set({ outcome }),
}));

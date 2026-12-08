import { create } from 'zustand';
import {
  Battle,
  type AttackStyle,
  type BattleOutcome,
  type CombatEvent,
  type Team,
} from '@slightly-heroic/combat';
import { DEV_HERO, ENEMIES, SCENARIOS, scenarioSetup, type Scenario } from '@slightly-heroic/game-data';

export type FloaterKind = 'damage' | 'crit' | 'big' | 'heal' | 'miss' | 'block' | 'info' | 'warn';

export interface Floater {
  id: number;
  targetId: string;
  text: string;
  kind: FloaterKind;
}

export interface FighterState {
  id: string;
  name: string;
  team: Team;
  hp: number;
  maxHp: number;
  style: AttackStyle;
  rig: string;
  size: number;
}

export interface AbilityState {
  id: string;
  name: string;
  cooldownMs: number;
  readyAt: number;
}

export interface Cast {
  name: string;
  start: number;
  impactAt: number;
}

export type Speed = 1 | 2 | 3;

interface CombatState {
  /** Increments on every (re)start so views reset their animations. */
  runId: number;
  scenario: Scenario;
  seed: number;
  speed: Speed;
  auto: boolean;
  fighters: Record<string, FighterState>;
  enemyIds: string[];
  targetId: string | null;
  abilities: AbilityState[];
  casts: Record<string, Cast>;
  stunned: Record<string, boolean>;
  floaters: Floater[];
  outcome: BattleOutcome | null;
  /** Battle time, refreshed ~10×/s for cooldown labels. */
  now: number;

  start: (opts?: { scenarioKey?: string; seed?: number }) => void;
  setSpeed: (s: Speed) => void;
  setAuto: (enabled: boolean) => void;
  castAbility: (id: string) => void;
  setTarget: (id: string) => void;
  applyEvent: (e: CombatEvent) => void;
  removeFloater: (id: number) => void;
  setNow: (t: number) => void;
  finish: (o: BattleOutcome) => void;
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** The live engine. Not React state: it's driven by the playback loop. */
let battle: Battle | null = null;
export const getBattle = () => battle;

let floaterId = 0;
const floater = (targetId: string, text: string, kind: FloaterKind): Floater => ({ id: ++floaterId, targetId, text, kind });

function fresh(scenario: Scenario, seed: number, auto: boolean) {
  battle = new Battle(scenarioSetup(scenario, seed, { autoAbilities: auto }));
  const start = battle.events[0];
  if (start?.type !== 'BATTLE_START') throw new Error('Battle log must open with BATTLE_START');
  const visual: Record<string, { rig: string; size: number }> = { hero: { rig: DEV_HERO.rig, size: 1 } };
  for (const e of scenario.enemies) visual[e.id] = { rig: ENEMIES[e.key].rig, size: (ENEMIES[e.key] as { size?: number }).size ?? 1 };

  const fighters: Record<string, FighterState> = {};
  for (const c of start.combatants) {
    fighters[c.id] = { id: c.id, name: c.name, team: c.team, hp: c.hp, maxHp: c.maxHp, style: c.style, ...visual[c.id]! };
  }
  const hero = start.combatants.find((c) => c.team === 'hero')!;
  return {
    scenario,
    seed,
    fighters,
    enemyIds: start.combatants.filter((c) => c.team === 'enemy').map((c) => c.id),
    targetId: start.targetId,
    abilities: hero.abilities.map((a) => ({ ...a })),
    casts: {},
    stunned: {},
    floaters: [],
    outcome: null,
    now: 0,
  };
}

export const useCombatStore = create<CombatState>((set, get) => ({
  runId: 0,
  speed: 1,
  auto: true,
  ...fresh(SCENARIOS[0]!, randomSeed(), true),

  start: ({ scenarioKey, seed } = {}) => {
    const s = get();
    const scenario = SCENARIOS.find((x) => x.key === scenarioKey) ?? s.scenario;
    set({ ...fresh(scenario, seed ?? randomSeed(), s.auto), runId: s.runId + 1 });
  },

  setSpeed: (speed) => set({ speed }),

  setAuto: (enabled) => {
    // Applied by the engine (so replays see it); the store follows the AUTO_CHANGED event.
    // Before/after a fight, just flip the preference.
    if (battle && !battle.finished) battle.act({ at: battle.time, type: 'SET_AUTO', enabled });
    else set({ auto: enabled });
  },

  castAbility: (id) => {
    if (battle && !battle.finished) battle.act({ at: battle.time, type: 'USE_ABILITY', abilityId: id });
  },

  setTarget: (id) => {
    if (battle && !battle.finished) battle.act({ at: battle.time, type: 'SET_TARGET', targetId: id });
  },

  applyEvent: (e) =>
    set((s) => {
      const hpUpdate = (id: string, hp: number) => ({ fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, hp } } });
      switch (e.type) {
        case 'ATTACK': {
          const out: Floater[] = [];
          if (e.dodged) {
            out.push(floater(e.targetId, 'MISS', 'miss'));
            if (e.sourceId === 'hero') out.push(floater('hero', '?', 'info'));
          } else if (e.blocked) {
            out.push(floater(e.targetId, `-${e.damage}`, 'block'), floater(e.targetId, 'BLOCK', 'info'));
          } else {
            const kind: FloaterKind = e.kind === 'special' ? 'warn' : e.critical ? 'crit' : e.kind === 'ability' ? 'big' : 'damage';
            out.push(floater(e.targetId, `-${e.damage}${e.critical ? '!' : ''}`, kind));
          }
          const casts = { ...s.casts };
          if (e.kind === 'special') delete casts[e.sourceId];
          return { ...hpUpdate(e.targetId, e.targetHp), casts, floaters: [...s.floaters, ...out] };
        }
        case 'HEAL':
          return { ...hpUpdate(e.targetId, e.targetHp), floaters: [...s.floaters, floater(e.targetId, `+${e.amount}`, 'heal')] };
        case 'ABILITY_USED':
          return { abilities: s.abilities.map((a) => (a.id === e.abilityId ? { ...a, readyAt: e.readyAt } : a)) };
        case 'CHARGE':
          return {
            casts: { ...s.casts, [e.sourceId]: { name: e.name, start: e.timestamp, impactAt: e.impactAt } },
            floaters: [...s.floaters, floater(e.sourceId, '!', 'warn')],
          };
        case 'INTERRUPTED': {
          if (e.kind !== 'special') return {};
          const casts = { ...s.casts };
          delete casts[e.sourceId];
          return { casts, floaters: [...s.floaters, floater(e.sourceId, 'INTERRUPTED', 'info')] };
        }
        case 'STUNNED':
          return { stunned: { ...s.stunned, [e.targetId]: true } };
        case 'STUN_END':
          return { stunned: { ...s.stunned, [e.targetId]: false } };
        case 'TARGET_CHANGED':
          return { targetId: e.targetId };
        case 'AUTO_CHANGED':
          return { auto: e.enabled };
        case 'DEATH': {
          const casts = { ...s.casts };
          delete casts[e.targetId];
          return { casts, stunned: { ...s.stunned, [e.targetId]: false } };
        }
        default:
          return {};
      }
    }),

  removeFloater: (id) => set((s) => ({ floaters: s.floaters.filter((f) => f.id !== id) })),
  setNow: (now) => set({ now }),
  finish: (outcome) => set({ outcome }),
}));

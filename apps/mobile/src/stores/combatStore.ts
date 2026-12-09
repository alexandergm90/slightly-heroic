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
  /** Stacking slot among this target's live numbers, so they never overlap. */
  lane: number;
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

export interface LogEntry {
  id: number;
  /** Battle time, ms. */
  t: number;
  text: string;
  tone: 'normal' | 'good' | 'bad' | 'warn';
}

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
  /** Paused by the player: the playback loop stops advancing battle time. */
  paused: boolean;
  /** Human-readable battle log (newest last). */
  log: LogEntry[];
  /** Scenario keys won this session (drives the room track). */
  cleared: string[];

  start: (opts?: { scenarioKey?: string; seed?: number }) => void;
  setSpeed: (s: Speed) => void;
  setAuto: (enabled: boolean) => void;
  castAbility: (id: string) => void;
  setTarget: (id: string) => void;
  applyEvent: (e: CombatEvent) => void;
  removeFloater: (id: number) => void;
  setNow: (t: number) => void;
  finish: (o: BattleOutcome) => void;
  setPaused: (paused: boolean) => void;
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** The live engine. Not React state: it's driven by the playback loop. */
let battle: Battle | null = null;
export const getBattle = () => battle;

let floaterId = 0;
const floater = (targetId: string, text: string, kind: FloaterKind): Floater => ({ id: ++floaterId, targetId, text, kind, lane: 0 });
export const FLOATER_LANES = 5;
/** Give each new number the lowest lane its target isn't using yet. */
function addFloaters(live: Floater[], added: Floater[]): Floater[] {
  const out = [...live];
  for (const f of added) {
    const used = new Set(out.filter((o) => o.targetId === f.targetId).map((o) => o.lane));
    let lane = 0;
    while (used.has(lane) && lane < FLOATER_LANES) lane++;
    if (lane === FLOATER_LANES) lane = (f.id % FLOATER_LANES);
    out.push({ ...f, lane });
  }
  return out;
}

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
    paused: false,
    log: [] as LogEntry[],
  };
}

let logId = 0;
const fmt = (t: number) => `${Math.floor(t / 60000)}:${String(Math.floor((t % 60000) / 1000)).padStart(2, '0')}`;
export const formatBattleTime = fmt;

/** One readable line per event worth reading. */
function describe(e: CombatEvent, s: CombatState): Omit<LogEntry, 'id' | 't'> | null {
  const name = (id: string) => (s.fighters[id]?.name ?? id).split(' the ')[0]!;
  const ability = (id?: string) => s.abilities.find((a) => a.id === id)?.name;
  switch (e.type) {
    case 'ATTACK': {
      const hero = e.sourceId === 'hero';
      const what =
        e.kind === 'special' ? s.casts[e.sourceId]?.name : e.kind === 'ability' ? (ability(e.actionId) ?? 'an ability') : undefined;
      if (e.dodged) return { text: `${name(e.targetId)} dodges ${name(e.sourceId)}'s ${what ?? 'attack'}.`, tone: hero ? 'bad' : 'good' };
      const by = what ? `${name(e.sourceId)}'s ${what}` : name(e.sourceId);
      const crit = e.critical ? ' Critical hit!' : '';
      const blocked = e.blocked ? ' (blocked)' : '';
      return {
        text: `${by} hits ${name(e.targetId)} for ${e.damage}${blocked}.${crit}`,
        tone: e.kind === 'special' ? 'warn' : hero ? 'good' : 'bad',
      };
    }
    case 'HEAL':
      return { text: `${name(e.targetId)} recovers ${e.amount} HP.`, tone: 'good' };
    case 'CHARGE':
      return { text: `${name(e.sourceId)} starts charging ${e.name}!`, tone: 'warn' };
    case 'INTERRUPTED':
      return e.kind === 'special' ? { text: `${name(e.sourceId)}'s ${s.casts[e.sourceId]?.name ?? 'attack'} is interrupted!`, tone: 'good' } : null;
    case 'STUNNED':
      return { text: `${name(e.targetId)} is stunned.`, tone: e.targetId === 'hero' ? 'bad' : 'good' };
    case 'DEATH':
      return { text: `${name(e.targetId)} is defeated.`, tone: e.targetId === 'hero' ? 'bad' : 'good' };
    case 'BATTLE_END':
      return {
        text: e.outcome === 'victory' ? 'Victory!' : e.outcome === 'defeat' ? 'Defeat.' : 'Stalemate.',
        tone: e.outcome === 'victory' ? 'good' : 'bad',
      };
    default:
      return null;
  }
}

export const useCombatStore = create<CombatState>((set, get) => ({
  runId: 0,
  speed: 1,
  auto: true,
  cleared: [],
  ...fresh(SCENARIOS[0]!, randomSeed(), true),

  removeFloater: (id) => set((s) => ({ floaters: s.floaters.filter((f) => f.id !== id) })),
  setNow: (now) => set({ now }),
  finish: (outcome) =>
    set((s) => ({
      outcome,
      cleared: outcome === 'victory' && !s.cleared.includes(s.scenario.key) ? [...s.cleared, s.scenario.key] : s.cleared,
    })),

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

  applyEvent: (e) => {
    const line = describe(e, get());
    if (line) set((s) => ({ log: [...s.log.slice(-199), { id: ++logId, t: e.timestamp, ...line }] }));
    applyState(e);
  },

  setPaused: (paused) => set({ paused }),
}));

function applyState(e: CombatEvent) {
  useCombatStore.setState((s) => {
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
          return { ...hpUpdate(e.targetId, e.targetHp), casts, floaters: addFloaters(s.floaters, out) };
        }
        case 'HEAL':
          return { ...hpUpdate(e.targetId, e.targetHp), floaters: addFloaters(s.floaters, [floater(e.targetId, `+${e.amount}`, 'heal')]) };
        case 'ABILITY_USED':
          return { abilities: s.abilities.map((a) => (a.id === e.abilityId ? { ...a, readyAt: e.readyAt } : a)) };
        case 'CHARGE':
          return {
            casts: { ...s.casts, [e.sourceId]: { name: e.name, start: e.timestamp, impactAt: e.impactAt } },
            floaters: addFloaters(s.floaters, [floater(e.sourceId, '!', 'warn')]),
          };
        case 'INTERRUPTED': {
          if (e.kind !== 'special') return {};
          const casts = { ...s.casts };
          delete casts[e.sourceId];
          return { casts, floaters: addFloaters(s.floaters, [floater(e.sourceId, 'INTERRUPTED', 'info')]) };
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
    });
}

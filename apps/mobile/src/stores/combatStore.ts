import { create } from 'zustand';
import {
  Battle,
  BUFF_STATUSES,
  type AttackStyle,
  type BattleOutcome,
  type CombatEvent,
  type StatusId,
  type Team,
} from '@slightly-heroic/combat';
import {
  adventureEncounter,
  DUNGEON_BY_KEY,
  dungeonEncounter,
  encounterSetup,
  ENEMIES,
  HERO_CLASSES,
  SCENARIOS,
  scenarioSetup,
  type AdventureTier,
  type Encounter,
  type EnemyRank,
  type HeroClass,
  type HeroStats,
  type Scenario,
  type Specialization,
} from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, DungeonRoomResultDto, DungeonRunDto, TavernFightResultDto } from '@slightly-heroic/shared';
import { encounterRig } from '../combat/rigs';
import { api, ApiError } from '../api/client';
import { useDungeons } from './dungeonStore';
import { useHero } from './heroStore';
import { useTavern } from './tavernStore';

export type FloaterKind = 'damage' | 'crit' | 'big' | 'heal' | 'miss' | 'block' | 'info' | 'warn' | 'dot' | 'status';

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
  /** Elite or mini-boss: framed health bars. */
  rank?: EnemyRank;
  /** Summoned: the hero's chicken, or an enemy's add (Royal Guards). */
  summon?: boolean;
  /** Gone: a summon whose time ran out. */
  gone?: boolean;
  /** A bone pile (or a hero cheating death): gets up at `until` unless `taken` reaches `durability` (0: can't be broken). */
  downed?: { from: number; until: number; durability: number; taken: number };
  /** Fallen to pieces until `until`: not on the field. */
  split?: { from: number; until: number };
  /** Pieces it came back without (summon ids, e.g. restin_skull). */
  missing?: string[];
}

export interface AbilityState {
  id: string;
  name: string;
  cooldownMs: number;
  readyAt: number;
  /** Fires by itself, once per fight (Absolutely Not): not pressable. */
  reactive?: boolean;
}

export interface Cast {
  /** The special's id (its icon). */
  id: string;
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

/**
 * practice: the dev playground (any class, any room, nothing saved).
 * encounter: a real fight for the selected hero. The server picked the seed and the hero's stats,
 * and checks the result when it ends (see finishEncounter).
 */
export type CombatMode = 'practice' | 'encounter';

/** A server-checked fight in progress. */
export interface EncounterRun {
  encounter: Encounter;
  battleId: string;
  heroSpec: HeroStats['spec'];
  /** Auto state when the fight began (the replay starts from it). */
  startAuto: boolean;
  /** Set for a Tavern adventure's fight (its result goes back to the Tipsy Hen). */
  adventure?: ActiveAdventureDto;
  /** Set for a dungeon room's fight (its result goes back to the run). */
  dungeon?: DungeonRunDto;
}

export type ResultStatus = 'idle' | 'sending' | 'done' | 'error';

interface CombatState {
  /** Increments on every (re)start so views reset their animations. */
  runId: number;
  mode: CombatMode;
  run: EncounterRun | null;
  /** Asking the server for a new fight. */
  starting: boolean;
  startError: string | null;
  resultStatus: ResultStatus;
  scenario: Scenario;
  seed: number;
  speed: Speed;
  /** The player picked a speed themselves: leave it alone from then on. */
  speedChosen: boolean;
  auto: boolean;
  fighters: Record<string, FighterState>;
  enemyIds: string[];
  targetId: string | null;
  abilities: AbilityState[];
  casts: Record<string, Cast>;
  stunned: Record<string, boolean>;
  /** Active statuses per fighter, with their end time (and barrier strength). */
  statuses: Record<string, Partial<Record<StatusId, { until: number; amount?: number }>>>;
  /** The hero's summons that have appeared this fight, in order. */
  summonIds: string[];
  /** Enemies' summons (adds) that have appeared this fight, in order. */
  addIds: string[];
  /** A fight changing gear ("King Grubbert throws his crown!"): shown as a banner. */
  phase: { id: number; text: string } | null;
  heroClass: HeroClass;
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

  start: (opts?: { scenarioKey?: string; seed?: number; heroClass?: HeroClass }) => void;
  /** Fight the Tavern adventure the hero has arrived at (or resume that fight). */
  startAdventure: () => Promise<void>;
  /** The Tavern's verdict on an adventure fight. */
  adventureResult: TavernFightResultDto | null;
  /** Fight the current room of the dungeon run (or resume that fight). */
  startDungeon: () => Promise<void>;
  /** The run's verdict on a room fight. */
  dungeonResult: DungeonRoomResultDto | null;
  /** Send the finished fight to the server (safe to retry: the server pays out once). */
  submitResult: () => Promise<void>;
  /** Leaving the screen: back to an idle practice fight. */
  leave: () => void;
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
const STATUS_LABEL: Record<StatusId, string> = {
  burn: 'BURNING',
  chill: 'CHILLED',
  blind: 'BLINDED',
  evasive: 'EVASIVE',
  barrier: 'BARRIER',
  empowered: 'EMPOWERED',
  hasted: 'HASTED',
  fortified: 'FORTIFIED',
  bleed: 'BLEEDING',
  poison: 'POISONED',
  vulnerable: 'VULNERABLE',
  weakened: 'WEAKENED',
  focused: 'FOCUSED',
  lifesteal: 'LIFESTEAL',
  grudge: 'GRUDGE',
  cursed: 'CURSED',
  hallowed: 'HALLOWED',
};
const DOT_VERB: Record<string, string> = { burn: 'burns', bleed: 'bleeds', poison: 'suffers from poison' };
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

/** The room-track shape of an encounter. */
export function encounterScenario(e: Encounter): Scenario {
  return { key: e.key, label: e.name, description: e.description, enemies: e.enemies };
}

function fresh(scenario: Scenario, seed: number, auto: boolean, heroClass: HeroClass, run: EncounterRun | null = null) {
  battle = new Battle(
    run
      ? encounterSetup(run.encounter, run.heroSpec, seed, { autoAbilities: auto })
      : scenarioSetup(scenario, seed, { autoAbilities: auto, heroClass }),
  );
  const start = battle.events[0];
  if (start?.type !== 'BATTLE_START') throw new Error('Battle log must open with BATTLE_START');
  const visual: Record<string, { rig: string; size: number; rank?: EnemyRank }> = { hero: { rig: HERO_CLASSES[heroClass].rig, size: 1 } };
  for (const e of scenario.enemies as Encounter['enemies']) {
    // Elites and mini-bosses stand a little taller than the enemy they're built on.
    const grow = e.rank === 'miniboss' ? 1.3 : e.rank === 'elite' ? 1.12 : 1;
    visual[e.id] = { rig: encounterRig(ENEMIES[e.key].rig, e.name), size: ((ENEMIES[e.key] as { size?: number }).size ?? 1) * grow, ...(e.rank ? { rank: e.rank } : {}) };
  }

  const fighters: Record<string, FighterState> = {};
  for (const c of start.combatants) {
    fighters[c.id] = { id: c.id, name: c.name, team: c.team, hp: c.hp, maxHp: c.maxHp, style: c.style, ...visual[c.id]! };
  }
  const hero = start.combatants.find((c) => c.team === 'hero')!;
  return {
    mode: (run ? 'encounter' : 'practice') as CombatMode,
    run,
    adventureResult: null,
    dungeonResult: null,
    resultStatus: 'idle' as ResultStatus,
    scenario,
    seed,
    fighters,
    enemyIds: start.combatants.filter((c) => c.team === 'enemy').map((c) => c.id),
    targetId: start.targetId,
    abilities: hero.abilities.map((a) => ({ ...a })),
    casts: {},
    stunned: {},
    statuses: {},
    summonIds: [] as string[],
    addIds: [] as string[],
    phase: null,
    heroClass,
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

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/** One readable line per event worth reading. */
function describe(e: CombatEvent, s: CombatState): Omit<LogEntry, 'id' | 't'> | null {
  const name = (id: string) => (s.fighters[id]?.name ?? id).split(' the ')[0]!;
  const ability = (id?: string) => s.abilities.find((a) => a.id === id)?.name;
  switch (e.type) {
    case 'ATTACK': {
      if (e.kind === 'dot')
        return { text: `${name(e.targetId)} ${DOT_VERB[e.actionId ?? ''] ?? 'burns'} for ${e.damage}.`, tone: e.targetId === 'hero' ? 'bad' : 'good' };
      const hero = e.sourceId === 'hero';
      const what =
        e.kind === 'special' ? s.casts[e.sourceId]?.name : e.kind === 'ability' ? (ability(e.actionId) ?? 'an ability') : undefined;
      if (e.dodged) return { text: `${name(e.targetId)} dodges ${name(e.sourceId)}'s ${what ?? 'attack'}.`, tone: hero ? 'bad' : 'good' };
      const by = e.kind === 'counter' ? `${name(e.sourceId)} strikes back and` : what ? `${name(e.sourceId)}'s ${what}` : name(e.sourceId);
      const crit = e.critical ? ' Critical hit!' : '';
      const blocked = e.blocked ? ' (blocked)' : '';
      // A damage-free special (Audit) lands rather than hits; its effects get their own lines.
      if (e.kind === 'special' && e.damage === 0 && !e.absorbed) return { text: `${by} lands on ${name(e.targetId)}.`, tone: 'warn' };
      // One hit of a many-hit special, by its line ("Road tax: The Tax Collector hits you for 8.").
      const line = e.label ? `${e.label}: ` : '';
      return {
        text: `${line}${by} hits ${name(e.targetId)} for ${e.damage}${blocked}.${crit}`,
        tone: e.kind === 'special' ? 'warn' : hero ? 'good' : 'bad',
      };
    }
    case 'SUMMONED':
      if (e.summon.team === 'enemy') return { text: `${name(e.sourceId)} calls ${article(e.summon.name)} ${e.summon.name}!`, tone: 'bad' };
      return { text: `${name(e.sourceId)} summons ${article(e.summon.name)} ${e.summon.name}!${e.taunt ? ' Every enemy is furious with it.' : ''}`, tone: 'good' };
    case 'DESPAWNED':
      return { text: `${name(e.targetId)} ${s.fighters[e.targetId]?.team === 'enemy' ? 'clocks off.' : 'wanders off.'}`, tone: 'normal' };
    case 'PHASE':
      return { text: e.name, tone: 'warn' };
    case 'WARDED':
      return {
        text: e.effect === 'dispel' ? `${name(e.targetId)} is exempt: nothing is stripped.` : `${name(e.targetId)} is exempt: the ${e.effect} doesn't take.`,
        tone: e.targetId === 'hero' ? 'good' : 'bad',
      };
    case 'FIZZLED':
      return { text: `${name(e.sourceId)}: "${e.text}"`, tone: 'good' };
    case 'DOWNED':
      return e.durability > 0
        ? { text: `${name(e.targetId)} collapses into a pile. It's twitching.`, tone: 'warn' }
        : { text: `${name(e.targetId)} goes down… but not out.`, tone: 'warn' };
    case 'REASSEMBLED':
      if (e.byId) return { text: `${name(e.byId)} gets ${name(e.targetId)} back on its feet!`, tone: 'bad' };
      if (e.missing?.length) return { text: `${name(e.targetId)} pulls himself together, minus ${e.missing.length} ${e.missing.length === 1 ? 'piece' : 'pieces'}.`, tone: 'warn' };
      return { text: `${name(e.targetId)} gets back up.`, tone: e.targetId === 'hero' ? 'good' : 'bad' };
    case 'SPLIT':
      return { text: `${name(e.targetId)} falls to pieces. The pieces keep fighting!`, tone: 'warn' };
    case 'STATUS_ENDED':
      if (e.reason === 'lifted') return { text: `The ${STATUS_NAME[e.status] ?? e.status} on ${name(e.targetId)} lifts.`, tone: e.targetId === 'hero' ? 'good' : 'bad' };
      return e.reason === 'dispelled' ? { text: `${name(e.targetId)} loses ${STATUS_NAME[e.status] ?? e.status}.`, tone: e.targetId === 'hero' ? 'bad' : 'good' } : null;
    case 'STATUS_APPLIED': {
      const what: Record<string, string> = {
        burn: 'is on fire',
        chill: 'is chilled and slowed',
        blind: 'is blinded',
        evasive: 'becomes very hard to hit',
        barrier: `is shielded (${e.amount ?? 0})`,
        empowered: `hits ${e.amount ?? 0}% harder`,
        hasted: `attacks ${e.amount ?? 0}% faster`,
        fortified: `takes ${e.amount ?? 0}% less damage`,
        bleed: 'is bleeding',
        poison: `is poisoned${e.stacks && e.stacks > 1 ? ` (×${e.stacks})` : ''}`,
        vulnerable: `takes ${e.amount ?? 0}% more damage`,
        weakened: `deals ${e.amount ?? 0}% less damage`,
        focused: `gets +${e.amount ?? 0}% critical chance`,
        lifesteal: `heals for ${e.amount ?? 0}% of damage dealt`,
        grudge: 'is holding a grudge',
        cursed: `is cursed: ${e.amount ?? 0}% less healing`,
        hallowed: 'is hallowed: it stays down',
      };
      const good = BUFF_STATUSES.includes(e.status) ? e.targetId === 'hero' : e.targetId !== 'hero';
      return { text: `${name(e.targetId)} ${what[e.status]}.`, tone: good ? 'good' : 'bad' };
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
  speedChosen: false,
  auto: true,
  cleared: [],
  starting: false,
  startError: null,
  ...fresh(SCENARIOS[0]!, randomSeed(), true, 'warrior'),

  removeFloater: (id) => set((s) => ({ floaters: s.floaters.filter((f) => f.id !== id) })),
  setNow: (now) => set({ now }),
  finish: (outcome) => {
    set((s) => ({
      outcome,
      cleared: outcome === 'victory' && !s.cleared.includes(s.scenario.key) ? [...s.cleared, s.scenario.key] : s.cleared,
    }));
    if (get().mode === 'encounter') void get().submitResult();
  },

  start: ({ scenarioKey, seed, heroClass } = {}) => {
    const s = get();
    const scenario = SCENARIOS.find((x) => x.key === scenarioKey) ?? s.scenario;
    set({ ...fresh(scenario, seed ?? randomSeed(), s.auto, heroClass ?? s.heroClass), runId: s.runId + 1 });
  },

  startAdventure: async () => {
    const hero = useHero.getState().hero;
    if (!hero || get().starting) return;
    set({ starting: true, startError: null });
    try {
      const res = await api.tavernFight(hero.id);
      const a = res.adventure;
      const encounter = adventureEncounter(
        { templateId: a.templateId, tier: a.tier as AdventureTier, specialization: a.specialization as Specialization },
        a.level,
        a.foeLevels,
      );
      const s = get();
      const run: EncounterRun = { encounter, battleId: res.battleId, heroSpec: res.hero as HeroStats['spec'], startAuto: s.auto, adventure: a };
      set({ ...fresh(encounterScenario(encounter), res.seed, s.auto, hero.look.cls as HeroClass, run), runId: s.runId + 1, starting: false });
    } catch (err) {
      set({ starting: false, startError: err instanceof ApiError ? err.message : "Can't reach the Guild. Check your connection." });
    }
  },

  startDungeon: async () => {
    const hero = useHero.getState().hero;
    if (!hero || get().starting) return;
    set({ starting: true, startError: null });
    try {
      const res = await api.dungeonFight(hero.id);
      const def = DUNGEON_BY_KEY[res.run.dungeon];
      const room = res.run.rooms[res.run.room];
      if (!def || !room) throw new Error('Unknown dungeon room');
      const encounter = dungeonEncounter(def, room.id, res.run.intro, res.run.foeLevels, res.run.flags.map((f) => f.id));
      const s = get();
      const run: EncounterRun = { encounter, battleId: res.battleId, heroSpec: res.hero as HeroStats['spec'], startAuto: s.auto, dungeon: res.run };
      // The intro run plays at normal speed so it can be followed; after that, 2× unless the player chose.
      const speed: Speed = s.speedChosen ? s.speed : res.run.intro ? 1 : 2;
      set({ ...fresh(encounterScenario(encounter), res.seed, s.auto, hero.look.cls as HeroClass, run), runId: s.runId + 1, starting: false, speed });
    } catch (err) {
      set({ starting: false, startError: err instanceof ApiError ? err.message : "Can't reach the Guild. Check your connection." });
    }
  },

  leave: () => {
    const s = get();
    if (s.mode !== 'encounter') return;
    set({ ...fresh(SCENARIOS[0]!, randomSeed(), s.auto, s.heroClass), runId: s.runId + 1, startError: null, starting: false, paused: false });
  },

  submitResult: async () => {
    const s = get();
    const hero = useHero.getState().hero;
    if (s.mode !== 'encounter' || !s.run || !battle?.finished || !hero || s.resultStatus === 'sending' || s.resultStatus === 'done') return;
    const runId = s.runId;
    set({ resultStatus: 'sending' });
    try {
      const { actions } = battle.runToEnd();
      if (s.run.dungeon) {
        const r = await api.dungeonFinish(hero.id, s.run.battleId, { actions, autoAbilities: s.run.startAuto });
        if (get().runId !== runId) return;
        set({ dungeonResult: r, resultStatus: 'done' });
        useHero.getState().applyBattleResult({
          battleId: s.run.battleId,
          encounter: s.run.encounter.key,
          outcome: r.outcome,
          rewards: r.rewards,
          levelBefore: r.levelBefore,
          levelAfter: r.levelAfter,
          hero: r.dungeons.hero,
        });
        useDungeons.getState().apply(r.dungeons);
        return;
      }
      if (s.run.adventure) {
        const r = await api.tavernFinish(hero.id, s.run.battleId, { actions, autoAbilities: s.run.startAuto });
        if (get().runId !== runId) return;
        set({ adventureResult: r, resultStatus: 'done' });
        useHero.getState().applyBattleResult({
          battleId: r.battleId ?? s.run.battleId,
          encounter: s.run.encounter.key,
          outcome: r.outcome,
          rewards: r.rewards,
          levelBefore: r.levelBefore,
          levelAfter: r.levelAfter,
          hero: r.tavern.hero,
        });
        useTavern.getState().showResult(r, s.run.adventure);
        return;
      }
    } catch {
      if (get().runId === runId) set({ resultStatus: 'error' });
    }
  },

  setSpeed: (speed) => set({ speed, speedChosen: true }),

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

/** The last strip shown (target@time), so one dispel shows one floater. */
let lastStrip = '';

/** Statuses by name, for the log. */
const STATUS_NAME: Partial<Record<StatusId, string>> = {
  evasive: 'Evasion',
  barrier: 'their barrier',
  empowered: 'their extra damage',
  hasted: 'their extra speed',
  fortified: 'their toughness',
  focused: 'their focus',
  lifesteal: 'their lifesteal',
  grudge: 'their grudge',
  cursed: 'curse',
};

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
          } else if (e.kind === 'dot') {
            out.push(floater(e.targetId, `-${e.damage}`, 'dot'));
          } else {
            const kind: FloaterKind = e.kind === 'special' ? 'warn' : e.critical ? 'crit' : e.kind === 'ability' ? 'big' : 'damage';
            // Damage-free abilities (Battle Cry) show their stun/status instead of a "-0".
            if (e.damage > 0 || (!e.absorbed && e.kind === 'basic')) out.push(floater(e.targetId, `-${e.damage}${e.critical ? '!' : ''}`, kind));
          }
          if (e.absorbed) out.push(floater(e.targetId, `(${e.absorbed})`, 'status'));
          const pile = s.fighters[e.targetId]?.downed;
          if (pile && e.pileLeft !== undefined) {
            return {
              fighters: { ...s.fighters, [e.targetId]: { ...s.fighters[e.targetId]!, downed: { ...pile, taken: pile.durability - e.pileLeft } } },
              floaters: addFloaters(s.floaters, out),
            };
          }
          // A many-hit special names each hit ("Road tax", "Processing fee"…).
          if (e.label) out.push(floater(e.targetId, e.label, 'info'));
          const casts = { ...s.casts };
          if (e.kind === 'special') delete casts[e.sourceId];
          return { ...hpUpdate(e.targetId, e.targetHp), casts, floaters: addFloaters(s.floaters, out) };
        }
        case 'HEAL':
          return { ...hpUpdate(e.targetId, e.targetHp), floaters: addFloaters(s.floaters, [floater(e.targetId, `+${e.amount}`, 'heal')]) };
        case 'ABILITY_USED':
          return { abilities: s.abilities.map((a) => (a.id === e.abilityId ? { ...a, readyAt: e.readyAt } : a)) };
        case 'COOLDOWNS':
          if (e.sourceId !== 'hero') return {};
          return { abilities: s.abilities.map((a) => (e.readyAt[a.id] !== undefined ? { ...a, readyAt: e.readyAt[a.id]! } : a)) };
        case 'CHARGE':
          return {
            casts: { ...s.casts, [e.sourceId]: { id: e.specialId, name: e.name, start: e.timestamp, impactAt: e.impactAt } },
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
          // A broken pile is no longer downed.
          const f = s.fighters[e.targetId];
          const fighters = f?.downed ? { ...s.fighters, [e.targetId]: { ...f, downed: undefined } } : s.fighters;
          return { casts, fighters, stunned: { ...s.stunned, [e.targetId]: false }, statuses: { ...s.statuses, [e.targetId]: {} } };
        }
        case 'STATUS_APPLIED': {
          const label = STATUS_LABEL[e.status];
          return {
            statuses: { ...s.statuses, [e.targetId]: { ...s.statuses[e.targetId], [e.status]: { until: e.until, amount: e.amount } } },
            floaters: label ? addFloaters(s.floaters, [floater(e.targetId, label, 'status')]) : s.floaters,
          };
        }
        case 'STATUS_ENDED': {
          const mine = { ...s.statuses[e.targetId] };
          delete mine[e.status];
          // Several buffs stripped at once say so once.
          const stripped = e.reason === 'dispelled' && lastStrip !== `${e.targetId}@${e.timestamp}`;
          if (stripped) lastStrip = `${e.targetId}@${e.timestamp}`;
          return { statuses: { ...s.statuses, [e.targetId]: mine }, ...(stripped ? { floaters: addFloaters(s.floaters, [floater(e.targetId, 'STRIPPED', 'warn')]) } : {}) };
        }
        case 'WARDED':
          return { floaters: addFloaters(s.floaters, [floater(e.targetId, 'EXEMPT', 'info')]) };
        case 'FIZZLED': {
          const casts = { ...s.casts };
          delete casts[e.sourceId];
          return { casts, floaters: addFloaters(s.floaters, [floater(e.sourceId, e.text, 'info')]) };
        }
        case 'SUMMONED': {
          const c = e.summon;
          const add = c.team === 'enemy';
          const fighters = {
            ...s.fighters,
            [c.id]: { id: c.id, name: c.name, team: c.team, hp: c.hp, maxHp: c.maxHp, style: c.style, rig: c.rig ?? (add ? 'goblin' : 'chicken'), size: 1, summon: true },
          };
          // A summoning special is done once its summons arrive (no hit lands to clear the cast).
          const casts = { ...s.casts };
          delete casts[e.sourceId];
          return add ? { fighters, casts, addIds: [...s.addIds, c.id] } : { fighters, casts, summonIds: [...s.summonIds, c.id] };
        }
        case 'PHASE':
          return {
            phase: { id: (s.phase?.id ?? 0) + 1, text: e.name },
            floaters: addFloaters(s.floaters, [floater(e.sourceId, 'ENRAGED', 'warn')]),
          };
        case 'DESPAWNED':
          return { fighters: { ...s.fighters, [e.targetId]: { ...s.fighters[e.targetId]!, gone: true } } };
        case 'DOWNED': {
          const casts = { ...s.casts };
          delete casts[e.targetId];
          const f = s.fighters[e.targetId]!;
          return {
            casts,
            stunned: { ...s.stunned, [e.targetId]: false },
            fighters: { ...s.fighters, [e.targetId]: { ...f, hp: 0, downed: { from: e.timestamp, until: e.until, durability: e.durability, taken: 0 } } },
            floaters: addFloaters(s.floaters, [floater(e.targetId, e.durability > 0 ? 'REASSEMBLING…' : 'NOT YET…', 'warn')]),
          };
        }
        case 'REASSEMBLED': {
          const f = s.fighters[e.targetId]!;
          const { downed: _d, split: _s, ...rest } = f;
          return {
            statuses: { ...s.statuses, [e.targetId]: {} },
            fighters: { ...s.fighters, [e.targetId]: { ...rest, hp: e.hp, ...(e.missing ? { missing: e.missing } : {}) } },
            floaters: addFloaters(s.floaters, [floater(e.targetId, e.byId ? 'REHIRED' : 'BACK UP', 'warn')]),
          };
        }
        case 'SPLIT': {
          const casts = { ...s.casts };
          delete casts[e.targetId];
          return {
            casts,
            stunned: { ...s.stunned, [e.targetId]: false },
            statuses: { ...s.statuses, [e.targetId]: {} },
            fighters: { ...s.fighters, [e.targetId]: { ...s.fighters[e.targetId]!, split: { from: e.timestamp, until: e.until } } },
          };
        }
        default:
          return {};
      }
    });
}

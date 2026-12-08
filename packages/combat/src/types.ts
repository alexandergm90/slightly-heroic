export type Team = 'hero' | 'enemy';

/** Static stats for one combatant entering a battle. */
export interface CombatantSpec {
  id: string;
  name: string;
  team: Team;
  maxHp: number;
  damageMin: number;
  damageMax: number;
  /** Time between basic attacks, in ms. */
  attackIntervalMs: number;
  /** 0..1. Defaults to 0. */
  critChance?: number;
  /** Damage multiplier on a crit. Defaults to 1.5. */
  critMultiplier?: number;
  /** Optional HP to start at (defaults to maxHp). */
  hp?: number;
}

export interface BattleSetup {
  combatants: CombatantSpec[];
  seed: number;
  /**
   * Delay before anyone acts, so the renderer can play an "enter combat"
   * beat. Defaults to 800 ms.
   */
  openingDelayMs?: number;
  /** Hard stop so a broken setup can never loop forever. Defaults to 5 min. */
  maxDurationMs?: number;
}

/** Live state of a combatant during simulation. */
export interface CombatantState {
  spec: Readonly<CombatantSpec>;
  hp: number;
  alive: boolean;
  /** Battle time (ms) of this combatant's next basic attack. */
  nextAttackAt: number;
}

export type BattleOutcome = 'victory' | 'defeat' | 'timeout';

interface BaseEvent {
  /** Battle time in ms when the event resolves (the moment of impact). */
  timestamp: number;
  /** Monotonic index, so events with the same timestamp keep a stable order. */
  seq: number;
}

export interface BattleStartEvent extends BaseEvent {
  type: 'BATTLE_START';
  combatants: { id: string; name: string; team: Team; hp: number; maxHp: number }[];
}

export interface AttackEvent extends BaseEvent {
  type: 'ATTACK';
  sourceId: string;
  targetId: string;
  damage: number;
  critical: boolean;
  targetHp: number;
}

export interface DeathEvent extends BaseEvent {
  type: 'DEATH';
  targetId: string;
  killerId: string;
}

export interface BattleEndEvent extends BaseEvent {
  type: 'BATTLE_END';
  outcome: BattleOutcome;
}

export type CombatEvent = BattleStartEvent | AttackEvent | DeathEvent | BattleEndEvent;

export interface BattleResult {
  outcome: BattleOutcome;
  durationMs: number;
  events: CombatEvent[];
  seed: number;
}

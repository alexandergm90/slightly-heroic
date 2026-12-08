export type Team = 'hero' | 'enemy';
export type AttackStyle = 'melee' | 'ranged';

/** What an ability (or an enemy special) does when it lands. */
export interface AbilityEffect {
  /** Multiplier on a basic-attack damage roll. 0 or absent = no damage. */
  damageMultiplier?: number;
  /** Stuns the target for this long (ms). Interrupts wind-ups and charges. */
  stunMs?: number;
  /** Heals the user for this fraction of max HP. */
  healPercent?: number;
}

export interface AbilitySpec extends AbilityEffect {
  id: string;
  name: string;
  cooldownMs: number;
  /** Delay between pressing the button and the effect landing. */
  windupMs: number;
  /** Self-targeted abilities (heals) ignore the current target. */
  targetSelf?: boolean;
  /** Ready this long after the battle starts (defaults to 0: ready at once). */
  initialCooldownMs?: number;
}

/**
 * A telegraphed enemy attack: a visible charge bar the player can react to
 * (interrupt with a stun, heal, or tank it).
 */
export interface SpecialSpec extends AbilityEffect {
  id: string;
  name: string;
  /** How long the charge bar runs before the hit lands. */
  chargeMs: number;
  cooldownMs: number;
  /** First charge starts this long into the fight. */
  firstAtMs: number;
}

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
  /** Basic-attack wind-up (lean back / draw bow) before the hit lands. Default 380 melee, 650 ranged. */
  windupMs?: number;
  style?: AttackStyle;
  /** 0..1. Defaults to 0. */
  critChance?: number;
  /** Damage multiplier on a crit. Defaults to 1.75. */
  critMultiplier?: number;
  /** 0..1 chance to avoid a hit entirely. */
  dodgeChance?: number;
  /** 0..1 chance to block, halving the damage. */
  blockChance?: number;
  abilities?: AbilitySpec[];
  special?: SpecialSpec;
  /** Optional HP to start at (defaults to maxHp). */
  hp?: number;
}

/** Something the player did, at a battle time. Replaying the same actions reproduces the battle. */
export type PlayerAction =
  | { at: number; type: 'USE_ABILITY'; abilityId: string }
  | { at: number; type: 'SET_TARGET'; targetId: string }
  | { at: number; type: 'SET_AUTO'; enabled: boolean };

export interface BattleSetup {
  combatants: CombatantSpec[];
  seed: number;
  /** Delay before anyone acts, so the renderer can play an "enter combat" beat. Defaults to 800 ms. */
  openingDelayMs?: number;
  /** Hard stop so a broken setup can never loop forever. Defaults to 5 min. */
  maxDurationMs?: number;
  /** Hero casts abilities by itself. Defaults to true. */
  autoAbilities?: boolean;
  /** Pre-recorded player actions (server-side replay). Live clients use Battle.act(). */
  actions?: PlayerAction[];
}

export type BattleOutcome = 'victory' | 'defeat' | 'timeout';
export type AttackKind = 'basic' | 'ability' | 'special';

interface BaseEvent {
  /** Battle time in ms. */
  timestamp: number;
  /** Monotonic index, so events with the same timestamp keep a stable order. */
  seq: number;
}

export interface BattleStartEvent extends BaseEvent {
  type: 'BATTLE_START';
  combatants: {
    id: string;
    name: string;
    team: Team;
    hp: number;
    maxHp: number;
    style: AttackStyle;
    abilities: { id: string; name: string; cooldownMs: number; readyAt: number }[];
  }[];
  targetId: string | null;
  autoAbilities: boolean;
}

/** An attack has started; it lands at `impactAt` unless interrupted. Renderers start the swing here. */
export interface WindupEvent extends BaseEvent {
  type: 'WINDUP';
  sourceId: string;
  targetId: string;
  kind: AttackKind;
  /** Ability or special id when kind !== 'basic'. */
  actionId?: string;
  impactAt: number;
  /** Already rolled, so the renderer can play "eyes widen" before a crit. */
  critical: boolean;
}

/** An enemy started charging a telegraphed special. */
export interface ChargeEvent extends BaseEvent {
  type: 'CHARGE';
  sourceId: string;
  targetId: string;
  specialId: string;
  name: string;
  impactAt: number;
}

export interface AttackEvent extends BaseEvent {
  type: 'ATTACK';
  sourceId: string;
  targetId: string;
  kind: AttackKind;
  actionId?: string;
  damage: number;
  critical: boolean;
  dodged: boolean;
  blocked: boolean;
  targetHp: number;
}

export interface HealEvent extends BaseEvent {
  type: 'HEAL';
  sourceId: string;
  targetId: string;
  actionId?: string;
  amount: number;
  targetHp: number;
}

export interface AbilityUsedEvent extends BaseEvent {
  type: 'ABILITY_USED';
  sourceId: string;
  abilityId: string;
  readyAt: number;
  auto: boolean;
}

export interface StunEvent extends BaseEvent {
  type: 'STUNNED';
  targetId: string;
  sourceId: string;
  until: number;
}

export interface StunEndEvent extends BaseEvent {
  type: 'STUN_END';
  targetId: string;
}

export interface InterruptEvent extends BaseEvent {
  type: 'INTERRUPTED';
  /** Whose wind-up or charge was cancelled. */
  sourceId: string;
  kind: AttackKind;
  actionId?: string;
}

export interface TargetEvent extends BaseEvent {
  type: 'TARGET_CHANGED';
  targetId: string;
}

export interface AutoEvent extends BaseEvent {
  type: 'AUTO_CHANGED';
  enabled: boolean;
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

export type CombatEvent =
  | BattleStartEvent
  | WindupEvent
  | ChargeEvent
  | AttackEvent
  | HealEvent
  | AbilityUsedEvent
  | StunEvent
  | StunEndEvent
  | InterruptEvent
  | TargetEvent
  | AutoEvent
  | DeathEvent
  | BattleEndEvent;

export interface BattleResult {
  outcome: BattleOutcome;
  durationMs: number;
  events: CombatEvent[];
  seed: number;
  /** Every player action that was applied, with its battle time. Feed back in to replay. */
  actions: PlayerAction[];
}

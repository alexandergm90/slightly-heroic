export type Team = 'hero' | 'enemy';
export type AttackStyle = 'melee' | 'ranged';

/**
 * Timed effects on a fighter.
 * - burn: takes `tickDamage` every `tickMs`.
 * - chill: attacks 50% slower.
 * - blind: 70% of its attacks (basic and specials) miss.
 * - evasive: dodges every incoming hit, specials included.
 * - barrier: absorbs damage up to `absorbPercent` of max HP.
 */
export type StatusId = 'burn' | 'chill' | 'blind' | 'evasive' | 'barrier';

export interface StatusSpec {
  id: StatusId;
  durationMs: number;
  tickDamage?: number;
  /** Defaults to 1000. */
  tickMs?: number;
  absorbPercent?: number;
}

/** A temporary ally (the Ranger's chicken). Taunting summons draw every enemy's attacks. */
export interface SummonSpec {
  id: string;
  name: string;
  maxHp: number;
  damageMin: number;
  damageMax: number;
  attackIntervalMs: number;
  windupMs?: number;
  durationMs: number;
  taunt?: boolean;
}

/** What an ability (or an enemy special) does when it lands. */
export interface AbilityEffect {
  /** Multiplier on a basic-attack damage roll. 0 or absent = no damage. */
  damageMultiplier?: number;
  /** Stuns the target for this long (ms). Interrupts wind-ups and charges. */
  stunMs?: number;
  /** Heals the user for this fraction of max HP. */
  healPercent?: number;
  /** Strikes this many times (defaults to 1), `hitIntervalMs` apart. Each hit rolls its own crit. */
  hits?: number;
  /** Defaults to 160. */
  hitIntervalMs?: number;
  /** Hits every living enemy instead of just the target. */
  area?: boolean;
  /** Also hits this many enemies standing behind the target. */
  pierce?: number;
  /** Damage multiplier on the pierced targets. Defaults to 0.7. */
  pierceMultiplier?: number;
  /** Applied to everyone the effect hits (unless they dodge). */
  status?: StatusSpec;
  /** Applied to the user (self-targeted abilities). */
  selfStatus?: StatusSpec;
  summon?: SummonSpec;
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
  /** Auto only casts it below this fraction of max HP (heals default to 0.5). */
  autoBelowHp?: number;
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
  /** Set by the engine for summoned allies. */
  summon?: boolean;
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
/** `dot` = a damage-over-time tick (burn); it has no wind-up. */
export type AttackKind = 'basic' | 'ability' | 'special' | 'dot';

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
  /** Multi-hit abilities: how many strikes follow, `hitIntervalMs` apart (first lands at impactAt). */
  hits?: number;
  hitIntervalMs?: number;
  /** Hits every enemy. */
  area?: boolean;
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
  /** Which strike of a multi-hit ability (0 = first). */
  hitIndex?: number;
  /** Damage soaked by a barrier (not included in `damage`). */
  absorbed?: number;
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

export interface StatusAppliedEvent extends BaseEvent {
  type: 'STATUS_APPLIED';
  targetId: string;
  sourceId: string;
  status: StatusId;
  until: number;
  /** Barrier: absorb amount. Burn: damage per tick. */
  amount?: number;
}

export interface StatusEndedEvent extends BaseEvent {
  type: 'STATUS_ENDED';
  targetId: string;
  status: StatusId;
  /** `broken`: a barrier was used up. */
  reason: 'expired' | 'broken';
}

export interface SummonedEvent extends BaseEvent {
  type: 'SUMMONED';
  sourceId: string;
  summon: { id: string; name: string; hp: number; maxHp: number; team: Team; style: AttackStyle };
  until: number;
  taunt: boolean;
}

/** A summon's time ran out (it leaves; it didn't die). */
export interface DespawnedEvent extends BaseEvent {
  type: 'DESPAWNED';
  targetId: string;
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
  | StatusAppliedEvent
  | StatusEndedEvent
  | SummonedEvent
  | DespawnedEvent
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

export type Team = 'hero' | 'enemy';
export type AttackStyle = 'melee' | 'ranged';

/**
 * Timed effects on a fighter.
 * - burn: takes `tickDamage` every `tickMs`.
 * - chill: attacks 50% slower.
 * - blind: 70% of its attacks (basic and specials) miss.
 * - evasive: dodges every incoming hit, specials included.
 * - barrier: absorbs damage up to `absorbPercent` of max HP.
 * - bleed: like burn (its own look).
 * - poison: like burn, but stacks (up to `maxStacks`); every application adds stacks and refreshes it.
 * Timed buffs and debuffs (`percent` says how strong):
 * - empowered: deals `percent` more damage (direct hits).
 * - hasted: attacks `percent` faster.
 * - fortified: takes `percent` less damage (after armour, damage over time too).
 * - vulnerable: takes `percent` more damage (damage over time too).
 * - weakened: deals `percent` less damage (direct hits).
 * - focused: `percent` more crit chance.
 * - lifesteal: heals for `percent` of the direct damage it deals.
 * - grudge: every direct hit taken is answered with a counter-attack for `percent` of a basic hit.
 * Healing reduction (they multiply, and all of it together stops at HEAL_CUT_CAP; burning also halves healing):
 * - cursed: heals `percent` less (on heroes, from enemy curses).
 * - hallowed: heals `percent` less (on enemies, from gear); an enemy that falls hallowed doesn't reassemble.
 */
export type StatusId =
  | 'burn'
  | 'bleed'
  | 'poison'
  | 'chill'
  | 'blind'
  | 'evasive'
  | 'barrier'
  | 'empowered'
  | 'hasted'
  | 'fortified'
  | 'vulnerable'
  | 'weakened'
  | 'focused'
  | 'lifesteal'
  | 'grudge'
  | 'cursed'
  | 'hallowed';

/** Statuses that help whoever has them. */
export const BUFF_STATUSES: readonly StatusId[] = ['evasive', 'barrier', 'empowered', 'hasted', 'fortified', 'focused', 'lifesteal', 'grudge'];
/** Damage-over-time statuses. */
export const DOT_STATUSES: readonly StatusId[] = ['burn', 'bleed', 'poison'];
/** Burning halves the healing its target receives. */
export const BURN_HEAL_CUT = 0.5;
/** All healing reduction together never cuts more than this. */
export const HEAL_CUT_CAP = 0.75;
/** Poison stops stacking here. */
export const MAX_POISON_STACKS = 5;

export interface StatusSpec {
  id: StatusId;
  durationMs: number;
  tickDamage?: number;
  /** Damage over time scaled to the source: each tick deals this share of its average basic hit (instead of `tickDamage`). */
  tickPercent?: number;
  /** Defaults to 1000. */
  tickMs?: number;
  /** Poison: stacks added per application (default 1). */
  stacks?: number;
  absorbPercent?: number;
  /** Buff strength, 0..1 (empowered, hasted, fortified). */
  percent?: number;
  /** Ends when whoever applied it falls (a curse lifts when its caster dies). */
  linked?: boolean;
}

/**
 * Damage taken by source, as multipliers (default 1): Incorporeal is `{ basicAttack: 0.5 }`.
 * Counters count as basic attacks, enemy specials as abilities.
 */
export interface DamageTaken {
  basicAttack?: number;
  ability?: number;
  damageOverTime?: number;
  summon?: number;
}

/**
 * Gets back up after dying (skeletons): falls into a pile for `delayMs`, then stands at
 * `hpPercent`. The pile can be hit; taking `breakPercent` of max HP breaks it for good. It
 * stays down if it fell burning or hallowed.
 */
export interface ReassembleSpec {
  /** How many times it can get back up. */
  times: number;
  delayMs: number;
  hpPercent: number;
  breakPercent: number;
  /** Applied each time it stands, for the rest of the fight (durationMs 0), its `percent` times the rises so far. */
  onRise?: StatusSpec[];
  /** It can't get back up (a run flag): this is said instead, once, and it stays down. */
  blockedText?: string;
}

/**
 * Falls apart at a health threshold (a phase transition): can't be targeted while its `pieces`
 * fight on, then pulls itself together after `durationMs` or once every piece is destroyed, at
 * `belowHp` minus `hpLossPerPiece` for each piece destroyed (never below `minHp`).
 */
export interface SplitPhaseSpec {
  belowHp: number;
  durationMs: number;
  pieces: SummonSpec[];
  hpLossPerPiece: number;
  /** Defaults to 0.1. */
  minHp?: number;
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
  /** How many arrive at once (defaults to 1). */
  count?: number;
  /** 0..1 chance to block, halving the damage. */
  blockChance?: number;
  /** Which puppet renders it (the engine only passes it on). */
  rig?: string;
  damageTaken?: DamageTaken;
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
  /** Put on whoever it hits: one status, or several. */
  status?: StatusSpec | StatusSpec[];
  /** Applied to the user: on cast for self-targeted abilities, on the first hit landing otherwise. */
  selfStatus?: StatusSpec | StatusSpec[];
  summon?: SummonSpec;
  /** Always a critical hit. */
  alwaysCrit?: boolean;
  /**
   * Strips the target's temporary combat buffs before anything else lands: buff statuses applied
   * during the fight by abilities, items or specials. Statuses from passives (`onStart`, `onLowHp`),
   * gear stats and run blessings stay.
   */
  dispel?: boolean;
  /** Ignores this share (0..1) of the target's armour. */
  armorPierce?: number;
  /** Extra damage multiplier against targets that are low on health, at full health, stunned, or have one of `statuses`. */
  bonusVs?: { multiplier: number; belowHp?: number; fullHp?: boolean; stunned?: boolean; statuses?: StatusId[] };
  /** Ends this damage-over-time on each target hit: all its remaining damage at once, times (1 + bonus). */
  detonate?: { status: StatusId; bonus: number };
  /** Takes this long off the user's other ability cooldowns. */
  cooldownCutMs?: number;
  /** Self-cast: a fallen ally (not a summon) stands back up at this share of max HP. */
  revive?: { hpPercent: number };
}

/**
 * Always-on effects (a hero's equipped passive). Plain stat passives are folded into the
 * combatant's stats before the fight; these are the ones that react to what happens in it.
 */
export interface PassiveSpec {
  id: string;
  name: string;
  /** Applied to yourself when the fight starts. */
  onStart?: StatusSpec[];
  /** Once per fight, the first time HP drops below `belowHp` (0..1). `name` announces it ("Enraged!"). */
  onLowHp?: { belowHp: number; statuses: StatusSpec[]; name?: string };
  /** Sends this share (0..1) of every direct hit taken back to the attacker. */
  reflect?: number;
  /** Every Nth basic attack deals `multiplier` damage. */
  everyNthBasic?: { n: number; multiplier: number };
  /** Your critical hits apply this to the target. */
  onCritApply?: StatusSpec;
  /** Blocking a hit strikes back for this share of a basic hit. */
  counterOnBlock?: number;
  /** Applied to yourself whenever you dodge a hit. */
  onDodge?: StatusSpec[];
  /** Each kill takes this long off every ability cooldown. */
  onKillCooldownCutMs?: number;
  /** Chance (0..1) that an ability doesn't go on cooldown. */
  cooldownRefundChance?: number;
  /** Extra damage multiplier, optionally only for abilities, area abilities, the first ability of the fight, or against some targets. */
  damageBonus?: {
    multiplier: number;
    abilitiesOnly?: boolean;
    areaOnly?: boolean;
    firstAbilityOnly?: boolean;
    vs?: { stunned?: boolean; statuses?: StatusId[] };
    /** Only while the user is at or below this share of max HP. */
    selfBelowHp?: number;
  };
  /** Your damage-over-time of this kind lasts and hurts longer. */
  dotBoost?: { status: StatusId; durationMultiplier: number; damageMultiplier: number };
  /** Extra crit chance on abilities. */
  abilityCritChance?: number;
  /** The first this-many harmful effects from enemies (debuffs, damage over time, a dispel) don't apply. */
  statusWard?: number;
  /** Heals this share of max HP every `everyMs`; with `whileSummons`, only while one of its summons stands. */
  regen?: { percent: number; everyMs: number; whileSummons?: boolean };
  /** Heals for this share of the direct damage it deals (always on). */
  lifesteal?: number;
  /** Applied to every target its direct hits land on. */
  onHitApply?: StatusSpec;
  /** Harmful statuses on it last this many times as long, by status. */
  statusDuration?: Partial<Record<StatusId, number>>;
  /** Stuns on it are this much shorter (adds to the fighter's own). */
  stunResist?: number;
  /** Finishing an enemy (or breaking its pile), with `abilityId` if given, heals this share of max HP. */
  onKillHeal?: { percent: number; abilityId?: string };
  /** Once (see CombatantSpec.cheatDeathSpent): a fatal hit downs it instead, and it gets up after `delayMs` at `hpPercent`. */
  cheatDeath?: { hpPercent: number; delayMs: number };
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
  /** Auto waits until a target qualifies for `bonusVs` (executes). */
  autoForBonus?: boolean;
  /**
   * Reactive: never cast, it fires by itself. `fatal`: once per fight, a hit that would kill
   * leaves the user at 1 HP instead (then `selfStatus` is applied).
   */
  trigger?: 'fatal';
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
  /** On itself instead of the target: a summon, a heal, a buff. */
  targetSelf?: boolean;
  /** Only once its user is at or below this share of max HP (a later phase of the fight). */
  belowHp?: number;
  /** At most once per fight (an interrupted cast comes back). */
  once?: boolean;
  /**
   * A phase transition: once, starts as soon as its `belowHp` is reached (after the fighter's
   * special gap), goes before every other special, and a stun can't cancel it.
   */
  phase?: boolean;
  /** An interrupted `once` special is spent instead of coming back (a heal stunned away). */
  consumedOnInterrupt?: boolean;
  /** Each hit can be dodged and blocked like a basic attack, and can crit. */
  dodgeable?: boolean;
  /** A shield can catch it (half damage), though it can't be dodged: a charge, a lance. */
  blockable?: boolean;
  /** Goes straight through a barrier (Sir Restin's lance): magic shields don't soak it. */
  piercesBarrier?: boolean;
  /** A floater per hit, in order ("Road tax", "Equipment tax", …). The engine passes them on. */
  hitLabels?: string[];
  /** The first cast fizzles when it lands (nothing happens) and this is said instead. */
  fizzleFirst?: string;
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
  /** 0..0.9 share of every incoming hit that armour soaks up (hits still deal at least 1). Defaults to 0. */
  damageReduction?: number;
  /** 0..1: stuns on this combatant are this much shorter (bosses). */
  stunResist?: number;
  /** A phase special starts no sooner than this after the last special landed. Default 3000. */
  specialGapMs?: number;
  passives?: PassiveSpec[];
  abilities?: AbilitySpec[];
  special?: SpecialSpec;
  /**
   * Several specials, used in turn (`special` is the one-special shorthand). Phase specials
   * (`belowHp`) join the rotation when their phase starts; a `once` special goes first when ready.
   */
  specials?: SpecialSpec[];
  /** Optional HP to start at (defaults to maxHp). */
  hp?: number;
  reassemble?: ReassembleSpec;
  splitPhase?: SplitPhaseSpec;
  damageTaken?: DamageTaken;
  /** Its `cheatDeath` passive was used already (it's once per dungeon run, kept on the run). */
  cheatDeathSpent?: boolean;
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
/** `dot` = a damage-over-time tick; `counter` = a strike back (no wind-up either). */
export type AttackKind = 'basic' | 'ability' | 'special' | 'dot' | 'counter';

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
    /** `reactive`: fires by itself (e.g. on a fatal hit), once; can't be pressed. */
    abilities: { id: string; name: string; cooldownMs: number; readyAt: number; reactive?: boolean }[];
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
  /** The special's floater for this hit (`hitLabels`). */
  label?: string;
  /** The target is a bone pile: how much more damage it takes to break. */
  pileLeft?: number;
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

/** Cooldowns moved without a cast (cut by an ability, a kill, a refund). */
export interface CooldownsEvent extends BaseEvent {
  type: 'COOLDOWNS';
  sourceId: string;
  readyAt: Record<string, number>;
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
  /** Barrier: absorb amount. Damage over time: damage per tick. Buffs and debuffs: percent. */
  amount?: number;
  /** Poison: current stacks. */
  stacks?: number;
}

export interface StatusEndedEvent extends BaseEvent {
  type: 'STATUS_ENDED';
  targetId: string;
  status: StatusId;
  /** `broken`: a barrier was used up. `consumed`: detonated. `dispelled`: stripped by an enemy. `lifted`: its caster fell. */
  reason: 'expired' | 'broken' | 'consumed' | 'dispelled' | 'lifted';
}

export interface SummonedEvent extends BaseEvent {
  type: 'SUMMONED';
  sourceId: string;
  summon: { id: string; name: string; hp: number; maxHp: number; team: Team; style: AttackStyle; rig?: string };
  until: number;
  taunt: boolean;
}

/** A fight changes gear: a named low-health passive fired ("King Grubbert loses his temper!"). */
export interface PhaseEvent extends BaseEvent {
  type: 'PHASE';
  sourceId: string;
  name: string;
}

/** A ward (`statusWard`) stopped a harmful effect: a status, or a dispel. */
export interface WardedEvent extends BaseEvent {
  type: 'WARDED';
  targetId: string;
  sourceId: string;
  effect: StatusId | 'dispel';
}

/** A special landed and did nothing (`fizzleFirst`), with what's said instead. */
export interface FizzledEvent extends BaseEvent {
  type: 'FIZZLED';
  sourceId: string;
  specialId: string;
  text: string;
}

/** A summon's time ran out (it leaves; it didn't die). */
export interface DespawnedEvent extends BaseEvent {
  type: 'DESPAWNED';
  targetId: string;
}

/** It fell, but it isn't finished: a bone pile until `until` (or a hero cheating death). */
export interface DownedEvent extends BaseEvent {
  type: 'DOWNED';
  targetId: string;
  killerId: string;
  until: number;
  /** Damage that breaks the pile for good (0: it can't be hit, e.g. a hero). */
  durability: number;
}

/** It got back up: from a pile, a split, or revived by an ally (`byId`). */
export interface ReassembledEvent extends BaseEvent {
  type: 'REASSEMBLED';
  targetId: string;
  hp: number;
  byId?: string;
  /** After a split: the pieces that were destroyed (their summon ids), so it comes back without them. */
  missing?: string[];
}

/** It fell to pieces: untargetable until `until` while `pieces` fight on. */
export interface SplitEvent extends BaseEvent {
  type: 'SPLIT';
  targetId: string;
  until: number;
  pieces: string[];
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
  | CooldownsEvent
  | StunEvent
  | StunEndEvent
  | InterruptEvent
  | TargetEvent
  | AutoEvent
  | StatusAppliedEvent
  | StatusEndedEvent
  | SummonedEvent
  | PhaseEvent
  | WardedEvent
  | FizzledEvent
  | DespawnedEvent
  | DownedEvent
  | ReassembledEvent
  | SplitEvent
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

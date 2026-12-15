import { createRng, type Rng } from './rng.js';
import type {
  AbilitySpec,
  SpecialSpec,
  AttackKind,
  BattleOutcome,
  BattleResult,
  BattleSetup,
  CombatEvent,
  CombatantSpec,
  PassiveSpec,
  PlayerAction,
  StatusId,
  StatusSpec,
  SummonSpec,
  Team,
  DamageTaken,
} from './types.js';
import { BUFF_STATUSES, BURN_HEAL_CUT, DOT_STATUSES, HEAL_CUT_CAP, MAX_POISON_STACKS } from './types.js';

const DEFAULT_OPENING_DELAY_MS = 800;
const DEFAULT_MAX_DURATION_MS = 5 * 60 * 1000;
const DEFAULT_CRIT_MULTIPLIER = 1.75;
const DEFAULT_MELEE_WINDUP_MS = 380;
const DEFAULT_RANGED_WINDUP_MS = 650;
/** Basic attacks resume this long after an ability or special lands. */
const RECOVERY_MS = 250;
/** A special whose phase hasn't started is looked at again this often. */
const SPECIAL_RECHECK_MS = 1000;
const DEFAULT_HIT_INTERVAL_MS = 160;
const DEFAULT_PIERCE_MULTIPLIER = 0.7;
const BLIND_MISS_CHANCE = 0.7;
const CHILL_SLOW = 1.5;
/** Default `specialGapMs`: a phase special waits this long after the last special landed. */
const DEFAULT_SPECIAL_GAP_MS = 3000;
/** Shared ability cooldown: after an ability's last hit, the next ability waits this long (no three-at-once pile-ups). */
export const ABILITY_GAP_MS = 750;
/** Buff strength when a spec leaves `percent` out. */
const DEFAULT_BUFF_PERCENT = 0.2;
/** `readyAt` of a once-per-fight ability that has been used. */
export const SPENT_AT = 1e12;
const PERCENT_STATUSES: readonly StatusId[] = ['empowered', 'hasted', 'fortified', 'vulnerable', 'weakened', 'focused', 'lifesteal', 'grudge', 'cursed', 'hallowed'];
/** After getting back up (from a pile or a split), its first swing waits this long. */
const RISE_RECOVERY_MS = 700;
/** …and its next special at least this long. */
const RISE_SPECIAL_DELAY_MS = 2000;
/** These may go up to 100%; the rest stop at 90%. */
const FULL_PERCENT: readonly StatusId[] = ['focused', 'lifesteal', 'grudge'];

type Condition = { belowHp?: number; fullHp?: boolean; stunned?: boolean; statuses?: StatusId[] };

/** `selfStatus` may be one status or several. */
export function statusList(s: StatusSpec | StatusSpec[] | undefined): StatusSpec[] {
  return s ? (Array.isArray(s) ? s : [s]) : [];
}

type EventInput = CombatEvent extends infer E ? (E extends CombatEvent ? Omit<E, 'seq'> : never) : never;

interface Pending {
  kind: AttackKind;
  actionId?: string;
  targetId: string;
  impactAt: number;
  critical: boolean;
  /** Damage multiplier, stun, heal (abilities / specials). */
  ability?: AbilitySpec | CombatantSpec['special'];
  /** Multi-hit: which strike this is, and how many more follow. */
  hitIndex: number;
  hitsLeft: number;
  /** Basic attacks and counters: damage multiplier (default 1 for basics). */
  scale?: number;
  /** The fight's first damaging ability (for opener passives). */
  firstAbility?: boolean;
}

interface Status {
  until: number;
  sourceId: string;
  nextTick?: number;
  tickDamage?: number;
  tickMs?: number;
  absorb?: number;
  /** Buff or debuff strength. */
  percent?: number;
  /** Poison stacks (tick damage is per stack). */
  stacks?: number;
  /** Put there by a passive (`onStart`, `onLowHp`): a dispel leaves it. */
  fromPassive?: boolean;
  /** Ends when its source falls. */
  linked?: boolean;
}

interface Fighter {
  spec: Readonly<CombatantSpec>;
  index: number;
  hp: number;
  alive: boolean;
  /** When the next basic attack starts winding up. */
  nextAttackAt: number;
  pending: Pending | null;
  stunnedUntil: number;
  abilityReadyAt: Map<string, number>;
  queuedAbility: string | null;
  /** No ability starts before this (the shared ability cooldown). */
  abilityFreeAt: number;
  specialNextAt: number;
  /** Its specials, used in turn (see CombatantSpec.specials). */
  specials: SpecialSpec[];
  /** Where the rotation stands. */
  specialTurn: number;
  /** `once` specials already used. */
  specialsUsed: Set<string>;
  /** When its last special landed (for `specialGapMs`). */
  lastSpecialAt: number;
  /** `fizzleFirst` specials that have fizzled already. */
  fizzled: Set<string>;
  /** Harmful effects its ward (`statusWard`) will still stop. */
  wardLeft: number;
  /** A summon's summoner: it leaves when they die. */
  ownerId?: string;
  statuses: Map<StatusId, Status>;
  /** Summons leave at this time. */
  expiresAt: number;
  taunt: boolean;
  /** Basic attacks started (for every-Nth passives). */
  basics: number;
  /** A damaging ability has been used this fight. */
  openerUsed: boolean;
  /** The once-per-fight low-health passive has fired. */
  lowHpDone: boolean;
  /**
   * State past alive and dead (`alive` is false in all of these): a bone pile that can still be hit
   * (`downed`, until `downedUntil`), or fallen to pieces (`split`, until `splitUntil`).
   */
  downed: boolean;
  downedUntil: number;
  /** Damage the pile has taken, and what breaks it. */
  pileTaken: number;
  pileNeed: number;
  reassemblesLeft: number;
  split: boolean;
  splitUntil: number;
  splitUsed: boolean;
  /** While split: its pieces' fighter ids, and the summon ids of those destroyed. */
  splitPieces: string[];
  splitDestroyed: string[];
  /** Cheat-death uses left (0 or 1). */
  cheatsLeft: number;
  /** When its regeneration next ticks. */
  nextRegenAt: number;
}

interface Candidate {
  at: number;
  /** Lower runs first when times tie. */
  prio: number;
  index: number;
  run: () => void;
}

/**
 * A deterministic, event-driven battle. Nothing here knows about rendering,
 * networking or storage: feed it a setup and a seed, advance time, read events.
 *
 * Live play: call `advanceTo(t)` every frame and `act(action)` when the player
 * taps something. Server validation: pass the recorded `actions` in the setup
 * and call `runToEnd()`; the same seed + actions reproduce the same battle.
 */
export class Battle {
  readonly seed: number;
  private readonly rng: Rng;
  private readonly fighters: Fighter[];
  private readonly maxDurationMs: number;
  private readonly log: CombatEvent[] = [];
  private readonly applied: PlayerAction[] = [];
  private queue: PlayerAction[];
  private seq = 0;
  private now = 0;
  private outcome: BattleOutcome | null = null;
  private auto: boolean;
  private heroTargetId: string | null = null;

  constructor(setup: BattleSetup) {
    validateSetup(setup);
    this.seed = setup.seed;
    this.rng = createRng(setup.seed);
    this.maxDurationMs = setup.maxDurationMs ?? DEFAULT_MAX_DURATION_MS;
    this.auto = setup.autoAbilities ?? true;
    this.queue = [...(setup.actions ?? [])].sort((a, b) => a.at - b.at);
    const opening = setup.openingDelayMs ?? DEFAULT_OPENING_DELAY_MS;

    this.fighters = setup.combatants.map((spec, index) => {
      const specials = specialsOf(spec);
      return {
      spec: { ...spec },
      index,
      hp: spec.hp ?? spec.maxHp,
      alive: true,
      // Stagger first swings by attack speed, and by position so groups don't attack in unison.
      nextAttackAt: opening + spec.attackIntervalMs * 0.3 + index * 170,
      pending: null,
      stunnedUntil: 0,
      abilityReadyAt: new Map((spec.abilities ?? []).map((a) => [a.id, a.initialCooldownMs ?? 0])),
      queuedAbility: null,
      abilityFreeAt: 0,
      specialNextAt: specials.length ? opening + specials[0]!.firstAtMs : Infinity,
      specials,
      specialTurn: 0,
      specialsUsed: new Set<string>(),
      lastSpecialAt: -Infinity,
      fizzled: new Set<string>(),
      wardLeft: (spec.passives ?? []).reduce((sum, ps) => sum + (ps.statusWard ?? 0), 0),
      statuses: new Map(),
      expiresAt: Infinity,
      taunt: false,
      basics: 0,
      openerUsed: false,
      lowHpDone: false,
      ...this.extraState(spec, opening),
    };
    });

    this.heroTargetId = this.firstAlive('enemy')?.spec.id ?? null;

    this.emit({
      type: 'BATTLE_START',
      timestamp: 0,
      combatants: this.fighters.map((f) => ({
        id: f.spec.id,
        name: f.spec.name,
        team: f.spec.team,
        hp: f.hp,
        maxHp: f.spec.maxHp,
        style: f.spec.style ?? 'melee',
        abilities: (f.spec.abilities ?? []).map((a) => ({
          id: a.id,
          name: a.name,
          cooldownMs: a.cooldownMs,
          readyAt: f.abilityReadyAt.get(a.id) ?? 0,
          ...(a.trigger ? { reactive: true } : {}),
        })),
      })),
      targetId: this.heroTargetId,
      autoAbilities: this.auto,
    });
    for (const f of this.fighters) for (const ps of this.passives(f)) for (const st of ps.onStart ?? []) this.applyStatus(f, f, st, true);
    // A fighter that starts past a phase threshold goes into it right away.
    for (const f of this.fighters) this.checkPhase(f);
  }

  /** The Crypt's states, for a fighter entering the battle. */
  private extraState(spec: CombatantSpec, from: number) {
    const regen = (spec.passives ?? []).find((ps) => ps.regen)?.regen;
    return {
      downed: false,
      downedUntil: 0,
      pileTaken: 0,
      pileNeed: 0,
      reassemblesLeft: spec.reassemble?.times ?? 0,
      split: false,
      splitUntil: 0,
      splitUsed: false,
      splitPieces: [] as string[],
      splitDestroyed: [] as string[],
      cheatsLeft: (spec.passives ?? []).some((ps) => ps.cheatDeath) && !spec.cheatDeathSpent ? 1 : 0,
      nextRegenAt: regen ? from + regen.everyMs : Infinity,
    };
  }

  // ── Public API ─────────────────────────────────────────────────────────

  get time(): number {
    return this.now;
  }

  get finished(): boolean {
    return this.outcome !== null;
  }

  get events(): readonly CombatEvent[] {
    return this.log;
  }

  get autoAbilities(): boolean {
    return this.auto;
  }

  get targetId(): string | null {
    return this.heroTargetId;
  }

  /** Cooldown state for the hero's abilities (battle times when each is ready). */
  abilityReadyAt(abilityId: string): number | undefined {
    return this.hero()?.abilityReadyAt.get(abilityId);
  }

  /** Queue a player action. It applies at `max(action.at, current time)`. */
  act(action: PlayerAction): void {
    if (this.outcome) return;
    const at = Math.max(action.at, this.now);
    const normalized = { ...action, at };
    // Keep the queue sorted and stable.
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1]!.at > at) i--;
    this.queue.splice(i, 0, normalized);
  }

  /** Resolves everything scheduled up to and including `timeMs`; returns the new events. */
  advanceTo(timeMs: number): CombatEvent[] {
    const start = this.log.length;
    while (!this.outcome) {
      const next = this.nextCandidate();
      const at = next ? next.at : Infinity;

      if (at > this.maxDurationMs && this.maxDurationMs <= timeMs) {
        this.now = this.maxDurationMs;
        this.end('timeout');
        break;
      }
      if (!next || at > timeMs) {
        this.now = Math.max(this.now, Math.min(timeMs, this.maxDurationMs));
        break;
      }

      this.now = Math.max(this.now, at);
      next.run();
      this.checkEnd();
    }
    return this.log.slice(start);
  }

  runToEnd(): BattleResult {
    this.advanceTo(this.maxDurationMs);
    return {
      outcome: this.outcome!,
      durationMs: this.now,
      events: [...this.log],
      seed: this.seed,
      actions: [...this.applied],
    };
  }

  // ── Scheduling ─────────────────────────────────────────────────────────

  private nextCandidate(): Candidate | undefined {
    const candidates: Candidate[] = [];

    const action = this.queue[0];
    if (action) candidates.push({ at: action.at, prio: 0, index: -1, run: () => this.applyAction() });

    for (const f of this.fighters) {
      if (f.split) {
        candidates.push({ at: f.splitUntil, prio: 1, index: f.index, run: () => this.endSplit(f) });
        continue;
      }
      if (!f.alive && !f.downed) continue;
      for (const [id, st] of f.statuses) {
        if (st.nextTick !== undefined && st.nextTick <= st.until) {
          candidates.push({ at: st.nextTick, prio: 1, index: f.index, run: () => this.tickStatus(f, id) });
        } else {
          candidates.push({ at: st.until, prio: 1, index: f.index, run: () => this.endStatus(f, id, 'expired') });
        }
      }
      if (f.downed) {
        candidates.push({ at: f.downedUntil, prio: 1, index: f.index, run: () => this.rise(f) });
        continue;
      }
      if (f.expiresAt !== Infinity) candidates.push({ at: f.expiresAt, prio: 1, index: f.index, run: () => this.despawn(f) });
      if (f.nextRegenAt !== Infinity) candidates.push({ at: f.nextRegenAt, prio: 1, index: f.index, run: () => this.regenTick(f) });
      if (f.stunnedUntil > 0) {
        candidates.push({ at: f.stunnedUntil, prio: 1, index: f.index, run: () => this.endStun(f) });
        // A phase transition goes ahead through a stun.
        if (f.pending && isPhase(f.pending)) candidates.push({ at: f.pending.impactAt, prio: 2, index: f.index, run: () => this.resolve(f) });
        continue;
      }
      if (f.pending) {
        candidates.push({ at: f.pending.impactAt, prio: 2, index: f.index, run: () => this.resolve(f) });
        continue;
      }
      if (f.queuedAbility) {
        const id = f.queuedAbility;
        candidates.push({ at: Math.max(this.now, f.abilityFreeAt), prio: 3, index: f.index, run: () => this.startAbility(f, id, false) });
        // Basic attacks carry on while the shared cooldown runs out.
        if (f.abilityFreeAt <= this.now) continue;
      }
      if (f.spec.team === 'hero' && !f.spec.summon && this.auto && !f.queuedAbility) {
        const auto = this.autoChoice(f);
        if (auto) {
          candidates.push({ at: auto.at, prio: 3, index: f.index, run: () => this.startAbility(f, auto.id, true) });
        }
      }
      if (f.specials.length && f.specialNextAt <= f.nextAttackAt) {
        candidates.push({ at: f.specialNextAt, prio: 4, index: f.index, run: () => this.startCharge(f) });
      } else {
        candidates.push({ at: f.nextAttackAt, prio: 5, index: f.index, run: () => this.startBasic(f) });
      }
    }

    let best: Candidate | undefined;
    for (const c of candidates) {
      if (
        !best ||
        c.at < best.at ||
        (c.at === best.at && (c.prio < best.prio || (c.prio === best.prio && c.index < best.index)))
      ) {
        best = c;
      }
    }
    return best;
  }

  /**
   * Auto-cast policy: deliberately simple, so paying attention still pays off.
   * Damage abilities fire on cooldown; heals fire below half health. While any living
   * enemy has a telegraphed special, the answers to one are kept for it: stuns fire as
   * a charge starts, and dodges as a charge aimed at the hero does. Otherwise they fire
   * as usual. When several are ready at the same
   * moment, the loadout order is the priority: the first one wins.
   */
  private autoChoice(hero: Fighter): { id: string; at: number } | null {
    let best: { id: string; at: number } | null = null;
    const specialists = this.fighters.some((e) => e.alive && e.spec.team !== hero.spec.team && e.specials.length > 0);
    const foes = this.fighters.filter((e) => e.alive && e.spec.team !== hero.spec.team && isStoppable(e.pending));
    const charging = foes.length > 0;
    const incoming = foes.some((e) => e.pending!.targetId === hero.spec.id);
    for (const a of hero.spec.abilities ?? []) {
      if (a.trigger) continue;
      if (a.stunMs && specialists && !charging) continue;
      const dodge = statusList(a.selfStatus).some((x) => x.id === 'evasive');
      if (dodge && specialists && !incoming) continue;
      if (a.autoForBonus && a.bonusVs && !this.bonusTarget(hero, a.bonusVs)) continue;
      const below = a.autoBelowHp ?? (a.healPercent ? 0.5 : undefined);
      if (below !== undefined && hero.hp > hero.spec.maxHp * below && !(dodge && incoming)) continue;
      const at = Math.max(this.now, hero.abilityFreeAt, hero.abilityReadyAt.get(a.id) ?? 0);
      // Strictly earlier only: on a tie the ability listed first keeps it.
      if (!best || at < best.at) best = { id: a.id, at };
    }
    return best;
  }

  // ── Actions ────────────────────────────────────────────────────────────

  private applyAction(): void {
    const action = this.queue.shift()!;
    const hero = this.hero();
    if (!hero) return;
    switch (action.type) {
      case 'SET_TARGET': {
        const t = this.byId(action.targetId);
        if (!t || !(t.alive || t.downed) || t.spec.team === hero.spec.team || t.spec.id === this.heroTargetId) return;
        this.heroTargetId = t.spec.id;
        this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: t.spec.id });
        break;
      }
      case 'SET_AUTO': {
        if (action.enabled === this.auto) return;
        this.auto = action.enabled;
        this.emit({ type: 'AUTO_CHANGED', timestamp: this.now, enabled: this.auto });
        break;
      }
      case 'USE_ABILITY': {
        if (!hero.alive) return;
        if (hero.spec.abilities?.find((a) => a.id === action.abilityId)?.trigger) return;
        const readyAt = hero.abilityReadyAt.get(action.abilityId);
        if (readyAt === undefined || readyAt > this.now || hero.queuedAbility) return;
        // Starts as soon as the hero is free (after a swing in progress, or a stun).
        hero.queuedAbility = action.abilityId;
        break;
      }
    }
    this.applied.push({ ...action, at: this.now });
  }

  private startAbility(f: Fighter, abilityId: string, auto: boolean): void {
    f.queuedAbility = null;
    const ability = f.spec.abilities?.find((a) => a.id === abilityId);
    if (!ability || ability.trigger) return;
    const target = ability.targetSelf ? f : this.abilityTarget(f, ability);
    if (!target) return;

    let readyAt = this.now + ability.cooldownMs;
    const refund = this.passives(f).reduce((sum, ps) => sum + (ps.cooldownRefundChance ?? 0), 0);
    if (refund > 0 && this.rng.chance(refund)) readyAt = this.now;
    f.abilityReadyAt.set(ability.id, readyAt);
    this.emit({ type: 'ABILITY_USED', timestamp: this.now, sourceId: f.spec.id, abilityId: ability.id, readyAt, auto });

    const critical = ability.damageMultiplier ? !!ability.alwaysCrit || this.rng.chance(this.critChance(f, true)) : false;
    const firstAbility = !!ability.damageMultiplier && !f.openerUsed;
    if (ability.damageMultiplier) f.openerUsed = true;
    f.pending = {
      kind: 'ability',
      actionId: ability.id,
      targetId: target.spec.id,
      impactAt: this.now + ability.windupMs,
      critical,
      ability,
      hitIndex: 0,
      hitsLeft: (ability.hits ?? 1) - 1,
      firstAbility,
    };
    const hitInterval = ability.hitIntervalMs ?? DEFAULT_HIT_INTERVAL_MS;
    const lastHitAt = f.pending.impactAt + f.pending.hitsLeft * hitInterval;
    f.nextAttackAt = Math.max(f.nextAttackAt, lastHitAt + RECOVERY_MS);
    f.abilityFreeAt = lastHitAt + ABILITY_GAP_MS;
    this.emit({
      type: 'WINDUP',
      timestamp: this.now,
      sourceId: f.spec.id,
      targetId: target.spec.id,
      kind: 'ability',
      actionId: ability.id,
      impactAt: f.pending.impactAt,
      critical,
      ...(ability.hits && ability.hits > 1 ? { hits: ability.hits, hitIntervalMs: hitInterval } : {}),
      ...(ability.area ? { area: true } : {}),
    });
  }

  private startBasic(f: Fighter): void {
    const target = this.pickTarget(f);
    if (!target) {
      f.nextAttackAt = this.now + f.spec.attackIntervalMs;
      return;
    }
    const critical = this.rng.chance(this.critChance(f, false));
    f.basics++;
    let scale = 1;
    for (const ps of this.passives(f)) if (ps.everyNthBasic && f.basics % ps.everyNthBasic.n === 0) scale *= ps.everyNthBasic.multiplier;
    f.pending = {
      kind: 'basic',
      targetId: target.spec.id,
      impactAt: this.now + windupOf(f.spec),
      critical,
      hitIndex: 0,
      hitsLeft: 0,
      ...(scale !== 1 ? { scale } : {}),
    };
    const haste = 1 + (f.statuses.get('hasted')?.percent ?? 0);
    const interval = (f.spec.attackIntervalMs * (f.statuses.has('chill') ? CHILL_SLOW : 1)) / haste;
    f.nextAttackAt = this.now + Math.max(windupOf(f.spec) + 150, Math.round(interval));
    this.emit({
      type: 'WINDUP',
      timestamp: this.now,
      sourceId: f.spec.id,
      targetId: target.spec.id,
      kind: 'basic',
      impactAt: f.pending.impactAt,
      critical,
    });
  }

  /** Whether a special's phase has been reached and it isn't spent. */
  private specialReady(f: Fighter, s: SpecialSpec): boolean {
    if (s.revive && !this.fallenAlly(f)) return false;
    return (s.belowHp === undefined || f.hp <= f.spec.maxHp * s.belowHp) && !f.specialsUsed.has(s.id);
  }

  /** A teammate that's gone for good (not a summon, not a pile, not split). */
  private fallenAlly(f: Fighter): Fighter | undefined {
    return this.fighters.find((o) => o !== f && o.spec.team === f.spec.team && !o.spec.summon && !o.alive && !o.downed && !o.split);
  }

  /**
   * The special to use next, by priority: a phase transition, then a ready `once` special
   * (health-triggered), then the rotation (skipping phases not reached).
   */
  private nextSpecial(f: Fighter): SpecialSpec | undefined {
    const phase = f.specials.find((s) => s.phase && this.specialReady(f, s));
    if (phase) return phase;
    const once = f.specials.find((s) => s.once && this.specialReady(f, s));
    if (once) return once;
    for (let i = 0; i < f.specials.length; i++) {
      const s = f.specials[(f.specialTurn + i) % f.specials.length]!;
      if (!s.once && !s.phase && this.specialReady(f, s)) return s;
    }
    return undefined;
  }

  /** A phase whose threshold was just crossed starts soon: after the special gap, not the cooldown. */
  private checkPhase(f: Fighter): void {
    if (!f.alive || f.pending?.kind === 'special' || !f.specials.some((s) => s.phase && this.specialReady(f, s))) return;
    const at = Math.max(this.now, f.lastSpecialAt + (f.spec.specialGapMs ?? DEFAULT_SPECIAL_GAP_MS));
    if (at < f.specialNextAt) f.specialNextAt = at;
  }

  private startCharge(f: Fighter): void {
    const special = this.nextSpecial(f);
    if (!special) {
      // Nothing usable yet (its phase hasn't started): look again in a moment.
      f.specialNextAt = this.now + SPECIAL_RECHECK_MS;
      return;
    }
    const target = special.targetSelf ? f : this.pickTarget(f);
    if (!target) {
      f.specialNextAt = this.now + special.cooldownMs;
      return;
    }
    if (special.once || special.phase) f.specialsUsed.add(special.id);
    else f.specialTurn = (f.specials.indexOf(special) + 1) % f.specials.length;
    f.pending = {
      kind: 'special',
      actionId: special.id,
      targetId: target.spec.id,
      impactAt: this.now + special.chargeMs,
      critical: special.dodgeable ? this.rng.chance(this.critChance(f, false)) : false,
      ability: special,
      hitIndex: 0,
      hitsLeft: (special.hits ?? 1) - 1,
    };
    f.specialNextAt = f.pending.impactAt + special.cooldownMs;
    f.nextAttackAt = Math.max(f.nextAttackAt, f.pending.impactAt + RECOVERY_MS * 2);
    this.emit({
      type: 'CHARGE',
      timestamp: this.now,
      sourceId: f.spec.id,
      targetId: target.spec.id,
      specialId: special.id,
      name: special.name,
      impactAt: f.pending.impactAt,
    });
  }

  private resolve(f: Fighter): void {
    const p = f.pending!;
    f.pending = null;
    const effect = p.ability;

    if (p.kind === 'special' && p.hitIndex === 0) {
      f.lastSpecialAt = this.now;
      const sp = effect as SpecialSpec;
      if (sp.fizzleFirst && !f.fizzled.has(sp.id)) {
        f.fizzled.add(sp.id);
        this.emit({ type: 'FIZZLED', timestamp: this.now, sourceId: f.spec.id, specialId: sp.id, text: sp.fizzleFirst });
        return;
      }
    }

    // Self-cast: heals, buffs, summons. No attack roll.
    if (effect && 'targetSelf' in effect && effect.targetSelf) {
      this.selfCast(f, p);
      return;
    }

    const target = this.byId(p.targetId);
    if (!target || !(target.alive || target.downed)) return; // Someone else got there first; the swing whiffs.

    const victims = [target];
    if (effect?.area) {
      // Area attacks reach bone piles too.
      victims.push(...this.fighters.filter((o) => (o.alive || o.downed) && o !== target && o.spec.team === target.spec.team));
    } else if (effect?.pierce) {
      victims.push(
        ...this.fighters.filter((o) => o.alive && o !== target && o.spec.team === target.spec.team && o.index > target.index).slice(0, effect.pierce),
      );
    }
    victims.forEach((v, i) => {
      const scale = i > 0 && !effect?.area ? (effect?.pierceMultiplier ?? DEFAULT_PIERCE_MULTIPLIER) : 1;
      this.strike(f, v, p, scale);
    });
    // "Hit them and feel great about it": self-buffs on an attacking ability land with its first hit.
    if (p.hitIndex === 0 && f.alive && effect && 'selfStatus' in effect) for (const st of statusList(effect.selfStatus)) this.applyStatus(f, f, st);

    // Next strike of a multi-hit ability, unless the user was stunned or died meanwhile.
    if (p.hitsLeft > 0 && f.alive && f.stunnedUntil === 0) {
      const interval = (effect && 'hitIntervalMs' in effect ? effect.hitIntervalMs : undefined) ?? DEFAULT_HIT_INTERVAL_MS;
      const prev = this.byId(p.targetId);
      const next = prev && (prev.alive || prev.downed) ? p.targetId : this.pickTarget(f)?.spec.id;
      if (next) {
        f.pending = {
          ...p,
          targetId: next,
          impactAt: this.now + interval,
          critical: (effect && 'alwaysCrit' in effect && !!effect.alwaysCrit) || this.rng.chance(this.critChance(f, p.kind !== 'special')),
          hitIndex: p.hitIndex + 1,
          hitsLeft: p.hitsLeft - 1,
        };
      }
    }
  }

  /** One hit landing on one target: dodge/block/barrier, damage, death, stun and status. */
  private strike(f: Fighter, target: Fighter, p: Pending, scale: number): void {
    if (target.downed) {
      this.strikePile(f, target, p, scale);
      return;
    }
    const effect = p.ability;
    const ability = p.kind === 'ability' ? (effect as AbilitySpec | undefined) : undefined;
    const base = p.kind === 'basic' ? (p.scale ?? 1) : p.kind === 'counter' ? (p.scale ?? 0) : (effect?.damageMultiplier ?? 0);
    const multiplier = base * scale;
    if (effect?.dispel && p.hitIndex === 0) this.dispel(target, f);
    const special = p.kind === 'special' ? (effect as SpecialSpec | undefined) : undefined;
    const label = special?.hitLabels?.[p.hitIndex];
    let damage = 0;
    let dodged = false;
    let blocked = false;
    let absorbed = 0;
    if (multiplier > 0) {
      const rolled =
        this.rng.int(f.spec.damageMin, f.spec.damageMax) * multiplier * this.damageScale(f, target, p, ability) * takenBy(target.spec.damageTaken, p.kind, f);
      damage = Math.round(p.critical ? rolled * (f.spec.critMultiplier ?? DEFAULT_CRIT_MULTIPLIER) : rolled);
      if (target.statuses.has('evasive')) {
        dodged = true;
      } else if ((p.kind === 'basic' || p.kind === 'special') && f.statuses.has('blind') && this.rng.chance(BLIND_MISS_CHANCE)) {
        dodged = true;
      } else if (p.kind === 'basic' || special?.dodgeable) {
        // Only basic attacks (and specials made of many small hits) can be dodged or blocked normally:
        // abilities and specials are the big moments.
        dodged = this.rng.chance(target.spec.dodgeChance ?? 0);
        blocked = !dodged && this.rng.chance(target.spec.blockChance ?? 0);
      } else if (special?.blockable) {
        // A charge a shield can catch (Sir Restin's Joust): blockable, but too big to sidestep.
        blocked = this.rng.chance(target.spec.blockChance ?? 0);
      }
      if (dodged) damage = 0;
      else if (blocked) damage = Math.round(damage / 2);
      const armour = (target.spec.damageReduction ?? 0) * (1 - (ability?.armorPierce ?? 0));
      if (damage > 0 && armour > 0) damage = Math.max(1, Math.round(damage * (1 - armour)));
    } else if (target.statuses.has('evasive')) {
      dodged = true;
    }

    // Detonation: the rest of a damage-over-time, all at once (armour doesn't apply, as with ticks).
    const det = ability?.detonate;
    const detStatus = det && !dodged ? target.statuses.get(det.status) : undefined;
    if (det && detStatus) damage += Math.round(remainingDot(detStatus) * (1 + det.bonus));

    if (damage > 0) damage = this.takenScale(target, damage);
    const barrier = special?.piercesBarrier ? undefined : target.statuses.get('barrier');
    if (barrier && damage > 0) {
      absorbed = Math.min(barrier.absorb ?? 0, damage);
      damage -= absorbed;
      barrier.absorb = (barrier.absorb ?? 0) - absorbed;
    }
    const saved = damage > 0 && damage >= target.hp ? this.fatalSave(target) : undefined;
    if (saved) damage = target.hp - 1;

    target.hp = Math.max(0, target.hp - damage);
    this.emit({
      type: 'ATTACK',
      timestamp: this.now,
      sourceId: f.spec.id,
      targetId: target.spec.id,
      kind: p.kind,
      actionId: p.actionId,
      damage,
      critical: p.critical && !dodged,
      dodged,
      blocked,
      targetHp: target.hp,
      ...(p.hitIndex > 0 || p.hitsLeft > 0 ? { hitIndex: p.hitIndex } : {}),
      ...(absorbed > 0 ? { absorbed } : {}),
      ...(label ? { label } : {}),
    });
    if (saved) this.spendFatal(target, saved);
    if (target.statuses.has('barrier') && (target.statuses.get('barrier')!.absorb ?? 0) <= 0) this.endStatus(target, 'barrier', 'broken');
    if (det && detStatus) this.endStatus(target, det.status, 'consumed');

    const lifesteal = (f.statuses.get('lifesteal')?.percent ?? 0) + this.passives(f).reduce((sum, ps) => sum + (ps.lifesteal ?? 0), 0);
    if (lifesteal > 0 && damage > 0 && f.alive) this.heal(f, Math.round(damage * lifesteal), p.actionId);
    if (!dodged && p.kind !== 'counter') for (const ps of this.passives(f)) if (ps.onHitApply) this.applyStatus(target, f, ps.onHitApply);

    if (this.trySplit(target)) return;
    if (target.hp === 0) {
      this.kill(target, f, p.actionId);
      return;
    }
    // Thorns: a share of a direct hit comes straight back (no roll; counters and ticks don't bounce).
    const reflect = this.passives(target).reduce((sum, ps) => sum + (ps.reflect ?? 0), 0);
    if (reflect > 0 && damage > 0 && f.alive && p.kind !== 'counter') this.reflectBack(target, f, Math.max(1, Math.round(damage * reflect)));
    this.checkLowHp(target);
    if (dodged) {
      for (const ps of this.passives(target)) for (const st of ps.onDodge ?? []) this.applyStatus(target, target, st);
      return;
    }
    if (p.critical && p.kind !== 'special') for (const ps of this.passives(f)) if (ps.onCritApply) this.applyStatus(target, f, ps.onCritApply);
    // A shield that catches a blockable charge also keeps its bearer on their feet.
    if (effect?.stunMs && !(blocked && special?.blockable)) this.stun(target, f, effect.stunMs);
    if (effect && 'status' in effect) for (const st of statusList(effect.status)) this.applyStatus(target, f, st);

    // Strikes back. Counters never trigger counters.
    if (p.kind !== 'counter' && f.alive) {
      const grudge = target.statuses.get('grudge')?.percent ?? 0;
      if (grudge > 0) this.counter(target, f, grudge);
      else if (blocked) {
        const back = this.passives(target).reduce((m, ps) => Math.max(m, ps.counterOnBlock ?? 0), 0);
        if (back > 0) this.counter(target, f, back);
      }
    }
  }

  private reflectBack(from: Fighter, at: Fighter, amount: number): void {
    let damage = amount;
    let absorbed = 0;
    const barrier = at.statuses.get('barrier');
    if (barrier) {
      absorbed = Math.min(barrier.absorb ?? 0, damage);
      damage -= absorbed;
      barrier.absorb = (barrier.absorb ?? 0) - absorbed;
    }
    const saved = damage > 0 && damage >= at.hp ? this.fatalSave(at) : undefined;
    if (saved) damage = at.hp - 1;
    at.hp = Math.max(0, at.hp - damage);
    this.emit({
      type: 'ATTACK',
      timestamp: this.now,
      sourceId: from.spec.id,
      targetId: at.spec.id,
      kind: 'counter',
      actionId: 'reflect',
      damage,
      critical: false,
      dodged: false,
      blocked: false,
      targetHp: at.hp,
      ...(absorbed > 0 ? { absorbed } : {}),
    });
    if (saved) this.spendFatal(at, saved);
    if (at.statuses.has('barrier') && (at.statuses.get('barrier')!.absorb ?? 0) <= 0) this.endStatus(at, 'barrier', 'broken');
    if (this.trySplit(at)) return;
    if (at.hp === 0) this.kill(at, from);
    else this.checkLowHp(at);
  }

  /** A hit on a bone pile: no dodge, block, barrier or passives; it chips the pile's durability. Damage over time still sticks. */
  private strikePile(f: Fighter, pile: Fighter, p: Pending, scale: number): void {
    const effect = p.ability;
    const ability = p.kind === 'ability' ? (effect as AbilitySpec | undefined) : undefined;
    const base = p.kind === 'basic' ? (p.scale ?? 1) : p.kind === 'counter' ? (p.scale ?? 0) : (effect?.damageMultiplier ?? 0);
    let damage = 0;
    if (base * scale > 0) {
      const rolled = this.rng.int(f.spec.damageMin, f.spec.damageMax) * base * scale * this.damageScale(f, pile, p, ability) * takenBy(pile.spec.damageTaken, p.kind, f);
      damage = Math.round(p.critical ? rolled * (f.spec.critMultiplier ?? DEFAULT_CRIT_MULTIPLIER) : rolled);
      const armour = (pile.spec.damageReduction ?? 0) * (1 - (ability?.armorPierce ?? 0));
      if (damage > 0 && armour > 0) damage = Math.max(1, Math.round(damage * (1 - armour)));
    }
    this.emit({
      type: 'ATTACK',
      timestamp: this.now,
      sourceId: f.spec.id,
      targetId: pile.spec.id,
      kind: p.kind,
      actionId: p.actionId,
      damage,
      critical: p.critical && damage > 0,
      dodged: false,
      blocked: false,
      targetHp: 0,
      pileLeft: Math.max(0, pile.pileNeed - pile.pileTaken - damage),
      ...(p.hitIndex > 0 || p.hitsLeft > 0 ? { hitIndex: p.hitIndex } : {}),
    });
    for (const st of statusList(effect && 'status' in effect ? effect.status : undefined)) if (DOT_STATUSES.includes(st.id)) this.applyStatus(pile, f, st);
    this.damagePile(pile, damage, f, p.actionId);
  }

  private damagePile(pile: Fighter, damage: number, by: Fighter, actionId?: string): void {
    if (!pile.downed || damage <= 0) return;
    pile.pileTaken += damage;
    if (pile.pileTaken >= pile.pileNeed) {
      pile.downed = false;
      this.finalDeath(pile, by, actionId);
    }
  }

  private counter(by: Fighter, at: Fighter, share: number): void {
    if (!by.alive || !at.alive || by.stunnedUntil > 0) return;
    const critical = this.rng.chance(this.critChance(by, false));
    this.strike(by, at, { kind: 'counter', targetId: at.spec.id, impactAt: this.now, critical, hitIndex: 0, hitsLeft: 0, scale: share }, 1);
  }

  /** Outgoing damage multiplier: buffs, debuffs, conditional bonuses and passives. */
  private damageScale(f: Fighter, target: Fighter, p: Pending, ability?: AbilitySpec): number {
    let m = (1 + (f.statuses.get('empowered')?.percent ?? 0)) * (1 - (f.statuses.get('weakened')?.percent ?? 0));
    if (ability?.bonusVs && this.qualifies(target, ability.bonusVs)) m *= ability.bonusVs.multiplier;
    for (const ps of this.passives(f)) {
      const d = ps.damageBonus;
      if (!d) continue;
      if (d.abilitiesOnly && p.kind !== 'ability') continue;
      if (d.areaOnly && !ability?.area) continue;
      if (d.firstAbilityOnly && !p.firstAbility) continue;
      if (d.vs && !this.qualifies(target, d.vs)) continue;
      if (d.selfBelowHp !== undefined && f.hp > f.spec.maxHp * d.selfBelowHp) continue;
      m *= d.multiplier;
    }
    return m;
  }

  /** Incoming damage after fortified and vulnerable (never below 1). */
  private takenScale(target: Fighter, damage: number): number {
    const m = (1 - (target.statuses.get('fortified')?.percent ?? 0)) * (1 + (target.statuses.get('vulnerable')?.percent ?? 0));
    return m === 1 ? damage : Math.max(1, Math.round(damage * m));
  }

  private critChance(f: Fighter, ability: boolean): number {
    let c = (f.spec.critChance ?? 0) + (f.statuses.get('focused')?.percent ?? 0);
    if (ability) for (const ps of this.passives(f)) c += ps.abilityCritChance ?? 0;
    return Math.min(1, c);
  }

  private qualifies(t: Fighter, c: Condition): boolean {
    if (!t.alive) return false;
    if (c.belowHp !== undefined && t.hp <= t.spec.maxHp * c.belowHp) return true;
    if (c.fullHp && t.hp >= t.spec.maxHp) return true;
    if (c.stunned && t.stunnedUntil > 0) return true;
    return !!c.statuses?.some((s) => t.statuses.has(s));
  }

  /** An enemy that meets the condition: the current target if it does, else the first that does. */
  private bonusTarget(f: Fighter, c: Condition): Fighter | undefined {
    const current = this.pickTarget(f);
    if (current && this.qualifies(current, c)) return current;
    return this.fighters.find((o) => o.alive && o.spec.team !== f.spec.team && this.qualifies(o, c));
  }

  private passives(f: Fighter): PassiveSpec[] {
    return f.spec.passives ?? [];
  }

  /** Share of healing that gets through: burning, cursed and hallowed multiply, capped at HEAL_CUT_CAP. */
  private healingFactor(f: Fighter): number {
    let m = f.statuses.has('burn') ? 1 - BURN_HEAL_CUT : 1;
    for (const id of ['cursed', 'hallowed'] as const) m *= 1 - (f.statuses.get(id)?.percent ?? 0);
    return Math.max(1 - HEAL_CUT_CAP, m);
  }

  private heal(f: Fighter, amount: number, actionId?: string): void {
    const healed = Math.min(f.spec.maxHp - f.hp, Math.round(amount * this.healingFactor(f)));
    if (healed <= 0) return;
    f.hp += healed;
    this.emit({ type: 'HEAL', timestamp: this.now, sourceId: f.spec.id, targetId: f.spec.id, actionId, amount: healed, targetHp: f.hp });
  }

  private checkLowHp(f: Fighter): void {
    if (!f.alive) return;
    this.checkPhase(f);
    if (f.lowHpDone) return;
    for (const ps of this.passives(f)) {
      if (!ps.onLowHp || f.hp > f.spec.maxHp * ps.onLowHp.belowHp) continue;
      f.lowHpDone = true;
      if (ps.onLowHp.name) this.emit({ type: 'PHASE', timestamp: this.now, sourceId: f.spec.id, name: ps.onLowHp.name });
      for (const st of ps.onLowHp.statuses) this.applyStatus(f, f, st, true);
    }
  }

  /** A ready once-per-fight "survive a fatal hit" ability, if the fighter has one. */
  private fatalSave(f: Fighter): AbilitySpec | undefined {
    return f.spec.abilities?.find((a) => a.trigger === 'fatal' && (f.abilityReadyAt.get(a.id) ?? 0) <= this.now);
  }

  private spendFatal(f: Fighter, a: AbilitySpec): void {
    f.abilityReadyAt.set(a.id, SPENT_AT);
    this.emit({ type: 'ABILITY_USED', timestamp: this.now, sourceId: f.spec.id, abilityId: a.id, readyAt: SPENT_AT, auto: true });
    for (const st of statusList(a.selfStatus)) this.applyStatus(f, f, st);
  }

  /** Takes `ms` off every cooldown except `except` (never below now). */
  private cutCooldowns(f: Fighter, ms: number, except?: string): void {
    const readyAt: Record<string, number> = {};
    for (const a of f.spec.abilities ?? []) {
      const at = f.abilityReadyAt.get(a.id);
      if (a.id === except || a.trigger || at === undefined || at <= this.now) continue;
      const next = Math.max(this.now, at - ms);
      f.abilityReadyAt.set(a.id, next);
      readyAt[a.id] = next;
    }
    if (Object.keys(readyAt).length) this.emit({ type: 'COOLDOWNS', timestamp: this.now, sourceId: f.spec.id, readyAt });
  }

  private selfCast(f: Fighter, p: Pending): void {
    const effect = p.ability as AbilitySpec;
    if (effect.healPercent) {
      const amount = Math.min(f.spec.maxHp - f.hp, Math.round(f.spec.maxHp * effect.healPercent * this.healingFactor(f)));
      f.hp += amount;
      this.emit({ type: 'HEAL', timestamp: this.now, sourceId: f.spec.id, targetId: f.spec.id, actionId: p.actionId, amount, targetHp: f.hp });
    }
    if (effect.revive) {
      const fallen = this.fallenAlly(f);
      if (fallen) this.standUp(fallen, effect.revive.hpPercent, f.spec.id);
    }
    for (const st of statusList(effect.selfStatus)) this.applyStatus(f, f, st);
    if (effect.summon) this.spawn(f, effect.summon);
    if (effect.cooldownCutMs) this.cutCooldowns(f, effect.cooldownCutMs, effect.id);
  }

  // ── Statuses & summons ─────────────────────────────────────────────────

  /** A ward stops the next harmful effect from an enemy, if it has any left. */
  private warded(target: Fighter, source: Fighter, effect: StatusId | 'dispel'): boolean {
    if (target.wardLeft <= 0 || source.spec.team === target.spec.team) return false;
    target.wardLeft--;
    this.emit({ type: 'WARDED', timestamp: this.now, targetId: target.spec.id, sourceId: source.spec.id, effect });
    return true;
  }

  /** Strips the temporary buffs (see AbilityEffect.dispel). */
  private dispel(target: Fighter, source: Fighter): void {
    if (!target.alive || this.warded(target, source, 'dispel')) return;
    for (const [id, st] of [...target.statuses]) if (BUFF_STATUSES.includes(id) && !st.fromPassive) this.endStatus(target, id, 'dispelled');
  }

  private applyStatus(target: Fighter, source: Fighter, spec: StatusSpec, fromPassive = false): void {
    if (!BUFF_STATUSES.includes(spec.id) && this.warded(target, source, spec.id)) return;
    let durationMs = spec.durationMs;
    const dot = DOT_STATUSES.includes(spec.id);
    let tick = 0;
    if (dot) {
      const avg = (source.spec.damageMin + source.spec.damageMax) / 2;
      tick = spec.tickPercent !== undefined ? Math.max(1, Math.round(avg * spec.tickPercent)) : (spec.tickDamage ?? 1);
      for (const ps of this.passives(source)) {
        if (ps.dotBoost?.status !== spec.id) continue;
        durationMs = Math.round(durationMs * ps.dotBoost.durationMultiplier);
        tick = Math.max(1, Math.round(tick * ps.dotBoost.damageMultiplier));
      }
    }
    if (!BUFF_STATUSES.includes(spec.id) && source.spec.team !== target.spec.team) {
      for (const ps of this.passives(target)) durationMs = Math.round(durationMs * (ps.statusDuration?.[spec.id] ?? 1));
    }
    const until = this.now + durationMs;
    const existing = target.statuses.get(spec.id);
    const st: Status = existing ?? { until, sourceId: source.spec.id };
    st.until = until;
    st.sourceId = source.spec.id;
    st.fromPassive = fromPassive;
    st.linked = !!spec.linked;
    let amount: number | undefined;
    if (dot) {
      st.tickDamage = tick;
      st.tickMs = spec.tickMs ?? 1000;
      st.nextTick ??= this.now + st.tickMs;
      if (spec.id === 'poison') st.stacks = Math.min(MAX_POISON_STACKS, (existing?.stacks ?? 0) + (spec.stacks ?? 1));
      amount = tick * (st.stacks ?? 1);
    }
    if (spec.id === 'barrier') {
      // Cursed: shields hold as badly as healing takes (crypt-spec §2).
      const curse = 1 - (target.statuses.get('cursed')?.percent ?? 0);
      st.absorb = Math.round(target.spec.maxHp * (spec.absorbPercent ?? 0.25) * curse);
      amount = st.absorb;
    }
    if (PERCENT_STATUSES.includes(spec.id)) {
      st.percent = Math.min(FULL_PERCENT.includes(spec.id) ? 1 : 0.9, Math.max(0, spec.percent ?? DEFAULT_BUFF_PERCENT));
      amount = Math.round(st.percent * 100);
      // A fresh curse also weakens a shield that's already up.
      const shield = target.statuses.get('barrier');
      if (spec.id === 'cursed' && !existing && shield?.absorb) shield.absorb = Math.round(shield.absorb * (1 - st.percent));
    }
    target.statuses.set(spec.id, st);
    this.emit({
      type: 'STATUS_APPLIED',
      timestamp: this.now,
      targetId: target.spec.id,
      sourceId: source.spec.id,
      status: spec.id,
      until,
      ...(amount !== undefined ? { amount } : {}),
      ...(st.stacks !== undefined ? { stacks: st.stacks } : {}),
    });
  }

  private tickStatus(f: Fighter, id: StatusId): void {
    const st = f.statuses.get(id)!;
    st.nextTick = this.now + (st.tickMs ?? 1000);
    const source = this.byId(st.sourceId);
    if (f.downed) {
      const damage = Math.max(1, Math.round((st.tickDamage ?? 0) * (st.stacks ?? 1) * takenBy(f.spec.damageTaken, 'dot', source)));
      this.emit({
        type: 'ATTACK', timestamp: this.now, sourceId: st.sourceId, targetId: f.spec.id, kind: 'dot', actionId: id, damage,
        critical: false, dodged: false, blocked: false, targetHp: 0, pileLeft: Math.max(0, f.pileNeed - f.pileTaken - damage),
      });
      this.damagePile(f, damage, source ?? f);
      return;
    }
    let damage = this.takenScale(f, Math.max(1, Math.round((st.tickDamage ?? 0) * (st.stacks ?? 1) * takenBy(f.spec.damageTaken, 'dot', source))));
    const saved = damage >= f.hp ? this.fatalSave(f) : undefined;
    if (saved) damage = f.hp - 1;
    f.hp = Math.max(0, f.hp - damage);
    this.emit({
      type: 'ATTACK',
      timestamp: this.now,
      sourceId: st.sourceId,
      targetId: f.spec.id,
      kind: 'dot',
      actionId: id,
      damage,
      critical: false,
      dodged: false,
      blocked: false,
      targetHp: f.hp,
    });
    if (saved) this.spendFatal(f, saved);
    if (this.trySplit(f)) return;
    if (f.hp === 0) this.kill(f, source ?? f);
    else this.checkLowHp(f);
  }

  private regenTick(f: Fighter): void {
    const regen = this.passives(f).find((ps) => ps.regen)!.regen!;
    f.nextRegenAt = this.now + regen.everyMs;
    if (regen.whileSummons && !this.fighters.some((o) => o.alive && o.ownerId === f.spec.id)) return;
    // Stunned flesh doesn't knit (crypt-spec §6: stun is one of the answers to regeneration).
    if (f.stunnedUntil > this.now) return;
    this.heal(f, Math.round(f.spec.maxHp * regen.percent), 'regen');
  }

  private endStatus(f: Fighter, id: StatusId, reason: 'expired' | 'broken' | 'consumed' | 'dispelled' | 'lifted'): void {
    if (!f.statuses.delete(id)) return;
    this.emit({ type: 'STATUS_ENDED', timestamp: this.now, targetId: f.spec.id, status: id, reason });
  }

  private spawn(owner: Fighter, summon: SummonSpec): void {
    // One batch of each summon at a time: a fresh cast replaces the old one.
    for (const o of this.fighters) if (o.alive && o.spec.summon && o.spec.id.startsWith(summon.id + '_')) this.despawn(o);
    for (let i = 0; i < (summon.count ?? 1); i++) this.spawnOne(owner, summon);
  }

  private spawnOne(owner: Fighter, summon: SummonSpec): string {
    const n = this.fighters.filter((o) => o.spec.summon).length + 1;
    const spec: CombatantSpec = {
      id: `${summon.id}_${n}`,
      name: summon.name,
      team: owner.spec.team,
      maxHp: summon.maxHp,
      damageMin: summon.damageMin,
      damageMax: summon.damageMax,
      attackIntervalMs: summon.attackIntervalMs,
      windupMs: summon.windupMs,
      ...(summon.blockChance ? { blockChance: summon.blockChance } : {}),
      ...(summon.damageTaken ? { damageTaken: summon.damageTaken } : {}),
      summon: true,
    };
    const f: Fighter = {
      spec,
      index: this.fighters.length,
      hp: spec.maxHp,
      alive: true,
      nextAttackAt: this.now + 400,
      pending: null,
      stunnedUntil: 0,
      abilityReadyAt: new Map(),
      queuedAbility: null,
      abilityFreeAt: 0,
      specialNextAt: Infinity,
      specials: [],
      specialTurn: 0,
      specialsUsed: new Set<string>(),
      lastSpecialAt: -Infinity,
      fizzled: new Set<string>(),
      wardLeft: 0,
      ownerId: owner.spec.id,
      statuses: new Map(),
      expiresAt: this.now + summon.durationMs,
      taunt: !!summon.taunt,
      basics: 0,
      openerUsed: false,
      lowHpDone: false,
      ...this.extraState(spec, this.now),
    };
    this.fighters.push(f);
    this.emit({
      type: 'SUMMONED',
      timestamp: this.now,
      sourceId: owner.spec.id,
      summon: { id: spec.id, name: spec.name, hp: f.hp, maxHp: spec.maxHp, team: spec.team, style: 'melee', ...(summon.rig ? { rig: summon.rig } : {}) },
      until: f.expiresAt,
      taunt: f.taunt,
    });
    // A taunt also pulls charged specials that are already on their way.
    if (f.taunt) {
      for (const e of this.fighters) {
        if (e.alive && e.spec.team !== f.spec.team && e.pending?.kind === 'special') e.pending.targetId = f.spec.id;
      }
    }
    return spec.id;
  }

  private despawn(f: Fighter): void {
    if (!f.alive) return;
    f.alive = false;
    f.pending = null;
    f.statuses.clear();
    f.expiresAt = Infinity;
    this.emit({ type: 'DESPAWNED', timestamp: this.now, targetId: f.spec.id });
  }

  private stun(target: Fighter, source: Fighter, ms: number): void {
    const resist = Math.min(0.9, (target.spec.stunResist ?? 0) + this.passives(target).reduce((sum, ps) => sum + (ps.stunResist ?? 0), 0));
    const until = this.now + Math.round(ms * (1 - resist));
    // A phase transition can't be stopped: the fighter is stunned, the charge carries on.
    if (target.pending && !isPhase(target.pending)) {
      const p = target.pending;
      target.pending = null;
      this.emit({ type: 'INTERRUPTED', timestamp: this.now, sourceId: target.spec.id, kind: p.kind, actionId: p.actionId });
      // An interrupted special comes back, but not right away.
      if (p.kind === 'special' && p.ability) {
        const sp = p.ability as SpecialSpec;
        target.specialNextAt = until + sp.cooldownMs * 0.6;
        // A cancelled once-only special (a summon) is tried again, unless stopping it spends it (a heal);
        // a rotating one keeps its place.
        if (sp.once) {
          if (!sp.consumedOnInterrupt) target.specialsUsed.delete(sp.id);
        } else target.specialTurn = Math.max(0, target.specials.indexOf(sp));
      }
    }
    target.stunnedUntil = Math.max(target.stunnedUntil, until);
    target.nextAttackAt = Math.max(target.nextAttackAt, target.stunnedUntil + RECOVERY_MS);
    this.emit({ type: 'STUNNED', timestamp: this.now, targetId: target.spec.id, sourceId: source.spec.id, until: target.stunnedUntil });
  }

  private endStun(f: Fighter): void {
    f.stunnedUntil = 0;
    this.emit({ type: 'STUN_END', timestamp: this.now, targetId: f.spec.id });
  }

  /** HP reached 0: it reassembles, cheats death, or is gone for good. */
  private kill(target: Fighter, killer: Fighter, actionId?: string): void {
    const r = target.spec.reassemble;
    if (r && target.reassemblesLeft > 0 && !target.spec.summon) {
      if (r.blockedText) {
        target.reassemblesLeft = 0;
        this.emit({ type: 'FIZZLED', timestamp: this.now, sourceId: target.spec.id, specialId: 'reassemble', text: r.blockedText });
      } else if (!target.statuses.has('burn') && !target.statuses.has('hallowed')) {
        target.reassemblesLeft--;
        this.collapse(target, killer, r.delayMs, Math.max(1, Math.round(target.spec.maxHp * r.breakPercent)));
        return;
      }
    }
    if (target.cheatsLeft > 0) {
      const cheat = this.passives(target).find((ps) => ps.cheatDeath)!.cheatDeath!;
      target.cheatsLeft = 0;
      this.collapse(target, killer, cheat.delayMs, 0);
      return;
    }
    this.finalDeath(target, killer, actionId);
  }

  /** Down but not out: a pile that can be broken (`durability` > 0), or a hero cheating death. */
  private collapse(target: Fighter, killer: Fighter, delayMs: number, durability: number): void {
    target.alive = false;
    target.downed = true;
    target.downedUntil = this.now + delayMs;
    target.pileTaken = 0;
    target.pileNeed = durability > 0 ? durability : Infinity;
    target.pending = null;
    target.queuedAbility = null;
    target.stunnedUntil = 0;
    // Damage over time keeps ticking on a pile; everything else falls off.
    for (const id of [...target.statuses.keys()]) if (!DOT_STATUSES.includes(id) || durability === 0) target.statuses.delete(id);
    this.emit({ type: 'DOWNED', timestamp: this.now, targetId: target.spec.id, killerId: killer.spec.id, until: target.downedUntil, durability });
    this.liftLinked(target);
    // Auto-play moves on to someone standing; a player can still pick the pile.
    if (target.spec.id === this.heroTargetId) {
      const next = this.firstAlive('enemy');
      if (next) {
        this.heroTargetId = next.spec.id;
        this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: next.spec.id });
      }
    }
  }

  /** The pile's time is up: it stands back up. */
  private rise(f: Fighter): void {
    const pct = f.spec.team === 'hero' ? (this.passives(f).find((ps) => ps.cheatDeath)?.cheatDeath?.hpPercent ?? 0.25) : (f.spec.reassemble?.hpPercent ?? 0.4);
    this.standUp(f, pct);
    // Each rise adds its strength again: the second time up is +20% where the first was +10%.
    const r = f.spec.reassemble;
    const rises = r ? r.times - f.reassemblesLeft : 1;
    for (const st of r?.onRise ?? []) {
      this.applyStatus(f, f, { ...st, durationMs: st.durationMs || 1e9, ...(st.percent !== undefined ? { percent: st.percent * rises } : {}) }, true);
    }
  }

  /** Back on its feet at `hpPercent`, statuses cleared, with a moment before it acts. */
  private standUp(f: Fighter, hpPercent: number, byId?: string, missing?: string[]): void {
    f.downed = false;
    f.split = false;
    f.alive = true;
    f.hp = Math.max(1, Math.round(f.spec.maxHp * hpPercent));
    f.statuses.clear();
    f.stunnedUntil = 0;
    f.pending = null;
    f.nextAttackAt = this.now + RISE_RECOVERY_MS;
    if (f.specials.length) f.specialNextAt = Math.max(f.specialNextAt, this.now + RISE_SPECIAL_DELAY_MS);
    if (f.nextRegenAt !== Infinity) f.nextRegenAt = this.now + (this.passives(f).find((ps) => ps.regen)?.regen?.everyMs ?? 1000);
    this.emit({
      type: 'REASSEMBLED',
      timestamp: this.now,
      targetId: f.spec.id,
      hp: f.hp,
      ...(byId ? { byId } : {}),
      ...(missing?.length ? { missing } : {}),
    });
    this.checkPhase(f);
  }

  /** Gone for good. On-kill effects fire here, once per enemy. */
  private finalDeath(target: Fighter, killer: Fighter, actionId?: string): void {
    target.alive = false;
    target.downed = false;
    target.pending = null;
    target.stunnedUntil = 0;
    target.statuses.clear();
    target.expiresAt = Infinity;
    this.emit({ type: 'DEATH', timestamp: this.now, targetId: target.spec.id, killerId: killer.spec.id });
    this.liftLinked(target);
    // Its summons leave with it (the guards don't stay once the king is down).
    for (const o of this.fighters) if (o.alive && o.ownerId === target.spec.id) this.despawn(o);
    if (killer.alive) {
      for (const ps of this.passives(killer)) {
        if (ps.onKillCooldownCutMs) this.cutCooldowns(killer, ps.onKillCooldownCutMs);
        if (ps.onKillHeal && (!ps.onKillHeal.abilityId || ps.onKillHeal.abilityId === actionId)) this.heal(killer, Math.round(killer.spec.maxHp * ps.onKillHeal.percent), actionId);
      }
    }
    // A piece of a split fighter: when the last one goes, it pulls itself together at once.
    const owner = target.ownerId ? this.byId(target.ownerId) : undefined;
    if (owner?.split && owner.splitPieces.includes(target.spec.id)) {
      owner.splitDestroyed.push(target.spec.id.replace(/_\d+$/, ''));
      if (owner.splitPieces.every((id) => !this.byId(id)?.alive)) owner.splitUntil = this.now;
    }
    if (target.spec.id === this.heroTargetId) {
      const next = this.firstAlive('enemy') ?? this.firstDowned('enemy');
      this.heroTargetId = next?.spec.id ?? null;
      if (next) this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: next.spec.id });
    }
  }

  /** Statuses that end when their source falls (curses). */
  private liftLinked(source: Fighter): void {
    for (const o of this.fighters) for (const [id, st] of [...o.statuses]) if (st.linked && st.sourceId === source.spec.id) this.endStatus(o, id, 'lifted');
  }

  /** Crossing its split threshold (even with a killing blow): it falls to pieces instead. */
  private trySplit(f: Fighter): boolean {
    const sp = f.spec.splitPhase;
    if (!sp || f.splitUsed || f.hp > f.spec.maxHp * sp.belowHp) return false;
    f.splitUsed = true;
    f.alive = false;
    f.split = true;
    f.splitUntil = this.now + sp.durationMs;
    f.pending = null;
    f.queuedAbility = null;
    f.stunnedUntil = 0;
    f.statuses.clear();
    f.splitDestroyed = [];
    f.splitPieces = sp.pieces.map((piece) => this.spawnOne(f, { ...piece, durationMs: sp.durationMs + 60_000 }));
    this.emit({ type: 'SPLIT', timestamp: this.now, targetId: f.spec.id, until: f.splitUntil, pieces: f.splitPieces });
    if (f.spec.id === this.heroTargetId) {
      const next = this.firstAlive('enemy');
      this.heroTargetId = next?.spec.id ?? null;
      if (next) this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: next.spec.id });
    }
    return true;
  }

  /** Time's up (or every piece is gone): it pulls itself together, minus what was destroyed. */
  private endSplit(f: Fighter): void {
    const sp = f.spec.splitPhase!;
    for (const id of f.splitPieces) {
      const piece = this.byId(id);
      if (piece?.alive) this.despawn(piece);
    }
    const missing = [...f.splitDestroyed];
    const pct = Math.max(sp.minHp ?? 0.1, sp.belowHp - sp.hpLossPerPiece * missing.length);
    this.standUp(f, pct, undefined, missing);
    if (!this.heroTargetId || !this.byId(this.heroTargetId)?.alive) {
      this.heroTargetId = f.spec.id;
      this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: f.spec.id });
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private hero(): Fighter | undefined {
    return this.fighters.find((f) => f.spec.team === 'hero' && !f.spec.summon);
  }

  private byId(id: string): Fighter | undefined {
    return this.fighters.find((f) => f.spec.id === id);
  }

  private firstAlive(team: Team): Fighter | undefined {
    return this.fighters.find((f) => f.alive && f.spec.team === team);
  }

  private firstDowned(team: Team): Fighter | undefined {
    return this.fighters.find((f) => f.downed && f.spec.team === team);
  }

  private pickTarget(attacker: Fighter): Fighter | undefined {
    if (attacker.spec.team === 'hero') {
      const t = this.heroTargetId ? this.byId(this.heroTargetId) : undefined;
      if (t && (t.alive || t.downed)) return t;
      // With nobody standing, finish the piles.
      return this.firstAlive('enemy') ?? this.firstDowned('enemy');
    }
    // A taunting summon draws every attack while it's around.
    const hero = this.hero();
    return this.fighters.find((f) => f.alive && f.taunt && f.spec.team === 'hero') ?? (hero?.alive ? hero : undefined);
  }

  /** Stuns go to whoever is charging a special (that's what they're for); everything else to the target. */
  private abilityTarget(f: Fighter, ability: AbilitySpec): Fighter | undefined {
    if (ability.stunMs) {
      const charging = this.fighters.find((e) => e.alive && e.spec.team !== f.spec.team && isStoppable(e.pending));
      if (charging) return charging;
    }
    // Executes and the like go for an enemy they get their bonus against.
    if (ability.bonusVs) return this.bonusTarget(f, ability.bonusVs) ?? this.pickTarget(f);
    return this.pickTarget(f);
  }

  /** Still in the fight: standing, a pile that may get up, or fallen to pieces. */
  private teamAlive(team: Team): boolean {
    return this.fighters.some((c) => (c.alive || c.downed || c.split) && c.spec.team === team);
  }

  private checkEnd(): void {
    if (this.outcome) return;
    const hero = this.hero();
    if (!hero?.alive && !hero?.downed) this.end('defeat');
    else if (!this.teamAlive('enemy')) this.end('victory');
  }

  private end(outcome: BattleOutcome): void {
    this.outcome = outcome;
    this.emit({ type: 'BATTLE_END', timestamp: this.now, outcome });
  }

  private emit(event: EventInput): void {
    this.log.push({ ...event, seq: this.seq++ } as CombatEvent);
  }
}

/** A charge that's a phase transition (a stun won't stop it). */
function isPhase(p: Pending): boolean {
  return p.kind === 'special' && !!(p.ability as SpecialSpec | undefined)?.phase;
}

/** A special being charged that a stun would stop. */
function isStoppable(p: Pending | null): boolean {
  return !!p && p.kind === 'special' && !isPhase(p);
}

/** A combatant's specials: `specials`, or the one `special`. */
export function specialsOf(spec: Pick<CombatantSpec, 'special' | 'specials'>): SpecialSpec[] {
  return spec.specials ?? (spec.special ? [spec.special] : []);
}

export function windupOf(spec: Pick<CombatantSpec, 'windupMs' | 'style'>): number {
  return spec.windupMs ?? (spec.style === 'ranged' ? DEFAULT_RANGED_WINDUP_MS : DEFAULT_MELEE_WINDUP_MS);
}

/** Damage a damage-over-time status still has to deal. */
function remainingDot(st: Status): number {
  if (st.nextTick === undefined || st.nextTick > st.until) return 0;
  const ticks = Math.floor((st.until - st.nextTick) / (st.tickMs ?? 1000)) + 1;
  return ticks * (st.tickDamage ?? 0) * (st.stacks ?? 1);
}

/** Damage multiplier for what kind of hit it is (summons count as summons, whatever they do). */
function takenBy(d: DamageTaken | undefined, kind: AttackKind, source: Fighter | undefined): number {
  if (!d) return 1;
  if (source?.spec.summon) return d.summon ?? 1;
  if (kind === 'dot') return d.damageOverTime ?? 1;
  if (kind === 'basic' || kind === 'counter') return d.basicAttack ?? 1;
  return d.ability ?? 1;
}

/** Convenience: simulate a whole battle in one call. */
export function simulateBattle(setup: BattleSetup): BattleResult {
  return new Battle(setup).runToEnd();
}

function validateSetup(setup: BattleSetup): void {
  const ids = new Set<string>();
  for (const c of setup.combatants) {
    if (ids.has(c.id)) throw new Error(`Duplicate combatant id "${c.id}"`);
    ids.add(c.id);
    if (c.maxHp <= 0) throw new Error(`${c.id}: maxHp must be > 0`);
    if (c.damageMin < 0 || c.damageMax < c.damageMin)
      throw new Error(`${c.id}: invalid damage range ${c.damageMin}-${c.damageMax}`);
    if (c.attackIntervalMs <= 0) throw new Error(`${c.id}: attackIntervalMs must be > 0`);
    if ((c.damageReduction ?? 0) < 0 || (c.damageReduction ?? 0) > 0.9) throw new Error(`${c.id}: damageReduction must be within 0..0.9`);
    if (windupOf(c) >= c.attackIntervalMs) throw new Error(`${c.id}: windup must be shorter than the attack interval`);
  }
  if (setup.combatants.filter((c) => c.team === 'hero').length !== 1) throw new Error('Battle needs exactly one hero');
  if (!setup.combatants.some((c) => c.team === 'enemy')) throw new Error('Battle needs an enemy');
}

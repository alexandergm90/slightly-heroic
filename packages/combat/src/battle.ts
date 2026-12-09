import { createRng, type Rng } from './rng.js';
import type {
  AbilitySpec,
  AttackKind,
  BattleOutcome,
  BattleResult,
  BattleSetup,
  CombatEvent,
  CombatantSpec,
  PlayerAction,
  StatusId,
  StatusSpec,
  SummonSpec,
  Team,
} from './types.js';

const DEFAULT_OPENING_DELAY_MS = 800;
const DEFAULT_MAX_DURATION_MS = 5 * 60 * 1000;
const DEFAULT_CRIT_MULTIPLIER = 1.75;
const DEFAULT_MELEE_WINDUP_MS = 380;
const DEFAULT_RANGED_WINDUP_MS = 650;
/** Basic attacks resume this long after an ability or special lands. */
const RECOVERY_MS = 250;
const DEFAULT_HIT_INTERVAL_MS = 160;
const DEFAULT_PIERCE_MULTIPLIER = 0.7;
const BLIND_MISS_CHANCE = 0.7;
const CHILL_SLOW = 1.5;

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
}

interface Status {
  until: number;
  sourceId: string;
  nextTick?: number;
  tickDamage?: number;
  tickMs?: number;
  absorb?: number;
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
  specialNextAt: number;
  statuses: Map<StatusId, Status>;
  /** Summons leave at this time. */
  expiresAt: number;
  taunt: boolean;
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

    this.fighters = setup.combatants.map((spec, index) => ({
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
      specialNextAt: spec.special ? opening + spec.special.firstAtMs : Infinity,
      statuses: new Map(),
      expiresAt: Infinity,
      taunt: false,
    }));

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
        })),
      })),
      targetId: this.heroTargetId,
      autoAbilities: this.auto,
    });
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
      if (!f.alive) continue;
      for (const [id, st] of f.statuses) {
        if (st.nextTick !== undefined && st.nextTick <= st.until) {
          candidates.push({ at: st.nextTick, prio: 1, index: f.index, run: () => this.tickStatus(f, id) });
        } else {
          candidates.push({ at: st.until, prio: 1, index: f.index, run: () => this.endStatus(f, id, 'expired') });
        }
      }
      if (f.expiresAt !== Infinity) candidates.push({ at: f.expiresAt, prio: 1, index: f.index, run: () => this.despawn(f) });
      if (f.stunnedUntil > 0) {
        candidates.push({ at: f.stunnedUntil, prio: 1, index: f.index, run: () => this.endStun(f) });
        continue;
      }
      if (f.pending) {
        candidates.push({ at: f.pending.impactAt, prio: 2, index: f.index, run: () => this.resolve(f) });
        continue;
      }
      if (f.queuedAbility) {
        const id = f.queuedAbility;
        candidates.push({ at: this.now, prio: 3, index: f.index, run: () => this.startAbility(f, id, false) });
        continue;
      }
      if (f.spec.team === 'hero' && !f.spec.summon && this.auto) {
        const auto = this.autoChoice(f);
        if (auto) {
          candidates.push({ at: auto.at, prio: 3, index: f.index, run: () => this.startAbility(f, auto.id, true) });
        }
      }
      if (f.spec.special && f.specialNextAt <= f.nextAttackAt) {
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
   * Auto-cast policy: deliberately simple, so paying attention pays off.
   * Damage and stun abilities fire on cooldown (auto never saves a stun for a
   * telegraphed special); heals fire below half health.
   */
  private autoChoice(hero: Fighter): { id: string; at: number } | null {
    let best: { id: string; at: number } | null = null;
    for (const a of hero.spec.abilities ?? []) {
      const below = a.autoBelowHp ?? (a.healPercent ? 0.5 : undefined);
      if (below !== undefined && hero.hp > hero.spec.maxHp * below) continue;
      const at = Math.max(this.now, hero.abilityReadyAt.get(a.id) ?? 0);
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
        if (!t || !t.alive || t.spec.team === hero.spec.team || t.spec.id === this.heroTargetId) return;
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
    if (!ability) return;
    const target = ability.targetSelf ? f : this.abilityTarget(f, ability);
    if (!target) return;

    const readyAt = this.now + ability.cooldownMs;
    f.abilityReadyAt.set(ability.id, readyAt);
    this.emit({ type: 'ABILITY_USED', timestamp: this.now, sourceId: f.spec.id, abilityId: ability.id, readyAt, auto });

    const critical = ability.damageMultiplier ? this.rng.chance(f.spec.critChance ?? 0) : false;
    f.pending = {
      kind: 'ability',
      actionId: ability.id,
      targetId: target.spec.id,
      impactAt: this.now + ability.windupMs,
      critical,
      ability,
      hitIndex: 0,
      hitsLeft: (ability.hits ?? 1) - 1,
    };
    const hitInterval = ability.hitIntervalMs ?? DEFAULT_HIT_INTERVAL_MS;
    const lastHitAt = f.pending.impactAt + f.pending.hitsLeft * hitInterval;
    f.nextAttackAt = Math.max(f.nextAttackAt, lastHitAt + RECOVERY_MS);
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
    const critical = this.rng.chance(f.spec.critChance ?? 0);
    f.pending = {
      kind: 'basic',
      targetId: target.spec.id,
      impactAt: this.now + windupOf(f.spec),
      critical,
      hitIndex: 0,
      hitsLeft: 0,
    };
    f.nextAttackAt = this.now + f.spec.attackIntervalMs * (f.statuses.has('chill') ? CHILL_SLOW : 1);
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

  private startCharge(f: Fighter): void {
    const special = f.spec.special!;
    const target = this.pickTarget(f);
    if (!target) {
      f.specialNextAt = this.now + special.cooldownMs;
      return;
    }
    f.pending = {
      kind: 'special',
      actionId: special.id,
      targetId: target.spec.id,
      impactAt: this.now + special.chargeMs,
      critical: false,
      ability: special,
      hitIndex: 0,
      hitsLeft: 0,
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

    // Self-cast: heals, buffs, summons. No attack roll.
    if (effect && 'targetSelf' in effect && effect.targetSelf) {
      this.selfCast(f, p);
      return;
    }

    const target = this.byId(p.targetId);
    if (!target || !target.alive) return; // Someone else got there first; the swing whiffs.

    const victims = [target];
    if (effect?.area) {
      victims.push(...this.fighters.filter((o) => o.alive && o !== target && o.spec.team === target.spec.team));
    } else if (effect?.pierce) {
      victims.push(
        ...this.fighters.filter((o) => o.alive && o !== target && o.spec.team === target.spec.team && o.index > target.index).slice(0, effect.pierce),
      );
    }
    victims.forEach((v, i) => {
      const scale = i > 0 && !effect?.area ? (effect?.pierceMultiplier ?? DEFAULT_PIERCE_MULTIPLIER) : 1;
      this.strike(f, v, p, scale);
    });

    // Next strike of a multi-hit ability, unless the user was stunned or died meanwhile.
    if (p.hitsLeft > 0 && f.alive && f.stunnedUntil === 0) {
      const interval = (effect && 'hitIntervalMs' in effect ? effect.hitIntervalMs : undefined) ?? DEFAULT_HIT_INTERVAL_MS;
      const next = this.byId(p.targetId)?.alive ? p.targetId : this.pickTarget(f)?.spec.id;
      if (next) {
        f.pending = {
          ...p,
          targetId: next,
          impactAt: this.now + interval,
          critical: this.rng.chance(f.spec.critChance ?? 0),
          hitIndex: p.hitIndex + 1,
          hitsLeft: p.hitsLeft - 1,
        };
      }
    }
  }

  /** One hit landing on one target: dodge/block/barrier, damage, death, stun and status. */
  private strike(f: Fighter, target: Fighter, p: Pending, scale: number): void {
    const effect = p.ability;
    const multiplier = (p.kind === 'basic' ? 1 : (effect?.damageMultiplier ?? 0)) * scale;
    let damage = 0;
    let dodged = false;
    let blocked = false;
    let absorbed = 0;
    if (multiplier > 0) {
      const rolled = this.rng.int(f.spec.damageMin, f.spec.damageMax) * multiplier;
      damage = Math.round(p.critical ? rolled * (f.spec.critMultiplier ?? DEFAULT_CRIT_MULTIPLIER) : rolled);
      if (target.statuses.has('evasive')) {
        dodged = true;
      } else if ((p.kind === 'basic' || p.kind === 'special') && f.statuses.has('blind') && this.rng.chance(BLIND_MISS_CHANCE)) {
        dodged = true;
      } else if (p.kind === 'basic') {
        // Only basic attacks can be dodged or blocked normally: abilities and specials are the big moments.
        dodged = this.rng.chance(target.spec.dodgeChance ?? 0);
        blocked = !dodged && this.rng.chance(target.spec.blockChance ?? 0);
      }
      if (dodged) damage = 0;
      else if (blocked) damage = Math.round(damage / 2);
      const barrier = target.statuses.get('barrier');
      if (barrier && damage > 0) {
        absorbed = Math.min(barrier.absorb ?? 0, damage);
        damage -= absorbed;
        barrier.absorb = (barrier.absorb ?? 0) - absorbed;
      }
    }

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
    });
    const barrier = target.statuses.get('barrier');
    if (barrier && (barrier.absorb ?? 0) <= 0) this.endStatus(target, 'barrier', 'broken');

    if (target.hp === 0) {
      this.kill(target, f);
      return;
    }
    if (dodged) return;
    if (effect?.stunMs) this.stun(target, f, effect.stunMs);
    if (effect && 'status' in effect && effect.status) this.applyStatus(target, f, effect.status);
  }

  private selfCast(f: Fighter, p: Pending): void {
    const effect = p.ability as AbilitySpec;
    if (effect.healPercent) {
      const amount = Math.min(f.spec.maxHp - f.hp, Math.round(f.spec.maxHp * effect.healPercent));
      f.hp += amount;
      this.emit({ type: 'HEAL', timestamp: this.now, sourceId: f.spec.id, targetId: f.spec.id, actionId: p.actionId, amount, targetHp: f.hp });
    }
    if (effect.selfStatus) this.applyStatus(f, f, effect.selfStatus);
    if (effect.summon) this.spawn(f, effect.summon);
  }

  // ── Statuses & summons ─────────────────────────────────────────────────

  private applyStatus(target: Fighter, source: Fighter, spec: StatusSpec): void {
    const until = this.now + spec.durationMs;
    const existing = target.statuses.get(spec.id);
    const st: Status = existing ?? { until, sourceId: source.spec.id };
    st.until = until;
    st.sourceId = source.spec.id;
    let amount: number | undefined;
    if (spec.id === 'burn') {
      st.tickDamage = spec.tickDamage ?? 1;
      st.tickMs = spec.tickMs ?? 1000;
      st.nextTick ??= this.now + st.tickMs;
      amount = st.tickDamage;
    }
    if (spec.id === 'barrier') {
      st.absorb = Math.round(target.spec.maxHp * (spec.absorbPercent ?? 0.25));
      amount = st.absorb;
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
    });
  }

  private tickStatus(f: Fighter, id: StatusId): void {
    const st = f.statuses.get(id)!;
    st.nextTick = this.now + (st.tickMs ?? 1000);
    const damage = st.tickDamage ?? 0;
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
    if (f.hp === 0) this.kill(f, this.byId(st.sourceId) ?? f);
  }

  private endStatus(f: Fighter, id: StatusId, reason: 'expired' | 'broken'): void {
    if (!f.statuses.delete(id)) return;
    this.emit({ type: 'STATUS_ENDED', timestamp: this.now, targetId: f.spec.id, status: id, reason });
  }

  private spawn(owner: Fighter, summon: SummonSpec): void {
    // One of each summon at a time: a fresh cast replaces the old one.
    for (const o of this.fighters) if (o.alive && o.spec.summon && o.spec.id.startsWith(summon.id + '_')) this.despawn(o);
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
      specialNextAt: Infinity,
      statuses: new Map(),
      expiresAt: this.now + summon.durationMs,
      taunt: !!summon.taunt,
    };
    this.fighters.push(f);
    this.emit({
      type: 'SUMMONED',
      timestamp: this.now,
      sourceId: owner.spec.id,
      summon: { id: spec.id, name: spec.name, hp: f.hp, maxHp: spec.maxHp, team: spec.team, style: 'melee' },
      until: f.expiresAt,
      taunt: f.taunt,
    });
    // A taunt also pulls charged specials that are already on their way.
    if (f.taunt) {
      for (const e of this.fighters) {
        if (e.alive && e.spec.team !== f.spec.team && e.pending?.kind === 'special') e.pending.targetId = f.spec.id;
      }
    }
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
    const until = this.now + ms;
    if (target.pending) {
      const p = target.pending;
      target.pending = null;
      this.emit({ type: 'INTERRUPTED', timestamp: this.now, sourceId: target.spec.id, kind: p.kind, actionId: p.actionId });
      // An interrupted special comes back, but not right away.
      if (p.kind === 'special' && target.spec.special) {
        target.specialNextAt = until + target.spec.special.cooldownMs * 0.6;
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

  private kill(target: Fighter, killer: Fighter): void {
    target.alive = false;
    target.pending = null;
    target.stunnedUntil = 0;
    target.statuses.clear();
    target.expiresAt = Infinity;
    this.emit({ type: 'DEATH', timestamp: this.now, targetId: target.spec.id, killerId: killer.spec.id });
    if (target.spec.id === this.heroTargetId) {
      const next = this.firstAlive('enemy');
      this.heroTargetId = next?.spec.id ?? null;
      if (next) this.emit({ type: 'TARGET_CHANGED', timestamp: this.now, targetId: next.spec.id });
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

  private pickTarget(attacker: Fighter): Fighter | undefined {
    if (attacker.spec.team === 'hero') {
      const t = this.heroTargetId ? this.byId(this.heroTargetId) : undefined;
      if (t?.alive) return t;
      return this.firstAlive('enemy');
    }
    // A taunting summon draws every attack while it's around.
    const hero = this.hero();
    return this.fighters.find((f) => f.alive && f.taunt && f.spec.team === 'hero') ?? (hero?.alive ? hero : undefined);
  }

  /** Stuns go to whoever is charging a special (that's what they're for); everything else to the target. */
  private abilityTarget(f: Fighter, ability: AbilitySpec): Fighter | undefined {
    if (ability.stunMs) {
      const charging = this.fighters.find((e) => e.alive && e.spec.team !== f.spec.team && e.pending?.kind === 'special');
      if (charging) return charging;
    }
    return this.pickTarget(f);
  }

  private teamAlive(team: Team): boolean {
    return this.fighters.some((c) => c.alive && c.spec.team === team);
  }

  private checkEnd(): void {
    if (this.outcome) return;
    if (!this.hero()?.alive) this.end('defeat');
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

export function windupOf(spec: Pick<CombatantSpec, 'windupMs' | 'style'>): number {
  return spec.windupMs ?? (spec.style === 'ranged' ? DEFAULT_RANGED_WINDUP_MS : DEFAULT_MELEE_WINDUP_MS);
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
    if (windupOf(c) >= c.attackIntervalMs) throw new Error(`${c.id}: windup must be shorter than the attack interval`);
  }
  if (setup.combatants.filter((c) => c.team === 'hero').length !== 1) throw new Error('Battle needs exactly one hero');
  if (!setup.combatants.some((c) => c.team === 'enemy')) throw new Error('Battle needs an enemy');
}

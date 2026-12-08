import { createRng, type Rng } from './rng.js';
import type {
  BattleOutcome,
  BattleResult,
  BattleSetup,
  CombatEvent,
  CombatantState,
  Team,
} from './types.js';

const DEFAULT_OPENING_DELAY_MS = 800;
const DEFAULT_MAX_DURATION_MS = 5 * 60 * 1000;
const DEFAULT_CRIT_MULTIPLIER = 1.5;

type EventInput = CombatEvent extends infer E
  ? E extends CombatEvent
    ? Omit<E, 'seq'>
    : never
  : never;

/**
 * A deterministic, event-driven battle. Nothing here knows about rendering,
 * networking or storage: feed it a setup and a seed, advance time, read events.
 *
 * `advanceTo()` lets a caller step the simulation (e.g. to interleave
 * timestamped player actions later); `runToEnd()` resolves the whole fight.
 */
export class Battle {
  readonly seed: number;
  private readonly rng: Rng;
  private readonly combatants: CombatantState[];
  private readonly maxDurationMs: number;
  private readonly log: CombatEvent[] = [];
  private seq = 0;
  private now = 0;
  private outcome: BattleOutcome | null = null;

  constructor(setup: BattleSetup) {
    validateSetup(setup);
    this.seed = setup.seed;
    this.rng = createRng(setup.seed);
    this.maxDurationMs = setup.maxDurationMs ?? DEFAULT_MAX_DURATION_MS;
    const opening = setup.openingDelayMs ?? DEFAULT_OPENING_DELAY_MS;

    this.combatants = setup.combatants.map((spec) => ({
      spec: { ...spec },
      hp: spec.hp ?? spec.maxHp,
      alive: true,
      // Stagger first swings by the attack interval so faster fighters act first.
      nextAttackAt: opening + spec.attackIntervalMs / 2,
    }));

    this.emit({
      type: 'BATTLE_START',
      timestamp: 0,
      combatants: this.combatants.map((c) => ({
        id: c.spec.id,
        name: c.spec.name,
        team: c.spec.team,
        hp: c.hp,
        maxHp: c.spec.maxHp,
      })),
    });
  }

  get time(): number {
    return this.now;
  }

  get finished(): boolean {
    return this.outcome !== null;
  }

  get events(): readonly CombatEvent[] {
    return this.log;
  }

  getCombatant(id: string): Readonly<CombatantState> | undefined {
    return this.combatants.find((c) => c.spec.id === id);
  }

  /** Resolves everything scheduled up to and including `timeMs`; returns the new events. */
  advanceTo(timeMs: number): CombatEvent[] {
    const start = this.log.length;
    while (!this.outcome) {
      const actor = this.nextActor();
      const at = actor ? actor.nextAttackAt : Infinity;

      if (at > this.maxDurationMs && this.maxDurationMs <= timeMs) {
        this.now = this.maxDurationMs;
        this.end('timeout');
        break;
      }
      if (!actor || at > timeMs) {
        this.now = Math.max(this.now, Math.min(timeMs, this.maxDurationMs));
        break;
      }

      this.now = at;
      this.basicAttack(actor);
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
    };
  }

  private nextActor(): CombatantState | undefined {
    let best: CombatantState | undefined;
    for (const c of this.combatants) {
      if (!c.alive) continue;
      // Strict < keeps setup order as the tie-breaker → deterministic.
      if (!best || c.nextAttackAt < best.nextAttackAt) best = c;
    }
    return best;
  }

  private pickTarget(attacker: CombatantState): CombatantState | undefined {
    // Phase 2: first living opponent. Target priority comes later.
    return this.combatants.find((c) => c.alive && c.spec.team !== attacker.spec.team);
  }

  private basicAttack(attacker: CombatantState): void {
    attacker.nextAttackAt = this.now + attacker.spec.attackIntervalMs;
    const target = this.pickTarget(attacker);
    if (!target) return;

    const { damageMin, damageMax, critChance = 0, critMultiplier } = attacker.spec;
    const rolled = this.rng.int(damageMin, damageMax);
    const critical = this.rng.chance(critChance);
    const damage = critical
      ? Math.round(rolled * (critMultiplier ?? DEFAULT_CRIT_MULTIPLIER))
      : rolled;

    target.hp = Math.max(0, target.hp - damage);
    this.emit({
      type: 'ATTACK',
      timestamp: this.now,
      sourceId: attacker.spec.id,
      targetId: target.spec.id,
      damage,
      critical,
      targetHp: target.hp,
    });

    if (target.hp === 0) {
      target.alive = false;
      this.emit({
        type: 'DEATH',
        timestamp: this.now,
        targetId: target.spec.id,
        killerId: attacker.spec.id,
      });
    }
  }

  private teamAlive(team: Team): boolean {
    return this.combatants.some((c) => c.alive && c.spec.team === team);
  }

  private checkEnd(): void {
    if (!this.teamAlive('hero')) this.end('defeat');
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
  }
  if (!setup.combatants.some((c) => c.team === 'hero')) throw new Error('Battle needs a hero');
  if (!setup.combatants.some((c) => c.team === 'enemy')) throw new Error('Battle needs an enemy');
}

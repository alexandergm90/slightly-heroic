import { Battle, simulateBattle, type BattleResult, type BattleSetup, type CombatantSpec, type SpecialSpec } from '@slightly-heroic/combat';
import type { HeroClass } from './combatants.js';
import { DUNGEON_ROADMAP, DUNGEON_RUN, dungeonCollection, dungeonEncounter, dungeonRoom, isDungeonPlayable, planRun, type DungeonDef } from './dungeons.js';
import { ITEMS, RARITY_INFO, STARTER_KITS, type EquipSlot, type ItemDef, type Rarity } from './items.js';
import { encounterSetup } from './rewards.js';
import { heroStats } from './stats.js';

/**
 * The balance simulations (docs/darkwood-spec.md §7 and §9): whole dungeon runs by heroes of each
 * class, in several gear profiles and two ways of playing. A dungeon's targets describe players as
 * a group, so they're checked on the mix of profiles, not on one hero.
 */

export const CLASSES: HeroClass[] = ['warrior', 'rogue', 'wizard', 'ranger'];

/**
 * - poor: commons and uncommons, three levels behind (gear not kept up).
 * - average: the best common and uncommon gear for the level.
 * - optimised: the best non-legendary gear for the level, other dungeons' boss gear included.
 * - previous: only what earlier dungeons and the Tavern give (arriving straight from the last one).
 */
export type GearProfile = 'poor' | 'average' | 'optimised' | 'previous';
/** auto: the engine's own rules. smart: holds buffs while a dispel winds up, saves a stun for heals, focuses the summoner. */
export type PlayStyle = 'auto' | 'smart';

/** How much each profile counts in the population the targets describe (auto play). */
export const PROFILE_WEIGHT: Record<'poor' | 'average' | 'optimised', number> = { poor: 1, average: 2, optimised: 1 };

/** A rough measure of a hero's strength for choosing gear: damage per second times effective health. */
export function heroPower(c: Omit<CombatantSpec, 'id' | 'team'>): number {
  const dps = ((c.damageMin + c.damageMax) / 2 / c.attackIntervalMs) * (1 + (c.critChance ?? 0) * ((c.critMultiplier ?? 1.5) - 1));
  const ehp = c.maxHp / (1 - (c.damageReduction ?? 0)) / (1 - (c.dodgeChance ?? 0)) / (1 - 0.5 * (c.blockChance ?? 0));
  return dps * ehp;
}

/**
 * Items the clear-chance targets must hold without (crypt-spec §10): the answers that skip a
 * dungeon's main threat outright, so a hero who has them is ahead of the curve by design.
 */
export const UNMEASURED = new Set(['pouch_of_grave_salt', 'the_clerical_error']);

const gearCache = new Map<string, Partial<Record<EquipSlot, string>>>();

/**
 * The gear a hero of this class and level wears in a profile, going into dungeon `d`: in each slot
 * the strongest item the profile allows (by `heroPower`), as a player comparing items would choose.
 */
export function profileGear(cls: HeroClass, level: number, profile: GearProfile, d: DungeonDef): Partial<Record<EquipSlot, string>> {
  const key = `${d.key}:${cls}:${level}:${profile}`;
  const hit = gearCache.get(key);
  if (hit) return hit;
  const here = new Set(dungeonCollection(d));
  const legendaries = new Set(DUNGEON_ROADMAP.filter(isDungeonPlayable).flatMap((x) => (x.loot?.legendary ? [x.loot.legendary] : [])));
  // previous: whatever the earlier dungeons gave, rares and their bosses included.
  const maxRank = profile === 'poor' || profile === 'average' ? 1 : 3;
  const upTo = profile === 'poor' ? level - 3 : level;
  const allowed = Object.values(ITEMS).filter((it) => {
    if (UNMEASURED.has(it.id)) return false;
    if (it.level > upTo || RARITY_INFO[it.rarity].rank > maxRank || legendaries.has(it.id)) return false;
    if (it.classes && !it.classes.includes(cls)) return false;
    // This dungeon's boss gear: not yet (you haven't beaten him).
    if (here.has(it.id)) return profile !== 'previous' && it.tag !== 'boss';
    // Other dungeons' boss gear: only for those who farmed it.
    return it.tag !== 'boss' || profile === 'optimised' || profile === 'previous';
  });
  const eq: Partial<Record<EquipSlot, string>> = { ...STARTER_KITS[cls] };
  const power = (e: Partial<Record<EquipSlot, string>>) => heroPower(heroStats({ cls, level, equipped: e }).spec);
  // Coordinate ascent: each slot in turn takes its best item given the rest; twice, as stats interact.
  for (let pass = 0; pass < 2; pass++) {
    for (const slot of new Set(allowed.map((it) => it.slot))) {
      let best = eq[slot];
      let bestPower = power(eq);
      for (const it of allowed) {
        if (it.slot !== slot || it.id === best) continue;
        const p = power({ ...eq, [slot]: it.id });
        if (p > bestPower) [best, bestPower] = [it.id, p];
      }
      if (best) eq[slot] = best;
    }
  }
  gearCache.set(key, eq);
  return eq;
}

// ─── Item budget ────────────────────────────────────────────────────────────

/**
 * How strong armour and trinkets should be. An item's value is how much stronger it makes a hero
 * of its own level (`itemValue`); its budget is that slot's share for an uncommon at level 6, times
 * its rarity, growing 4% a level, and a fifth less when it carries a passive (the passive is the
 * rest). Growing with level is what makes new gear replace old: a rarity step is worth about three
 * levels, so a rare from the last dungeon loses to an uncommon from this one. Weapons follow their
 * own rule (damage in step with level), so they're the reference here, not budgeted.
 */
export const ITEM_BUDGET = {
  slots: { chest: 0.22, offHand: 0.18, head: 0.14, hands: 0.13, feet: 0.13, amulet: 0.11, ring: 0.09 } as Partial<Record<EquipSlot, number>>,
  rarity: { common: 0.88, uncommon: 1, rare: 1.12, epic: 1.25, legendary: 1.4 } as Record<Rarity, number>,
  perLevel: 0.04,
  anchorLevel: 6,
  passive: 0.8,
};

/** The item's budget (see ITEM_BUDGET); null for weapons and starter kits. */
export function itemBudget(it: ItemDef): number | null {
  const share = ITEM_BUDGET.slots[it.slot];
  if (share === undefined || it.tag === 'starter') return null;
  return share * ITEM_BUDGET.rarity[it.rarity] * (1 + ITEM_BUDGET.perLevel) ** (it.level - ITEM_BUDGET.anchorLevel) * (it.passive ? ITEM_BUDGET.passive : 1);
}

/** The best common or uncommon weapon a class can hold at a level: the reference for itemValue. */
function referenceWeapon(cls: HeroClass, level: number): string | undefined {
  const fits = Object.values(ITEMS).filter(
    (w) => w.slot === 'mainHand' && w.level <= level && RARITY_INFO[w.rarity].rank <= 1 && w.tag !== 'boss' && (!w.classes || w.classes.includes(cls)),
  );
  fits.sort((a, b) => b.level - a.level || RARITY_INFO[b.rarity].rank - RARITY_INFO[a.rarity].rank);
  return fits[0]?.id;
}

/**
 * How much stronger the item makes a hero of its own level who holds an ordinary weapon and wears
 * nothing else (0.2 = 20%, by heroPower), averaged over the classes that can wear it. `level`
 * measures it on a hero of another level instead.
 */
export function itemValue(it: ItemDef, level = it.level): number {
  const classes = it.classes ?? CLASSES;
  const sum = classes.reduce((acc, cls) => {
    const eq: Partial<Record<EquipSlot, string>> = { mainHand: referenceWeapon(cls, level) };
    const base = heroPower(heroStats({ cls, level, equipped: eq }).spec);
    return acc + heroPower(heroStats({ cls, level, equipped: { ...eq, [it.slot]: it.id } }).spec) / base - 1;
  }, 0);
  return sum / classes.length;
}

// ─── Smart play ─────────────────────────────────────────────────────────────

const specialsOf = (c: CombatantSpec): SpecialSpec[] => c.specials ?? (c.special ? [c.special] : []);
const STEP_MS = 50;

/**
 * A fight played by a careful player instead of auto: damage on cooldown, heals below half
 * health, Evasion just before a wind-up lands, buffs held while a dispel is coming and cast right
 * once it lands, a stun kept for a heal once the healer is close to it, and the summoner focused once
 * the adds arrive. Same seed, same engine: only the timing differs.
 */
export function simulateSmart(setup: BattleSetup): BattleResult {
  const battle = new Battle({ ...setup, autoAbilities: false });
  const hero = setup.combatants.find((c) => c.id === 'hero')!;
  const abilities = (hero.abilities ?? []).filter((a) => !a.trigger);
  const foes = setup.combatants.filter((c) => c.team !== hero.team);
  const maxHp = new Map(setup.combatants.map((c) => [c.id, c.maxHp]));
  const hp = new Map(setup.combatants.map((c) => [c.id, c.hp ?? c.maxHp]));
  // Who can heal (and from what health), who can dispel.
  const healers = foes.flatMap((f) => specialsOf(f).filter((s) => s.healPercent && s.targetSelf).map((s) => ({ id: f.id, special: s.id, below: s.belowHp ?? 1 })));
  const healIds = new Set(healers.map((h) => h.special));
  const dispelIds = new Set(foes.flatMap((f) => specialsOf(f).filter((s) => s.dispel).map((s) => s.id)));
  const spentHeals = new Set<string>();
  const charging = new Map<string, { special: string; targetId: string; impactAt: number }>();
  const summoners = new Set<string>();
  const alive = new Set(foes.map((f) => f.id));
  let focused: string | null = null;

  for (let t = 0; !battle.finished; t += STEP_MS) {
    for (const e of battle.advanceTo(t)) {
      if (e.type === 'CHARGE') charging.set(e.sourceId, { special: e.specialId, targetId: e.targetId, impactAt: e.impactAt });
      else if (e.type === 'INTERRUPTED' || (e.type === 'ATTACK' && e.kind === 'special') || e.type === 'FIZZLED') charging.delete(e.sourceId);
      if ((e.type === 'ATTACK' || e.type === 'HEAL') && e.targetId) hp.set(e.targetId, e.targetHp);
      if (e.type === 'HEAL' && e.actionId && healIds.has(e.actionId)) spentHeals.add(`${e.sourceId}:${e.actionId}`);
      if (e.type === 'INTERRUPTED' && e.actionId && healIds.has(e.actionId)) spentHeals.add(`${e.sourceId}:${e.actionId}`);
      if (e.type === 'SUMMONED' && e.summon.team !== hero.team) {
        summoners.add(e.sourceId);
        maxHp.set(e.summon.id, e.summon.maxHp);
      }
      if (e.type === 'DEATH') alive.delete(e.targetId);
    }
    if (battle.finished) break;

    // Focus the summoner once his adds are out.
    const summoner = [...summoners].find((id) => alive.has(id));
    if (summoner && focused !== summoner) {
      battle.act({ at: t, type: 'SET_TARGET', targetId: summoner });
      focused = summoner;
    }

    const myHp = (hp.get(hero.id) ?? hero.maxHp) / hero.maxHp;
    const charges = [...charging.values()];
    const incoming = charges.find((c) => c.targetId === hero.id && c.impactAt - t <= 700);
    const dispelComing = charges.some((c) => dispelIds.has(c.special));
    // A heal worth saving a stun for: its healer is alive, hasn't used it, and is near its threshold.
    const healAhead = healers.some((h) => alive.has(h.id) && !spentHeals.has(`${h.id}:${h.special}`) && (hp.get(h.id) ?? 0) / (maxHp.get(h.id) ?? 1) <= h.below + 0.15);
    const healCharging = charges.some((c) => healIds.has(c.special));

    for (const a of abilities) {
      const ready = battle.abilityReadyAt(a.id);
      if (ready === undefined || ready > t) continue;
      const selfs = Array.isArray(a.selfStatus) ? a.selfStatus : a.selfStatus ? [a.selfStatus] : [];
      const evasive = selfs.some((s) => s.id === 'evasive');
      const buff = a.targetSelf && !a.healPercent && !evasive && selfs.length > 0;
      let use: boolean;
      if (a.healPercent) use = myHp < 0.5;
      else if (evasive) use = !!incoming || myHp < 0.3;
      else if (a.stunMs) use = healAhead ? healCharging : charges.length > 0 || foes.every((f) => specialsOf(f).length === 0);
      else if (buff) use = !dispelComing;
      else use = true;
      if (use) {
        battle.act({ at: t, type: 'USE_ABILITY', abilityId: a.id });
        break;
      }
    }
  }
  return battle.runToEnd();
}

// ─── Runs ───────────────────────────────────────────────────────────────────

export interface RunSim {
  dungeon: DungeonDef;
  cls: HeroClass;
  level: number;
  gear: GearProfile;
  play: PlayStyle;
}

/**
 * The share of whole runs cleared: random rooms, the free retry, events skipped (their fights are
 * optional). Deterministic for the same inputs.
 */
export function clearRate(sim: RunSim, runs: number): number {
  const { dungeon: d, cls, level, gear, play } = sim;
  const spec = heroStats({ cls, level, equipped: profileGear(cls, level, gear, d) }).spec;
  const fight = play === 'smart' ? simulateSmart : simulateBattle;
  let clears = 0;
  let seed = 1;
  for (let r = 0; r < runs; r++) {
    let retries = DUNGEON_RUN.freeRetries;
    const cleared = planRun(d, r * 104729 + 17, false).every((id) => {
      const room = dungeonRoom(d, id)!;
      if (room.kind === 'event' || !room.enemies.length) return true;
      for (;;) {
        const setup = encounterSetup(dungeonEncounter(d, id), spec, (seed++ * 7919) % 2147483647, { autoAbilities: true });
        if (fight(setup).outcome === 'victory') return true;
        if (retries-- <= 0) return false;
      }
    });
    if (cleared) clears++;
  }
  return clears / runs;
}

/** The population's clear chance at a level: auto play, gear profiles mixed by PROFILE_WEIGHT. One number per class. */
export function populationRates(d: DungeonDef, level: number, runs: number): number[] {
  const total = Object.values(PROFILE_WEIGHT).reduce((a, b) => a + b, 0);
  return CLASSES.map(
    (cls) =>
      (Object.entries(PROFILE_WEIGHT) as [GearProfile, number][]).reduce((sum, [gear, w]) => sum + w * clearRate({ dungeon: d, cls, level, gear, play: 'auto' }, runs), 0) / total,
  );
}

/**
 * The level at which a rising curve crosses `target` (linear between the measured levels): a
 * class's "half its players clear it" level, for comparing classes in levels rather than points.
 */
export function crossingLevel(levels: readonly number[], rates: readonly number[], target: number): number {
  if (rates[0]! >= target) return levels[0]!;
  for (let i = 1; i < levels.length; i++) {
    if (rates[i]! >= target) {
      const [l0, l1, r0, r1] = [levels[i - 1]!, levels[i]!, rates[i - 1]!, rates[i]!];
      return l0 + ((target - r0) / (r1 - r0)) * (l1 - l0);
    }
  }
  return Infinity;
}

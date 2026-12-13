import { createRng, type Rng } from '@slightly-heroic/combat';
import type { EnemyKey, HeroClass } from './combatants.js';
import { ITEMS, RARITY_INFO, type Rarity } from './items.js';
import { xpToNext } from './progression.js';
import { canUse, type Encounter } from './rewards.js';
import type { AdventureKind } from './scenes.js';

/**
 * The Tavern: timed adventures with a fight on arrival, paid for in fatigue.
 * Everything here is pure (the server owns the clock and the rows). Design: docs/tavern-spec.md.
 */

// ─── Tuning ────────────────────────────────────────────────────────────────

export const TAVERN = {
  /** Hero level that opens the Tavern (2 once the intro story exists). */
  unlockLevel: 1,
  /** The day turns over at this hour, UTC (offers, the free reroll, Gunther's stew). */
  resetHourUtc: 0,
  /** Share of XP and gold kept on retreat (no gear). */
  retreatShare: 0.3,
  /** Free retries after a defeat before it counts as a retreat. */
  freeRetries: 1,
  /** Templates seen in the hero's last N adventures aren't offered again (when the pool allows). */
  noRepeatWindow: 15,
  /** The first N adventures ever travel for `introTravelSeconds`. */
  introAdventures: 3,
  introTravelSeconds: 10,
  /** Up to this level travel is shortened to `earlyTravelSeconds` (cost and rewards stay full). */
  earlyLevelMax: 4,
} as const;

/** The hero gets tired: adventures add fatigue, time and food take it away (docs/tavern-spec.md §3). */
export const FATIGUE = {
  max: 100,
  /** One point comes back every this many minutes, whatever the hero is doing. */
  recoverEveryMinutes: 15,
  /** Taken off for each level gained, from any source. */
  levelUpRecovery: 10,
  /** Gunther's stew, free once per game day. */
  mealRecovery: 20,
  /** A day's recovery plus the stew: what the reward formula spreads a day's rewards over. */
  dailyBudget: (24 * 60) / 15 + 20,
} as const;

export const TIERS = ['short', 'medium', 'long'] as const;
export type AdventureTier = (typeof TIERS)[number];

export interface TierInfo {
  label: string;
  /** Travel time. */
  minutes: number;
  /** Fatigue it adds. */
  fatigue: number;
  /** Reward multiplier per fatigue point: shorter is slightly more efficient. */
  efficiency: number;
  /** Shortened travel while the hero is new (≤ earlyLevelMax). */
  earlyTravelSeconds: number;
  /** Enemy level relative to the hero. */
  enemyLevelOffset: number;
}

export const TIER_INFO: Record<AdventureTier, TierInfo> = {
  short: { label: 'Short', minutes: 1, fatigue: 2, efficiency: 1.1, earlyTravelSeconds: 20, enemyLevelOffset: -1 },
  medium: { label: 'Medium', minutes: 3, fatigue: 5, efficiency: 1.05, earlyTravelSeconds: 40, enemyLevelOffset: 0 },
  long: { label: 'Long', minutes: 5, fatigue: 8, efficiency: 1.0, earlyTravelSeconds: 60, enemyLevelOffset: 1 },
};

/**
 * Levels a day's fatigue budget pays at a given hero level (spent on long adventures).
 * The one knob for adventure XP: everything else derives from it and the XP curve.
 */
export const ALLOWANCE_LEVELS: { fromLevel: number; levels: number }[] = [
  { fromLevel: 1, levels: 2.0 },
  { fromLevel: 5, levels: 1.5 },
  { fromLevel: 10, levels: 1.0 },
  { fromLevel: 15, levels: 0.75 },
  { fromLevel: 20, levels: 0.5 },
  { fromLevel: 30, levels: 0.35 },
];

/** Gold per fatigue point at level 1, and its growth per level (384 a day at level 1). */
export const GOLD_PER_FATIGUE = { base: 3.31, growth: 0.15 };
/** Equipment chance per fatigue point (long tier, before efficiency and specialization): ~2.6 items a day. */
export const GEAR_CHANCE_PER_FATIGUE = 0.0228;
/** Drop weights by rarity for adventure gear. */
export const ADVENTURE_RARITY_WEIGHTS: Record<Rarity, number> = { common: 60, uncommon: 30, rare: 9, epic: 1, legendary: 0 };
/** Item levels that can drop, relative to the hero. */
export const ADVENTURE_ITEM_BAND = { below: 3, above: 1 };

export const SPECIALIZATIONS = ['standard', 'experience', 'treasure', 'equipment', 'dangerous'] as const;
export type Specialization = (typeof SPECIALIZATIONS)[number];

export interface SpecializationInfo {
  label: string;
  blurb: string;
  /** How often it's rolled, relative to the others. */
  weight: number;
  xp: number;
  gold: number;
  gear: number;
  /** Extra enemy levels. */
  enemyLevels: number;
}

export const SPECIALIZATION_INFO: Record<Specialization, SpecializationInfo> = {
  standard: { label: 'Standard', blurb: 'A perfectly ordinary errand.', weight: 2, xp: 1, gold: 1, gear: 1, enemyLevels: 0 },
  experience: { label: 'Educational', blurb: '+25% XP', weight: 1, xp: 1.25, gold: 1, gear: 1, enemyLevels: 0 },
  treasure: { label: 'Lucrative', blurb: '+30% gold', weight: 1, xp: 1, gold: 1.3, gear: 1, enemyLevels: 0 },
  equipment: { label: 'Well-equipped', blurb: 'Better chance of gear', weight: 1, xp: 1, gold: 1, gear: 1.75, enemyLevels: 0 },
  dangerous: { label: 'Dangerous', blurb: 'Tougher foes, better pay', weight: 1, xp: 1.4, gold: 1.4, gear: 1.4, enemyLevels: 2 },
};

// ─── Reward formula ────────────────────────────────────────────────────────

export function allowanceLevels(level: number): number {
  let out = ALLOWANCE_LEVELS[0]!.levels;
  for (const row of ALLOWANCE_LEVELS) if (level >= row.fromLevel) out = row.levels;
  return out;
}

export function xpPerFatigue(level: number): number {
  return (xpToNext(level) * allowanceLevels(level)) / FATIGUE.dailyBudget;
}

export function goldPerFatigue(level: number): number {
  return GOLD_PER_FATIGUE.base * (1 + GOLD_PER_FATIGUE.growth * (Math.max(1, level) - 1));
}

export interface AdventureRewards {
  xp: number;
  gold: number;
  /** 0..1 chance of one piece of equipment. */
  gearChance: number;
}

/** What an adventure pays on victory. Bonuses are the hero's passive/gear XP and gold percentages. */
export function adventureRewards(
  level: number,
  tier: AdventureTier,
  specialization: Specialization = 'standard',
  bonuses: { xpBonus?: number; goldBonus?: number } = {},
): AdventureRewards {
  const t = TIER_INFO[tier];
  const s = SPECIALIZATION_INFO[specialization];
  const units = t.fatigue * t.efficiency;
  return {
    xp: Math.max(1, Math.round(xpPerFatigue(level) * units * s.xp * (1 + (bonuses.xpBonus ?? 0)))),
    gold: Math.max(1, Math.round(goldPerFatigue(level) * units * s.gold * (1 + (bonuses.goldBonus ?? 0)))),
    gearChance: Math.min(1, Math.round(GEAR_CHANCE_PER_FATIGUE * units * s.gear * 1000) / 1000),
  };
}

/** What a retreat (or a second defeat) keeps: a share of XP and gold, no gear. */
export function retreatRewards(full: Pick<AdventureRewards, 'xp' | 'gold'>): { xp: number; gold: number } {
  return { xp: Math.floor(full.xp * TAVERN.retreatShare), gold: Math.floor(full.gold * TAVERN.retreatShare) };
}

export function rerollCost(level: number): number {
  return 10 + 5 * Math.max(1, level);
}

/** Real travel time. New heroes wait less; the fatigue cost never changes. */
export function travelSeconds(tier: AdventureTier, level: number, adventuresCompleted: number): number {
  if (adventuresCompleted < TAVERN.introAdventures) return TAVERN.introTravelSeconds;
  if (level <= TAVERN.earlyLevelMax) return TIER_INFO[tier].earlyTravelSeconds;
  return TIER_INFO[tier].minutes * 60;
}

/** Roll the gear for a won adventure: at most one item, in the hero's level band, usable by their class. */
export function rollAdventureLoot(seed: number, hero: { level: number; cls: HeroClass }, gearChance: number): string[] {
  const rng = createRng(seed);
  if (!rng.chance(gearChance)) return [];
  const pool = adventureGearPool(hero.level, hero.cls);
  const id = pickWeighted(rng, pool, (x) => x.weight);
  return id ? [id.item] : [];
}

export function adventureGearPool(level: number, cls: HeroClass): { item: string; weight: number }[] {
  const lo = level - ADVENTURE_ITEM_BAND.below;
  const hi = level + ADVENTURE_ITEM_BAND.above;
  const inBand = (lv: number) => lv >= lo && lv <= hi;
  let items = Object.values(ITEMS).filter((x) => !x.tag && canUse(x.id, cls));
  // Past the top of the catalog, keep dropping the best that exists.
  if (!items.some((x) => inBand(x.level))) {
    const top = Math.max(...items.map((x) => x.level));
    items = items.filter((x) => x.level >= top - ADVENTURE_ITEM_BAND.below);
  } else items = items.filter((x) => inBand(x.level));
  return items.map((x) => ({ item: x.id, weight: ADVENTURE_RARITY_WEIGHTS[x.rarity] })).filter((x) => x.weight > 0);
}

// ─── Days and fatigue ──────────────────────────────────────────────────────

/** The game day a moment belongs to, as YYYY-MM-DD. */
export function tavernDay(now: Date): string {
  return new Date(now.getTime() - TAVERN.resetHourUtc * 3_600_000).toISOString().slice(0, 10);
}

export function nextResetAt(now: Date): Date {
  const day = tavernDay(now);
  return new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000 + TAVERN.resetHourUtc * 3_600_000);
}

/** Fatigue as stored: the value, and the moment it was true. */
export interface FatigueState {
  value: number;
  at: Date;
}

const TICK_MS = FATIGUE.recoverEveryMinutes * 60_000;

/**
 * Fatigue at `now`. Whole points recovered since `at` are taken off, and `at` moves on by exactly
 * those points, so the part-finished one isn't lost. Once at 0 the clock stops (`at` = now).
 */
export function fatigueNow(state: FatigueState, now: Date): FatigueState {
  const value = Math.min(FATIGUE.max, Math.max(0, state.value));
  if (value === 0) return { value: 0, at: now };
  const ticks = Math.floor(Math.max(0, now.getTime() - state.at.getTime()) / TICK_MS);
  if (ticks >= value) return { value: 0, at: now };
  return { value: value - ticks, at: new Date(state.at.getTime() + ticks * TICK_MS) };
}

/** Add (or, negative, take off) fatigue at `now`, clamped to 0..max. */
export function changeFatigue(state: FatigueState, delta: number, now: Date): FatigueState {
  const cur = fatigueNow(state, now);
  const value = Math.min(FATIGUE.max, Math.max(0, cur.value + delta));
  // Going from 0 starts the recovery clock now; otherwise the running tick carries on.
  return { value, at: value === 0 || cur.value === 0 ? now : cur.at };
}

/** When the next point comes back (null when fresh), and when the hero is fully rested. */
export function fatigueTimes(state: FatigueState, now: Date): { nextAt: Date | null; restedAt: Date | null } {
  const cur = fatigueNow(state, now);
  if (cur.value === 0) return { nextAt: null, restedAt: null };
  return { nextAt: new Date(cur.at.getTime() + TICK_MS), restedAt: new Date(cur.at.getTime() + cur.value * TICK_MS) };
}

/** Whether an adventure of this tier fits. */
export function canAfford(fatigue: number, tier: AdventureTier): boolean {
  return fatigue + TIER_INFO[tier].fatigue <= FATIGUE.max;
}

export type FatigueStageKey = 'fresh' | 'winded' | 'sweaty' | 'regretting' | 'spite' | 'done';

export interface FatigueStage {
  key: FatigueStageKey;
  label: string;
  /** Lowest fatigue in this stage. */
  from: number;
}

/** Cosmetic only: the hero's idle in the Tavern and Gunther's lines. Never a penalty. */
export const FATIGUE_STAGES: FatigueStage[] = [
  { key: 'fresh', label: 'Fresh as a Daisy', from: 0 },
  { key: 'winded', label: 'Slightly Winded', from: 20 },
  { key: 'sweaty', label: 'Getting Sweaty', from: 40 },
  { key: 'regretting', label: 'Regretting Life Choices', from: 60 },
  { key: 'spite', label: 'Running on Spite', from: 80 },
  // From the point where not even a short adventure fits.
  { key: 'done', label: 'Absolutely Done', from: FATIGUE.max - TIER_INFO.short.fatigue + 1 },
];

export function fatigueStage(fatigue: number): FatigueStage {
  let out = FATIGUE_STAGES[0]!;
  for (const s of FATIGUE_STAGES) if (fatigue >= s.from) out = s;
  return out;
}

// ─── Content ───────────────────────────────────────────────────────────────

export interface QuestGiver {
  key: string;
  name: string;
  /** Shown under the name. */
  epithet: string;
}

export const QUEST_GIVERS: Record<string, QuestGiver> = {
  bertram: { key: 'bertram', name: 'Bertram', epithet: 'the increasingly frustrated cheesemaker' },
  marigold: { key: 'marigold', name: 'Widow Marigold', epithet: 'who has outlived three husbands and a dragon' },
  pip: { key: 'pip', name: 'Pip', epithet: 'aged nine, extremely serious' },
  gunther: { key: 'gunther', name: 'Gunther', epithet: 'the tavern keeper, who has heard it all' },
  clerk: { key: 'clerk', name: 'Clerk Fennimore', epithet: 'Deputy Assistant to the Under-Mayor' },
  oswin: { key: 'oswin', name: 'Brother Oswin', epithet: 'of the Order of the Mildly Concerned' },
  hilda: { key: 'hilda', name: 'Hilda', epithet: 'a farmer with opinions about goblins' },
  zed: { key: 'zed', name: 'Zed', epithet: 'a man in a cloak who says he is "not a wizard"' },
};

export interface AdventureLocation {
  key: string;
  name: string;
  /** Background art key for the travel screen. */
  scenery: string;
}

export const LOCATIONS: Record<string, AdventureLocation> = {
  sewers: { key: 'sewers', name: 'Blunderhelm Sewers', scenery: 'sewers' },
  market: { key: 'market', name: 'The Market Square', scenery: 'town' },
  farms: { key: 'farms', name: 'Turnip Fields', scenery: 'fields' },
  woods: { key: 'woods', name: 'The Mildly Haunted Woods', scenery: 'woods' },
  bridge: { key: 'bridge', name: 'The Toll Bridge', scenery: 'river' },
  quarry: { key: 'quarry', name: 'The Old Quarry', scenery: 'quarry' },
};

export interface AdventureTemplate {
  id: string;
  title: string;
  giver: string;
  location: string;
  /** What the giver says. */
  description: string;
  victory: string;
  defeat: string;
  /** Tiers this story fits. */
  tiers: AdventureTier[];
  /** Hero levels it's offered at. */
  levels: [number, number];
  /** Who you fight (in a negotiation, if it comes to that). */
  enemies: EnemyKey[];
  /** What happens on arrival: a fight (the default), or a scene first (scenes.ts SCENES[id]). */
  kind?: AdventureKind;
}

export function adventureKind(templateId: string): AdventureKind {
  return TEMPLATE_BY_ID[templateId]?.kind ?? 'combat';
}

const T = (t: AdventureTemplate) => t;

export const ADVENTURE_TEMPLATES: AdventureTemplate[] = [
  T({
    id: 'great_cheese_heist',
    title: 'The Great Cheese Heist',
    giver: 'bertram',
    location: 'sewers',
    description: "Someone has been stealing Bertram's finest cheese. He suspects a highly organized criminal enterprise. It's probably goblins. It is not goblins.",
    victory: 'The criminal enterprise has been dismantled. The cheese, unfortunately, has already been processed.',
    defeat: 'The criminal enterprise has expanded. It now has a cheese division.',
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['giant_rat', 'sewer_rat'],
  }),
  T({
    id: 'missing_left_sock',
    title: 'The Missing Left Sock',
    giver: 'pip',
    location: 'market',
    description: 'Pip has lost a sock. Pip has evidence. Pip has a suspect. The suspect is a goblin intern who is wearing one sock.',
    victory: 'The sock has been returned. Pip has asked for it to be washed first.',
    defeat: 'The intern now owns two socks. Neither is his.',
    tiers: ['short'],
    levels: [1, 99],
    enemies: ['goblin_intern'],
  }),
  T({
    id: 'goblin_tax_collector',
    title: 'The Goblin Tax Collector',
    giver: 'clerk',
    location: 'bridge',
    description: 'A goblin has set up a toll on the bridge and is issuing receipts. Clerk Fennimore is less upset about the toll than about the receipts, which are better than his.',
    victory: 'The toll is abolished. Fennimore has quietly kept the receipt book.',
    defeat: 'You paid the toll. You got a receipt. It was very professional.',
    tiers: ['long'],
    levels: [1, 99],
    enemies: ['goblin_brute', 'goblin_intern', 'goblin_intern'],
  }),
  T({
    id: 'turnip_rustlers',
    title: 'Turnip Rustlers',
    giver: 'hilda',
    location: 'farms',
    description: "Hilda's turnips are vanishing at night. She has drawn a map of the culprits. It is a drawing of a rat with an angry face. It is a very good likeness.",
    victory: 'The turnips are safe. Hilda has drawn a new picture. It is you, with a slightly less angry face.',
    defeat: 'The rats have taken the turnips and, somehow, the scarecrow.',
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['sewer_rat', 'sewer_rat'],
  }),
  T({
    id: 'haunted_shortcut',
    title: 'A Shortcut Through the Woods',
    giver: 'marigold',
    location: 'woods',
    description: 'Widow Marigold needs a basket delivered to her sister. The path goes through the woods. The woods have archers in them. Marigold is aware.',
    victory: "The basket arrived. Marigold's sister sent it straight back with a note: 'No.'",
    defeat: 'The archers have the basket. They have also eaten the contents. Marigold is pleased: it was her cooking.',
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['goblin_archer', 'goblin_intern'],
  }),
  T({
    id: 'unpaid_tab',
    title: 'The Unpaid Tab',
    giver: 'gunther',
    location: 'market',
    description: 'A goblin ran up a tab of forty-two pints and left through the window. Gunther would like the money. Gunther would also like the window.',
    victory: 'The tab is settled. The goblin has paid in buttons. Gunther accepts this with visible pain.',
    defeat: 'The goblin has opened a tab in your name.',
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin'],
  }),
  T({
    id: 'not_a_wizard',
    title: 'Definitely Not Wizard Business',
    giver: 'zed',
    location: 'quarry',
    description: "Zed needs a 'perfectly normal rock' from the quarry. Goblins have claimed the quarry. Zed is not a wizard and so cannot simply teleport there.",
    victory: 'You brought back the rock. It hummed. Zed said that rocks do that.',
    defeat: 'The goblins have the rock. Zed says this is fine, in a voice that suggests otherwise.',
    tiers: ['long'],
    levels: [3, 99],
    enemies: ['goblin_brute', 'goblin_archer'],
  }),
  T({
    id: 'bell_tower_squatter',
    title: 'The Bell Tower Squatter',
    giver: 'oswin',
    location: 'market',
    description: 'Something has been ringing the chapel bell at three in the morning. Brother Oswin is mildly concerned. He would like it to stop, or at least ring in tune.',
    victory: 'The goblin is evicted. He was, to be fair, very good at the bell.',
    defeat: 'The bell now rings every hour. It plays your name.',
    tiers: ['short'],
    levels: [1, 99],
    enemies: ['goblin_archer'],
  }),
  T({
    id: 'sewer_union',
    title: 'The Sewer Workers Union',
    giver: 'clerk',
    location: 'sewers',
    description: 'The rats in the sewers have unionised and are demanding dental. They have very good teeth already. Fennimore would like you to go and negotiate. With your sword.',
    victory: 'Negotiations concluded. The rats have agreed to a four-day week, effective never.',
    defeat: 'The union has gained a new member. It is you. You owe dues.',
    tiers: ['medium', 'long'],
    levels: [2, 99],
    enemies: ['giant_rat', 'sewer_rat', 'sewer_rat'],
  }),
  T({
    id: 'pip_dragon',
    title: 'Pip Has Found a Dragon',
    giver: 'pip',
    location: 'woods',
    description: 'Pip has found a dragon in the woods and would like you to slay it. It is a goblin in a paper hat. Pip is not to be told.',
    victory: "The 'dragon' has been slain. Pip has written a song about it. It has eleven verses.",
    defeat: 'Pip has decided to slay the dragon personally. This is now your fault.',
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin'],
  }),
  T({
    id: 'scarecrow_strike',
    title: 'The Scarecrow Is On Strike',
    giver: 'hilda',
    location: 'farms',
    description: 'The goblins have convinced the scarecrow to stop scaring. Hilda needs someone frightening. She looked at you for a long time before asking.',
    victory: "The goblins have fled. Hilda says you're 'nearly as good as the scarecrow.'",
    defeat: 'The goblins have offered the scarecrow a job. He accepted.',
    tiers: ['long'],
    levels: [2, 99],
    enemies: ['goblin', 'goblin_archer', 'goblin_intern'],
  }),
  T({
    id: 'cheese_wheel_runaway',
    title: 'A Wheel of Cheese, Rolling',
    giver: 'bertram',
    location: 'quarry',
    description: 'A wheel of cheese has rolled into the quarry. Two goblins have claimed it as their king. Bertram wants it back before they crown it.',
    victory: 'The cheese is home. Bertram cannot bring himself to sell it now. It has seen things.',
    defeat: 'The cheese has been crowned. Long may it reign.',
    tiers: ['medium'],
    levels: [1, 99],
    enemies: ['goblin_intern', 'goblin_archer'],
  }),
  T({
    id: 'bridge_troll_shortage',
    title: 'Under New Management',
    giver: 'gunther',
    location: 'bridge',
    description: "The bridge troll retired and a goblin guard has taken over. He has no experience, but he's very enthusiastic. Gunther's deliveries are three days late.",
    victory: "The bridge is open. The troll has heard and is considering coming out of retirement out of spite.",
    defeat: 'The goblin has been promoted to Regional Bridge Manager.',
    tiers: ['short', 'medium'],
    levels: [2, 99],
    enemies: ['goblin_brute'],
  }),
  T({
    id: 'confession_box',
    title: 'Something in the Confession Box',
    giver: 'oswin',
    location: 'woods',
    description: "Brother Oswin hears confessions in a woodland shrine. Lately the confessions have all been goblins admitting to things they're about to do to him.",
    victory: 'The shrine is safe. The goblins confessed once more, this time to losing.',
    defeat: "Oswin has heard your confession. He's very disappointed.",
    tiers: ['long'],
    levels: [4, 99],
    enemies: ['goblin_brute', 'goblin_archer', 'goblin_archer'],
  }),
  // ─── Negotiations: a scene first (scenes.ts) ───
  T({
    id: 'completely_legal_toll',
    title: 'A Completely Legal Toll',
    giver: 'clerk',
    location: 'bridge',
    description:
      'A goblin is charging a toll on the bridge. Clerk Fennimore would like to point out that he has no permit. Clerk Fennimore would also like someone else to point it out.',
    victory: 'The toll is abolished. I have filed a report about it. It is forty pages long.',
    defeat: 'The toll has gone up. There is now also a fee for complaining.',
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin_brute'],
    kind: 'negotiation',
  }),
  T({
    id: 'cheese_hostage',
    title: 'The Cheese Hostage Situation',
    giver: 'bertram',
    location: 'sewers',
    description:
      'A rat has taken my prize wheel hostage and is making demands. I need someone calm to talk to it. I am not calm. I will never be calm again.',
    victory: 'The cheese is home. It has a small bite out of it, which I am calling a scar.',
    defeat: 'The rats have the cheese, and now also my good ladle. Negotiations are off.',
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['giant_rat', 'sewer_rat'],
    kind: 'negotiation',
  }),
  T({
    id: 'squatters_rights',
    title: "Squatters' Rights",
    giver: 'hilda',
    location: 'farms',
    description:
      "Two goblins have moved into my barn and say it's theirs by squatters' rights. I have a pitchfork, but I've been told to try talking first. Barely.",
    victory: 'The barn is mine again. They left a thank-you note and a smell.',
    defeat: "They've put up curtains. It's their barn now. I'm drafting a strongly worded pitchfork.",
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin', 'goblin_intern'],
    kind: 'negotiation',
  }),
  T({
    id: 'ghost_wants_rent',
    title: 'The Ghost Who Wants Rent',
    giver: 'marigold',
    location: 'woods',
    description:
      "There's a ghost in my old hunting lodge, demanding rent. I've met real ghosts, dear. This one is a goblin under a bedsheet. I'd still like it gone.",
    victory: "The ghost is gone. I've kept the sheet. It's good linen.",
    defeat: 'The ghost has raised the rent. I am now paying a goblin to haunt me.',
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['goblin_archer', 'goblin'],
    kind: 'negotiation',
  }),
  T({
    id: 'lemonade_war',
    title: 'The Lemonade War',
    giver: 'pip',
    location: 'market',
    description: "A goblin has opened a lemonade stand right next to mine and he's charging less. This is economic warfare. I am nine.",
    victory: "Mine is the only stand now. I've doubled the prices. That's the market.",
    defeat: "He has two stands now. I've started selling tears.",
    tiers: ['short'],
    levels: [1, 99],
    enemies: ['goblin_intern'],
    kind: 'negotiation',
  }),
  // ─── Explorations: pick a path (scenes.ts) ───
  T({
    id: 'extremely_haunted_woods',
    title: 'The Extremely Haunted Woods',
    giver: 'oswin',
    location: 'woods',
    description:
      'Brother Kevin went into the woods to meditate three days ago, and has not come back. The Order is mildly concerned. Could you look for him? Bring a lantern. And a snack, for Kevin.',
    victory: 'Brother Kevin is home, and has vowed never to meditate outdoors again. The Order is now only slightly concerned.',
    defeat: "Kevin is still out there. We've started a rota for being concerned.",
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['goblin_archer', 'goblin_intern'],
    kind: 'exploration',
  }),
  T({
    id: 'down_the_wrong_pipe',
    title: 'Down the Wrong Pipe',
    giver: 'gunther',
    location: 'sewers',
    description:
      "I dropped the cellar key down the drain. Don't ask how. It's in the sewers now, with everything else anyone has ever dropped. Bring it back and the next round's on me. Not the stew. Never the stew.",
    victory: "My key! And a boot, two spoons and what I think is a crown. Next round's on me. One round.",
    defeat: "The rats have my key. I've heard them in the cellar. They've found the good cider.",
    tiers: ['medium', 'long'],
    levels: [1, 99],
    enemies: ['sewer_rat', 'sewer_rat'],
    kind: 'exploration',
  }),
  T({
    id: 'not_a_treasure_map',
    title: 'This Is Not a Treasure Map',
    giver: 'zed',
    location: 'quarry',
    description:
      "I have a map. It is not a treasure map, because I'm not a wizard, and only wizards have treasure maps. But if it were, the X would be in the Old Quarry. Look into it. Not for treasure.",
    victory: "You found the thing that isn't treasure. I'll take it from here. No, you can't see it.",
    defeat: 'A goblin found the not-treasure first. He is now probably a wizard. Wonderful.',
    tiers: ['long'],
    levels: [2, 99],
    enemies: ['goblin_brute', 'goblin_archer'],
    kind: 'exploration',
  }),
  T({
    id: 'lost_in_the_corn',
    title: 'Lost in the Corn',
    giver: 'hilda',
    location: 'farms',
    description:
      "My nephew went into the corn maze on Tuesday. I built that maze to keep the goblins out, and I'll be honest, I've lost track of it myself. He has the lunch basket. Find him. Find the basket.",
    victory: "Nephew's home. The basket's home. Half the lunch is gone, but I'm calling it a win.",
    defeat: 'The corn has him now. He waves, sometimes. A goblin waves back.',
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin'],
    kind: 'exploration',
  }),
  T({
    id: 'lost_delivery',
    title: 'The Lost Delivery',
    giver: 'clerk',
    location: 'bridge',
    description:
      'A delivery of official forms has fallen off the Toll Bridge. Two hundred forms, in triplicate. They are somewhere under the bridge and I need every one of them. Well. Most of them. Some.',
    victory: 'You found the forms! They are wet, and a goblin has drawn on several. I will be filing those separately.',
    defeat: "The forms are gone. I will have to fill in a form about it. I don't have the form.",
    tiers: ['short', 'medium'],
    levels: [1, 99],
    enemies: ['goblin_intern', 'goblin'],
    kind: 'exploration',
  }),
];

export const TEMPLATE_BY_ID: Record<string, AdventureTemplate> = Object.fromEntries(ADVENTURE_TEMPLATES.map((x) => [x.id, x]));

/** Fill a travel line for a hero. */
export function travelLine(line: string, hero: { name: string; gender: string }): string {
  const female = hero.gender === 'female';
  return line
    .replaceAll('{hero}', hero.name)
    .replaceAll('{his}', female ? 'her' : 'his')
    .replaceAll('{him}', female ? 'her' : 'him');
}

// ─── Arrival ────────────────────────────────────────────────────────────────

/** The kinds of foe the arrival lines and quips know about. */
export type FoeFamily = 'rat' | 'goblin';

export function foeFamily(key: EnemyKey): FoeFamily {
  return key.includes('rat') ? 'rat' : 'goblin';
}

/** The main foe's family for an adventure (the first enemy listed). */
export function adventureFoeFamily(templateId: string): FoeFamily {
  const first = TEMPLATE_BY_ID[templateId]?.enemies[0];
  return first ? foeFamily(first) : 'goblin';
}

/** What the panel says on arrival, by who is waiting. Fill with travelLine(). */
export const ARRIVAL_LINES: Record<FoeFamily, string[]> = {
  rat: [
    'The rats have noticed {hero}. They seem unimpressed.',
    'The rats were expecting someone taller.',
    'The rats stop eating long enough to look at {hero}. Then they keep eating.',
    'One rat points at {hero}. The others laugh. Rats can laugh, it turns out.',
  ],
  goblin: [
    'The goblin has been waiting. It brought snacks. It is not sharing.',
    "The goblin looks {hero} up and down and visibly relaxes. Rude.",
    'The goblin is ready. It has been ready for some time. It is a little bored, frankly.',
    'The goblin cracks its knuckles. One of them sticks.',
  ],
};

/** Pick an arrival line for an adventure, the same one every time it is shown. */
export function arrivalLine(adventureId: string, templateId: string, hero: { name: string; gender: string }): string {
  const lines = ARRIVAL_LINES[adventureFoeFamily(templateId)];
  const n = [...adventureId].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
  return travelLine(lines[n % lines.length]!, hero);
}

/**
 * What the foes mutter on arrival, now and then: one exchange (first speaker, then a reply from
 * another foe when there is one, else from the same). Kept rare by the screen.
 */
export const FOE_QUIPS: Record<FoeFamily, [string, string][]> = {
  rat: [
    ["He's wearing a saucepan.", "We're doomed."],
    ['Is that the one Gunther sent?', 'Act natural.'],
    ['Do we run?', 'We never run. We scurry.'],
  ],
  goblin: [
    ['Is that a hero?', 'Looks more like a rumour of one.'],
    ['I bet it trips first.', 'I bet you a shiny rock.'],
    ['Do I look intimidating?', 'You look damp.'],
  ],
};

/** Travel screen lines: fill with travelLine(). `{hero}` is the name; `{his}` and `{him}` follow the hero's gender. */
export const TRAVEL_LINES: string[] = [
  '{hero} has encountered a suspiciously confident chicken.',
  '{hero} stopped to ask for directions. The tree was unhelpful.',
  '{hero} discovered a shortcut. It was longer.',
  '{hero} is reconsidering {his} career choices.',
  '{hero} stepped in something. It is better not to know.',
  '{hero} waved at a farmer. The farmer did not wave back.',
  '{hero} found a coin. It was a button.',
  '{hero} practised a heroic pose. A passing goat was unimpressed.',
  '{hero} is humming a battle hymn. Badly.',
  '{hero} has been overtaken by a snail.',
  '{hero} paused to admire {his} own reflection in a puddle.',
  '{hero} tried to whistle. Nothing came out.',
  '{hero} narrowly avoided an ambush. It was a bush.',
  '{hero} is fairly sure this is the right way.',
  '{hero} is now less sure this is the right way.',
  '{hero} ate {his} emergency sandwich. It was not an emergency.',
  '{hero} has been asked to sign an autograph. The name was spelt wrong. It was {his} own.',
  '{hero} fought a nettle. The nettle won.',
  '{hero} met another hero going the other way. They nodded with mutual suspicion.',
  "{hero}'s boots are making a squelching noise. They were not before.",
  '{hero} tripped over a root and turned it into a forward roll. Nobody saw.',
  '{hero} was mistaken for a scarecrow.',
  '{hero} saw a sign reading "Danger". Naturally, that is the way {hero} went.',
  '{hero} is counting steps. The count has been lost.',
  '{hero} is being followed by a duck. The duck has a plan.',
  '{hero} has adjusted {his} saucepan. It is still a saucepan.',
  '{hero} bought a map from a stranger. It is a map of somewhere else.',
  '{hero} rehearsed a victory speech. It runs to four pages.',
  '{hero} heard an ominous noise. It was {his} stomach.',
  "{hero} helped an old lady across the road. She didn't want to cross the road.",
  '{hero} found a sword in a stone. It was a butter knife in a turnip.',
  '{hero} is thinking about lunch.',
  '{hero} met a bard who offered to write a song about {him}. The fee was unreasonable.',
  '{hero} stopped to read a wanted poster. It was not {him}. A slight disappointment.',
  '{hero} has picked up a stick. It is a good stick.',
  '{hero} sneezed and frightened a pigeon. A small victory.',
  "{hero} asked a goblin for directions. The goblin pointed at {him} and laughed.",
  '{hero} lost {his} footing, {his} dignity and a glove, in that order.',
  '{hero} is checking {his} pockets for the quest details. There is only lint.',
  '{hero} can see the destination. It is further than it looks.',
];

/** Defeat screen headers, picked at random. */
export const DEFEAT_TITLES = ['A Slight Setback', 'A Minor Inconvenience', 'Not Your Finest Hour', 'Tactical Lie-Down', 'Character Building'];

// ─── Offers ────────────────────────────────────────────────────────────────

export interface AdventureOffer {
  templateId: string;
  tier: AdventureTier;
  specialization: Specialization;
}

function pickWeighted<T>(rng: Rng, entries: T[], weight: (x: T) => number): T | null {
  const total = entries.reduce((n, x) => n + weight(x), 0);
  if (total <= 0) return null;
  let roll = rng.next() * total;
  for (const x of entries) {
    roll -= weight(x);
    if (roll < 0) return x;
  }
  return entries[entries.length - 1]!;
}

/**
 * Three offers: one short, one medium, one long, each with a different template.
 * `recent` are templates from the hero's last adventures (newest first); they're avoided while the pool allows.
 */
export function generateOffers(seed: number, level: number, recent: readonly string[] = []): AdventureOffer[] {
  const rng = createRng(seed);
  const avoid = new Set(recent.slice(0, TAVERN.noRepeatWindow));
  const picked = new Set<string>();
  const specs = SPECIALIZATIONS.map((key) => ({ key, weight: SPECIALIZATION_INFO[key].weight }));
  const choose = (tier: AdventureTier, group?: OfferGroup): AdventureTemplate | null => {
    const fits = ADVENTURE_TEMPLATES.filter(
      (t) => t.tiers.includes(tier) && level >= t.levels[0] && level <= t.levels[1] && (!group || groupOf(t.id) === group),
    );
    const fresh = fits.filter((t) => !picked.has(t.id) && !avoid.has(t.id));
    const unpicked = fits.filter((t) => !picked.has(t.id));
    // Fall back to the least recently seen when everything is recent.
    const oldest = [...unpicked].sort((a, b) => recentIndex(recent, b.id) - recentIndex(recent, a.id)).slice(0, 2);
    const options = fresh.length ? fresh : oldest.length ? oldest : group ? [] : fits;
    return options.length ? options[rng.int(0, options.length - 1)]! : null;
  };
  const offers = TIERS.map((tier) => {
    const template = choose(tier)!;
    picked.add(template.id);
    const specialization = pickWeighted(rng, specs, (x) => x.weight)!.key;
    return { templateId: template.id, tier, specialization };
  });
  // Variety: always something to fight, and something else (a talk or an exploration) whenever one fits.
  for (const group of ['scene', 'fight'] as const) {
    if (offers.some((o) => groupOf(o.templateId) === group)) continue;
    const order = TIERS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    for (const i of order) {
      const others = offers.filter((_, j) => j !== i);
      // Never swap out the only one of the other group.
      const other = group === 'fight' ? 'scene' : 'fight';
      if (groupOf(offers[i]!.templateId) === other && !others.some((o) => groupOf(o.templateId) === other)) continue;
      const template = choose(offers[i]!.tier, group);
      if (!template) continue;
      picked.delete(offers[i]!.templateId);
      picked.add(template.id);
      offers[i] = { ...offers[i]!, templateId: template.id };
      break;
    }
  }
  return offers;
}

/** For offer variety: plain fights, and everything that plays a scene. */
type OfferGroup = 'fight' | 'scene';
const groupOf = (templateId: string): OfferGroup => (adventureKind(templateId) === 'combat' ? 'fight' : 'scene');

function recentIndex(recent: readonly string[], id: string): number {
  const i = recent.indexOf(id);
  return i === -1 ? Infinity : i;
}

// ─── The fight ─────────────────────────────────────────────────────────────

/** Enemy levels lost per foe beyond the first, so a pack of three isn't three times the fight. */
export const GROUP_LEVEL_PENALTY = 2;

export function adventureEnemyLevel(level: number, tier: AdventureTier, specialization: Specialization, groupSize = 1): number {
  const offset = TIER_INFO[tier].enemyLevelOffset + SPECIALIZATION_INFO[specialization].enemyLevels;
  return Math.max(1, level + offset - GROUP_LEVEL_PENALTY * (Math.max(1, groupSize) - 1));
}

/** The adventure's fight as an Encounter, ready for encounterSetup(). */
export function adventureEncounter(offer: AdventureOffer, level: number, foeLevels = 0): Encounter {
  const t = TEMPLATE_BY_ID[offer.templateId];
  if (!t) throw new Error(`Unknown adventure template: ${offer.templateId}`);
  const counts: Partial<Record<EnemyKey, number>> = {};
  return {
    key: `adventure:${t.id}`,
    dungeon: 'tavern',
    room: 1,
    name: t.title,
    description: t.description,
    // A scene can make the foes angrier (higher) or catch them off guard (lower).
    level: Math.max(1, adventureEnemyLevel(level, offer.tier, offer.specialization, t.enemies.length) + foeLevels),
    enemies: t.enemies.map((key) => {
      counts[key] = (counts[key] ?? 0) + 1;
      return { key, id: `${key}_${counts[key]}` };
    }),
    loot: '',
  };
}

/** For UIs: the rarity colour of a dropped item. */
export function rarityColor(itemId: string): string | undefined {
  const item = ITEMS[itemId];
  return item ? RARITY_INFO[item.rarity].color : undefined;
}

// ─── Gunther, behind the bar ───────────────────────────────────────────────

/** Gunther's face for a line (art: docs/tavern-art-prompt.md, section 1b). */
export type GuntherMood = 'idle' | 'polish' | 'laugh' | 'unimpressed' | 'surprised' | 'point';

export type BarkeepContext =
  | 'first'
  | 'welcome'
  | 'won'
  | 'wonDangerous'
  | 'retreated'
  | 'fresh'
  | 'tired'
  | 'done'
  | 'ate'
  | 'travelling'
  | 'arrived';

export interface BarkeepLine {
  text: string;
  mood: GuntherMood;
}

const L = (mood: GuntherMood, text: string): BarkeepLine => ({ mood, text });

/** What Gunther says, by what just happened. The screen picks one at random. */
export const BARKEEP_LINES: Record<BarkeepContext, BarkeepLine[]> = {
  first: [
    L('polish', "Welcome to the Tipsy Hen. Folk post their troubles here. Pick one you can't make worse."),
    L('idle', 'New face! Three people over there need a hero. Any hero. They were very clear on "any".'),
  ],
  welcome: [
    L('polish', 'Back again? The usual crowd is in. The usual problems, too.'),
    L('idle', "Three people looking for help tonight. Try not to make it four."),
    L('polish', 'Wipe your boots. Actually, wipe your everything.'),
    L('unimpressed', "Before you ask: no, the hen does not do quests."),
  ],
  won: [
    L('laugh', 'Ha! They came back happy. That never happens.'),
    L('idle', 'Word travels fast. Mostly the word "surprisingly".'),
    L('polish', 'Not bad. The regulars have stopped betting against you. Mostly.'),
  ],
  wonDangerous: [
    L('surprised', "You did the dangerous one? And you've got all your limbs? Drinks are... still full price."),
    L('laugh', "That was the one I'd have run from. Good on you."),
  ],
  retreated: [
    L('unimpressed', "Back already? That rat's been asking about you."),
    L('polish', "A tactical retreat. Very brave. Very loud, too, from what I heard."),
    L('unimpressed', "Don't worry. Everyone loses to their first goblin. And second. And fourth."),
  ],
  fresh: [
    L('laugh', 'Look at you. Full of energy and poor judgement.'),
    L('polish', 'Well rested, are we? That never lasts in here.'),
  ],
  tired: [
    L('unimpressed', 'You look terrible. Business must be good.'),
    L('polish', "Sit down before you fall down. The stew's on, if you're brave."),
  ],
  done: [
    L('point', "That's enough heroism for today. Sit. Eat something. Don't touch the cat."),
    L('unimpressed', "You can barely stand. The rats would win. Rest a while, they'll keep."),
  ],
  ate: [
    L('laugh', "Yesterday's stew. Today's problem."),
    L('polish', 'Feel better? Good. Nobody ever asks what was in it. Keep it that way.'),
  ],
  travelling: [
    L('polish', "Still on the road? I'll keep your stool warm. The cat's on it, so it's warm already."),
    L('idle', "You're meant to be out there, not in here. Unless you're lost. Again."),
  ],
  arrived: [
    L('point', "Your errand's waiting at the other end. Go on, they won't wait forever. They might, actually."),
    L('surprised', "You've arrived. Physically, at least."),
  ],
};

import { createRng, type Rng } from '@slightly-heroic/combat';
import type { EnemyKey, HeroClass } from './combatants.js';
import { ITEMS, RARITY_INFO, type Rarity } from './items.js';
import { xpToNext } from './progression.js';
import { canUse, type Encounter } from './rewards.js';

/**
 * The Tavern: timed adventures with a fight on arrival, paid for with a daily hourglass.
 * Everything here is pure (the server owns the clock and the rows). Design: docs/tavern-spec.md.
 */

// ─── Tuning ────────────────────────────────────────────────────────────────

export const TAVERN = {
  /** Hero level that opens the Tavern (2 once the intro story exists). */
  unlockLevel: 1,
  /** Adventure Time handed out at each daily reset, in minutes. */
  dailyMinutes: 60,
  /** Unused minutes kept through a reset. */
  carryOverMinutes: 30,
  /** The day turns over at this hour, UTC. */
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

export const TIERS = ['short', 'medium', 'long'] as const;
export type AdventureTier = (typeof TIERS)[number];

export interface TierInfo {
  label: string;
  /** Travel time, and the Adventure Time it costs. */
  minutes: number;
  /** Reward multiplier per minute: shorter is slightly more efficient. */
  efficiency: number;
  /** Shortened travel while the hero is new (≤ earlyLevelMax). */
  earlyTravelSeconds: number;
  /** Enemy level relative to the hero. */
  enemyLevelOffset: number;
}

export const TIER_INFO: Record<AdventureTier, TierInfo> = {
  short: { label: 'Short', minutes: 1, efficiency: 1.1, earlyTravelSeconds: 20, enemyLevelOffset: -1 },
  medium: { label: 'Medium', minutes: 3, efficiency: 1.05, earlyTravelSeconds: 40, enemyLevelOffset: 0 },
  long: { label: 'Long', minutes: 5, efficiency: 1.0, earlyTravelSeconds: 60, enemyLevelOffset: 1 },
};

/**
 * Levels a full day's allowance pays at a given hero level (spent on long adventures).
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

/** Gold per minute at level 1, and its growth per level. */
export const GOLD_PER_MINUTE = { base: 6.4, growth: 0.15 };
/** Equipment chance per minute (long tier, before efficiency and specialization). */
export const GEAR_CHANCE_PER_MINUTE = 0.044;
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

export function xpPerMinute(level: number): number {
  return (xpToNext(level) * allowanceLevels(level)) / TAVERN.dailyMinutes;
}

export function goldPerMinute(level: number): number {
  return GOLD_PER_MINUTE.base * (1 + GOLD_PER_MINUTE.growth * (Math.max(1, level) - 1));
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
  const minutes = t.minutes * t.efficiency;
  return {
    xp: Math.max(1, Math.round(xpPerMinute(level) * minutes * s.xp * (1 + (bonuses.xpBonus ?? 0)))),
    gold: Math.max(1, Math.round(goldPerMinute(level) * minutes * s.gold * (1 + (bonuses.goldBonus ?? 0)))),
    gearChance: Math.min(1, Math.round(GEAR_CHANCE_PER_MINUTE * minutes * s.gear * 1000) / 1000),
  };
}

/** What a retreat (or a second defeat) keeps: a share of XP and gold, no gear. */
export function retreatRewards(full: Pick<AdventureRewards, 'xp' | 'gold'>): { xp: number; gold: number } {
  return { xp: Math.floor(full.xp * TAVERN.retreatShare), gold: Math.floor(full.gold * TAVERN.retreatShare) };
}

export function rerollCost(level: number): number {
  return 10 + 5 * Math.max(1, level);
}

/** Real travel time. New heroes wait less; the cost in Adventure Time never changes. */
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

// ─── Adventure Time (the hourglass) ────────────────────────────────────────

/** The game day a moment belongs to, as YYYY-MM-DD. */
export function tavernDay(now: Date): string {
  return new Date(now.getTime() - TAVERN.resetHourUtc * 3_600_000).toISOString().slice(0, 10);
}

export function nextResetAt(now: Date): Date {
  const day = tavernDay(now);
  return new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000 + TAVERN.resetHourUtc * 3_600_000);
}

export interface HourglassState {
  minutes: number;
  /** The game day of the last refill; null if never. */
  day: string | null;
}

/** Apply any pending daily reset. Skipped days don't stack: carry-over is capped either way. */
export function refillAdventureTime(state: HourglassState, now: Date): HourglassState & { refilled: boolean } {
  const today = tavernDay(now);
  if (state.day === today) return { ...state, refilled: false };
  const kept = state.day === null ? 0 : Math.min(Math.max(0, state.minutes), TAVERN.carryOverMinutes);
  return { minutes: kept + TAVERN.dailyMinutes, day: today, refilled: true };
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
  enemies: EnemyKey[];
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
  return TIERS.map((tier) => {
    const fits = ADVENTURE_TEMPLATES.filter((t) => t.tiers.includes(tier) && level >= t.levels[0] && level <= t.levels[1]);
    const fresh = fits.filter((t) => !picked.has(t.id) && !avoid.has(t.id));
    const unpicked = fits.filter((t) => !picked.has(t.id));
    // Fall back to the least recently seen when everything is recent.
    const oldest = [...unpicked].sort((a, b) => recentIndex(recent, b.id) - recentIndex(recent, a.id)).slice(0, 2);
    const options = fresh.length ? fresh : oldest.length ? oldest : fits;
    const template = options[rng.int(0, options.length - 1)]!;
    picked.add(template.id);
    const specialization = pickWeighted(rng, specs, (x) => x.weight)!.key;
    return { templateId: template.id, tier, specialization };
  });
}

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
export function adventureEncounter(offer: AdventureOffer, level: number): Encounter {
  const t = TEMPLATE_BY_ID[offer.templateId];
  if (!t) throw new Error(`Unknown adventure template: ${offer.templateId}`);
  const counts: Partial<Record<EnemyKey, number>> = {};
  return {
    key: `adventure:${t.id}`,
    dungeon: 'tavern',
    room: 1,
    name: t.title,
    description: t.description,
    level: adventureEnemyLevel(level, offer.tier, offer.specialization, t.enemies.length),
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

export type BarkeepContext = 'first' | 'welcome' | 'won' | 'wonDangerous' | 'retreated' | 'empty' | 'travelling' | 'arrived';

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
  empty: [
    L('point', "You're out of daylight, hero. The mine's open all night, though."),
    L('point', 'Hourglass is empty. Go hit something in the mine and come back tomorrow.'),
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

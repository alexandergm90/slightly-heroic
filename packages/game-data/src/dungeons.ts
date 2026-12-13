import { createRng } from '@slightly-heroic/combat';
import type { HeroClass } from './combatants.js';
import { MINE_POOLS, rollLoot, type Encounter, type EncounterEnemy, type LootDrop, type LootRoll } from './rewards.js';
import { goldPerFatigue, xpPerFatigue } from './tavern.js';

/**
 * Dungeons: ten brackets of ten levels, runs of ten rooms, paid for with shared keys.
 * Pure data and rules; the server owns the clock and the rows. Design: docs/dungeon-spec.md.
 */

// ─── Keys ──────────────────────────────────────────────────────────────────

export const DUNGEON_KEYS = {
  /** Keys a hero can hold. New heroes start full. */
  max: 3,
  /** One key comes back this often while below the maximum. */
  regenMinutes: 120,
};

/** Keys as stored: the count, and the moment it was true. */
export interface KeyState {
  value: number;
  at: Date;
}

const KEY_MS = DUNGEON_KEYS.regenMinutes * 60_000;

/**
 * Keys at `now`. Whole keys regenerated since `at` are added and `at` moves on by exactly those,
 * so a part-finished key isn't lost. At the maximum the clock stops (`at` = now).
 */
export function keysNow(state: KeyState, now: Date): KeyState {
  const value = Math.min(DUNGEON_KEYS.max, Math.max(0, state.value));
  if (value >= DUNGEON_KEYS.max) return { value: DUNGEON_KEYS.max, at: now };
  const ticks = Math.floor(Math.max(0, now.getTime() - state.at.getTime()) / KEY_MS);
  if (value + ticks >= DUNGEON_KEYS.max) return { value: DUNGEON_KEYS.max, at: now };
  return { value: value + ticks, at: new Date(state.at.getTime() + ticks * KEY_MS) };
}

/** Spend one key, or null if there isn't one. Spending from full starts the regeneration clock now. */
export function spendKey(state: KeyState, now: Date): KeyState | null {
  const cur = keysNow(state, now);
  if (cur.value < 1) return null;
  return { value: cur.value - 1, at: cur.value >= DUNGEON_KEYS.max ? now : cur.at };
}

/** When the next key arrives (null when full), and when the hero is back to full. */
export function keyTimes(state: KeyState, now: Date): { nextAt: Date | null; fullAt: Date | null } {
  const cur = keysNow(state, now);
  if (cur.value >= DUNGEON_KEYS.max) return { nextAt: null, fullAt: null };
  return {
    nextAt: new Date(cur.at.getTime() + KEY_MS),
    fullAt: new Date(cur.at.getTime() + (DUNGEON_KEYS.max - cur.value) * KEY_MS),
  };
}

// ─── Runs ──────────────────────────────────────────────────────────────────

export const DUNGEON_RUN = {
  /** Defeats forgiven per run: the next one ends it. */
  freeRetries: 1,
};

export type RoomKind = 'normal' | 'elite' | 'random' | 'miniboss' | 'treasure' | 'boss';

/** The ten-room rhythm every dungeon shares (docs/dungeon-spec.md §3). */
export const ROOM_LAYOUT: readonly RoomKind[] = ['normal', 'normal', 'elite', 'random', 'miniboss', 'normal', 'elite', 'treasure', 'elite', 'boss'];

/** The first run ever: rooms 1, 2, 3, 5 and 10 (0-based indexes into the layout). */
export const INTRO_ROOMS: readonly number[] = [0, 1, 2, 4, 9];

/** Room level relative to the run level, per layout slot. */
const ROOM_LEVEL_OFFSET: readonly number[] = [-1, -1, 0, 0, 0, 0, 0, 0, 0, 0];

/** Share of a Tavern fatigue point each room kind is worth (a full run is 12.8). */
export const ROOM_WEIGHT: Record<RoomKind, number> = { normal: 0.8, elite: 1.2, random: 1.0, miniboss: 1.8, treasure: 1.0, boss: 3.0 };

export const DUNGEON_REWARD = {
  xpShare: 1.0,
  goldShare: 0.8,
  /** Gold rolls within ±this of the formula. */
  goldSpread: 0.15,
};

// ─── Content ───────────────────────────────────────────────────────────────

export interface DungeonRoom {
  /** Unique inside its dungeon. */
  id: string;
  kind: RoomKind;
  name: string;
  description: string;
  /** Empty for treasure rooms. */
  enemies: EncounterEnemy[];
}

export interface DungeonLoot {
  /** Rolls per room kind. */
  rooms: Record<RoomKind, LootRoll[]>;
  /** The boss's daily chest, on top of the boss rolls. */
  chest: LootRoll[];
}

export interface DungeonDef {
  key: string;
  name: string;
  /** Selection card icon until the art exists. */
  emoji: string;
  /** The bracket: the run level is the hero's level clamped to it. */
  levels: [number, number];
  blurb: string;
  enemyFamily: string;
  bossName: string;
  /** `planned` dungeons show on the roadmap and can't be entered yet. */
  status: 'playable' | 'planned';
  /** One room per layout slot, except `random`: a list to pick from per run. */
  rooms?: (DungeonRoom | DungeonRoom[])[];
  /** The intro run's last room, in place of the real boss (a level 1 hero can't take him yet). */
  introBoss?: DungeonRoom;
  loot?: DungeonLoot;
}

const en = (key: EncounterEnemy['key'], id: string, rank?: EncounterEnemy['rank'], name?: string): EncounterEnemy => ({
  key,
  id,
  ...(rank ? { rank } : {}),
  ...(name ? { name } : {}),
});

const P = MINE_POOLS;
const MIXED_COMMON: LootDrop[] = [...P.common, ...P.uncommon];

const ABANDONED_MINE: DungeonDef = {
  key: 'abandoned_mine',
  name: 'The Abandoned Mine',
  emoji: '⛏️',
  levels: [1, 10],
  blurb: 'Abandoned by the miners. Not by the goblins, who say they bought it legally.',
  enemyFamily: 'Rats, goblins, miners',
  bossName: 'King Grubbert',
  status: 'playable',
  rooms: [
    { id: 'orientation', kind: 'normal', name: 'Orientation', description: 'Three interns. Unpaid, but enthusiastic.', enemies: [en('goblin_intern', 'intern_1'), en('goblin_intern', 'intern_2'), en('goblin_intern', 'intern_3')] },
    { id: 'rat_problem', kind: 'normal', name: 'The Rat Problem', description: 'Nobody reported it. Nobody wanted the paperwork.', enemies: [en('giant_rat', 'rat_1'), en('sewer_rat', 'rat_2')] },
    { id: 'security_desk', kind: 'elite', name: 'Security Desk', description: 'The head of security, and an archer who thinks he is.', enemies: [en('goblin_brute', 'guard_1', 'elite', 'Head of Security'), en('goblin_archer', 'archer_1')] },
    [
      { id: 'break_room', kind: 'random', name: 'The Break Room', description: 'Rats got into the lunches. An intern is defending his sandwich.', enemies: [en('sewer_rat', 'rat_1'), en('sewer_rat', 'rat_2'), en('goblin_intern', 'intern_1')] },
      { id: 'union_meeting', kind: 'random', name: 'Union Meeting', description: 'You interrupted the vote. Everyone agrees on one thing now.', enemies: [en('goblin', 'goblin_1'), en('goblin_intern', 'intern_1'), en('goblin_intern', 'intern_2')] },
      { id: 'lost_archers', kind: 'random', name: 'Lost and Found', description: 'Two archers who have been lost since Tuesday. They are not happy.', enemies: [en('goblin_archer', 'archer_1'), en('goblin_archer', 'archer_2')] },
    ],
    { id: 'foreman', kind: 'miniboss', name: 'Foreman Grit', description: 'Twenty years of middle management and one very big swing.', enemies: [en('goblin', 'foreman', 'miniboss', 'Foreman Grit')] },
    { id: 'shift_change', kind: 'normal', name: 'Shift Change', description: 'A guard holding the line while two archers take potshots.', enemies: [en('goblin_brute', 'guard_1'), en('goblin_archer', 'archer_1'), en('goblin_archer', 'archer_2')] },
    { id: 'rat_court', kind: 'elite', name: 'The Rat Court', description: 'A rat the size of a pony, and its adviser.', enemies: [en('giant_rat', 'rat_king', 'elite', 'Rat Monarch'), en('sewer_rat', 'rat_1')] },
    { id: 'payroll', kind: 'treasure', name: 'The Payroll Office', description: 'The goblins have not been paid in months. Now you know why.', enemies: [] },
    { id: 'night_crew', kind: 'elite', name: 'The Night Crew', description: 'Everyone who could not get a day job, led by someone who could not either.', enemies: [en('goblin', 'goblin_1', 'elite', 'Night Supervisor'), en('goblin_intern', 'intern_1')] },
    { id: 'grubbert', kind: 'boss', name: 'King Grubbert', description: 'King Grubbert the Inconvenient. Watch for the Royal Tantrum.', enemies: [en('king_grubbert', 'grubbert')] },
  ],
  introBoss: {
    id: 'bodyguard',
    kind: 'boss',
    name: "Grubbert's Bodyguard",
    description: 'King Grubbert is out to lunch. His bodyguard is not, and takes it personally.',
    enemies: [en('goblin_brute', 'bodyguard', 'miniboss', "Grubbert's Bodyguard")],
  },
  loot: {
    rooms: {
      normal: [{ chance: 0.25, pool: P.common }, { chance: 0.08, pool: P.uncommon }],
      random: [{ chance: 0.3, pool: P.common }, { chance: 0.1, pool: P.uncommon }],
      elite: [{ chance: 0.3, pool: P.common }, { chance: 0.2, pool: [...P.uncommon, ...P.shiftUncommon] }, { chance: 0.03, pool: P.rares }],
      miniboss: [{ chance: 0.6, pool: [...P.uncommon, ...P.shiftUncommon] }, { chance: 0.12, pool: P.rares }],
      treasure: [{ chance: 1, pool: MIXED_COMMON }, { chance: 0.15, pool: P.rares }],
      boss: [{ chance: 0.5, pool: [...P.uncommon, ...P.shiftUncommon] }, { chance: 0.12, pool: P.rares }, { chance: 0.15, pool: P.grubbert }, { chance: 0.02, pool: P.crown }],
    },
    chest: [{ chance: 1, pool: P.grubbert }, { chance: 0.25, pool: P.rares }],
  },
};

const planned = (key: string, emoji: string, lo: number, name: string, enemyFamily: string, bossName: string, blurb: string): DungeonDef => ({
  key,
  name,
  emoji,
  levels: [lo, lo + 9],
  blurb,
  enemyFamily,
  bossName,
  status: 'planned',
});

/** All ten launch dungeons, in bracket order (docs/dungeon-spec.md §2). Working names. */
export const DUNGEON_ROADMAP: DungeonDef[] = [
  ABANDONED_MINE,
  planned('darkwood_forest', '🌲', 11, 'The Darkwood Forest', 'Wolves, boars, bandits', 'The Tax Collector', 'The trees are dark. The bandits are darker. The paperwork is darkest.'),
  planned('forgotten_crypt', '🪦', 21, 'The Forgotten Crypt', 'Skeletons, zombies, ghosts', 'Sir Restin Pieces', 'Everyone here is resting in peace. Mostly in pieces.'),
  planned('murky_marshes', '🐊', 31, 'The Murky Marshes', 'Slimes, frogs, swamp creatures', 'King Croak the Moist', 'Bring spare socks. Bring spare everything.'),
  planned('ruined_keep', '🏰', 41, 'The Ruined Keep', 'Deserters, knights, gargoyles', 'Baron von Bonk', 'The garrison left. The Baron did not notice.'),
  planned('frostbite_peaks', '❄️', 51, 'The Frostbite Peaks', 'Yetis, trolls, ice elementals', 'Björn the Unbearable', 'Cold, high and full of things that like it that way.'),
  planned('sunken_pyramid', '🏜️', 61, 'The Sunken Pyramid', 'Mummies, scarabs, guardians', 'Pharaoh Nuff', 'Sank a little. Cursed a lot.'),
  planned('molten_depths', '🌋', 71, 'The Molten Depths', 'Imps, golems, fire elementals', 'Lord Overheat', 'Hot. Very hot. Mind the floor.'),
  planned('wizards_mistake', '🔮', 81, "The Wizard's Mistake", 'Mimics, constructs, magical experiments', 'Professor Oops', 'It was supposed to be a library.'),
  planned('dread_citadel', '👑', 91, 'The Dread Citadel', 'Fallen heroes, demons, dark knights', 'The Extremely Dark Lord', 'Very dark. Extremely, even.'),
];

export const DUNGEON_BY_KEY: Record<string, DungeonDef> = Object.fromEntries(DUNGEON_ROADMAP.map((d) => [d.key, d]));

/** Level needed to enter: the first level of the bracket. */
export function dungeonUnlockLevel(d: DungeonDef): number {
  return d.levels[0];
}

export function isDungeonPlayable(d: DungeonDef): boolean {
  return d.status === 'playable' && !!d.rooms && !!d.loot;
}

/** The hero's level, clamped to the bracket. Frozen when the run starts. */
export function runLevel(d: DungeonDef, heroLevel: number): number {
  return Math.min(d.levels[1], Math.max(d.levels[0], heroLevel));
}

/** Every item the dungeon can drop: its loot collection. */
export function dungeonCollection(d: DungeonDef): string[] {
  if (!d.loot) return [];
  const all = [...Object.values(d.loot.rooms).flat(), ...d.loot.chest].flatMap((r) => r.pool.map((x) => x.item));
  return [...new Set(all)];
}

/**
 * The rooms of a new run, by id: the layout slots (all ten, or the intro's five), with one
 * random-encounter room picked by `seed`.
 */
export function planRun(d: DungeonDef, seed: number, intro: boolean): string[] {
  if (!d.rooms) return [];
  const rng = createRng(seed);
  const slots = intro ? INTRO_ROOMS : ROOM_LAYOUT.map((_, i) => i);
  return slots.map((slot) => {
    if (intro && slot === ROOM_LAYOUT.length - 1 && d.introBoss) return d.introBoss.id;
    const room = d.rooms![slot]!;
    return Array.isArray(room) ? room[rng.int(0, room.length - 1)]!.id : room.id;
  });
}

function roomList(d: DungeonDef): DungeonRoom[] {
  return [...(d.rooms ?? []).flat(), ...(d.introBoss ? [d.introBoss] : [])];
}

export function dungeonRoom(d: DungeonDef, roomId: string): DungeonRoom | undefined {
  return roomList(d).find((r) => r.id === roomId);
}

/** A room's layout slot (0-based), which sets its level. */
export function roomSlot(d: DungeonDef, roomId: string): number {
  if (d.introBoss?.id === roomId) return ROOM_LAYOUT.length - 1;
  return (d.rooms ?? []).findIndex((r) => (Array.isArray(r) ? r.some((x) => x.id === roomId) : r.id === roomId));
}

export function roomLevel(d: DungeonDef, roomId: string, level: number): number {
  const slot = roomSlot(d, roomId);
  return Math.max(1, level + (ROOM_LEVEL_OFFSET[slot] ?? 0));
}

/** The fight in a room, in the shape encounterSetup takes. Encounter keys look like `dungeon:<dungeon>:<room>`. */
export function dungeonEncounter(d: DungeonDef, roomId: string, level: number): Encounter {
  const room = dungeonRoom(d, roomId);
  if (!room) throw new Error(`No room ${roomId} in ${d.key}`);
  return {
    key: `dungeon:${d.key}:${room.id}`,
    dungeon: d.key,
    room: roomSlot(d, roomId) + 1,
    name: room.name,
    description: room.description,
    level: roomLevel(d, roomId, level),
    enemies: room.enemies,
    loot: `${d.key}:${room.kind}`,
    ...(room.kind === 'boss' ? { boss: true } : {}),
  };
}

export interface RoomRewards {
  xp: number;
  gold: number;
  items: string[];
  /** The boss's daily chest was opened (its items are in `items`). */
  chest: boolean;
}

/**
 * What a cleared room pays. Same seed, same rewards. `chest`: this is the first boss kill of the
 * game day in this dungeon.
 */
export function roomRewards(
  d: DungeonDef,
  roomId: string,
  level: number,
  seed: number,
  hero: { cls: HeroClass; goldBonus?: number; xpBonus?: number },
  chest = false,
): RoomRewards {
  const room = dungeonRoom(d, roomId);
  if (!room || !d.loot) return { xp: 0, gold: 0, items: [], chest: false };
  const lvl = roomLevel(d, roomId, level);
  const weight = ROOM_WEIGHT[room.kind];
  const rng = createRng(seed);
  const spread = 1 + DUNGEON_REWARD.goldSpread * (rng.next() * 2 - 1);
  const gold = Math.max(1, Math.round(goldPerFatigue(lvl) * weight * DUNGEON_REWARD.goldShare * spread * (1 + (hero.goldBonus ?? 0))));
  const xp = Math.max(1, Math.round(xpPerFatigue(lvl) * weight * DUNGEON_REWARD.xpShare * (1 + (hero.xpBonus ?? 0))));
  const openChest = chest && room.kind === 'boss';
  const items = [...(openChest ? rollLoot(rng, d.loot.chest, hero.cls) : []), ...rollLoot(rng, d.loot.rooms[room.kind], hero.cls)];
  return { xp, gold, items, chest: openChest };
}

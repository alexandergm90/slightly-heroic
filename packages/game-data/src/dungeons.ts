import { createRng } from '@slightly-heroic/combat';
import type { EnemyKey, HeroClass } from './combatants.js';
import type { Attributes, StatBonuses } from './items.js';
import { momentChoices, type SceneBuff, type SceneChoice, type SceneEnd, type SceneFind, type SceneLogEntry, type SceneMoment, type SceneResult, type SceneScript } from './scenes.js';
import { canUse, CRYPT_POOLS, FOREST_POOLS, MINE_POOLS, rollLoot, type Encounter, type EncounterEnemy, type EnemyTweak, type FoeStrength, type LootDrop, type LootRoll } from './rewards.js';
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

export type RoomKind = 'normal' | 'elite' | 'random' | 'miniboss' | 'event' | 'boss';

/** The ten-room rhythm every dungeon shares (docs/dungeon-spec.md §3). */
export const ROOM_LAYOUT: readonly RoomKind[] = ['normal', 'normal', 'elite', 'random', 'miniboss', 'normal', 'elite', 'event', 'elite', 'boss'];

/** The first run ever: rooms 1, 2, 3, 5 and 10 (0-based indexes into the layout). */
export const INTRO_ROOMS: readonly number[] = [0, 1, 2, 4, 9];

/**
 * Enemy levels are fixed: the bracket's first level plus this, per layout slot (the Mine: 1, 2, 3,
 * 3, 4, 5, 6, 6, 7, 8). The hero's level never moves them, so getting stronger shows: a level 3 hero
 * struggles with the foreman, a well-geared 7 can take the boss, a 20 walks through.
 */
export const ROOM_LEVELS: readonly number[] = [0, 1, 2, 2, 3, 4, 5, 5, 6, 7];

/** Share of a Tavern fatigue point each room kind is worth (a full run is 12.8). */
export const ROOM_WEIGHT: Record<RoomKind, number> = { normal: 0.8, elite: 1.2, random: 1.0, miniboss: 1.8, event: 1.0, boss: 3.0 };

export const DUNGEON_REWARD = {
  xpShare: 1.5,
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
  /** Who you fight. For an event room: who you fight if it comes to blows (may be empty when it never can). */
  enemies: EncounterEnemy[];
  /** Event rooms: a scene (the Tavern's scene system) instead of a straight fight. */
  event?: DungeonEvent;
}

/**
 * A decision event. Its scene's endings mean: `peace` pays the room's rewards times `pay`; `fight`
 * fights the room's `enemies` (`foeLevels` added to the room level). Finds add gold (a share of the
 * room's gold) and gear chance; a `buff` lasts for the rest of the run.
 */
export interface DungeonEvent {
  script: SceneScript;
  /** Whose portrait speaks for `foe` moments. */
  speaker?: EnemyKey;
}

export interface DungeonLoot {
  /** Rolls per room kind. */
  rooms: Record<RoomKind, LootRoll[]>;
  /**
   * Where an item really drops (docs/darkwood-spec.md §6): `enemy:<key>` (a room with that enemy in
   * it) or `room:<id>`. A tagged item drops only there; untagged items drop from any room of their
   * roll's kind. The collection book shows the same.
   */
  sources?: Record<string, LootSourceTag[]>;
  /** The boss's legendary: rolled on every boss kill outside the intro run, with bad-luck protection (LEGENDARY_PITY). */
  legendary?: string;
  /** The boss's daily chest, on top of the boss rolls. */
  chest: LootRoll[];
}

export type LootSourceTag = `enemy:${EnemyKey}` | `room:${string}`;

export interface DungeonDef {
  key: string;
  name: string;
  /** Selection card icon until the art exists. */
  emoji: string;
  /** The bracket: enemies run from its first level (room 1) to 7 above it (the boss). */
  levels: [number, number];
  blurb: string;
  enemyFamily: string;
  bossName: string;
  /** The fight screen's loading line ("Entering the mine…"). Default: "Entering <name>…". */
  loading?: string;
  /** `planned` dungeons show on the roadmap and can't be entered yet. */
  status: 'playable' | 'planned';
  /** One room per layout slot, or a list to pick one from per run (room 4's fights, room 8's events). */
  rooms?: (DungeonRoom | DungeonRoom[])[];
  /** The intro run's last room, in place of the real boss (a level 1 hero can't take him yet). */
  introBoss?: DungeonRoom;
  loot?: DungeonLoot;
  /** What the overview says about the hero's level, in the region's own voice (see `levelVerdict`). */
  verdicts?: Record<VerdictTone, string>;
  /** Run flags its events can set, and what each changes in later fights (docs/darkwood-spec.md §5). */
  flags?: Record<string, RunFlagDef>;
  /** Tunes every foe here (health and damage multipliers), keeping the room levels players see. */
  foeStrength?: FoeStrength;
}

/** A run flag: set by an event's outcome (`SceneResult.flag`), it lasts the rest of the run. */
export interface RunFlagDef {
  /** For the overview while it's active ("Your papers are in order"). */
  label: string;
  tweaks: EnemyTweak[];
}

/** How a hero's level compares with a dungeon's boss: deadly (5+ below) … trivial (5+ above). */
export type VerdictTone = 'deadly' | 'hard' | 'fair' | 'easy' | 'trivial';

const DEFAULT_VERDICTS: Record<VerdictTone, string> = {
  deadly: 'The first rooms are your size. The boss is not, yet.',
  hard: 'Getting there. The boss may still win.',
  fair: 'A fair fight. Bosses hate those.',
  easy: 'You are ready for the boss.',
  trivial: 'You will walk through this place.',
};

const en = (key: EncounterEnemy['key'], id: string, rank?: EncounterEnemy['rank'], name?: string): EncounterEnemy => ({
  key,
  id,
  ...(rank ? { rank } : {}),
  ...(name ? { name } : {}),
});

const P = MINE_POOLS;
const MIXED_COMMON: LootDrop[] = [...P.common, ...P.uncommon];

const peace = (pay: number): SceneEnd => ({ kind: 'peace', pay });
const fight = (foeLevels: number): SceneEnd => ({ kind: 'fight', foeLevels });
const buff = (label: string, attributes?: Partial<Attributes>, stats?: StatBonuses): SceneBuff => ({
  label,
  ...(attributes ? { attributes } : {}),
  ...(stats ? { stats } : {}),
});

/** Room 8 of the Mine: one of these per run. Every moment leaves a safe way on. */
const MINE_EVENTS: DungeonRoom[] = [
  {
    id: 'payroll',
    kind: 'event',
    name: 'The Payroll Office',
    description: 'The goblins have not been paid in months. Now you know why.',
    enemies: [en('goblin_brute', 'accountant', undefined, 'Senior Accountant'), en('goblin_intern', 'intern_1', undefined, 'Junior Accountant')],
    event: {
      script: {
        start: 'safe',
        weapon: false,
        moments: {
          safe: {
            id: 'safe',
            speaker: 'narrator',
            text: 'A safe the size of a wardrobe. A note taped to it says "NOT PAYROLL".',
            choices: [
              {
                id: 'crack',
                label: 'Crack the lock',
                check: { stat: 'dex', difficulty: 'normal' },
                success: { text: 'Click, click, clunk. It is full of IOUs, and one bag of very real coins.', find: { gold: 0.6 }, end: peace(1) },
                failure: { text: 'The dial comes off in your hand. The safe is now closed forever. You keep the dial.', end: peace(0.6) },
              },
              {
                id: 'smash',
                label: 'Hit it until it opens',
                check: { stat: 'str', difficulty: 'normal' },
                success: { text: 'The door gives way. So does the floor, a little. Everything inside is yours.', end: peace(1.3) },
                failure: { text: 'You hit it until your arms hum. The noise brings the Accounts Department.', end: fight(0) },
              },
              { id: 'tin', label: 'Take the petty cash tin instead', success: { text: 'Three coins, a button and a very old biscuit. Petty indeed.', end: peace(0.7) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'merchant',
    kind: 'event',
    name: "Honest Gerald's Discount Gear",
    description: 'A goblin with a cart, in a tunnel, which is not where carts usually go.',
    enemies: [en('goblin', 'gerald', undefined, 'Honest Gerald'), en('goblin_archer', 'archer_1', undefined, "Gerald's Security")],
    event: {
      speaker: 'goblin',
      script: {
        start: 'pitch',
        moments: {
          pitch: {
            id: 'pitch',
            speaker: 'foe',
            text: '"Psst. Helmet? Barely cursed. Only slightly used. The last owner hardly screamed at all."',
            choices: [
              { id: 'buy', label: 'Buy the mystery sack', price: 0.6, success: { text: 'He hands you a sack. You look inside later. It is… actually fine?', find: { gear: 0.6 }, end: peace(1) } },
              {
                id: 'haggle',
                label: 'Haggle',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'You haggle him all the way down to free. He is not sure how that happened.', find: { gear: 0.5 }, end: peace(1) },
                failure: { text: 'You haggle him up. Somehow you now owe him money. You pay it, out of shame.', end: peace(0.6) },
              },
              {
                id: 'inspect',
                label: 'Inspect the helmet',
                check: { stat: 'int', difficulty: 'easy' },
                success: { text: 'You turn it over.', next: 'teeth' },
                failure: { text: 'It looks like a helmet. He looks like a merchant. Everything looks fine.', next: 'pitch' },
              },
              { id: 'walk', label: 'Walk on by', success: { text: '"Your loss," he calls after you. "Literally. It was a great helmet."', end: peace(0.6) } },
            ],
          },
          teeth: {
            id: 'teeth',
            speaker: 'narrator',
            text: 'The helmet has teeth. On the inside. Gerald whistles and looks at the ceiling.',
            choices: [
              {
                id: 'guild',
                label: 'Threaten to tell the Guild',
                check: { stat: 'str', difficulty: 'easy' },
                success: { text: 'He goes pale and gives you his good stock to keep quiet. It is surprisingly good.', find: { gear: 0.8 }, end: peace(1.2) },
                failure: { text: '"The Guild?" He laughs. His security does not laugh.', end: fight(1) },
              },
              { id: 'laugh', label: 'Laugh it off', success: { text: 'You both have a good laugh about the teeth. He still tries to sell it to you.', end: peace(0.8) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'mimic',
    kind: 'event',
    name: 'A Chest. Definitely a Chest.',
    description: 'A chest, alone in a corridor, breathing. Probably the draught.',
    enemies: [en('giant_rat', 'rat_1', undefined, 'The Contents'), en('sewer_rat', 'rat_2'), en('sewer_rat', 'rat_3')],
    event: {
      script: {
        start: 'chest',
        weapon: false,
        moments: {
          chest: {
            id: 'chest',
            speaker: 'narrator',
            text: 'A big wooden chest sits alone in the corridor. It is breathing. Probably just the draught.',
            choices: [
              {
                id: 'open',
                label: 'Open it',
                check: { stat: 'luk', difficulty: 'easy' },
                success: { text: 'It was a chest after all! Full of things! You feel silly for worrying.', end: peace(1.3) },
                failure: { text: 'It was not a chest. It was a rat nest with a lid, and the lid was all that kept them in.', end: fight(0) },
              },
              {
                id: 'poke',
                label: 'Poke it with a long stick',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'Something inside squeaks, goes quiet, then squeaks louder.', next: 'squeaks' },
                failure: { text: 'You poke it. The lid flies open and the stick is gone. So is your confidence.', end: fight(0) },
              },
              { id: 'leave', label: 'Leave it. Nothing good breathes.', success: { text: 'You step around it. It sighs, disappointed.', end: peace(0.4) } },
            ],
          },
          squeaks: {
            id: 'squeaks',
            speaker: 'narrator',
            text: 'Definitely rats. Rats sitting on something shiny.',
            choices: [
              {
                id: 'smoke',
                label: 'Smoke them out',
                check: { stat: 'int', difficulty: 'easy' },
                success: { text: 'You hold a smoky torch to the keyhole. The rats leave, coughing. The shiny stays.', end: peace(1.2) },
                failure: { text: 'The rats like the smoke. They come out to tell you so, slowly.', end: fight(-1) },
              },
              {
                id: 'kick',
                label: 'Kick it down the shaft',
                check: { stat: 'str', difficulty: 'normal' },
                success: { text: 'One kick tips the lot down a shaft, rats and all. The shiny bounces out onto the floor.', end: peace(1.1) },
                failure: { text: 'You stub your toe. The chest takes this personally.', end: fight(0) },
              },
              { id: 'back_off', label: 'Back away. Rats can keep it.', success: { text: 'You leave them to it. Something shiny winks at you as you go. Rude.', end: peace(0.5) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'sleeping_guard',
    kind: 'event',
    name: 'The Night Watch',
    description: 'A guard, a stool, and a lot of snoring.',
    enemies: [en('goblin_brute', 'watchman', 'elite', 'Night Watchman')],
    event: {
      speaker: 'goblin_brute',
      script: {
        start: 'snoring',
        moments: {
          snoring: {
            id: 'snoring',
            speaker: 'narrator',
            text: 'A goblin guard is asleep on a stool, snoring into his helmet. The key ring on his belt is very shiny.',
            choices: [
              {
                id: 'sneak',
                label: 'Sneak past and lift the keys',
                check: { stat: 'dex', difficulty: 'normal' },
                success: { text: 'You tiptoe past and lift the keys. He mumbles "five more minutes".', find: { gold: 0.3 }, end: peace(1.2) },
                failure: { text: 'You find the one loose plank in the whole mine. He wakes up confused, then angry.', end: fight(0) },
              },
              { id: 'bribe', label: 'Tuck some coins in his helmet', price: 0.4, success: { text: 'He opens one eye, counts, nods, and goes back to sleep.', end: peace(1) } },
              {
                id: 'lullaby',
                label: 'Hum him a lullaby',
                check: { stat: 'luk', difficulty: 'easy' },
                success: { text: 'He sleeps deeper. A tear rolls down his cheek. You may have a gift.', end: peace(1) },
                failure: { text: 'He sings along, wakes himself up, and is very embarrassed about it.', end: fight(0) },
              },
            ],
          },
        },
      },
    },
  },
  {
    id: 'fountain',
    kind: 'event',
    name: 'The Fountain of Mild Refreshment',
    description: 'A little fountain, bubbling away in the rock.',
    enemies: [],
    event: {
      script: {
        start: 'fountain',
        weapon: false,
        moments: {
          fountain: {
            id: 'fountain',
            speaker: 'narrator',
            text: 'A sign says "MAGIC WATER. PROBABLY." Underneath, someone wrote "do not drink", and someone else crossed it out.',
            choices: [
              {
                id: 'drink',
                label: 'Drink deeply',
                check: { stat: 'vit', difficulty: 'normal' },
                success: { text: 'It tastes of minerals and ambition. You feel mildly refreshed.', buff: buff('Mildly Refreshed', { vit: 2 }, { hp: 30 }), end: peace(0.5) },
                failure: { text: 'It tastes of pickaxe. You feel exactly the same, but wetter.', end: peace(0.4) },
              },
              { id: 'wish', label: 'Toss in a coin and wish', price: 0.2, success: { text: 'The fountain burps politely. You feel lucky.', buff: buff('Feeling Lucky', { luk: 4 }, { critChance: 0.05 }), end: peace(0.5) } },
              {
                id: 'bottle',
                label: 'Bottle some for later',
                check: { stat: 'int', difficulty: 'easy' },
                success: { text: 'Corked and labelled "probably fine". It sloshes encouragingly.', buff: buff('Bottled Courage', undefined, { damage: 3 }), end: peace(0.5) },
                failure: { text: 'The bottle had a hole in it. You now have one wet pocket.', end: peace(0.5) },
              },
              { id: 'walk_on', label: 'Walk on. You read the sign.', success: { text: 'Sensible. Somewhere behind you, the fountain sulks.', end: peace(0.5) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'compensation',
    kind: 'event',
    name: "Workers' Compensation",
    description: 'An intern with his arm in a sling, and a form.',
    enemies: [en('goblin_intern', 'claimant', undefined, 'The Claimant'), en('goblin', 'lawyer', undefined, 'His Lawyer')],
    event: {
      speaker: 'goblin_intern',
      script: {
        start: 'claim',
        moments: {
          claim: {
            id: 'claim',
            speaker: 'foe',
            text: '"Oi. You hit me in room one. Workplace injury. I want compensation. I have a form."',
            choices: [
              { id: 'pay', label: 'Pay up', price: 0.3, success: { text: 'He stamps the form PAID with real joy and limps off happy.', end: peace(1) } },
              {
                id: 'form',
                label: 'Read the small print',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'Section 4b: injuries caused by heroes are an act of nature. He is devastated.', end: peace(1.2) },
                failure: { text: 'You argue about the form. His lawyer arrives. His lawyer is a much bigger goblin.', end: fight(0) },
              },
              {
                id: 'ask',
                label: 'Ask how the arm is',
                check: { stat: 'luk', difficulty: 'easy' },
                success: {
                  text: 'Nobody ever asks. He drops the claim, gives you his lunch money, and mentions that half the royal guard is on a break.',
                  find: { gold: 0.2 },
                  flag: 'intern_befriended',
                  end: peace(1),
                },
                failure: { text: 'He shows you. It is the arm he hits people with.', end: fight(0) },
              },
            ],
          },
        },
      },
    },
  },
];

const ABANDONED_MINE: DungeonDef = {
  key: 'abandoned_mine',
  name: 'The Abandoned Mine',
  emoji: '⛏️',
  levels: [1, 10],
  blurb: 'Abandoned by the miners. Not by the goblins, who say they bought it legally.',
  enemyFamily: 'Rats, goblins, miners',
  bossName: 'King Grubbert',
  verdicts: {
    deadly: 'Your funeral. Possibly literally.',
    hard: 'Getting there. The boss may still win.',
    fair: 'A fair fight. Grubbert hates those.',
    easy: 'Grubbert has requested additional security.',
    trivial: "At this point, it's workplace harassment.",
  },
  loading: 'Entering the mine…',
  flags: {
    // Workers' Compensation: be kind to the intern and he lets slip that the guard is short-staffed.
    intern_befriended: {
      label: 'Half the royal guard is on a break',
      tweaks: [{ enemy: 'king_grubbert', fewerSummons: { special: 'call_the_guards', by: 1 } }],
    },
  },
  status: 'playable',
  rooms: [
    { id: 'orientation', kind: 'normal', name: 'Orientation', description: 'Three interns. Unpaid, but enthusiastic.', enemies: [en('goblin_intern', 'intern_1'), en('goblin_intern', 'intern_2'), en('goblin_intern', 'intern_3')] },
    [
      { id: 'rat_problem', kind: 'normal', name: 'The Rat Problem', description: 'Nobody reported it. Nobody wanted the paperwork.', enemies: [en('giant_rat', 'rat_1'), en('sewer_rat', 'rat_2')] },
      { id: 'tunnel_crew', kind: 'normal', name: 'The Tunnel Crew', description: 'A miner and an intern, digging the wrong way with great confidence.', enemies: [en('goblin_miner', 'miner_1'), en('goblin_intern', 'intern_1')] },
    ],
    { id: 'security_desk', kind: 'elite', name: 'Security Desk', description: 'The head of security, and an archer who thinks he is.', enemies: [en('goblin_brute', 'guard_1', 'elite', 'Head of Security'), en('goblin_archer', 'archer_1')] },
    [
      { id: 'break_room', kind: 'random', name: 'The Break Room', description: 'Rats got into the lunches. An intern is defending his sandwich.', enemies: [en('sewer_rat', 'rat_1'), en('sewer_rat', 'rat_2'), en('goblin_intern', 'intern_1')] },
      { id: 'union_meeting', kind: 'random', name: 'Union Meeting', description: 'You interrupted the vote. Everyone agrees on one thing now.', enemies: [en('goblin', 'goblin_1'), en('goblin_intern', 'intern_1'), en('goblin_intern', 'intern_2')] },
      { id: 'lost_archers', kind: 'random', name: 'Lost and Found', description: 'Two archers who have been lost since Tuesday. They are not happy.', enemies: [en('goblin_archer', 'archer_1'), en('goblin_archer', 'archer_2')] },
      { id: 'blasting_practice', kind: 'random', name: 'Blasting Practice', description: 'An intern with dynamite, and a miner who should be stopping him.', enemies: [en('goblin_miner', 'miner_1'), en('dynamite_intern', 'dynamite_1')] },
      { id: 'cave_in', kind: 'random', name: 'Cave-In', description: 'A miner dug into a rat nest. Now everyone is having a bad day.', enemies: [en('goblin_miner', 'miner_1'), en('sewer_rat', 'rat_1')] },
    ],
    { id: 'foreman', kind: 'miniboss', name: 'Foreman Grit', description: 'Twenty years of middle management and one very big swing.', enemies: [en('goblin', 'foreman', 'miniboss', 'Foreman Grit')] },
    [
      { id: 'shift_change', kind: 'normal', name: 'Shift Change', description: 'A guard holding the line while two archers take potshots.', enemies: [en('goblin_brute', 'guard_1'), en('goblin_archer', 'archer_1'), en('goblin_archer', 'archer_2')] },
      { id: 'the_dig', kind: 'normal', name: 'The Dig', description: 'Two miners who think you are here to steal their tunnel.', enemies: [en('goblin_miner', 'miner_1'), en('goblin_miner', 'miner_2')] },
    ],
    { id: 'rat_court', kind: 'elite', name: 'The Rat Court', description: 'A rat the size of a pony, and its adviser.', enemies: [en('giant_rat', 'rat_king', 'elite', 'Rat Monarch'), en('sewer_rat', 'rat_1')] },
    MINE_EVENTS,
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
      event: [{ chance: 0.6, pool: MIXED_COMMON }, { chance: 0.1, pool: P.rares }],
      boss: [{ chance: 0.5, pool: [...P.uncommon, ...P.shiftUncommon] }, { chance: 0.12, pool: P.rares }, { chance: 0.15, pool: P.grubbert }],
    },
    chest: [{ chance: 1, pool: P.grubbert }, { chance: 0.25, pool: P.rares }],
    legendary: 'grubbert_crown',
    sources: {
      rusty_shortsword: ['enemy:goblin'],
      cracked_mining_helmet: ['enemy:goblin_miner'],
      rat_hide_boots: ['enemy:giant_rat'],
      foremans_gloves: ['room:foreman'],
      union_approved_pickaxe: ['room:foreman'],
      rat_monarchs_toothpick: ['room:rat_court'],
    },
  },
};

const F = FOREST_POOLS;
const FOREST_LOOT: DungeonLoot = {
  rooms: {
    normal: [{ chance: 0.25, pool: F.common }, { chance: 0.08, pool: F.uncommon }, { chance: 0.04, pool: F.rares, strict: true }],
    random: [{ chance: 0.3, pool: F.common }, { chance: 0.1, pool: F.uncommon }, { chance: 0.05, pool: F.rares, strict: true }],
    elite: [{ chance: 0.3, pool: F.common }, { chance: 0.2, pool: F.uncommon }, { chance: 0.08, pool: F.rares, strict: true }],
    miniboss: [{ chance: 0.6, pool: F.uncommon }, { chance: 0.15, pool: F.rares, strict: true }],
    event: [{ chance: 0.6, pool: [...F.common, ...F.uncommon] }, { chance: 0.12, pool: F.rares, strict: true }],
    boss: [{ chance: 0.5, pool: F.uncommon }, { chance: 0.15, pool: F.rares, strict: true }, { chance: 0.15, pool: F.collector }],
  },
  chest: [{ chance: 1, pool: F.collector }, { chance: 0.25, pool: F.rares, strict: true }],
  legendary: 'ring_of_absolute_exemption',
  // The source is the rule (docs/darkwood-spec.md §6): the book says where, and that's where.
  sources: {
    bandits_bandana: ['enemy:bandit_cutpurse'],
    moth_eaten_wolf_pelt: ['enemy:darkwood_wolf'],
    muddy_hunting_boots: ['enemy:bandit_crossbowman'],
    foragers_hatchet: ['enemy:wild_boar'],
    boar_tusk_buckler: ['enemy:wild_boar'],
    cutpurses_gloves: ['enemy:bandit_cutpurse'],
    spare_dagger_not_yours: ['enemy:bandit_cutpurse'],
    ring_of_questionable_ownership: ['room:bandit_camp'],
    leather_brigandine: ['enemy:bandit_lieutenant'],
    mushroom_cap_hood: ['room:fairy_ring'],
    woodcutters_axe: ['room:something_in_the_bushes'],
    bandits_shiv: ['enemy:bandit_cutpurse'],
    staff_of_overgrowth: ['room:witch_cottage'],
    crossbow_of_making_a_point: ['enemy:bandit_crossbowman'],
    alphas_fang_necklace: ['enemy:the_alpha'],
    old_tusks_tusk: ['enemy:old_tusk'],
    razorback_greaves: ['enemy:razorback'],
    staff_of_eminent_domain: ['enemy:junior_tax_assessor'],
    poachers_longbow: ['room:lookout_tree'],
    dagger_of_plausible_deniability: ['enemy:bandit_lieutenant'],
    druids_moss_robe: ['room:fairy_ring'],
    tome_of_forest_law: ['room:lost_inspector'],
    quiver_of_borrowed_arrows: ['room:bandit_camp'],
    // The Debt Collectors are summoned in the boss room, so it's theirs whether or not they show up.
    gauntlets_of_firm_repossession: ['room:counting_house'],
    helm_of_the_unpaid_hedge_knight: ['room:muddy_hollow'],
  },
};

/** Room 8 of the Darkwood: one of these per run (docs/darkwood-spec.md §5). Every check has an explicit failure. */
const FOREST_EVENTS: DungeonRoom[] = [
  {
    id: 'toll_bridge',
    kind: 'event',
    name: 'The Toll Bridge',
    description: 'A bandit with a cashbox and a sign: TOLL. There is no bridge.',
    enemies: [en('bandit_cutpurse', 'toll_1', undefined, 'The Toll Keeper'), en('bandit_crossbowman', 'toll_2', undefined, 'Toll Enforcement')],
    event: {
      speaker: 'bandit_cutpurse',
      script: {
        start: 'toll',
        moments: {
          toll: {
            id: 'toll',
            speaker: 'foe',
            text: '"Toll\'s a silver. Bridge maintenance." You look at the river. There is no bridge. "Maintenance," he says again, firmly.',
            choices: [
              { id: 'pay', label: 'Pay the toll', price: 0.4, success: { text: 'He gives you a receipt. It says BRIDGE. You walk through the river anyway.', end: peace(1) } },
              {
                id: 'no_bridge',
                label: "Point out there's no bridge",
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'He looks. He looks again. He quietly refunds somebody else\'s toll to you and asks you not to tell anyone.', find: { gold: 0.3 }, end: peace(1) },
                failure: { text: '"Are you calling me a fraud?" He is a fraud. He takes it badly.', end: fight(0) },
              },
              {
                id: 'wade',
                label: 'Wade across',
                check: { stat: 'vit', difficulty: 'easy' },
                success: { text: 'Cold, fast and refreshing. You climb out the far side feeling unreasonably alive.', buff: buff('Bracing Swim', { vit: 2 }, { hp: 30 }), end: peace(0.8) },
                failure: { text: 'The current has other plans. You climb out on the same side, wet. He charges you for that too.', end: peace(0.6) },
              },
            ],
          },
        },
      },
    },
  },
  {
    id: 'witch_cottage',
    kind: 'event',
    name: "Definitely Not a Witch's Cottage",
    description: 'Gingerbread walls, and a sign: DEFINITELY NOT A WITCH.',
    enemies: [en('darkwood_wolf', 'pet_1', undefined, 'Her Pet'), en('darkwood_wolf', 'pet_2', undefined, 'Her Other Pet')],
    event: {
      script: {
        start: 'cottage',
        weapon: false,
        moments: {
          cottage: {
            id: 'cottage',
            speaker: 'narrator',
            text: 'A kind old lady waves from a gingerbread door. "Soup, dearie? It\'s just soup. Normal soup. For normal people."',
            choices: [
              {
                id: 'soup',
                label: 'Eat the soup',
                check: { stat: 'vit', difficulty: 'hard' },
                success: { text: 'It is, against all odds, excellent soup. You feel hearty.', buff: buff('Hearty', { vit: 3 }, { hp: 40 }), end: peace(0.7) },
                failure: { text: 'You feel gingerbread-adjacent. She looks at you the way a baker looks at dough.', end: peace(0.5) },
              },
              {
                id: 'wall',
                label: 'Break off a bit of wall',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'A biscuit brick comes away, and behind it a stash someone hid in the walls.', find: { gear: 0.5 }, end: peace(0.8) },
                failure: { text: '"Oh, my pets will want to say hello." Her pets are wolves.', end: fight(0) },
              },
              { id: 'leave', label: 'Thank her and leave', success: { text: 'You thank her very politely and walk away very quickly. She waves until you are out of sight.', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'fairy_ring',
    kind: 'event',
    name: 'The Fairy Ring',
    description: 'Mushrooms in a perfect circle, and tiny voices that sound like they are judging you.',
    enemies: [],
    event: {
      script: {
        start: 'ring',
        weapon: false,
        moments: {
          ring: {
            id: 'ring',
            speaker: 'narrator',
            text: 'A perfect ring of mushrooms. Tiny voices whisper. You catch the words "his boots" and a lot of giggling.',
            choices: [
              {
                id: 'dance',
                label: 'Step in and dance',
                check: { stat: 'dex', difficulty: 'normal' },
                success: { text: 'You dance. The voices fall silent, then politely applaud. Your feet feel lighter.', buff: buff('Fae-Footed', { dex: 3 }, { dodge: 0.05 }), end: peace(0.6) },
                failure: { text: 'You tread on a mushroom. The ring is deeply offended and says so, at length.', end: peace(0.5) },
              },
              {
                id: 'eat',
                label: 'Eat one mushroom',
                check: { stat: 'vit', difficulty: 'hard' },
                success: { text: 'Everything makes sense for a moment. Some of it keeps making sense.', buff: buff('Enlightened', { int: 4 }, { critChance: 0.05 }), end: peace(0.6) },
                failure: { text: 'The trees are talking. They are boring.', end: peace(0.4) },
              },
              { id: 'coin', label: 'Leave a coin', price: 0.2, success: { text: 'The coin vanishes before it lands. Somewhere, something small says "ta".', buff: buff("Fair Folk's Favour", { luk: 4 }), end: peace(0.8) } },
              { id: 'around', label: 'Walk round it', success: { text: 'You walk the long way round. The giggling follows you for a while.', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'bandit_camp',
    kind: 'event',
    name: 'The Bandit Camp, After Dark',
    description: 'Snoring bandits, and a pile of very clearly stolen goods.',
    enemies: [en('bandit_cutpurse', 'sleeper_1', undefined, 'Sleepy Bandit'), en('bandit_cutpurse', 'sleeper_2', undefined, 'Sleepier Bandit'), en('bandit_crossbowman', 'sleeper_3', undefined, 'The Night Watch')],
    event: {
      script: {
        start: 'camp',
        weapon: false,
        moments: {
          camp: {
            id: 'camp',
            speaker: 'narrator',
            text: 'Three bandits snore round a dying fire. The night watch is asleep too. Next to them is a pile labelled STOLEN.',
            choices: [
              {
                id: 'sneak',
                label: 'Sneak in and help yourself',
                check: { stat: 'dex', difficulty: 'hard' },
                success: { text: 'You tiptoe out with an armful of other people\'s things, which is, technically, what they did.', find: { gear: 0.8, gold: 0.5 }, end: peace(1.2) },
                failure: { text: 'You step on the one stick in the forest that matters. They wake up angry.', end: fight(1) },
              },
              {
                id: 'supper',
                label: 'Join them for supper',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'They wake up, shrug, and pass you a bowl. Best meal you\'ve had in weeks.', buff: buff('Well Fed', undefined, { hp: 20, damage: 2 }), end: peace(1) },
                failure: { text: 'The stew is mostly boot. You eat it anyway, to be polite.', end: peace(0.6) },
              },
              { id: 'wake', label: 'Wake them up', success: { text: '"Morning!" They are not ready. At all.', end: fight(-1) } },
              { id: 'quietly', label: 'Leave quietly', success: { text: 'You back away into the dark. Nobody stirs.', end: peace(0.7) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'forest_outlet',
    kind: 'event',
    name: "Honest Gerald's Forest Outlet",
    description: 'Gerald from the Mine, with a handcart of "gently pre-owned" wolf pelts.',
    enemies: [en('goblin', 'gerald', undefined, 'Honest Gerald'), en('darkwood_wolf', 'stock', undefined, 'Unsold Stock')],
    event: {
      speaker: 'goblin',
      script: {
        start: 'pitch',
        moments: {
          pitch: {
            id: 'pitch',
            speaker: 'foe',
            text: '"You again! Small world. Wolf pelt? Gently pre-owned. The previous owner was a wolf, so, very gently."',
            choices: [
              { id: 'buy', label: 'Buy the mystery sack', price: 0.6, success: { text: 'You open it later. It is genuinely good stuff. You check twice.', find: { gear: 0.6 }, end: peace(1) } },
              {
                id: 'haggle',
                label: 'Haggle',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'You make a very good point about depreciation. He sells you the sack for half.', next: 'bargain' },
                failure: { text: 'He clutches his chest. "After everything we\'ve been through?" The price goes up.', next: 'hurt' },
              },
              {
                id: 'taxman',
                label: 'Mention the Tax Collector is nearby',
                success: { text: 'Gerald is gone before you finish the sentence. So is the cart. His cashbox is not.', find: { gold: 0.6 }, end: peace(0.8) },
              },
              { id: 'browse', label: 'Browse and leave', success: { text: '"Come back any time! I\'ll be in the next dungeon!" You believe him.', end: peace(1) } },
            ],
          },
          bargain: {
            id: 'bargain',
            speaker: 'foe',
            text: '"Fine. FINE. Half price. You\'re robbing me. In a forest full of robbers."',
            choices: [
              { id: 'buy_cheap', label: 'Buy it at half price', price: 0.3, success: { text: 'He weeps a little as he hands it over. It is a good sack.', find: { gear: 0.6 }, end: peace(1) } },
              { id: 'leave', label: 'Decide you don\'t need it', success: { text: 'He stares at you with real hurt as you leave.', end: peace(1) } },
            ],
          },
          hurt: {
            id: 'hurt',
            speaker: 'foe',
            text: '"Now it\'s the friends-and-family price. That\'s higher. Because it hurts."',
            choices: [
              { id: 'buy_dear', label: 'Buy it anyway', price: 0.8, success: { text: 'He perks up immediately. The sack is good. You feel had.', find: { gear: 0.6 }, end: peace(1) } },
              { id: 'leave', label: 'Walk away', success: { text: '"Your loss!" he calls. "Emotionally AND financially!"', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'lost_inspector',
    kind: 'event',
    name: 'The Lost Tax Inspector',
    description: 'A junior inspector with a clipboard, and a compass he is holding upside down.',
    enemies: [en('junior_tax_assessor', 'inspector', undefined, 'The Lost Inspector'), en('bandit_cutpurse', 'consultant_1', undefined, 'Consultant'), en('bandit_cutpurse', 'consultant_2', undefined, 'Senior Consultant')],
    event: {
      speaker: 'junior_tax_assessor',
      script: {
        start: 'lost',
        moments: {
          lost: {
            id: 'lost',
            speaker: 'foe',
            text: '"Excuse me. I\'m meant to audit you. But first, do you know which way the Counting House is? The compass keeps pointing at me."',
            choices: [
              {
                id: 'help',
                label: 'Help him find the way',
                check: { stat: 'int', difficulty: 'normal' },
                success: {
                  text: 'You turn his compass the right way up. Overjoyed, he stamps your papers EXEMPT. "Don\'t tell my boss."',
                  buff: buff('Tax Exempt', { luk: 4 }, { critChance: 0.05 }),
                  flag: 'tax_exempt',
                  end: peace(1.2),
                },
                failure: { text: 'Twenty minutes later you are both lost. He blames you on a form.', end: peace(0.6) },
              },
              { id: 'bribe', label: 'Slip him something', price: 0.3, success: { text: 'He pockets it and writes "nothing to see" in very small letters.', end: peace(1) } },
              {
                id: 'wolves',
                label: 'Send him towards the wolves',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'He thanks you and marches off into wolf country. He drops his expenses on the way.', find: { gold: 0.4 }, end: peace(1) },
                failure: { text: 'He comes back. With "consultants".', end: fight(0) },
              },
            ],
          },
        },
      },
    },
  },
];

const DARKWOOD_FOREST: DungeonDef = {
  key: 'darkwood_forest',
  name: 'The Darkwood Forest',
  emoji: '🌲',
  levels: [11, 20],
  // Tuned on the player population (balance.ts, darkwood-spec §11): with this, 13% clear at 14, 55% at 16,
  // 93% at 18. Damage rather than health: tougher foes lengthen fights, which favours crowd control.
  foeStrength: { hp: 1, damage: 1.2 },
  blurb: 'The trees are dark. The bandits are darker. The paperwork is darkest.',
  enemyFamily: 'Wolves, boars, bandits',
  bossName: 'The Tax Collector',
  verdicts: {
    deadly: 'The Tax Collector will see you now. Please don\'t.',
    hard: 'Your affairs are not in order. Yet.',
    fair: 'Bring receipts.',
    easy: 'The wolves have started avoiding you.',
    trivial: 'The bandits pay YOU a toll now.',
  },
  loading: 'Into the Darkwood…',
  flags: {
    // The Lost Tax Inspector: help him and he stamps your papers.
    tax_exempt: {
      label: 'Your papers are in order',
      tweaks: [{ enemy: 'tax_collector', fizzleFirst: { special: 'audit', text: 'Your paperwork appears to be… in order? Disgusting.' } }],
    },
  },
  status: 'playable',
  rooms: [
    { id: 'into_the_woods', kind: 'normal', name: 'Into the Woods', description: 'Two wolves, one path, and you.', enemies: [en('darkwood_wolf', 'wolf_1'), en('darkwood_wolf', 'wolf_2')] },
    [
      { id: 'toll_road', kind: 'normal', name: 'The Toll Road', description: 'A cutpurse and a crossbowman, running a business.', enemies: [en('bandit_cutpurse', 'cutpurse_1'), en('bandit_crossbowman', 'crossbow_1')] },
      { id: 'truffle_season', kind: 'normal', name: 'Truffle Season', description: 'Somebody else found the truffles first.', enemies: [en('wild_boar', 'boar_1')] },
    ],
    { id: 'the_pack', kind: 'elite', name: 'The Pack', description: 'The Alpha and a wolf who would like to be.', enemies: [en('the_alpha', 'alpha', 'elite'), en('darkwood_wolf', 'wolf_1')] },
    [
      { id: 'boar_crossing', kind: 'random', name: 'Boar Crossing', description: 'Two boars, and right of way is not a concept they know.', enemies: [en('wild_boar', 'boar_1'), en('wild_boar', 'boar_2')] },
      { id: 'roadside_robbery', kind: 'random', name: 'Roadside Robbery', description: 'Two cutpurses and a crossbowman. Your money or your money.', enemies: [en('bandit_cutpurse', 'cutpurse_1'), en('bandit_cutpurse', 'cutpurse_2'), en('bandit_crossbowman', 'crossbow_1')] },
      { id: 'something_in_the_bushes', kind: 'random', name: 'Something in the Bushes', description: 'Two somethings. One with tusks.', enemies: [en('wild_boar', 'boar_1'), en('darkwood_wolf', 'wolf_1')] },
      { id: 'hunting_party', kind: 'random', name: 'Hunting Party', description: 'Two crossbowmen and their wolf. You are the quarry.', enemies: [en('bandit_crossbowman', 'crossbow_1'), en('bandit_crossbowman', 'crossbow_2'), en('darkwood_wolf', 'wolf_1')] },
      { id: 'preliminary_assessment', kind: 'random', name: 'A Preliminary Assessment', description: 'A nervous trainee with a clipboard, and his muscle.', enemies: [en('junior_tax_assessor', 'assessor'), en('bandit_cutpurse', 'cutpurse_1')] },
    ],
    { id: 'the_wallow', kind: 'miniboss', name: 'The Wallow', description: 'Old Tusk. One tusk, one grudge.', enemies: [en('old_tusk', 'old_tusk', 'miniboss')] },
    [
      { id: 'lookout_tree', kind: 'normal', name: 'The Lookout Tree', description: 'Two crossbowmen up a tree, and a very good view of you.', enemies: [en('bandit_crossbowman', 'crossbow_1'), en('bandit_crossbowman', 'crossbow_2')] },
      { id: 'the_den', kind: 'normal', name: 'The Den', description: 'Three wolves who were having a nap.', enemies: [en('darkwood_wolf', 'wolf_1'), en('darkwood_wolf', 'wolf_2'), en('darkwood_wolf', 'wolf_3')] },
    ],
    { id: 'bandit_checkpoint', kind: 'elite', name: 'Bandit Checkpoint', description: 'Papers, please. Also your purse.', enemies: [en('bandit_lieutenant', 'lieutenant', 'elite'), en('bandit_crossbowman', 'crossbow_1')] },
    FOREST_EVENTS,
    { id: 'muddy_hollow', kind: 'elite', name: 'Muddy Hollow', description: 'The Razorback, and a wolf that keeps its distance from it.', enemies: [en('razorback', 'razorback', 'elite'), en('darkwood_wolf', 'wolf_1')] },
    { id: 'counting_house', kind: 'boss', name: 'The Counting House', description: "He doesn't fight. He invoices.", enemies: [en('tax_collector', 'tax_collector')] },
  ],
  loot: FOREST_LOOT,
};

const C = CRYPT_POOLS;
const CRYPT_LOOT: DungeonLoot = {
  rooms: {
    normal: [{ chance: 0.25, pool: C.common }, { chance: 0.08, pool: C.uncommon }, { chance: 0.04, pool: C.rares, strict: true }],
    random: [{ chance: 0.3, pool: C.common }, { chance: 0.1, pool: C.uncommon }, { chance: 0.05, pool: C.rares, strict: true }],
    elite: [{ chance: 0.3, pool: C.common }, { chance: 0.2, pool: C.uncommon }, { chance: 0.08, pool: C.rares, strict: true }],
    miniboss: [{ chance: 0.6, pool: C.uncommon }, { chance: 0.15, pool: C.rares, strict: true }],
    event: [{ chance: 0.6, pool: [...C.common, ...C.uncommon] }, { chance: 0.12, pool: C.rares, strict: true }],
    boss: [{ chance: 0.5, pool: C.uncommon }, { chance: 0.15, pool: C.rares, strict: true }, { chance: 0.15, pool: C.restin }],
  },
  chest: [{ chance: 1, pool: C.restin }, { chance: 0.25, pool: C.rares, strict: true }],
  legendary: 'the_clerical_error',
  sources: {
    gravediggers_spade: ['enemy:shambling_zombie'],
    rusty_scalpel: ['room:recruitment_drive'],
    candelabra_of_mourning: ['enemy:haunting_ghost'],
    funeral_bow: ['enemy:skeleton_archer'],
    shroud_hood: ['enemy:haunting_ghost'],
    pensioners_slippers: ['enemy:skeleton_pensioner'],
    bone_club_of_seniority: ['enemy:long_service_skeleton'],
    coffin_nail_dagger: ['enemy:skeleton_pensioner'],
    staff_of_final_notice: ['enemy:necromancers_recruiter'],
    ribcage_longbow: ['enemy:skeleton_archer'],
    coffin_lid: ['room:bone_idle'],
    zombie_hide_jerkin: ['enemy:shambling_zombie'],
    mourners_gloves: ['room:draughty_corridor'],
    ring_of_eternal_rest: ['room:retirement_party'],
    epitaph_amulet: ['room:unblessed_grave'],
    grave_dirt_boots: ['room:fresh_plot'],
    shovel_of_the_night_shift: ['enemy:mort'],
    recruiters_letter_opener: ['enemy:necromancers_recruiter'],
    wand_of_necromantic_paperwork: ['room:employment_agency'],
    long_service_bow: ['room:firing_line'],
    undertakers_frock_coat: ['enemy:mort'],
    veil_of_the_wailing_tenant: ['enemy:wailing_tenant'],
    ravenous_fang_ring: ['enemy:ravenous_temp'],
    // The counter item: the Pensioner is in four of the ten rooms (crypt-spec §6).
    pouch_of_grave_salt: ['enemy:skeleton_pensioner', 'room:lost_property'],
    morts_muddy_gauntlets: ['enemy:mort'],
  },
};

/** Room 8 of the Crypt: one of these per run (docs/crypt-spec.md §5). Every check has an explicit failure. */
const CRYPT_EVENTS: DungeonRoom[] = [
  {
    id: 'unblessed_grave',
    kind: 'event',
    name: 'The Unblessed Grave',
    description: 'A grave with a fresh sign: SIR R. PIECES. DO NOT RESURRECT (AGAIN).',
    enemies: [en('skeleton_pensioner', 'neighbour_1', undefined, 'A Neighbour'), en('skeleton_pensioner', 'neighbour_2', undefined, 'Another Neighbour')],
    event: {
      script: {
        start: 'grave',
        weapon: false,
        moments: {
          grave: {
            id: 'grave',
            speaker: 'narrator',
            text: 'A grave, freshly re-dug from the inside. The sign reads SIR R. PIECES. DO NOT RESURRECT (AGAIN). Someone has underlined AGAIN twice.',
            choices: [
              {
                id: 'bless',
                label: 'Bless the grave',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'You say the words. The soil settles, the way a sigh settles. Somewhere below, armour stops rattling.', flag: 'blessed_grave', end: peace(1) },
                failure: { text: 'You bless the wrong grave. Someone nearby sleeps very well.', end: peace(0.8) },
              },
              { id: 'flowers', label: 'Leave flowers', price: 0.2, success: { text: 'You leave a small bunch by the sign. It feels like the right thing to do.', buff: buff('Respectful', { vit: 3 }, { hp: 30 }), end: peace(1) } },
              {
                id: 'dig',
                label: 'Dig it up',
                check: { stat: 'str', difficulty: 'hard' },
                success: { text: 'Nobody home, but a lot of grave goods he clearly meant to come back for.', find: { gear: 0.7 }, end: peace(0.8) },
                failure: { text: 'The neighbours object. Loudly. With their arms.', end: fight(0) },
              },
              { id: 'walk', label: 'Walk on', success: { text: 'Not your grave, not your business.', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'employment_agency',
    kind: 'event',
    name: "The Necromancer's Employment Agency",
    description: 'A desk, a queue of skeletons, and a form whose first question is "Cause of death".',
    enemies: [en('necromancers_recruiter', 'manager', undefined, 'The Manager'), en('skeleton_pensioner', 'applicant', undefined, 'An Applicant')],
    event: {
      speaker: 'necromancers_recruiter',
      script: {
        start: 'desk',
        moments: {
          desk: {
            id: 'desk',
            speaker: 'foe',
            text: '"Next! Oh, a living one. How refreshing. Fill this in, would you? Skip question one if it doesn\'t apply. Yet."',
            choices: [
              {
                id: 'form',
                label: 'Fill in the form',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'You tick every box he likes. He stamps it GAINFULLY UNDEAD and shakes your hand. His is cold.', buff: buff('Gainfully Undead', { str: 4 }, { critChance: 0.05 }), end: peace(1) },
                failure: { text: "You've been hired. You've also been let go.", end: peace(0.6) },
              },
              {
                id: 'small_print',
                label: 'Read the small print',
                check: { stat: 'int', difficulty: 'hard' },
                success: { text: 'Page nine: unclaimed pensions, payable to "whoever asks". You ask.', find: { gold: 0.5 }, end: peace(1) },
                failure: { text: "You read it all. You've signed something. You're not sure what.", end: peace(0.5) },
              },
              { id: 'manager', label: 'Complain to the manager', success: { text: '"I AM the manager." He calls security. Security is dead, and keen.', end: fight(0) } },
              { id: 'leave', label: 'Leave', success: { text: '"We\'ll keep your details on file," he calls. "Forever."', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'ghost_lease',
    kind: 'event',
    name: "The Ghost Whose Lease Hasn't Run Out",
    description: 'A ghost with a rental agreement, haunting a room "until the end of the lease or the end of time, whichever is later".',
    enemies: [en('haunting_ghost', 'tenant', undefined, 'The Tenant'), en('haunting_ghost', 'friend', undefined, "The Tenant's Friend")],
    event: {
      speaker: 'haunting_ghost',
      script: {
        start: 'lease',
        moments: {
          lease: {
            id: 'lease',
            speaker: 'foe',
            text: '"Ooooo. OOOOO. Sorry, habit. I\'d love to move on, but the lease says I haunt this room until it runs out. It doesn\'t run out."',
            choices: [
              {
                id: 'contract',
                label: 'Read the contract',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'Clause 4b: "or until the tenant is told they may leave". You tell it. It weeps with joy and fades out, lighter.', buff: buff('Unburdened', { luk: 4 }, { dodge: 0.05 }), end: peace(1) },
                failure: { text: "You're now a co-signatory.", end: peace(0.6) },
              },
              { id: 'rent', label: "Pay a month's rent", price: 0.3, success: { text: 'It is delighted. "Your deposit is probably gone."', buff: buff('Good Tenant', undefined, { dodge: 0.05 }), end: peace(1) } },
              {
                id: 'boo',
                label: 'Say "boo"',
                check: { stat: 'luk', difficulty: 'hard' },
                success: { text: 'It shrieks and flees through the wall, leaving its valuables behind.', find: { gear: 0.5 }, end: peace(1) },
                failure: { text: "It's offended. So is its friend.", end: fight(0) },
              },
              { id: 'leave', label: 'Leave', success: { text: 'You back out. The door closes by itself, politely.', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'retirement_party',
    kind: 'event',
    name: 'A Retirement Party',
    description: 'A skeleton retiring after six hundred years: a cake, bunting, and a card nobody has signed.',
    enemies: [en('skeleton_pensioner', 'retiree', undefined, 'The Retiree'), en('skeleton_pensioner', 'colleague', undefined, 'A Colleague')],
    event: {
      speaker: 'skeleton_pensioner',
      script: {
        start: 'party',
        weapon: false,
        moments: {
          party: {
            id: 'party',
            speaker: 'foe',
            text: '"Six hundred years! And they got me a cake." It points at a cake. "Nobody\'s signed the card. Would you say a few words?"',
            choices: [
              {
                id: 'speech',
                label: 'Give a speech',
                check: { stat: 'int', difficulty: 'easy' },
                success: { text: 'You talk about dedication, loyalty and bones. There is rattling applause.', buff: buff('Well Liked', { int: 3 }, { critChance: 0.05 }), end: peace(1.2) },
                failure: { text: 'A long silence, and some rattling.', end: peace(0.7) },
              },
              {
                id: 'cake',
                label: 'Eat the cake',
                check: { stat: 'vit', difficulty: 'normal' },
                success: { text: 'It is, somehow, delicious.', buff: buff('Party Food', undefined, { hp: 30, damage: 2 }), end: peace(1) },
                failure: { text: 'The cake is also six hundred years old.', end: peace(0.5) },
              },
              { id: 'card', label: 'Sign the card', price: 0.1, success: { text: '"Enjoy your rest! You\'ve earned it (again)." It is very moved.', end: peace(1) } },
              { id: 'crash', label: 'Crash the party', success: { text: 'You kick over the bunting. The party turns on you.', end: fight(0) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'gerald_burial_goods',
    kind: 'event',
    name: "Gerald's Previously Owned Burial Goods",
    description: 'Honest Gerald, with a coffin on wheels and a sign reading LIGHTLY HAUNTED.',
    enemies: [en('goblin', 'gerald', undefined, 'Honest Gerald'), en('skeleton_pensioner', 'previous_owner', undefined, 'The Previous Owner')],
    event: {
      speaker: 'goblin',
      script: {
        start: 'pitch',
        moments: {
          pitch: {
            id: 'pitch',
            speaker: 'foe',
            text: '"You! Small underworld. Mystery urn? Previously owned. The previous owner won\'t be needing it. Probably."',
            choices: [
              { id: 'buy', label: 'Buy the mystery urn', price: 0.6, success: { text: 'There is genuinely good stuff in it, and some ash you pretend not to notice.', find: { gear: 0.6 }, end: peace(1) } },
              {
                id: 'haggle',
                label: 'Haggle',
                check: { stat: 'int', difficulty: 'normal' },
                success: { text: 'You point out that the urn is, technically, stolen from a grave. He halves the price, very fast.', next: 'bargain' },
                failure: { text: 'He gasps. "After the Mine? After the Forest?" The price goes up.', next: 'hurt' },
              },
              {
                id: 'behind_you',
                label: 'Mention the previous owners are right behind him',
                success: { text: 'Gerald leaves very fast and forgets a box.', find: { gear: 0.4 }, end: peace(0.8) },
              },
              { id: 'browse', label: 'Browse and leave', success: { text: '"See you in the next one!" You know he means it.', end: peace(1) } },
            ],
          },
          bargain: {
            id: 'bargain',
            speaker: 'foe',
            text: '"Half price. HALF. In this economy. In this crypt."',
            choices: [
              { id: 'buy_cheap', label: 'Buy it at half price', price: 0.3, success: { text: 'He hands it over like a man saying goodbye to a friend.', find: { gear: 0.6 }, end: peace(1) } },
              { id: 'leave', label: 'Decide you don\'t need it', success: { text: 'He watches you go with real, wounded dignity.', end: peace(1) } },
            ],
          },
          hurt: {
            id: 'hurt',
            speaker: 'foe',
            text: '"Now it\'s the friends-and-family price. That\'s higher. Because it hurts."',
            choices: [
              { id: 'buy_dear', label: 'Buy it anyway', price: 0.8, success: { text: 'He brightens at once. The urn is good. You feel had.', find: { gear: 0.6 }, end: peace(1) } },
              { id: 'leave', label: 'Walk away', success: { text: '"Your loss!" he calls. "Emotionally AND spiritually!"', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
  {
    id: 'lost_property',
    kind: 'event',
    name: 'Lost Property (Deceased)',
    description: 'Shelves of labelled boxes: LEFT FEMUR, UNCLAIMED. SKULL, VERY POLITE.',
    enemies: [en('skeleton_pensioner', 'owner_1', undefined, 'The Owner'), en('skeleton_archer', 'owner_2', undefined, 'The Other Owner')],
    event: {
      script: {
        start: 'shelves',
        weapon: false,
        moments: {
          shelves: {
            id: 'shelves',
            speaker: 'narrator',
            text: 'Shelves of boxes, labelled in a tidy hand. LEFT FEMUR, UNCLAIMED. SKULL, VERY POLITE. The skull says "good afternoon".',
            choices: [
              {
                id: 'rummage',
                label: 'Look for something useful',
                check: { stat: 'luk', difficulty: 'normal' },
                success: { text: 'A box marked MISC. holds things nobody will miss, because nobody is alive to.', find: { gear: 0.6 }, end: peace(0.8) },
                failure: { text: 'The owners come to collect.', end: fight(0) },
              },
              {
                id: 'skull',
                label: 'Return the polite skull',
                check: { stat: 'dex', difficulty: 'easy' },
                success: { text: 'You find its body three shelves down. It thanks you at length, and very politely.', buff: buff('Good Samaritan', { dex: 3 }, { hp: 20 }), end: peace(1) },
                failure: { text: 'Wrong shelf, and the skull bites.', end: peace(0.6) },
              },
              { id: 'past', label: 'Walk past', success: { text: '"Good afternoon," says the skull, as you go.', end: peace(1) } },
            ],
          },
        },
      },
    },
  },
];

const FORGOTTEN_CRYPT: DungeonDef = {
  key: 'forgotten_crypt',
  name: 'The Forgotten Crypt',
  emoji: '🪦',
  levels: [21, 30],
  foeStrength: { hp: 1.25, damage: 1.75 },
  blurb: 'Everyone here is resting in peace. Mostly in pieces.',
  enemyFamily: 'Skeletons, zombies, ghosts',
  bossName: 'Sir Restin Pieces',
  verdicts: {
    deadly: 'Sir Restin is still on duty. You would be off it.',
    hard: 'The staff here have six hundred years of experience.',
    fair: 'Finish what you start. Twice.',
    easy: 'The skeletons have started clocking off early.',
    trivial: 'They hold the door for you now.',
  },
  loading: 'Down into the Crypt…',
  flags: {
    // The Unblessed Grave: bless it, and Not Dead Yet fails.
    blessed_grave: {
      label: 'His grave has been blessed',
      tweaks: [{ enemy: 'sir_restin', cancelReassemble: 'I… appear to be at rest. How DARE you.' }],
    },
  },
  status: 'playable',
  rooms: [
    { id: 'staff_entrance', kind: 'normal', name: 'Staff Entrance', description: 'They clocked in six hundred years ago.', enemies: [en('skeleton_pensioner', 'pensioner_1'), en('skeleton_pensioner', 'pensioner_2')] },
    [
      { id: 'the_archive', kind: 'normal', name: 'The Archive', description: "Filed under 'Do Not Disturb'.", enemies: [en('skeleton_archer', 'archer_1'), en('skeleton_pensioner', 'pensioner_1')] },
      { id: 'fresh_plot', kind: 'normal', name: 'A Fresh Plot', description: "The soil is moving. That's never good.", enemies: [en('shambling_zombie', 'zombie_1')] },
    ],
    { id: 'long_service_award', kind: 'elite', name: 'The Long-Service Award', description: 'Two hundred years at the same desk, and an archer to cover him.', enemies: [en('long_service_skeleton', 'long_service', 'elite'), en('skeleton_archer', 'archer_1')] },
    [
      { id: 'night_shift', kind: 'random', name: 'The Night Shift', description: 'Two zombies on overtime.', enemies: [en('shambling_zombie', 'zombie_1'), en('shambling_zombie', 'zombie_2')] },
      { id: 'draughty_corridor', kind: 'random', name: 'The Draughty Corridor', description: "It isn't the wind.", enemies: [en('haunting_ghost', 'ghost_1'), en('haunting_ghost', 'ghost_2')] },
      { id: 'bone_idle', kind: 'random', name: 'Bone Idle', description: 'Three pensioners on a very long break.', enemies: [en('skeleton_pensioner', 'pensioner_1'), en('skeleton_pensioner', 'pensioner_2'), en('skeleton_pensioner', 'pensioner_3')] },
      { id: 'recruitment_drive', kind: 'random', name: 'The Recruitment Drive', description: 'A cheerful man with a clipboard, and his latest hire.', enemies: [en('necromancers_recruiter', 'recruiter'), en('skeleton_pensioner', 'pensioner_1')] },
      { id: 'mixed_remains', kind: 'random', name: 'Mixed Remains', description: 'A ghost and a zombie, sharing a room against their wishes.', enemies: [en('haunting_ghost', 'ghost_1'), en('shambling_zombie', 'zombie_1')] },
    ],
    { id: 'grave_site', kind: 'miniboss', name: 'The Grave Site', description: "He'll dig you a hole. He's very good at it.", enemies: [en('mort', 'mort', 'miniboss')] },
    [
      { id: 'firing_line', kind: 'normal', name: 'The Firing Line', description: 'Two archers, and nowhere to stand.', enemies: [en('skeleton_archer', 'archer_1'), en('skeleton_archer', 'archer_2')] },
      { id: 'waiting_room', kind: 'normal', name: 'The Waiting Room', description: 'Two ghosts and a pensioner. Nobody is being seen.', enemies: [en('haunting_ghost', 'ghost_1'), en('haunting_ghost', 'ghost_2'), en('skeleton_pensioner', 'pensioner_1')] },
    ],
    { id: 'rent_is_due', kind: 'elite', name: 'The Rent Is Due', description: 'The Wailing Tenant, and a ghost she sublets to.', enemies: [en('wailing_tenant', 'tenant', 'elite'), en('haunting_ghost', 'ghost_1')] },
    CRYPT_EVENTS,
    { id: 'staff_buffet', kind: 'elite', name: 'The Staff Buffet', description: 'The Ravenous Temp, and a zombie waiting for seconds.', enemies: [en('ravenous_temp', 'temp', 'elite'), en('shambling_zombie', 'zombie_1')] },
    { id: 'family_vault', kind: 'boss', name: 'The Family Vault', description: 'Six hundred years dead. Still on duty.', enemies: [en('sir_restin', 'sir_restin')] },
  ],
  loot: CRYPT_LOOT,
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
  DARKWOOD_FOREST,
  FORGOTTEN_CRYPT,
  planned('murky_marshes', '🐊', 31, 'The Murky Marshes', 'Slimes, frogs, swamp creatures', 'King Croak the Moist', 'Bring spare socks. Bring spare everything.'),
  planned('ruined_keep', '🏰', 41, 'The Ruined Keep', 'Deserters, knights, gargoyles', 'Baron von Bonk', 'The garrison left. The Baron did not notice.'),
  planned('frostbite_peaks', '❄️', 51, 'The Frostbite Peaks', 'Yetis, trolls, ice elementals', 'Björn the Unbearable', 'Cold, high and full of things that like it that way.'),
  planned('sunken_pyramid', '🏜️', 61, 'The Sunken Pyramid', 'Mummies, scarabs, guardians', 'Pharaoh Nuff', 'Sank a little. Cursed a lot.'),
  planned('molten_depths', '🌋', 71, 'The Molten Depths', 'Imps, golems, fire elementals', 'Lord Overheat', 'Hot. Very hot. Mind the floor.'),
  planned('wizards_mistake', '🔮', 81, "The Wizard's Mistake", 'Mimics, constructs, magical experiments', 'Professor Oops', 'It was supposed to be a library.'),
  planned('dread_citadel', '👑', 91, 'The Dread Citadel', 'Fallen heroes, demons, dark knights', 'The Extremely Dark Lord', 'Very dark. Extremely, even.'),
];

export const DUNGEON_BY_KEY: Record<string, DungeonDef> = Object.fromEntries(DUNGEON_ROADMAP.map((d) => [d.key, d]));

/** What the fight screen says while a dungeon's fight loads. */
export function loadingLine(d: DungeonDef): string {
  return d.loading ?? `Entering ${d.name.replace(/^The /, 'the ')}…`;
}

/** Level needed to enter: the first level of the bracket. */
export function dungeonUnlockLevel(d: DungeonDef): number {
  return d.levels[0];
}

export function isDungeonPlayable(d: DungeonDef): boolean {
  return d.status === 'playable' && !!d.rooms && !!d.loot;
}

/** The boss's level: what a hero should be (or be geared like) to finish the dungeon. */
export function recommendedLevel(d: DungeonDef): number {
  return d.levels[0] + ROOM_LEVELS[ROOM_LAYOUT.length - 1]!;
}

/**
 * The overview's line about the hero's level, against the boss's (the recommended level). For the
 * Mine (boss Lv 8): 1–3 deadly, 4–6 hard, 7–8 fair, 9–12 easy, 13+ trivial.
 */
export function levelVerdict(d: DungeonDef, level: number): { tone: VerdictTone; text: string } {
  const gap = level - recommendedLevel(d);
  const tone: VerdictTone = gap <= -5 ? 'deadly' : gap <= -2 ? 'hard' : gap <= 0 ? 'fair' : gap <= 4 ? 'easy' : 'trivial';
  return { tone, text: (d.verdicts ?? DEFAULT_VERDICTS)[tone] };
}

/** Every item the dungeon can drop: its loot collection. */
export function dungeonCollection(d: DungeonDef): string[] {
  if (!d.loot) return [];
  const all = [...Object.values(d.loot.rooms).flat(), ...d.loot.chest].flatMap((r) => r.pool.map((x) => x.item));
  return [...new Set([...all, ...(d.loot.legendary ? [d.loot.legendary] : [])])];
}

/**
 * The rooms of a new run, by id: the layout slots (all ten, or the intro's five). Where a slot
 * has a list (room 4's fights, room 8's events, some variety elsewhere), `seed` picks one.
 */
export function planRun(d: DungeonDef, seed: number, intro: boolean): string[] {
  if (!d.rooms) return [];
  const rng = createRng(seed);
  const slots = intro ? INTRO_ROOMS : ROOM_LAYOUT.map((_, i) => i);
  return slots.map((slot) => {
    if (intro && slot === ROOM_LAYOUT.length - 1 && d.introBoss) return d.introBoss.id;
    const room = d.rooms![slot]!;
    // The intro run is always the same: the first of each list.
    if (Array.isArray(room)) return (intro ? room[0]! : room[rng.int(0, room.length - 1)]!).id;
    return room.id;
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

/** A room's enemy level. Fixed per slot; the intro run keeps every room at the bracket's first level. */
export function roomLevel(d: DungeonDef, roomId: string, intro = false): number {
  if (intro) return d.levels[0];
  return d.levels[0] + (ROOM_LEVELS[roomSlot(d, roomId)] ?? 0);
}

/**
 * The fight in a room, in the shape encounterSetup takes. Encounter keys look like `dungeon:<dungeon>:<room>`.
 * `foeLevels`: an event that came to blows can make the foes angrier (+) or catch them off guard (-).
 */
export function dungeonEncounter(d: DungeonDef, roomId: string, intro = false, foeLevels = 0, flags: readonly string[] = []): Encounter {
  const room = dungeonRoom(d, roomId);
  if (!room) throw new Error(`No room ${roomId} in ${d.key}`);
  const tweaks = flags.flatMap((f) => d.flags?.[f]?.tweaks ?? []).filter((t) => room.enemies.some((e) => e.key === t.enemy));
  return {
    key: `dungeon:${d.key}:${room.id}`,
    dungeon: d.key,
    room: roomSlot(d, roomId) + 1,
    name: room.name,
    description: room.description,
    level: Math.max(1, roomLevel(d, roomId, intro) + foeLevels),
    enemies: room.enemies,
    loot: `${d.key}:${room.kind}`,
    ...(room.kind === 'boss' ? { boss: true } : {}),
    ...(tweaks.length ? { tweaks } : {}),
    ...(d.foeStrength ? { strength: d.foeStrength } : {}),
  };
}

/** Whether an item can drop in this room: untagged, or one of its sources is here. */
export function dropsIn(d: DungeonDef, room: DungeonRoom, itemId: string): boolean {
  const tags = d.loot?.sources?.[itemId];
  if (!tags) return true;
  return tags.some((t) => t === `room:${room.id}` || (t.startsWith('enemy:') && room.enemies.some((e) => `enemy:${e.key}` === t)));
}

/** A room's rolls with only the items that can drop there. */
export function roomRolls(d: DungeonDef, room: DungeonRoom, rolls: readonly LootRoll[]): LootRoll[] {
  return rolls.map((r) => {
    const pool = r.pool.filter((x) => dropsIn(d, room, x.item));
    // Nothing of this kind has its source here: the general pool, unless the roll is strict.
    return { ...r, pool: pool.length || r.strict ? pool : r.pool };
  });
}

/** What an event added to a room's pay: its ending's share, and finds along the way. */
export interface RoomPay {
  /** Times the room's XP, gold and loot chances (an event's peaceful ending). Default 1. */
  pay?: number;
  /** Found on the way: extra gold as a share of the room's gold, extra gear chance. */
  finds?: Required<SceneFind>;
}

export interface RoomRewards {
  xp: number;
  gold: number;
  items: string[];
  /** The boss's daily chest was opened (its items are in `items`). */
  chest: boolean;
  /** The legendary was rolled for: true if it dropped, false if not, absent if there was no roll. */
  legendary?: boolean;
}

/**
 * Bad-luck protection for a dungeon's legendary, per hero (docs/darkwood-spec.md §6): the base chance
 * for the first `after` boss kills without it, then `step` more per kill, and certain by `certainAt`.
 * The count resets when it drops.
 */
export const LEGENDARY_PITY = { base: 0.02, after: 40, step: 0.0025, certainAt: 100 } as const;

/** The legendary's chance on the next boss kill, after `missed` kills without it. */
export function legendaryChance(missed: number): number {
  const kill = missed + 1;
  if (kill >= LEGENDARY_PITY.certainAt) return 1;
  return kill <= LEGENDARY_PITY.after ? LEGENDARY_PITY.base : LEGENDARY_PITY.base + LEGENDARY_PITY.step * (kill - LEGENDARY_PITY.after);
}

/**
 * What a cleared room pays. Same seed, same rewards. `chest`: this is the first boss kill of the
 * game day in this dungeon.
 */
export function roomRewards(
  d: DungeonDef,
  roomId: string,
  intro: boolean,
  seed: number,
  hero: { cls: HeroClass; goldBonus?: number; xpBonus?: number; legendaryMissed?: number },
  chest = false,
  extra: RoomPay = {},
): RoomRewards {
  const room = dungeonRoom(d, roomId);
  if (!room || !d.loot) return { xp: 0, gold: 0, items: [], chest: false };
  const lvl = roomLevel(d, roomId, intro);
  const weight = ROOM_WEIGHT[room.kind];
  const rng = createRng(seed);
  const spread = 1 + DUNGEON_REWARD.goldSpread * (rng.next() * 2 - 1);
  const pay = extra.pay ?? 1;
  const finds = extra.finds ?? { gold: 0, gear: 0 };
  const baseGold = goldPerFatigue(lvl) * weight * DUNGEON_REWARD.goldShare * spread * (1 + (hero.goldBonus ?? 0));
  const gold = Math.max(1, Math.round(baseGold * (pay + finds.gold)));
  const xp = Math.max(1, Math.round(xpPerFatigue(lvl) * weight * DUNGEON_REWARD.xpShare * (1 + (hero.xpBonus ?? 0)) * pay));
  const openChest = chest && room.kind === 'boss';
  const rolls = roomRolls(d, room, d.loot.rooms[room.kind]);
  const scaled = pay === 1 ? rolls : rolls.map((r) => ({ ...r, chance: Math.min(1, r.chance * pay) }));
  const items = [...(openChest ? rollLoot(rng, roomRolls(d, room, d.loot.chest), hero.cls) : []), ...rollLoot(rng, scaled, hero.cls)];
  const legendaryId = room.kind === 'boss' && !intro ? d.loot.legendary : undefined;
  let legendary: boolean | undefined;
  if (legendaryId && canUse(legendaryId, hero.cls)) {
    legendary = rng.chance(legendaryChance(hero.legendaryMissed ?? 0));
    if (legendary) items.push(legendaryId);
  }
  // A find of gear: one more roll from the room's first pool.
  if (finds.gear > 0 && rolls[0]) items.push(...rollLoot(rng, [{ chance: Math.min(1, finds.gear), pool: rolls[0].pool }], hero.cls));
  return { xp, gold, items, chest: openChest, ...(legendary !== undefined ? { legendary } : {}) };
}

// ─── Events ────────────────────────────────────────────────────────────────

/** The moment an event room is at (`moment` null: its start). */
export function eventMoment(room: DungeonRoom, moment: string | null | undefined): SceneMoment | null {
  const script = room.event?.script;
  if (!script) return null;
  return script.moments[moment ?? script.start] ?? null;
}

/** The choices still open at a moment (one that failed and led back here is gone), the weapon included where there's someone to fight. */
export function eventChoices(room: DungeonRoom, moment: SceneMoment, log: readonly SceneLogEntry[]): SceneChoice[] {
  return momentChoices(moment, eventHasWeapon(room), log);
}

export function eventHasWeapon(room: DungeonRoom): boolean {
  return room.event?.script.weapon !== false && room.enemies.length > 0;
}

/** What a logged choice led to. */
export function eventResult(room: DungeonRoom, entry: SceneLogEntry): SceneResult | null {
  const moment = eventMoment(room, entry.moment);
  const choice = moment && momentChoices(moment, eventHasWeapon(room)).find((c) => c.id === entry.choice);
  if (!choice) return null;
  return entry.success === false ? (choice.failure ?? choice.success) : choice.success;
}

/** Everything found in an event so far. */
export function eventFinds(room: DungeonRoom, log: readonly SceneLogEntry[]): Required<SceneFind> {
  const out = { gold: 0, gear: 0 };
  for (const e of log) {
    const find = eventResult(room, e)?.find;
    out.gold += find?.gold ?? 0;
    out.gear += find?.gear ?? 0;
  }
  return out;
}

/**
 * A run's buffs and flags are stored as refs to the outcomes that gave them,
 * `<room>:<moment>:<choice>:<1|0>` (whether the check passed).
 */
export function buffRef(roomId: string, entry: SceneLogEntry): string {
  return `${roomId}:${entry.moment}:${entry.choice}:${entry.success === false ? 0 : 1}`;
}

/** The buffs behind a run's refs (unknown refs are skipped). */
export function runBuffs(d: DungeonDef, refs: readonly string[]): SceneBuff[] {
  return refs.flatMap((ref) => {
    const [roomId, moment, choice, ok] = ref.split(':');
    const room = roomId ? dungeonRoom(d, roomId) : undefined;
    const buff = room && moment && choice ? eventResult(room, { moment, choice, success: ok === '0' ? false : null })?.buff : undefined;
    return buff ? [buff] : [];
  });
}

/** Whether an event outcome is worth a ref: it gives a buff or sets a flag. */
export function keepsRef(result: SceneResult): boolean {
  return !!(result.buff || result.flag);
}

/**
 * Stored with a run's refs once the hero has used their once-per-run cheat death (The Clerical Error).
 * It names no room, so runBuffs and runFlags skip it.
 */
export const CHEAT_DEATH_SPENT = 'run:cheat_death_spent';

/** The run flags behind a run's refs: only the dungeon's own, each once. */
export function runFlags(d: DungeonDef, refs: readonly string[]): string[] {
  const out = new Set<string>();
  for (const ref of refs) {
    const [roomId, moment, choice, ok] = ref.split(':');
    const room = roomId ? dungeonRoom(d, roomId) : undefined;
    const flag = room && moment && choice ? eventResult(room, { moment, choice, success: ok === '0' ? false : null })?.flag : undefined;
    if (flag && d.flags?.[flag]) out.add(flag);
  }
  return [...out];
}

/** Buffs added up, in the shape HeroBuild.temporary takes. */
export function buffTemporary(buffs: readonly SceneBuff[]): { attributes: Partial<Attributes>; stats: StatBonuses } {
  const attributes: Partial<Attributes> = {};
  const stats: StatBonuses = {};
  for (const b of buffs) {
    for (const [k, v] of Object.entries(b.attributes ?? {}) as [keyof Attributes, number][]) attributes[k] = (attributes[k] ?? 0) + v;
    for (const [k, v] of Object.entries(b.stats ?? {}) as [keyof StatBonuses, number][]) stats[k] = (stats[k] ?? 0) + v;
  }
  return { attributes, stats };
}

/** What a buff does, in short: "+2 VIT, +30 HP". */
export function buffSummary(b: SceneBuff): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(b.attributes ?? {})) parts.push(`+${v} ${k.toUpperCase()}`);
  const s = b.stats ?? {};
  if (s.hp) parts.push(`+${s.hp} HP`);
  if (s.damage) parts.push(`+${s.damage} damage`);
  if (s.armor) parts.push(`+${s.armor} armor`);
  if (s.critChance) parts.push(`+${Math.round(s.critChance * 100)}% crit`);
  if (s.dodge) parts.push(`+${Math.round(s.dodge * 100)}% dodge`);
  if (s.block) parts.push(`+${Math.round(s.block * 100)}% block`);
  if (s.attackSpeed) parts.push(`+${Math.round(s.attackSpeed * 100)}% attack speed`);
  return parts.join(', ');
}

// ─── The loot collection ───────────────────────────────────────────────────

/** Where an item drops, and the chance per clear (before the class filter). */
export interface LootSource {
  label: string;
  chance: number;
  /** The boss's daily chest. */
  chest?: boolean;
}

/** Every place in the dungeon an item can drop, best chance first. */
export function lootSources(d: DungeonDef, itemId: string): LootSource[] {
  if (!d.loot) return [];
  const odds = (rolls: readonly LootRoll[]) =>
    rolls.reduce((sum, r) => {
      const total = r.pool.reduce((n, x) => n + x.weight, 0);
      const w = r.pool.find((x) => x.item === itemId)?.weight ?? 0;
      return sum + (total ? (r.chance * w) / total : 0);
    }, 0);
  const miniboss = (d.rooms ?? []).flat().find((r) => r.kind === 'miniboss')?.name ?? 'The mini-boss';
  const labels: Record<RoomKind, string> = {
    normal: 'Ordinary rooms',
    random: 'Room 4',
    elite: 'Elite rooms',
    miniboss,
    event: 'The event room',
    boss: d.bossName,
  };
  const out: LootSource[] = [];
  const boss = (d.rooms ?? []).flat().find((r) => r.kind === 'boss');
  if (d.loot.sources?.[itemId]) {
    // A tagged item: the rooms it really drops in, by name.
    for (const room of (d.rooms ?? []).flat()) {
      const chance = odds(roomRolls(d, room, d.loot.rooms[room.kind] ?? []));
      if (chance > 0) out.push({ label: room.kind === 'boss' ? d.bossName : room.name, chance });
    }
  } else {
    for (const kind of Object.keys(labels) as RoomKind[]) {
      const chance = odds(d.loot.rooms[kind] ?? []);
      if (chance > 0) out.push({ label: labels[kind], chance });
    }
  }
  if (d.loot.legendary === itemId) out.push({ label: d.bossName, chance: LEGENDARY_PITY.base });
  const chest = odds(boss ? roomRolls(d, boss, d.loot.chest) : d.loot.chest);
  if (chest > 0) out.push({ label: 'Daily boss chest', chance: chest, chest: true });
  return out.sort((a, b) => b.chance - a.chance);
}

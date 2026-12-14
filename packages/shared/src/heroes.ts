/** Character creation choices and the API shapes for guest accounts and heroes. */

export const HERO_RACES = ['human', 'dwarf', 'elf', 'goblin'] as const;
export const HERO_GENDERS = ['male', 'female'] as const;
export const HERO_BODIES = ['slim', 'broad'] as const;
export const HERO_CLASS_KEYS = ['warrior', 'rogue', 'ranger', 'wizard'] as const;
export type HeroRace = (typeof HERO_RACES)[number];
export type HeroGender = (typeof HERO_GENDERS)[number];
export type HeroBody = (typeof HERO_BODIES)[number];
export type HeroClassKey = (typeof HERO_CLASS_KEYS)[number];

/** Every hero starts with this title; more are unlocked by playing. */
export const STARTER_TITLE = 'the Slightly Heroic';
/** Free hero slots per account (the account's own `characterSlots` wins). More are purchasable later. */
export const CHARACTER_SLOTS = 4;
/** Deleted heroes can be restored for this long; their name and slot stay reserved meanwhile. */
export const HERO_RECOVERY_DAYS = 7;

/**
 * Everything picked at the Guild. The four core choices are checked by the server; the cosmetic
 * keys (hair, brow, ...) are kept as the client sent them, so new art doesn't need a migration.
 */
export interface HeroLookDto {
  race: HeroRace;
  gender: HeroGender;
  body: HeroBody;
  cls: HeroClassKey;
  skinTone: number;
  goblinFace: number;
  showHelmet: boolean;
  hair?: string;
  hairColour?: string;
  brow?: string;
  beard?: string | null;
  accessory?: string | null;
}

export interface HeroDto {
  id: string;
  name: string;
  title: string;
  level: number;
  gold: number;
  /** Optional while older servers and heroes without a level target are supported. */
  xp?: number;
  xpForNextLevel?: number;
  gems?: number;
  look: HeroLookDto;
  /** Worn equipment: item definition id (game-data ITEMS) per slot. Optional for older servers. */
  equipped?: EquippedDto;
  /** Abilities taken into fights (up to 3, game-data ids, in button order). Optional for older servers. */
  abilities?: string[];
  /** The equipped passive (game-data id), or null below Lv 15. Optional for older servers. */
  passive?: string | null;
  createdAt: string;
  lastPlayedAt: string | null;
}

/** A deleted hero that can still be restored until `purgeAt`. */
export interface DepartedHeroDto extends HeroDto {
  deletedAt: string;
  purgeAt: string;
}

/** GET /me: the signed-in account. */
export interface AccountDto {
  id: string;
  isGuest: boolean;
  displayName: string;
  email: string | null;
  characterSlots: number;
  unreadMailCount?: number;
  /** The hero "Continue" resumes, if it still exists. */
  lastCharacterId: string | null;
}

export interface GuestAuthResponse {
  /** Keep this secret on the device; send it as `Authorization: Bearer <token>`. */
  token: string;
  accountId: string;
}

export interface CreateHeroRequest {
  name: string;
  look: HeroLookDto;
}

export interface NameCheckResponse {
  available: boolean;
  /** The cleaned-up name that was checked. */
  name: string;
  code?: 'too_short' | 'too_long' | 'bad_characters' | 'not_allowed' | 'taken';
  message?: string;
  /** A free name to offer when this one is taken. */
  suggestion?: string;
}

/** Error body for a failed create. */
export interface HeroErrorBody {
  statusCode: number;
  code:
    | 'too_short'
    | 'too_long'
    | 'bad_characters'
    | 'not_allowed'
    | 'taken'
    | 'bad_look'
    | 'no_slots'
    | 'not_found'
    | 'wrong_name'
    | 'expired'
    // Equipment and battles
    | 'not_owned'
    | 'equipped'
    | 'wrong_slot'
    | 'level'
    | 'class'
    | 'unknown_item'
    | 'bad_encounter'
    | 'locked'
    | 'bad_actions'
    | 'bad_loadout'
    | 'bad_passive'
    // Tavern
    | 'bad_offer'
    | 'busy'
    | 'no_adventure'
    | 'still_travelling'
    | 'too_tired'
    | 'meal_eaten'
    | 'not_enough_gold'
    | 'talk_first'
    | 'bad_choice'
    | 'bad_dungeon'
    | 'run_active'
    | 'no_keys'
    | 'event_room'
    | 'not_event'
    | 'no_run'
    | 'stale_battle'
    | 'bad_run';
  message: string;
  suggestion?: string;
}

// ─── Equipment and inventory ────────────────────────────────────────────────

/** Mirrors EQUIP_SLOTS in @slightly-heroic/game-data (shared stays dependency-free). */
export type EquipSlotKey = 'head' | 'chest' | 'hands' | 'feet' | 'mainHand' | 'offHand' | 'ring' | 'amulet';
export type EquippedDto = Partial<Record<EquipSlotKey, string>>;

/** One owned item. `itemId` is the catalog definition; `id` is this copy. */
export interface OwnedItemDto {
  id: string;
  itemId: string;
  equippedSlot: EquipSlotKey | null;
  isNew: boolean;
  acquiredAt: string;
}

/** GET /characters/:id/inventory, and the answer to every equip, unequip, sell and seen call. */
export interface InventoryDto {
  hero: HeroDto;
  items: OwnedItemDto[];
}

// ─── Battles ────────────────────────────────────────────────────────────────

/** POST /characters/:id/battles { encounter } */
export interface BattleStartDto<HeroSpec = Record<string, unknown>> {
  battleId: string;
  encounter: string;
  seed: number;
  /** The hero's combatant spec (game-data heroStats().spec), fixed for this fight. */
  hero: HeroSpec;
}

export type PlayerActionDto =
  | { at: number; type: 'USE_ABILITY'; abilityId: string }
  | { at: number; type: 'SET_TARGET'; targetId: string }
  | { at: number; type: 'SET_AUTO'; enabled: boolean };

/** POST /characters/:id/battles/:battleId/finish */
export interface BattleFinishRequest {
  actions: PlayerActionDto[];
  /** Whether auto-abilities were on at the start. */
  autoAbilities: boolean;
}

export interface BattleRewardsDto {
  xp: number;
  gold: number;
  items: OwnedItemDto[];
}

export interface BattleResultDto {
  battleId: string;
  encounter: string;
  /** As replayed by the server. */
  outcome: 'victory' | 'defeat' | 'timeout';
  /** Null unless the server confirmed a victory. */
  rewards: BattleRewardsDto | null;
  levelBefore: number;
  levelAfter: number;
  hero: HeroDto;
}

// ─── Tavern ─────────────────────────────────────────────────────────────────

export type AdventureTierDto = 'short' | 'medium' | 'long';
export type SpecializationDto = 'standard' | 'experience' | 'treasure' | 'equipment' | 'dangerous';
/** Mirrors game-data AdventureKind: a fight on arrival, or a scene first (talk, or explore). */
export type AdventureKindDto = 'combat' | 'negotiation' | 'exploration';

/** One choice made in a scene. Its words come from game-data SCENES[templateId]. */
export interface SceneLogEntryDto {
  moment: string;
  choice: string;
  /** null: a choice without a check. */
  success: boolean | null;
}

/** A choice on offer at the current moment, with the hero's odds and price. */
export interface SceneChoiceDto {
  id: string;
  /** 0..1 for a check, null without one. */
  chance: number | null;
  /** Gold it costs (0: free). */
  price: number;
  /** The hero has the gold. */
  affordable: boolean;
}

/** Where a negotiation stands. */
export interface AdventureSceneDto {
  /** The moment the hero is at; null once it has come to a fight. */
  moment: string | null;
  choices: SceneChoiceDto[];
  log: SceneLogEntryDto[];
  /** Found along the way so far, paid if it ends well. */
  found: { gold: number; gearChance: number };
}

export interface AdventureRewardsPreviewDto {
  xp: number;
  gold: number;
  /** 0..1 chance of one piece of equipment. */
  gearChance: number;
}

/** One of the three people asking for help. Text comes from game-data TEMPLATE_BY_ID[templateId]. */
export interface AdventureOfferDto {
  id: string;
  templateId: string;
  tier: AdventureTierDto;
  specialization: SpecializationDto;
  kind: AdventureKindDto;
  /** Fatigue it adds. */
  fatigue: number;
  /** How long the walk takes (shorter for new heroes). */
  travelSeconds: number;
  /** At the hero's current level; frozen when accepted. */
  rewards: AdventureRewardsPreviewDto;
}

/** The adventure under way. */
export interface ActiveAdventureDto {
  id: string;
  templateId: string;
  tier: AdventureTierDto;
  specialization: SpecializationDto;
  /** Hero level when accepted: sets enemy levels and rewards (game-data adventureEncounter). */
  level: number;
  departedAt: string;
  arrivesAt: string;
  /** The walk is over: fight or retreat. */
  arrived: boolean;
  defeats: number;
  retriesLeft: number;
  rewards: AdventureRewardsPreviewDto;
  kind: AdventureKindDto;
  /** Added to the enemy level by how a scene went (game-data adventureEncounter). */
  foeLevels: number;
  /** A negotiation's scene (null for a plain fight). */
  scene: AdventureSceneDto | null;
}

/** GET /characters/:id/tavern, and the answer to accept, reroll and retreat. */
export interface TavernDto {
  unlocked: boolean;
  unlockLevel: number;
  /**
   * The hero's fatigue (0..max) as of `at`. It recovers on its own: game-data fatigueNow(value, at,
   * serverNow) gives the live value, so the client can tick it down without asking again.
   */
  fatigue: {
    value: number;
    at: string;
    max: number;
    /** Gunther's stew is still on offer today. */
    mealAvailable: boolean;
    /** When the stew comes back (the next game day). */
    resetsAt: string;
  };
  reroll: { free: boolean; cost: number };
  /** Adventures finished so far (new heroes are greeted differently). */
  adventuresCompleted: number;
  /** Empty while locked. */
  offers: AdventureOfferDto[];
  active: ActiveAdventureDto | null;
  hero: HeroDto;
  /** For countdowns on a phone with a wrong clock. */
  serverTime: string;
}

/** POST /characters/:id/tavern/fight */
export interface TavernFightStartDto<HeroSpec = Record<string, unknown>> extends BattleStartDto<HeroSpec> {
  adventure: ActiveAdventureDto;
}

/** POST /characters/:id/tavern/fight/:battleId/finish */
export interface TavernFightResultDto {
  /** null when a scene settled it without a fight. */
  battleId: string | null;
  outcome: 'victory' | 'defeat' | 'timeout';
  /** won: full rewards. retry: lost, may fight again. retreated: lost the last try, partial rewards. */
  status: 'won' | 'retry' | 'retreated';
  rewards: BattleRewardsDto | null;
  levelBefore: number;
  levelAfter: number;
  tavern: TavernDto;
  /** Settled by talking: the scene's last choice (its words are the ending). */
  ending?: SceneLogEntryDto;
}

/** POST /characters/:id/tavern/scene { choice } */
export interface TavernSceneDto {
  /** The choice just made, and whether it worked. */
  entry: SceneLogEntryDto;
  /** next: another moment. fight: it comes to blows. peace: settled, `result` has the rewards. */
  end: 'next' | 'fight' | 'peace';
  result: TavernFightResultDto | null;
  tavern: TavernDto;
}

/** POST /characters/:id/tavern/retreat */
export interface TavernRetreatDto {
  rewards: BattleRewardsDto;
  levelBefore: number;
  levelAfter: number;
  tavern: TavernDto;
}

// ─── Dungeons ───────────────────────────────────────────────────────────────

/** Mirrors game-data RoomKind. */
export type DungeonRoomKindDto = 'normal' | 'elite' | 'random' | 'miniboss' | 'event' | 'boss';

export interface DungeonCardDto {
  key: string;
  name: string;
  emoji: string;
  levels: [number, number];
  blurb: string;
  enemyFamily: string;
  bossName: string;
  /** Hero level needed to enter. */
  unlockLevel: number;
  /** False for dungeons on the roadmap that have no rooms yet. */
  playable: boolean;
  locked: boolean;
  /** Runs that reached the end. */
  clears: number;
  /** The boss's daily chest hasn't been opened today. */
  chestReady: boolean;
  /** The loot collection: items found here at least once, of all it can drop, and how often each was found. */
  loot: { found: string[]; total: number; counts: Record<string, number> };
  /** The boss's legendary and its chance on this hero's next boss kill (bad-luck protection), if it has one. */
  legendary: { item: string; chance: number } | null;
}

export interface DungeonRoomDto {
  id: string;
  kind: DungeonRoomKindDto;
  name: string;
  description: string;
  level: number;
  /** Enemy display names (for an event: who you fight if it comes to that; may be empty). */
  enemies: string[];
}

export interface DungeonRunDto {
  id: string;
  dungeon: string;
  /** active → cleared | failed | abandoned */
  status: 'active' | 'cleared' | 'failed' | 'abandoned';
  /** The hero's level at entry (room levels are fixed; each room has its own). */
  level: number;
  intro: boolean;
  rooms: DungeonRoomDto[];
  /** Index of the room to play next (rooms.length once cleared). */
  room: number;
  defeats: number;
  /** Added to the current room's level: an event that came to blows (game-data dungeonEncounter). */
  foeLevels: number;
  retriesLeft: number;
  /** The current room's event, when it is an event room. */
  event: DungeonEventDto | null;
  /** Blessings from events, for the rest of the run (already in the hero's fights). */
  buffs: { label: string; summary: string }[];
  /** Run flags from events, which change later fights (game-data `runFlags`; pass the ids to dungeonEncounter). */
  flags: { id: string; label: string }[];
}

/** Where an event room stands (scene ids come from game-data: the room's `event.script`). */
export interface DungeonEventDto {
  /** The moment the hero is at; null once it has come to a fight. */
  moment: string | null;
  choices: SceneChoiceDto[];
  log: SceneLogEntryDto[];
  /** Found so far: gold (as coins) and added gear chance, paid when the room is done. */
  found: { gold: number; gearChance: number };
  /** The room's gold at full pay, which finds and prices are shares of. */
  gold: number;
}

/** POST /characters/:id/dungeons/choose */
export interface DungeonChoiceDto {
  entry: SceneLogEntryDto;
  /** next: another moment. fight: it came to blows (start the fight). peace: settled, see result. */
  end: 'next' | 'fight' | 'peace';
  result: DungeonRoomResultDto | null;
  dungeons: DungeonsDto;
}

/** GET /characters/:id/dungeons */
export interface DungeonsDto {
  /**
   * Keys as of `at`; one comes back every `regenMinutes` while below `max`. `nextAt` is when the
   * next one arrives (null when full).
   */
  keys: { value: number; at: string; max: number; regenMinutes: number; nextAt: string | null };
  /** The next run is the hero's first: free and short. */
  introFree: boolean;
  dungeons: DungeonCardDto[];
  run: DungeonRunDto | null;
  hero: HeroDto;
  serverTime: string;
}

/** POST /characters/:id/dungeons/fight */
export interface DungeonFightStartDto<HeroSpec = Record<string, unknown>> extends BattleStartDto<HeroSpec> {
  run: DungeonRunDto;
}

/** POST /characters/:id/dungeons/fight/:battleId/finish and POST /characters/:id/dungeons/open */
export interface DungeonRoomResultDto {
  /** null for an event settled without a fight. */
  battleId: string | null;
  outcome: 'victory' | 'defeat' | 'timeout';
  /** next: on to the next room. cleared: that was the boss. retry: lost, may fight again. failed: the run is over. */
  status: 'next' | 'cleared' | 'retry' | 'failed';
  rewards: BattleRewardsDto | null;
  /** The boss's daily chest opened (its items are in rewards). */
  chest: boolean;
  /** Items found here for the first time. */
  discovered: string[];
  /** An event's last choice, when it ended the room. */
  ending?: SceneLogEntryDto | null;
  /** A blessing an event gave, by label. */
  buff?: string | null;
  levelBefore: number;
  levelAfter: number;
  dungeons: DungeonsDto;
}

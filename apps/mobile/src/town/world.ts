import type { TownArtName } from './art';
import { MANIFEST } from './scene';

/**
 * Blunderhelm's buildings, described as data. World units are pixels of the 3072 × 2048 layered
 * town art (docs/town-art/README.md). Each building's tap area and label follow its sprite.
 */
export const WORLD = { w: MANIFEST.world[0], h: MANIFEST.world[1] };

export type District = 'square' | 'west' | 'east' | 'south';

export type BuildingId =
  | 'gate'
  | 'tavern'
  | 'smithy'
  | 'market'
  | 'guild'
  | 'fountain'
  | 'alchemist'
  | 'barber'
  | 'workshop'
  | 'stables'
  | 'guildhall'
  | 'castle'
  | 'arena'
  | 'festival'
  | 'housing';

export interface Building {
  id: BuildingId;
  name: string;
  district: District;
  /** What it's for, shown on its screen. */
  purpose: string;
  /** Planned features, listed on its screen. */
  features: string[];
  /** A townsperson's line on its screen. */
  quip: string;
  /** Tap area: x, y, w, h in world units. */
  hit: { x: number; y: number; w: number; h: number };
  /** Label anchor (bottom centre of the plate) in world units. */
  label: { x: number; y: number };
  /** Open now, or "coming soon" (still tappable, shows its plans). */
  open: boolean;
}

export const BUILDINGS: Building[] = [
  {
    id: 'gate',
    name: 'Town Gate',
    district: 'square',
    purpose: 'The way out: the world map, exploration and dungeons.',
    features: ['World map', 'Dungeons', 'Gathering trips'],
    quip: '"Papers? No? Fine. Mind the goblins." (the guard)',
    hit: { x: 1340, y: 190, w: 400, h: 340 },
    label: { x: 1540, y: 470 },
    open: true,
  },
  {
    id: 'tavern',
    name: 'The Tipsy Hen',
    district: 'square',
    purpose: 'Quests, contracts and mini-games. Also where heroes nap between adventures.',
    features: ['Quest board', 'Contracts', 'Dice and other mini-games', 'Switch hero'],
    quip: '"We serve heroes. Slightly heroic ones at a discount." (the barkeep, briefly awake)',
    hit: { x: 980, y: 430, w: 510, h: 450 },
    label: { x: 1220, y: 600 },
    open: true,
  },
  {
    id: 'smithy',
    name: 'Smithy',
    district: 'square',
    purpose: 'Equipment crafting and upgrades.',
    features: ['Upgrade gear', 'Craft equipment', 'Repair (and un-rust) weapons'],
    quip: '"That sword isn\'t rusty. It\'s seasoned." (the smith)',
    hit: { x: 1530, y: 520, w: 460, h: 380 },
    label: { x: 1720, y: 640 },
    open: true,
  },
  {
    id: 'market',
    name: 'Market',
    district: 'square',
    purpose: 'NPC merchants and player trading.',
    features: ['Buy and sell', 'Player trading', 'Daily deals'],
    quip: '"Fresh cabbages! Slightly used swords! Cabbages!" (the merchant)',
    hit: { x: 1040, y: 1070, w: 380, h: 340 },
    label: { x: 1230, y: 1140 },
    open: true,
  },
  {
    id: 'guild',
    name: "Adventurers' Guild",
    district: 'square',
    purpose: 'Achievements, collections and special assignments.',
    features: ['Achievements', 'Collection book', 'Special assignments'],
    quip: '"Please take a number. The number is 4,000." (the guild clerk)',
    hit: { x: 1560, y: 1030, w: 440, h: 380 },
    label: { x: 1780, y: 1130 },
    open: true,
  },
  {
    id: 'fountain',
    name: 'Chicken Fountain',
    district: 'square',
    purpose: 'The heart of Blunderhelm and the place heroes meet.',
    features: ['Meeting point', 'Seasonal decorations'],
    quip: 'The golden chicken judges you silently.',
    hit: { x: 1410, y: 850, w: 210, h: 190 },
    label: { x: 1515, y: 1060 },
    open: true,
  },
  {
    id: 'alchemist',
    name: 'Alchemist',
    district: 'west',
    purpose: 'Potions, elixirs and things that fizz.',
    features: ['Brew potions', 'Alchemy profession'],
    quip: '"Most of my potions are only slightly explosive."',
    hit: { x: 320, y: 360, w: 360, h: 420 },
    label: { x: 500, y: 470 },
    open: false,
  },
  {
    id: 'barber',
    name: 'Barber',
    district: 'west',
    purpose: 'Change your hero\'s look after creation.',
    features: ['Hair and beards', 'Face and colours'],
    quip: '"Just a trim? Or something heroic?"',
    hit: { x: 440, y: 790, w: 340, h: 280 },
    label: { x: 610, y: 830 },
    open: false,
  },
  {
    id: 'workshop',
    name: 'Workshop',
    district: 'west',
    purpose: 'Gathering and crafting professions.',
    features: ['Woodworking', 'Tailoring', 'Gathering materials'],
    quip: 'The water wheel creaks. Nobody knows what it powers.',
    hit: { x: 60, y: 1020, w: 520, h: 390 },
    label: { x: 330, y: 1080 },
    open: false,
  },
  {
    id: 'stables',
    name: 'Stables',
    district: 'west',
    purpose: 'Mounts and travel.',
    features: ['Mounts', 'Faster travel'],
    quip: '"That one bites. That one also bites."',
    hit: { x: 500, y: 1380, w: 460, h: 400 },
    label: { x: 760, y: 1460 },
    open: false,
  },
  {
    id: 'guildhall',
    name: 'Guild Hall',
    district: 'east',
    purpose: 'Player guilds.',
    features: ['Create or join a guild', 'Guild projects'],
    quip: 'Rule one of the guild: no chickens in the hall.',
    hit: { x: 2110, y: 500, w: 550, h: 440 },
    label: { x: 2390, y: 580 },
    open: false,
  },
  {
    id: 'castle',
    name: 'Royal Castle',
    district: 'east',
    purpose: 'Kingdom events and rankings.',
    features: ['Kingdom events', 'Rankings', 'Royal decrees'],
    quip: 'The king is busy. He is always busy.',
    hit: { x: 2270, y: 40, w: 770, h: 520 },
    label: { x: 2640, y: 320 },
    open: false,
  },
  {
    id: 'arena',
    name: 'Arena',
    district: 'east',
    purpose: 'Duels and PvP rankings.',
    features: ['Duels', 'PvP ladder', 'Tournaments'],
    quip: '"Last week\'s champion was a chicken."',
    hit: { x: 2220, y: 880, w: 800, h: 520 },
    label: { x: 2620, y: 1000 },
    open: false,
  },
  {
    id: 'festival',
    name: 'Festival Grounds',
    district: 'south',
    purpose: 'Seasonal festivals, travelling merchants and community events.',
    features: ['Seasonal events', 'Travelling merchants', 'Community projects'],
    quip: 'The bunting is up. The festival is not.',
    hit: { x: 1480, y: 1400, w: 780, h: 400 },
    label: { x: 1880, y: 1560 },
    open: false,
  },
  {
    id: 'housing',
    name: 'Hero Housing',
    district: 'south',
    purpose: 'A place of your own.',
    features: ['Player housing', 'Decorations'],
    quip: 'For sale: cosy cottage, only slightly haunted.',
    hit: { x: 2300, y: 1560, w: 330, h: 320 },
    label: { x: 2460, y: 1640 },
    open: false,
  },
];

/** Which of Codex's sprites each building is. */
export const BUILDING_ART: Record<BuildingId, TownArtName> = {
  gate: 'bld_gate',
  tavern: 'bld_tavern',
  smithy: 'bld_smithy',
  market: 'bld_market',
  guild: 'bld_guild',
  fountain: 'bld_fountain',
  alchemist: 'bld_alchemist',
  barber: 'bld_barber',
  workshop: 'bld_workshop',
  stables: 'bld_stables',
  guildhall: 'bld_guildhall',
  castle: 'bld_castle',
  arena: 'bld_arena',
  festival: 'fest_ground',
  housing: 'bld_house_b',
};

/** Name plates sit just in front of the doorstep (world px below the foot line), clear of the facade. */
const LABEL_BELOW_FOOT = 30;

// Tap areas and labels follow the sprites, so moving a building in the manifest moves both.
for (const b of BUILDINGS) {
  const m = MANIFEST.buildings[BUILDING_ART[b.id]];
  if (!m) continue;
  b.hit = { x: m.x + m.width * 0.06, y: m.y + m.height * 0.05, w: m.width * 0.88, h: m.height * 0.9 };
  b.label = { x: m.x + m.width / 2, y: m.worldFootY + LABEL_BELOW_FOOT };
}

export const buildingById = (id: string) => BUILDINGS.find((b) => b.id === id);

/** Where the camera opens: the central square, fountain in the middle. */
export const HOME = { x: 1505, y: 830 };

/** The player's hero strolls between these spots west of the fountain. */
export const HERO_SPOTS = [
  { x: 1330, y: 995 },
  { x: 1285, y: 1050 },
  { x: 1370, y: 1065 },
];

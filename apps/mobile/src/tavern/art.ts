import type { ImageSourcePropType } from 'react-native';
import type { EnemyKey, FatigueStageKey, GuntherMood, Specialization } from '@slightly-heroic/game-data';
import { ui } from '../combat/art/ui';

/** Art for The Tipsy Hen (docs/tavern-art-prompt.md, delivered in docs/tavern-art-delivery.md). */
const G = {
  idle: require('../../assets/art/tavern/gunther_idle.png'),
  polishA: require('../../assets/art/tavern/gunther_polish_a.png'),
  polishB: require('../../assets/art/tavern/gunther_polish_b.png'),
  laugh: require('../../assets/art/tavern/gunther_laugh.png'),
  unimpressed: require('../../assets/art/tavern/gunther_unimpressed.png'),
  surprised: require('../../assets/art/tavern/gunther_surprised.png'),
  point: require('../../assets/art/tavern/gunther_point.png'),
};

export const TAVERN_ART = {
  /** 1290 × 2796 design pixels. */
  bg: require('../../assets/art/tavern/tavern_bg.jpg') as ImageSourcePropType,
  /** The bar's front, drawn over Gunther's lower half. */
  counter: require('../../assets/art/tavern/tavern_counter_front.webp') as ImageSourcePropType,
  /** 640 × 560, hung from its top centre. */
  sign: require('../../assets/art/tavern/tavern_sign.png') as ImageSourcePropType,
  fire: [
    require('../../assets/art/tavern/tavern_fire_a.png'),
    require('../../assets/art/tavern/tavern_fire_b.png'),
    require('../../assets/art/tavern/tavern_fire_c.png'),
  ] as ImageSourcePropType[],
  cat: [require('../../assets/art/tavern/tavern_cat.png'), require('../../assets/art/tavern/tavern_cat_b.png')] as ImageSourcePropType[],
  /** Frames per mood; a single frame just holds. Idle drifts into polishing a mug now and then. */
  gunther: {
    idle: [G.idle, G.polishA, G.idle, G.polishB],
    polish: [G.polishA, G.polishB],
    laugh: [G.laugh],
    unimpressed: [G.unimpressed],
    surprised: [G.surprised],
    point: [G.point],
  } as Record<GuntherMood, ImageSourcePropType[]>,
  portrait: require('../../assets/art/tavern/gunther_portrait.png') as ImageSourcePropType,
};

export const TAVERN_UI = {
  hourglass: require('../../assets/ui/tavern/hourglass.png') as ImageSourcePropType,
  hourglassEmpty: require('../../assets/ui/tavern/hourglass_empty.png') as ImageSourcePropType,
  clock: require('../../assets/ui/tavern/clock.png') as ImageSourcePropType,
  gearChance: require('../../assets/ui/tavern/gear_chance.png') as ImageSourcePropType,
  /** 128 × 48, two prints: the route between the tavern and the destination. */
  footprints: require('../../assets/ui/tavern/footprints.png') as ImageSourcePropType,
  /** 160 × 180 ring with a point; the hero's head goes inside. */
  pin: require('../../assets/ui/tavern/pin.png') as ImageSourcePropType,
  tavernIcon: require('../../assets/art/locations/tavern_icon.png') as ImageSourcePropType,
};

export interface RoadArt {
  /** 1290 × 1180, still. */
  sky: ImageSourcePropType;
  /** 2580 × 1180 seamless strips, scrolled at 0.15×, 0.4× and 1×. */
  far: ImageSourcePropType;
  mid: ImageSourcePropType;
  near: ImageSourcePropType;
  /** 2580 × 260, along the bottom, at 1×. */
  ground: ImageSourcePropType;
  arrival: ImageSourcePropType;
  icon: ImageSourcePropType;
}

/** Per location key (game-data LOCATIONS). Metro needs literal require paths. */
export const ROAD_ART: Record<string, RoadArt> = {
  sewers: {
    sky: require('../../assets/art/locations/sewers/travel_sky.jpg'),
    far: require('../../assets/art/locations/sewers/travel_far.png'),
    mid: require('../../assets/art/locations/sewers/travel_mid.png'),
    near: require('../../assets/art/locations/sewers/travel_near.png'),
    ground: require('../../assets/art/locations/sewers/travel_ground.png'),
    arrival: require('../../assets/art/locations/sewers/arrival.jpg'),
    icon: require('../../assets/art/locations/sewers/icon.png'),
  },
  market: {
    sky: require('../../assets/art/locations/market/travel_sky.jpg'),
    far: require('../../assets/art/locations/market/travel_far.png'),
    mid: require('../../assets/art/locations/market/travel_mid.png'),
    near: require('../../assets/art/locations/market/travel_near.png'),
    ground: require('../../assets/art/locations/market/travel_ground.png'),
    arrival: require('../../assets/art/locations/market/arrival.jpg'),
    icon: require('../../assets/art/locations/market/icon.png'),
  },
  farms: {
    sky: require('../../assets/art/locations/farms/travel_sky.jpg'),
    far: require('../../assets/art/locations/farms/travel_far.png'),
    mid: require('../../assets/art/locations/farms/travel_mid.png'),
    near: require('../../assets/art/locations/farms/travel_near.png'),
    ground: require('../../assets/art/locations/farms/travel_ground.png'),
    arrival: require('../../assets/art/locations/farms/arrival.jpg'),
    icon: require('../../assets/art/locations/farms/icon.png'),
  },
  woods: {
    sky: require('../../assets/art/locations/woods/travel_sky.jpg'),
    far: require('../../assets/art/locations/woods/travel_far.png'),
    mid: require('../../assets/art/locations/woods/travel_mid.png'),
    near: require('../../assets/art/locations/woods/travel_near.png'),
    ground: require('../../assets/art/locations/woods/travel_ground.png'),
    arrival: require('../../assets/art/locations/woods/arrival.jpg'),
    icon: require('../../assets/art/locations/woods/icon.png'),
  },
  bridge: {
    sky: require('../../assets/art/locations/bridge/travel_sky.jpg'),
    far: require('../../assets/art/locations/bridge/travel_far.png'),
    mid: require('../../assets/art/locations/bridge/travel_mid.png'),
    near: require('../../assets/art/locations/bridge/travel_near.png'),
    ground: require('../../assets/art/locations/bridge/travel_ground.png'),
    arrival: require('../../assets/art/locations/bridge/arrival.jpg'),
    icon: require('../../assets/art/locations/bridge/icon.png'),
  },
  quarry: {
    sky: require('../../assets/art/locations/quarry/travel_sky.jpg'),
    far: require('../../assets/art/locations/quarry/travel_far.png'),
    mid: require('../../assets/art/locations/quarry/travel_mid.png'),
    near: require('../../assets/art/locations/quarry/travel_near.png'),
    ground: require('../../assets/art/locations/quarry/travel_ground.png'),
    arrival: require('../../assets/art/locations/quarry/arrival.jpg'),
    icon: require('../../assets/art/locations/quarry/icon.png'),
  },
};

export type CritterKey = 'duck' | 'goat' | 'snail' | 'pigeon';

/** 320 × 320, two frames, facing left. `speed`: their own pace in design px/s on top of the road's. */
export const CRITTERS: Record<CritterKey, { frames: ImageSourcePropType[]; speed: number; frameMs: number }> = {
  duck: { frames: [require('../../assets/art/critters/duck_a.png'), require('../../assets/art/critters/duck_b.png')], speed: 70, frameMs: 220 },
  goat: { frames: [require('../../assets/art/critters/goat_a.png'), require('../../assets/art/critters/goat_b.png')], speed: 0, frameMs: 900 },
  snail: { frames: [require('../../assets/art/critters/snail_a.png'), require('../../assets/art/critters/snail_b.png')], speed: -30, frameMs: 600 },
  pigeon: { frames: [require('../../assets/art/critters/pigeon_a.png'), require('../../assets/art/critters/pigeon_b.png')], speed: 40, frameMs: 180 },
};

/** Design-pixel placement of the scene's pieces in tavern_bg (x, y, w, h). */
export const TAVERN_LAYOUT = {
  design: { w: 1290, h: 2796 },
  /** Where the hero's feet go (on the rug). */
  heroFoot: { x: 760, y: 1250 },
  /** Waist-up behind the bar; the counter covers the rest. */
  gunther: [12, 465, 446, 446] as const,
  counter: [0, 871, 521, 279] as const,
  fire: [1033, 1045, 320 * 0.62, 288 * 0.62] as const,
  cat: [930, 1120, 540 * 0.4, 540 * 0.4] as const,
};

export const ENEMY_PORTRAIT: Partial<Record<EnemyKey, ImageSourcePropType>> = {
  goblin: ui.goblin,
  goblin_brute: ui.goblin_brute,
  goblin_archer: ui.goblin_archer,
  goblin_intern: ui.goblin_intern,
  king_grubbert: ui.king_grubbert,
  giant_rat: ui.giant_rat,
  sewer_rat: ui.sewer_rat,
};


/** Round-cropped in cards; Gunther gives quests too. */
export const GIVER_PORTRAIT: Partial<Record<string, ImageSourcePropType>> = {
  bertram: require('../../assets/art/givers/bertram_portrait.png'),
  marigold: require('../../assets/art/givers/marigold_portrait.png'),
  pip: require('../../assets/art/givers/pip_portrait.png'),
  clerk: require('../../assets/art/givers/clerk_portrait.png'),
  oswin: require('../../assets/art/givers/oswin_portrait.png'),
  hilda: require('../../assets/art/givers/hilda_portrait.png'),
  zed: require('../../assets/art/givers/zed_portrait.png'),
  gunther: require('../../assets/art/tavern/gunther_portrait.png'),
};

/** 1024², shown on the stage over the dimmed tavern: asking in the details, happy after a win. */
export const GIVER_POSE: Partial<Record<string, { ask: ImageSourcePropType; happy: ImageSourcePropType }>> = {
  bertram: { ask: require('../../assets/art/givers/bertram_ask.png'), happy: require('../../assets/art/givers/bertram_happy.png') },
  marigold: { ask: require('../../assets/art/givers/marigold_ask.png'), happy: require('../../assets/art/givers/marigold_happy.png') },
  pip: { ask: require('../../assets/art/givers/pip_ask.png'), happy: require('../../assets/art/givers/pip_happy.png') },
  clerk: { ask: require('../../assets/art/givers/clerk_ask.png'), happy: require('../../assets/art/givers/clerk_happy.png') },
  oswin: { ask: require('../../assets/art/givers/oswin_ask.png'), happy: require('../../assets/art/givers/oswin_happy.png') },
  hilda: { ask: require('../../assets/art/givers/hilda_ask.png'), happy: require('../../assets/art/givers/hilda_happy.png') },
  zed: { ask: require('../../assets/art/givers/zed_ask.png'), happy: require('../../assets/art/givers/zed_happy.png') },
};

/** Placeholder medallion colours per giver. */
export const GIVER_COLOR: Record<string, string> = {
  bertram: '#d9a441',
  marigold: '#8a5aa8',
  pip: '#4f8fc0',
  gunther: '#b5482f',
  clerk: '#6b8a5a',
  oswin: '#8a6430',
  hilda: '#c0703a',
  zed: '#3f4f8a',
};

/** Ribbon banners (220 × 80, blank for the label); standard offers get none. */
export const RIBBON: Record<Specialization, { art: ImageSourcePropType; fg: string } | null> = {
  standard: null,
  experience: { art: require('../../assets/ui/tavern/ribbon_educational.png'), fg: '#fff4dc' },
  treasure: { art: require('../../assets/ui/tavern/ribbon_lucrative.png'), fg: '#2b1d14' },
  equipment: { art: require('../../assets/ui/tavern/ribbon_equipment.png'), fg: '#fff4dc' },
  dangerous: { art: require('../../assets/ui/tavern/ribbon_dangerous.png'), fg: '#fff4dc' },
};

/** The same adventurer, more tired at each fatigue stage (docs/tavern-art-prompt.md §7). */
export const FATIGUE_ART: Record<FatigueStageKey, ImageSourcePropType> = {
  fresh: require('../../assets/ui/tavern/fatigue/fresh.png'),
  winded: require('../../assets/ui/tavern/fatigue/winded.png'),
  sweaty: require('../../assets/ui/tavern/fatigue/sweaty.png'),
  regretting: require('../../assets/ui/tavern/fatigue/regretting.png'),
  spite: require('../../assets/ui/tavern/fatigue/spite.png'),
  done: require('../../assets/ui/tavern/fatigue/done.png'),
};
/** The sweat drop beside fatigue costs. */
export const FATIGUE_DROP: ImageSourcePropType = require('../../assets/ui/tavern/fatigue/drop.png');

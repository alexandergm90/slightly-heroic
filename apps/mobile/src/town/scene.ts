import type { TownArtName } from './art';

/**
 * The layered town, read from Codex's manifest (assets/art/town/layered/manifest.json): buildings and
 * scenery placements sorted back to front by their foot line, plus how each strip animates.
 */
interface Manifest {
  world: [number, number];
  tileSize: number;
  buildings: Record<string, { width: number; height: number; x: number; y: number; footY: number; worldFootY: number }>;
  sheets: Record<string, { cell: [number, number]; columns: number; order: string[] }>;
  strips: Record<string, { frame: [number, number]; count: number; anchor: [number, number] }>;
  singles: Record<string, [number, number]>;
  placements: Placement[];
}

export interface Placement {
  name: TownArtName;
  /** Sheet cell or first strip frame. */
  i: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Depth: the world y of its feet. */
  z: number;
  flip?: boolean;
}

export const MANIFEST = require('../../assets/art/town/layered/manifest.json') as Manifest;
export const TILE = MANIFEST.tileSize;

export type Motion =
  /** Turns about its centre. */
  | { kind: 'spin'; ms: number }
  /** Crosses the sky now and then. */
  | { kind: 'fly'; ms: number; phase: number }
  /** Shows up once in a while (`every` ms), runs dx over `ms`, then leaves. */
  | { kind: 'cameo'; dx: number; ms: number; every: number; phase: number }
  /** Walks a loop of waypoints (world positions of the feet), stopping at each. See `route()`. */
  | RouteMotion;

export interface RouteMotion {
  kind: 'route';
  /** Feet positions, visited in order, then back to the first. */
  pts: [number, number][];
  /** Walking time of each leg (to the next point) and the stop at each point, in ms. */
  legMs: number[];
  stopMs: number[];
  /** Length of one full loop, and where in it this NPC starts. */
  total: number;
  phase: number;
}

export interface Layer {
  key: string;
  name: TownArtName;
  /** Source rectangle in the image's pixels. */
  src: { x: number; y: number; w: number; h: number };
  /**
   * Ambient wanderers get a rank: 0 is the last to go when real players fill the square
   * (see `ambientLayers`). Everyone else has none and always stays.
   */
  wander?: number;
  /** Strip frames to cycle through (1 = still). */
  frames: number;
  frameMs: number;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  flip: boolean;
  motion?: Motion;
}

/** Frame time per strip. */
const FRAME_MS: Partial<Record<TownArtName, number>> = {
  flower_woman_walk: 280,
  traveller_walk: 300,
  adventurer_walk: 260,
  merchant_walk: 280,
  chicken_walk: 200,
  chicken_peck: 320,
  chicken_flap: 110,
  bird_flap: 150,
  merchant_chase: 130,
  fisherman_boot: 3500,
  forge_fire: 120,
  fountain_stream: 140,
  river_sparkle: 300,
  chimney_smoke: 240,
  basin_ripple: 420,
  flag_blue: 180,
  flag_red: 180,
  guard_idle: 1100,
  guard_run: 140,
  merchant_wave: 520,
  smith_hammer: 210,
  adventurer_snore: 900,
  wizard_fire: 150,
};

/** Who moves, and how. Keys are placement names; the first placement of each name gets it. */
const MOTION: Partial<Record<TownArtName, Motion>> = {
  watermill_wheel: { kind: 'spin', ms: 9000 },
  bird_flap: { kind: 'fly', ms: 52000, phase: 0 },
};

/** Rare humorous moments, added on top of Codex's layout. */
const CAMEOS: Placement[] = [
  // A wizard who set himself on fire, running past the alchemist's.
  { name: 'wizard_fire', i: 0, x: 560, y: 690, w: 104, h: 112, z: 802 },
  // The merchant chasing a goblin with an apple, across the front of the market.
  { name: 'merchant_chase', i: 0, x: 900, y: 1395, w: 190, h: 126, z: 1521 },
  // A fisherman on the bridge who occasionally lands a boot.
  { name: 'fisherman_boot', i: 0, x: 735, y: 1005, w: 130, h: 130, z: 1250 },
];
/** Walking pace of the townsfolk, in world px per second. */
const WALK_SPEED = 40;

/** Builds a route: legs timed from their length, a stop at each point, started `phaseMs` in. */
function route(pts: [number, number][], stopsS: number[], phaseMs: number): RouteMotion {
  const legMs = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length]!;
    return (Math.hypot(nx - x, ny - y) / WALK_SPEED) * 1000;
  });
  const stopMs = stopsS.map((s) => s * 1000);
  const total = legMs.reduce((a, b) => a + b, 0) + stopMs.reduce((a, b) => a + b, 0);
  return { kind: 'route', pts, legMs, stopMs, total, phase: phaseMs % total };
}

/**
 * The square's three wanderers walk between real destinations and linger at each for 5–15 s,
 * so most of the time only one of them is moving. No route comes within ~150 world px of
 * HERO_SPOTS, so the player always has room. `rank` orders who leaves first as real players
 * arrive (highest first).
 */
const WANDERERS: Partial<Record<TownArtName, { motion: RouteMotion; rank: number }>> = {
  // Tavern porch, the lane by the market, the market's corner, then back up.
  flower_woman_walk: { rank: 0, motion: route([[1190, 880], [1050, 1170], [1130, 1315], [1050, 1170]], [12, 5, 14, 6], 0) },
  // In front of the smithy, east of the pecking chicken, the guild's door.
  traveller_walk: { rank: 1, motion: route([[1860, 935], [1815, 1035], [1760, 1355], [1815, 1035]], [8, 6, 15, 7], 21000) },
  // Along the south of the square: past the barrels, the guild's side, the festival path.
  adventurer_walk: { rank: 2, motion: route([[1585, 1480], [1850, 1420], [1700, 1505]], [10, 13, 6], 40000) },
};

/** Rare one-off moments, spaced so they never overlap. The guard and the chicken chasing him share a timing. */
const CAMEO_MOTION: Partial<Record<TownArtName, Motion>> = {
  wizard_fire: { kind: 'cameo', dx: 260, ms: 4200, every: 110000, phase: 0.35 },
  merchant_chase: { kind: 'cameo', dx: 520, ms: 5200, every: 140000, phase: 0.75 },
  guard_run: { kind: 'cameo', dx: 300, ms: 5500, every: 90000, phase: 0.55 },
  chicken_walk: { kind: 'cameo', dx: 300, ms: 5500, every: 90000, phase: 0.55 },
};

function source(name: TownArtName, i: number) {
  const sheet = MANIFEST.sheets[name];
  if (sheet) {
    const [w, h] = sheet.cell;
    return { x: (i % sheet.columns) * w, y: Math.floor(i / sheet.columns) * h, w, h, frames: 1 };
  }
  const strip = MANIFEST.strips[name];
  if (strip) {
    const [w, h] = strip.frame;
    const frames = FRAME_MS[name] === 0 ? 1 : strip.count;
    return { x: (frames > 1 ? 0 : i) * w, y: 0, w, h, frames };
  }
  const single = MANIFEST.singles[name];
  if (single) return { x: 0, y: 0, w: single[0], h: single[1], frames: 1 };
  const b = MANIFEST.buildings[name];
  return { x: 0, y: 0, w: b?.width ?? 1, h: b?.height ?? 1, frames: 1 };
}

/**
 * People and animals are drawn bigger than the buildings strictly allow, so they read at a glance.
 * Characters tied to a spot (the smith at his anvil, the fisherman on the bridge) grow less.
 */
const CHARACTER_SCALE: Partial<Record<TownArtName, number>> = {
  flower_woman_walk: 1.32,
  traveller_walk: 1.32,
  adventurer_walk: 1.32,
  merchant_walk: 1.32,
  merchant_wave: 1.3,
  guard_idle: 1.25,
  guard_run: 1.32,
  chicken_walk: 1.3,
  chicken_peck: 1.3,
  chicken_flap: 1.3,
  wizard_fire: 1.32,
  merchant_chase: 1.3,
  smith_hammer: 1.15,
  adventurer_snore: 1.2,
  fisherman_boot: 1.15,
  horse_chestnut: 1.15,
  horse_white: 1.15,
};

/** Every name that gets a contact shadow under its feet. */
export const CHARACTERS = new Set<string>(Object.keys(CHARACTER_SCALE));
export const TOWN_CHARACTER_SCALE = 1.15;

/** Scale about the feet: bottom centre stays put. */
function grow(p: Placement): Placement {
  const base = CHARACTER_SCALE[p.name];
  if (!base) return p;
  const k = base * TOWN_CHARACTER_SCALE;
  const w = p.w * k;
  const h = p.h * k;
  return { ...p, x: p.x + (p.w - w) / 2, y: p.y + p.h - h, w, h };
}

function build(): Layer[] {
  const used = new Set<string>();
  const layers: Layer[] = [];
  for (const [name, b] of Object.entries(MANIFEST.buildings)) {
    layers.push({
      key: name,
      name: name as TownArtName,
      src: { x: 0, y: 0, w: b.width, h: b.height },
      frames: 1,
      frameMs: 0,
      x: b.x,
      y: b.y,
      w: b.width,
      h: b.height,
      z: b.worldFootY,
      flip: false,
    });
  }
  [...MANIFEST.placements, ...CAMEOS].forEach((raw, n) => {
    const p = grow(raw);
    const s = source(p.name, p.i);
    const wanderer = used.has(p.name) ? undefined : WANDERERS[p.name];
    let motion: Motion | undefined = wanderer?.motion ?? CAMEO_MOTION[p.name] ?? (used.has(p.name) ? undefined : MOTION[p.name]);
    if (motion?.kind === 'fly') motion = { ...motion, phase: n * 0.013 };
    else if (p.name === 'bird_flap') motion = { kind: 'fly', ms: 52000, phase: n * 0.013 };
    used.add(p.name);
    layers.push({
      key: `${p.name}-${n}`,
      name: p.name,
      src: { x: s.x, y: s.y, w: s.w, h: s.h },
      frames: s.frames,
      frameMs: FRAME_MS[p.name] ?? 0,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      z: p.z,
      flip: !!p.flip,
      motion,
      wander: wanderer?.rank,
    });
  });
  return layers.sort((a, b) => a.z - b.z);
}

/** Everything in the world, back to front. */
export const LAYERS = build();

/**
 * Ambient density: the layers to draw when `otherPlayers` real heroes are visible in town.
 * One wanderer steps out for every two players (highest rank first), never fewer than one.
 * Stationary NPCs, animals and cameos always stay.
 */
export function ambientLayers(otherPlayers: number): Layer[] {
  const wanderers = LAYERS.filter((l) => l.wander !== undefined).length;
  const keep = Math.max(1, wanderers - Math.floor(otherPlayers / 2));
  if (keep >= wanderers) return LAYERS;
  return LAYERS.filter((l) => l.wander === undefined || l.wander < keep);
}

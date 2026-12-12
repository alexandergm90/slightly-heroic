import { ClipOp, Skia, TileMode, type SkCanvas, type SkImage, type SkPaint } from '@shopify/react-native-skia';
import type { TownImages } from './art';
import { SHADOW_FILL } from './grade';
import { CHARACTERS, LAYERS, MANIFEST, type Layer } from './scene';

/**
 * The town's static shadows, baked once into a single image: every building, tree, wall and prop
 * casting a soft shadow away from the sun (upper left), and a darker band along each building's
 * foundation. One image per frame instead of hundreds of draws. The terrain itself is drawn live.
 *
 * The shadows are soft, so they bake at a quarter of the world's resolution (blur scaled to match)
 * and are stretched back over the ground. That keeps the bake to a few dozen milliseconds instead
 * of a 1.5 s freeze on the first visit.
 */

/** Bake resolution relative to world units. */
export const SHADOW_RES = 0.25;
/** How far shadows lean right per unit of height, and how flat they lie. */
const LEAN = 0.62;
const FLAT = 0.42;
const OPACITY = 0.38;
/** Blur in world units. */
const BLUR = 13;

/** Things that don't cast a ground shadow: effects, flat ground pieces and anything that moves. */
const NO_SHADOW = new Set<string>([
  'river_sparkle',
  'chimney_smoke',
  'forge_fire',
  'fountain_stream',
  'basin_ripple',
  'bird_flap',
  'fest_ground',
  'plot_ground',
  'watermill_wheel',
]);

let cache: SkImage | null = null;

/** The baked shadows if they're ready this session, else null. */
export const bakedShadows = () => cache;

export function bakeShadows(images: TownImages): SkImage | null {
  if (cache) return cache;
  const [W, H] = MANIFEST.world;
  const surface = Skia.Surface.Make(Math.ceil(W * SHADOW_RES), Math.ceil(H * SHADOW_RES));
  if (!surface) return null;
  const c = surface.getCanvas();
  c.clear(Skia.Color('transparent'));

  // All shadows in one soft layer so overlapping ones don't stack up.
  const layer = Skia.Paint();
  layer.setAlphaf(OPACITY);
  layer.setImageFilter(Skia.ImageFilter.MakeBlur(BLUR * SHADOW_RES, BLUR * SHADOW_RES, TileMode.Decal, null));
  c.saveLayer(layer);
  c.scale(SHADOW_RES, SHADOW_RES);
  const solid = Skia.Paint();
  solid.setColorFilter(Skia.ColorFilter.MakeMatrix(SHADOW_FILL));
  const dark = Skia.Paint();
  dark.setColor(Skia.Color('#303456'));
  for (const l of LAYERS) {
    if (l.motion || CHARACTERS.has(l.name) || NO_SHADOW.has(l.name)) continue;
    const img = images[l.name];
    if (img) castShadow(c, l, img, solid);
    // Foundations: a dark band where the walls meet the ground.
    if (l.name.startsWith('bld_')) c.drawOval(Skia.XYWHRect(l.x + l.w * 0.08, l.z - 34, l.w * 0.84, 62), dark);
  }
  c.restore();

  surface.flush();
  const snap = surface.makeImageSnapshot();
  cache = snap.makeNonTextureImage() ?? snap;
  return cache;
}

/** The sprite, flattened onto the ground from its foot line and leaned away from the sun. */
function castShadow(c: SkCanvas, l: Layer, img: SkImage, paint: SkPaint) {
  const fy = l.z;
  // x' = x − LEAN·(y − fy), y' = fy − FLAT·(y − fy)
  c.save();
  c.concat([1, -LEAN, LEAN * fy, 0, -FLAT, fy * (1 + FLAT), 0, 0, 1]);
  if (l.flip) c.concat([-1, 0, 2 * l.x + l.w, 0, 1, 0, 0, 0, 1]);
  c.clipRect(Skia.XYWHRect(l.x, l.y, l.w, l.h), ClipOp.Intersect, true);
  c.drawImageRect(img, Skia.XYWHRect(l.src.x, l.src.y, l.src.w, l.src.h), Skia.XYWHRect(l.x, l.y, l.w, l.h), paint);
  c.restore();
}

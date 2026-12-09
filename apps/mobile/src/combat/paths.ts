import { Skia, type SkPath } from '@shopify/react-native-skia';

const cache = new Map<string, SkPath>();

/**
 * Parse an SVG path string once and reuse it. Passing raw strings to <Path> makes Skia
 * re-parse them on every frame it replays the scene, which showed up as ~7% of frame time.
 * Lazy (not at module load) because CanvasKit loads asynchronously on web.
 */
export function svgPath(d: string): SkPath {
  let p = cache.get(d);
  if (!p) {
    p = Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
    cache.set(d, p);
  }
  return p;
}

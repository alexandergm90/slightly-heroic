import {
  BlurStyle,
  Circle,
  ClipOp,
  ColorMatrix,
  FilterMode,
  Group,
  Image as SkiaImage,
  MipmapMode,
  Paint,
  Picture,
  RadialGradient,
  Skia,
  vec,
  type SkCanvas,
  type SkImage,
  type SkPicture,
} from '@shopify/react-native-skia';
import { memo, useEffect, useState, type ReactNode } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { TownImages } from './art';
import { bakeShadows, bakedShadows } from './bake';
import { CharacterInk, ContactShadow } from './CharacterInk';
import { GROUND_GRADE, SCENE_GRADE } from './grade';
import { ambientLayers, CHARACTERS, MANIFEST, TILE, type Layer, type RouteMotion } from './scene';

const [WORLD_W, WORLD_H] = MANIFEST.world;
/** The quarter-res shadow bake is stretched smoothly over the ground. */
const SHADOW_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

/** The forge mouth (from the forge_fire placement): its light flickers over the square. */
const FORGE = (() => {
  const f = MANIFEST.placements.find((p) => p.name === 'forge_fire');
  return f ? { x: f.x + f.w / 2, y: f.y + f.h * 0.7 } : { x: 1733, y: 808 };
})();

/**
 * Draws the town in world units: the graded terrain and the baked shadows and foundations, then every
 * building and placement back to front, colour graded, then the forge light.
 * `actors` (the hero, later other players) are slotted in by the world y of their feet.
 */
export const TownScene = memo(function TownScene({
  images,
  clock,
  actors,
  otherPlayers = 0,
}: {
  images: TownImages;
  clock: SharedValue<number>;
  actors: { z: number; node: ReactNode }[];
  /** Real players visible in town: ambient wanderers make room for them (see `ambientLayers`). */
  otherPlayers?: number;
}) {
  // The shadows bake after the first frame, so entering town never waits on them: until they're
  // ready the ground shows without them, then they fade in on the next render.
  const [shadows, setShadows] = useState(bakedShadows);
  useEffect(() => {
    if (shadows) return;
    const t = setTimeout(() => setShadows(bakeShadows(images)), 60);
    return () => clearTimeout(t);
  }, [shadows, images]);
  const out: ReactNode[] = [];
  let a = 0;
  const sorted = [...actors].sort((p, q) => p.z - q.z);
  // Runs of still scenery between moving things are recorded once into a picture, so a frame
  // replays a few dozen draws instead of every tree, wall and building.
  let run: Layer[] = [];
  const flush = () => {
    if (!run.length) return;
    const pic = staticPicture(run, images);
    out.push(<Picture key={`still-${run[0]!.key}-${run.length}`} picture={pic} />);
    run = [];
  };
  for (const l of ambientLayers(otherPlayers)) {
    while (a < sorted.length && sorted[a]!.z <= l.z) {
      flush();
      out.push(<Group key={`actor-${a}`}>{sorted[a++]!.node}</Group>);
    }
    const img = images[l.name];
    if (!img) continue;
    if (isStill(l)) run.push(l);
    else {
      flush();
      out.push(<LayerSprite key={l.key} layer={l} image={img} clock={clock} />);
    }
  }
  flush();
  while (a < sorted.length) out.push(<Group key={`actor-${a}`}>{sorted[a++]!.node}</Group>);
  return (
    <Group>
      {images.terrain.map((t, n) =>
        t ? (
          <SkiaImage key={n} image={t} x={(n % 3) * TILE - 0.5} y={Math.floor(n / 3) * TILE - 0.5} width={TILE + 1} height={TILE + 1}>
            <ColorMatrix matrix={GROUND_GRADE} />
          </SkiaImage>
        ) : null,
      )}
      {shadows && <SkiaImage image={shadows} x={0} y={0} width={WORLD_W} height={WORLD_H} fit="fill" sampling={SHADOW_SAMPLING} />}
      <Group
        layer={
          <Paint>
            <ColorMatrix matrix={SCENE_GRADE} />
          </Paint>
        }
      >
        {out}
      </Group>
      {images.bld_tavern_light && <TavernLight image={images.bld_tavern_light} clock={clock} />}
      <ForgeLight clock={clock} />
      <DustMotes clock={clock} />
      <CloudShadows clock={clock} />
    </Group>
  );
});

/** Scenery that never changes: no motion, a single frame, and no contact shadow or ink. */
function isStill(l: Layer) {
  return !l.motion && (l.frames < 2 || !l.frameMs) && !CHARACTERS.has(l.name);
}

/** Recorded runs of still scenery, per image set (the set is decoded once per session). */
const stillPictures = new WeakMap<TownImages, Map<string, SkPicture>>();

/**
 * Draws a run of still layers exactly as `LayerSprite` would (flip about the centre, clip to the
 * cell, the whole sheet stretched so the cell lands on the layer), recorded into one picture.
 */
function staticPicture(layers: Layer[], images: TownImages): SkPicture {
  let cache = stillPictures.get(images);
  if (!cache) stillPictures.set(images, (cache = new Map()));
  const key = layers.map((l) => l.key).join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const rec = Skia.PictureRecorder();
  // Generous bounds: sprites may hang over the world's edge.
  const c = rec.beginRecording(Skia.XYWHRect(-WORLD_W, -WORLD_H, WORLD_W * 3, WORLD_H * 3));
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  for (const l of layers) {
    const img = images[l.name];
    if (!img) continue;
    const kx = l.w / l.src.w;
    const ky = l.h / l.src.h;
    c.save();
    if (l.flip) c.concat([-1, 0, 2 * (l.x + l.w / 2), 0, 1, 0, 0, 0, 1]);
    c.clipRect(Skia.XYWHRect(l.x, l.y, l.w, l.h), ClipOp.Intersect, true);
    c.drawImageRectOptions(
      img,
      Skia.XYWHRect(0, 0, img.width(), img.height()),
      Skia.XYWHRect(l.x - l.src.x * kx, l.y - l.src.y * ky, img.width() * kx, img.height() * ky),
      FilterMode.Linear,
      MipmapMode.None,
      paint,
    );
    c.restore();
  }
  const pic = rec.finishRecordingAsPicture();
  cache.set(key, pic);
  return pic;
}

const TAVERN = MANIFEST.buildings.bld_tavern;

/** The Tavern's windows and door glow softly, breathing like a hearth inside. */
function TavernLight({ image, clock }: { image: SkImage; clock: SharedValue<number> }) {
  const opacity = useDerivedValue(() => 0.32 + 0.14 * Math.sin(clock.value / 900) + 0.05 * Math.sin(clock.value / 170));
  if (!TAVERN) return null;
  return (
    <Group opacity={opacity} blendMode="screen">
      <SkiaImage image={image} x={TAVERN.x} y={TAVERN.y} width={TAVERN.width} height={TAVERN.height} />
    </Group>
  );
}

/** Big soft cloud shadows drifting slowly across the whole town. */
const CLOUDS = [
  { y: 260, w: 900, h: 420, ms: 150000, phase: 0 },
  { y: 1150, w: 1100, h: 480, ms: 190000, phase: 0.45 },
  { y: 1750, w: 800, h: 360, ms: 170000, phase: 0.75 },
];

function CloudShadows({ clock }: { clock: SharedValue<number> }) {
  return (
    <Group blendMode="multiply">
      {CLOUDS.map((c, i) => (
        <Cloud key={i} c={c} clock={clock} />
      ))}
    </Group>
  );
}

function Cloud({ c, clock }: { c: (typeof CLOUDS)[number]; clock: SharedValue<number> }) {
  const transform = useDerivedValue(() => {
    const p = (clock.value / c.ms + c.phase) % 1;
    return [{ translateX: -c.w + p * (WORLD_W + c.w * 2) }, { translateY: c.y - p * 220 }];
  });
  // Two soft ovals, each pre-blurred once and drawn on its own, so they still multiply over each other.
  const a = blurredOval(0, 0, c.w, c.h, 90, '#3a3f66', CLOUD_RES);
  const b = blurredOval(c.w * 0.35, -c.h * 0.25, c.w * 0.6, c.h * 0.8, 80, '#3a3f66', CLOUD_RES);
  return (
    <Group transform={transform} opacity={0.16}>
      <SoftSprite s={a} />
      <SoftSprite s={b} />
    </Group>
  );
}

/** Dust motes catching the sun over the square: small, warm and softly glowing, never busy. */
const MOTES = Array.from({ length: 34 }, (_, i) => ({
  x: 1000 + ((i * 397) % 1000),
  y: 480 + ((i * 263) % 860),
  ms: 9000 + ((i * 1311) % 7000),
  phase: (i * 0.137) % 1,
  r: 4 + (i % 3) * 1.2,
}));

function DustMotes({ clock }: { clock: SharedValue<number> }) {
  return (
    // Plain alpha, not a screen blend: on the pale cobbles a screened cream dot barely shows.
    <Group>
      {MOTES.map((m, i) => (
        <Mote key={i} m={m} clock={clock} />
      ))}
    </Group>
  );
}

function Mote({ m, clock }: { m: (typeof MOTES)[number]; clock: SharedValue<number> }) {
  const transform = useDerivedValue(() => {
    const p = (clock.value / m.ms + m.phase) % 1;
    return [{ translateX: m.x + Math.sin(p * Math.PI * 2 + m.phase * 9) * 40 + p * 60 }, { translateY: m.y - p * 120 }];
  });
  const opacity = useDerivedValue(() => {
    const p = (clock.value / m.ms + m.phase) % 1;
    // Fade in and out over its drift, with a gentle twinkle on top.
    return Math.min(1, Math.sin(p * Math.PI) * 1.4) * (0.7 + 0.3 * Math.sin(clock.value / 300 + m.phase * 20));
  });
  // A warm glow and a bright core, each a disc blurred once into a little image.
  const glow = blurredOval(-m.r * 2.2, -m.r * 2.2, m.r * 4.4, m.r * 4.4, m.r * 1.1, '#ffb23e', MOTE_RES);
  const core = blurredOval(-m.r, -m.r, m.r * 2, m.r * 2, 0.8, '#fffbea', MOTE_RES, BlurStyle.Solid);
  return (
    <Group transform={transform} opacity={opacity}>
      <SoftSprite s={glow} opacity={0.75} />
      <SoftSprite s={core} />
    </Group>
  );
}

/**
 * Blurred shapes are baked once into small images instead of blurring live every frame. Each
 * shape gets its own image, drawn with the same opacity and blend mode as the shape it replaces.
 */
type Soft = { image: SkImage; x: number; y: number; w: number; h: number };
/** Bake resolution per world unit: clouds are pure blur, motes are tiny and get zoomed in on. */
const CLOUD_RES = 0.25;
const MOTE_RES = 4;
const softCache = new Map<string, Soft | null>();

function blurredOval(x: number, y: number, w: number, h: number, blur: number, color: string, res: number, style = BlurStyle.Normal): Soft | null {
  const key = [x, y, w, h, blur, color, res, style].join(',');
  if (softCache.has(key)) return softCache.get(key)!;
  // A blur reaches about three sigma past the edge.
  const pad = blur * 3 + 1;
  const bx = x - pad;
  const by = y - pad;
  const bw = w + pad * 2;
  const bh = h + pad * 2;
  const surface = Skia.Surface.Make(Math.ceil(bw * res), Math.ceil(bh * res));
  let out: Soft | null = null;
  if (surface) {
    const c: SkCanvas = surface.getCanvas();
    c.clear(Skia.Color('transparent'));
    c.scale(res, res);
    c.translate(-bx, -by);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(color));
    paint.setMaskFilter(Skia.MaskFilter.MakeBlur(style, blur, true));
    c.drawOval(Skia.XYWHRect(x, y, w, h), paint);
    surface.flush();
    const snap = surface.makeImageSnapshot();
    out = { image: snap.makeNonTextureImage() ?? snap, x: bx, y: by, w: bw, h: bh };
  }
  softCache.set(key, out);
  return out;
}

function SoftSprite({ s, opacity }: { s: Soft | null; opacity?: number }) {
  if (!s) return null;
  return <SkiaImage image={s.image} x={s.x} y={s.y} width={s.w} height={s.h} fit="fill" opacity={opacity} />;
}

/** Warm, flickering light spilling out of the forge onto the cobbles. */
function ForgeLight({ clock }: { clock: SharedValue<number> }) {
  const opacity = useDerivedValue(() => {
    const t = clock.value;
    return 0.55 + 0.2 * Math.sin(t / 83) * Math.sin(t / 37 + 1.3) + 0.08 * Math.sin(t / 211);
  });
  return (
    <Group opacity={opacity} blendMode="screen">
      <Circle cx={FORGE.x} cy={FORGE.y} r={260}>
        <RadialGradient c={vec(FORGE.x, FORGE.y)} r={260} colors={['#ff8a2ecc', '#ff6a1a55', '#ff5a0000']} positions={[0, 0.35, 1]} />
      </Circle>
    </Group>
  );
}

function smooth(t: number) {
  'worklet';
  return t * t * (3 - 2 * t);
}

/** Where a route walker's feet are at time t, which way it faces, and whether it's walking. */
function routeAt(m: RouteMotion, t: number) {
  'worklet';
  let r = (t + m.phase) % m.total;
  const n = m.pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = m.pts[i]!;
    const [nx, ny] = m.pts[(i + 1) % n]!;
    const stop = m.stopMs[i]!;
    if (r < stop) {
      // Standing: keep facing the way it walked in.
      const [px] = m.pts[(i + n - 1) % n]!;
      return { x, y, dir: x >= px ? 1 : -1, walking: false };
    }
    r -= stop;
    const leg = m.legMs[i]!;
    if (r < leg) {
      const f = smooth(r / leg) * 0.3 + (r / leg) * 0.7;
      return { x: x + (nx - x) * f, y: y + (ny - y) * f, dir: nx >= x ? 1 : -1, walking: true };
    }
    r -= leg;
  }
  const [x, y] = m.pts[0]!;
  return { x, y, dir: 1, walking: false };
}

/** One sprite: a sheet cell or strip frame, clipped to its rectangle, animated and moved if it has a motion. */
const LayerSprite = memo(function LayerSprite({ layer: l, image, clock }: { layer: Layer; image: SkImage; clock: SharedValue<number> }) {
  const kx = l.w / l.src.w;
  const ky = l.h / l.src.h;
  const fullW = image.width() * kx;
  const fullH = image.height() * ky;
  const clip = Skia.XYWHRect(l.x, l.y, l.w, l.h);
  const cx = l.x + l.w / 2;
  const cy = l.y + l.h / 2;
  const m = l.motion;
  const contact = CHARACTERS.has(l.name);

  // Which frame of the strip is showing.
  const imageX = useDerivedValue(() => {
    if (l.frames < 2 || !l.frameMs) return l.x - l.src.x * kx;
    // A route walker standing still holds its first frame.
    if (m?.kind === 'route' && !routeAt(m, clock.value).walking) return l.x - l.src.x * kx;
    const f = Math.floor(clock.value / l.frameMs) % l.frames;
    return l.x - (l.src.x + f * l.src.w) * kx;
  });

  const transform = useDerivedValue(() => {
    const base = l.flip ? -1 : 1;
    if (!m) return l.flip ? [{ translateX: cx }, { scaleX: -1 }, { translateX: -cx }] : [];
    const t = clock.value;
    if (m.kind === 'spin') return [{ translateX: cx }, { translateY: cy }, { rotate: ((t % m.ms) / m.ms) * Math.PI * 2 }, { translateX: -cx }, { translateY: -cy }];
    if (m.kind === 'fly') {
      const p = ((t / m.ms + m.phase) % 1) * 1.8 - 0.4;
      const x = p * (WORLD_W + 600) - l.x - 300;
      return [{ translateX: x }, { translateY: Math.sin(p * 9) * 40 + p * 160 }];
    }
    if (m.kind === 'cameo') {
      const p = ((t + m.phase * m.every) % m.every) / m.ms;
      const f = Math.min(1, Math.max(0, p));
      return [{ translateX: cx + m.dx * f }, { scaleX: base }, { translateX: -cx }];
    }
    // Route: feet at the route's point, facing the way it walks, breathing gently while it stands.
    const at = routeAt(m, t);
    const foot = l.y + l.h;
    const breathe = at.walking ? 1 : 1 + 0.012 * Math.sin(t / 650 + m.phase);
    return [
      { translateX: at.x },
      { translateY: at.y - foot },
      { scaleX: at.dir * base },
      { translateY: foot },
      { scaleY: breathe },
      { translateY: -foot },
      { translateX: -cx },
    ];
  });

  const opacity = useDerivedValue(() => {
    if (m?.kind !== 'cameo') return 1;
    const p = ((clock.value + m.phase * m.every) % m.every) / m.ms;
    if (p < 0 || p > 1) return 0;
    return Math.min(1, p * 8, (1 - p) * 8);
  });

  const sprite = (
    <Group clip={clip}>
      {/* Codex's trees are painted in muted olive and blue-green now, so they need no extra grade. */}
      <SkiaImage image={image} x={imageX} y={l.y - l.src.y * ky} width={fullW} height={fullH} fit="fill" />
    </Group>
  );
  const feet = l.y + l.h * 0.98;
  return (
    <Group transform={transform} opacity={opacity}>
      {contact && (l.name === 'merchant_chase' ? (
        <>
          <ContactShadow x={cx - l.w * 0.24} y={feet} width={l.w * 0.44} />
          <ContactShadow x={cx + l.w * 0.24} y={feet} width={l.w * 0.37} />
        </>
      ) : <ContactShadow x={cx} y={feet} width={l.w * 0.63} />)}
      {contact ? (
        <Group clip={Skia.XYWHRect(l.x - 6, l.y - 6, l.w + 12, l.h + 12)}>
          <CharacterInk>{sprite}</CharacterInk>
        </Group>
      ) : sprite}
    </Group>
  );
});

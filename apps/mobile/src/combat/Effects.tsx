import { useMemo } from 'react';
import { Circle, Group, Oval, Path, RadialGradient, vec } from '@shopify/react-native-skia';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * Hit effects drawn on top of the puppets: a small fixed pool of slots per
 * effect type, each driven by one 0→1 progress value. Spawning reuses the
 * oldest slot, so there's never any allocation mid-fight.
 */

interface FxSlot {
  p: SharedValue<number>;
  /** x, y in screen px; s = scale; f = facing (1 = effect points right). */
  at: SharedValue<{ x: number; y: number; s: number; f: number }>;
}

function useFxSlot(): FxSlot {
  const p = useSharedValue(1);
  const at = useSharedValue({ x: 0, y: 0, s: 1, f: 1 });
  return useMemo(() => ({ p, at }), [p, at]);
}

export interface FxPool {
  sparks: FxSlot[];
  slashes: FxSlot[];
  bursts: FxSlot[];
  heals: FxSlot[];
  quakes: FxSlot[];
}

export function useFxPool(): FxPool {
  const s0 = useFxSlot();
  const s1 = useFxSlot();
  const s2 = useFxSlot();
  const s3 = useFxSlot();
  const sl0 = useFxSlot();
  const sl1 = useFxSlot();
  const b0 = useFxSlot();
  const b1 = useFxSlot();
  const h0 = useFxSlot();
  const q0 = useFxSlot();
  return useMemo(
    () => ({
      sparks: [s0, s1, s2, s3],
      slashes: [sl0, sl1],
      bursts: [b0, b1],
      heals: [h0],
      quakes: [q0],
    }),
    [s0, s1, s2, s3, sl0, sl1, b0, b1, h0, q0],
  );
}

const cursor = new WeakMap<FxSlot[], number>();
function play(slots: FxSlot[], x: number, y: number, s: number, f: number, ms: number, speed: number) {
  const i = ((cursor.get(slots) ?? -1) + 1) % slots.length;
  cursor.set(slots, i);
  const slot = slots[i]!;
  cancelAnimation(slot.p);
  slot.at.value = { x, y, s, f };
  slot.p.value = 0;
  slot.p.value = withTiming(1, {
    duration: Math.max(60, ms / speed),
    easing: Easing.out(Easing.quad),
  });
}

export const fx = {
  /** Basic attack: a small impact spark. */
  spark: (pool: FxPool, x: number, y: number, s: number, speed: number) => play(pool.sparks, x, y, s, 1, 260, speed),
  /** Heavy Swing: a big curved slash trail across the target. */
  slash: (pool: FxPool, x: number, y: number, s: number, facing: number, speed: number) => play(pool.slashes, x, y, s, facing, 420, speed),
  /** Shield Bash: a ring burst. */
  burst: (pool: FxPool, x: number, y: number, s: number, speed: number) => play(pool.bursts, x, y, s, 1, 480, speed),
  /** Second Wind: green sparkles rising. */
  heal: (pool: FxPool, x: number, y: number, s: number, speed: number) => play(pool.heals, x, y, s, 1, 1100, speed),
  /** Ground slam: a shockwave and dust along the floor. */
  quake: (pool: FxPool, x: number, y: number, s: number, speed: number) => play(pool.quakes, x, y, s, 1, 700, speed),
};

// ─── Shapes ─────────────────────────────────────────────────────────────────

const IMPACT = 'M-19 -5L-6 -6 -9 -18 1 -8 12 -23 9 -5 22 -6 11 2 17 13 4 7 -3 20 -5 8 -19 13 -10 3Z';
const BONK = 'M-37 -17L-17 -12 -21 -34 -7 -18 5 -40 9 -17 29 -29 20 -9 40 -7 21 4 34 21 13 14 10 34 -3 19 -22 31 -17 11 -39 8 -21 0Z';
const SPLINTERS = 'M-39 -14L-51 -25 -40 -21ZM26 -30L33 -44 37 -41ZM33 17L49 22 42 25ZM-24 26L-34 40 -36 34Z';
const SLASH = 'M-29 -50Q51 -20 -6 52Q29 -15 -29 -50Z';
const PLUS = 'M0 -4 L0 4 M-4 0 L4 0';

function Spark({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s * (0.55 + slot.p.value * 0.8) }, { rotate: slot.p.value * 0.6 + x * 0.37 }];
  });
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value * slot.p.value));
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={IMPACT} style="stroke" strokeWidth={1.7} color="#472022" />
      <Path path={IMPACT} color="#ffbd1d" />
      <Path path={IMPACT} transform={[{ scale: 0.62 }]} color="#fffde0" />
      <Path path="M-21 -12L-27 -17 -23 -10ZM21 9L29 11 23 13ZM0 -20L2 -26 4 -22Z" color="#ffed88" />
    </Group>
  );
}

function Slash({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s, f } = slot.at.value;
    const p = slot.p.value;
    return [{ translateX: x }, { translateY: y }, { scaleX: s * f }, { scaleY: s * Math.min(1, p * 5) }, { rotate: p * 1.2 - 0.85 }];
  });
  const opacity = useDerivedValue(() => Math.min(1, (1 - slot.p.value) * 2));
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={SLASH} color="#ffb512" />
      <Path path="M-26 -48Q44 -17 -4 48Q31 -18 -26 -48ZM-8 -43Q27 -25 19 9Q22 -23 -8 -43" color="#fffce1" />
    </Group>
  );
}

function Burst({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const pop = useDerivedValue(() => [{ scale: 0.35 + Math.min(0.7, slot.p.value * 2) }, { rotate: slot.p.value * 0.25 }]);
  const scatter = useDerivedValue(() => [{ scale: 0.45 + slot.p.value * 1.15 }, { rotate: slot.p.value * 0.35 }]);
  const opacity = useDerivedValue(() => 1 - slot.p.value ** 2);
  return (
    <Group transform={transform} opacity={opacity}>
      <Group transform={pop}>
        <Path path={BONK} color="#301421" style="stroke" strokeWidth={3} />
        <Path path={BONK} color="#ff7021" />
        <Path path={BONK} color="#ffe033" transform={[{ scale: 0.79 }]} />
        <Path path={BONK} color="#fffadb" transform={[{ scale: 0.55 }]} />
      </Group>
      <Group transform={scatter}>
        <Path path={SPLINTERS} color="#2c1715" style="stroke" strokeWidth={2} />
        <Path path={SPLINTERS} color="#dc9046" />
      </Group>
    </Group>
  );
}

const HEAL_BITS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
  dx: ((i * 37) % 52) - 26,
  delay: i * 0.07,
  big: i % 3 === 0,
}));

function HealBit({ slot, dx, delay, big }: { slot: FxSlot; dx: number; delay: number; big: boolean }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const q = Math.max(0, Math.min(1, (slot.p.value - delay) / 0.55));
    return [
      { translateX: x + (dx + Math.sin(q * 6 + dx) * 5) * s },
      { translateY: y - (10 + q * 85) * s },
      { scale: s * (big ? 1.5 : 1) * (0.6 + 0.6 * Math.sin(q * Math.PI)) },
    ];
  });
  const opacity = useDerivedValue(() => {
    const q = (slot.p.value - delay) / 0.55;
    return q <= 0 || q >= 1 ? 0 : Math.sin(q * Math.PI);
  });
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={15}>
        <RadialGradient c={vec(0, 0)} r={15} colors={['#70ff80aa', '#30dc7100']} />
      </Circle>
      {big ? (
        <Path path={PLUS} color="#cbff97" style="stroke" strokeWidth={3} />
      ) : (
        <Path path="M-4 4Q-7 -3 6 -6Q6 6 -2 4L3 -2Z" color="#91ff68" />
      )}
    </Group>
  );
}

function Quake({ slot }: { slot: FxSlot }) {
  const ring = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const w = (40 + slot.p.value * 230) * s;
    return { x: x - w / 2, y: y - w * 0.11, width: w, height: w * 0.22 };
  });
  const crack = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s * Math.min(1, slot.p.value * 5) }];
  });
  const rx = useDerivedValue(() => ring.value.x);
  const ry = useDerivedValue(() => ring.value.y);
  const rw = useDerivedValue(() => ring.value.width);
  const rh = useDerivedValue(() => ring.value.height);
  const strokeW = useDerivedValue(() => Math.max(0.5, 7 * (1 - slot.p.value)) * slot.at.value.s);
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value));
  return (
    <Group opacity={opacity}>
      <Path
        transform={crack}
        color="#321c24"
        path="M-89 7L-42 -3 -46 2 0 -4 27 1 32 -2 92 5 35 2 31 6 6 2 17 9 -7 16 6 10 -6 2 -56 7 -49 1Z"
      />
      <Oval x={rx} y={ry} width={rw} height={rh} color="#d9b98a" style="stroke" strokeWidth={strokeW} />
      {[-1, 1].map((dir) => [0, 1, 2].map((i) => <Dust key={`${dir}-${i}`} slot={slot} dir={dir} i={i} />))}
    </Group>
  );
}

function Dust({ slot, dir, i }: { slot: FxSlot; dir: number; i: number }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const p = slot.p.value;
    return [
      { translateX: x + dir * (20 + i * 22 + p * (70 + i * 30)) * s },
      { translateY: y - (Math.sin(p * Math.PI) * (14 + i * 8) + 4) * s },
      { scale: s * (0.8 + p * 1.2) },
    ];
  });
  return (
    <Group transform={transform}>
      <Path path="M-9 3Q-14 -4 -6 -5Q0 -13 5 -5Q13 -4 9 4Z" color="#efc997be" />
      <Path path="M-3 -10L0 -15 4 -12 2 -8Z" color="#563941" />
    </Group>
  );
}

/** All effect slots, drawn above the characters. */
export function EffectsLayer({ pool }: { pool: FxPool }) {
  return (
    <Group>
      {pool.quakes.map((q, i) => (
        <Quake key={`q${i}`} slot={q} />
      ))}
      {pool.slashes.map((q, i) => (
        <Slash key={`sl${i}`} slot={q} />
      ))}
      {pool.bursts.map((q, i) => (
        <Burst key={`b${i}`} slot={q} />
      ))}
      {pool.sparks.map((q, i) => (
        <Spark key={`s${i}`} slot={q} />
      ))}
      {pool.heals.map((q, i) => HEAL_BITS.map((b, j) => <HealBit key={`h${i}-${j}`} slot={q} dx={b.dx} delay={b.delay} big={b.big} />))}
    </Group>
  );
}

/** Camera: zoom around a focus point. Drives both the Skia scene and the HUD overlays. */
export interface Camera {
  zoom: SharedValue<number>;
  fx: SharedValue<number>;
  fy: SharedValue<number>;
}

export function useCamera(): Camera {
  const zoom = useSharedValue(1);
  const fx = useSharedValue(0);
  const fy = useSharedValue(0);
  return useMemo(() => ({ zoom, fx, fy }), [zoom, fx, fy]);
}

export const camera = {
  reset(c: Camera) {
    cancelAnimation(c.zoom);
    c.zoom.value = 1;
  },
  /** Slow push-in on a point (a boss winding up). */
  pushIn(c: Camera, x: number, y: number, zoom: number, ms: number, speed: number) {
    c.fx.value = withTiming(x, { duration: Math.max(60, ms / speed) });
    c.fy.value = withTiming(y, { duration: Math.max(60, ms / speed) });
    c.zoom.value = withTiming(zoom, {
      duration: Math.max(60, ms / speed),
      easing: Easing.inOut(Easing.quad),
    });
  },
  /** Quick punch-in and settle back to the default framing. */
  punch(c: Camera, x: number, y: number, amount: number, speed: number) {
    // Keep the current focus if we're already zoomed (no sudden jumps).
    if (c.zoom.value < 1.01) {
      c.fx.value = x;
      c.fy.value = y;
    }
    c.zoom.value = withSequence(
      withTiming(c.zoom.value + amount, {
        duration: Math.max(30, 60 / speed),
        easing: Easing.out(Easing.quad),
      }),
      withTiming(1, {
        duration: Math.max(80, 380 / speed),
        easing: Easing.inOut(Easing.quad),
      }),
    );
  },
  relax(c: Camera, speed: number) {
    c.zoom.value = withTiming(1, {
      duration: Math.max(80, 400 / speed),
      easing: Easing.inOut(Easing.quad),
    });
  },
};

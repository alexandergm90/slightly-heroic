import { useMemo } from 'react';
import { Circle, Group, Oval, Path } from '@shopify/react-native-skia';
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

const rays = (n: number, r0: number, r1: number) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.2;
    const k = i % 2 ? 0.7 : 1;
    d += `M${(Math.cos(a) * r0).toFixed(1)} ${(Math.sin(a) * r0).toFixed(1)} L${(Math.cos(a) * r1 * k).toFixed(1)} ${(Math.sin(a) * r1 * k).toFixed(1)} `;
  }
  return d;
};
const SPARK_RAYS = rays(8, 5, 17);
const BURST_RAYS = rays(12, 14, 34);
const SLASH = 'M-14 -46 Q40 -22 6 44';
const PLUS = 'M0 -4 L0 4 M-4 0 L4 0';

function Spark({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s * (0.55 + slot.p.value * 0.8) }, { rotate: slot.p.value * 0.6 }];
  });
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value * slot.p.value));
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={SPARK_RAYS} color="#fff6c8" style="stroke" strokeWidth={3} strokeCap="round" />
      <Circle cx={0} cy={0} r={5} color="#ffe27a" />
    </Group>
  );
}

function Slash({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s, f } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scaleX: s * f }, { scaleY: s }, { rotate: -0.25 }];
  });
  const end = useDerivedValue(() => Math.min(1, slot.p.value * 3));
  const start = useDerivedValue(() => Math.max(0, slot.p.value * 1.4 - 0.3));
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : slot.p.value < 0.45 ? 1 : 1 - (slot.p.value - 0.45) / 0.55));
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={SLASH} color="rgba(255,240,190,0.55)" style="stroke" strokeWidth={16} strokeCap="round" start={start} end={end} />
      <Path path={SLASH} color="#ffffff" style="stroke" strokeWidth={6} strokeCap="round" start={start} end={end} />
    </Group>
  );
}

function Burst({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const r = useDerivedValue(() => 10 + slot.p.value * 42);
  const ringW = useDerivedValue(() => Math.max(0.5, 8 * (1 - slot.p.value)));
  const raysT = useDerivedValue(() => [{ scale: 0.6 + slot.p.value * 0.9 }, { rotate: slot.p.value * 0.5 }]);
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value));
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={r} color="#ffe27a" style="stroke" strokeWidth={ringW} />
      <Group transform={raysT}>
        <Path path={BURST_RAYS} color="#ffffff" style="stroke" strokeWidth={4} strokeCap="round" />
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
      <Path path={PLUS} color="#7dff8a" style="stroke" strokeWidth={2.6} strokeCap="round" />
    </Group>
  );
}

function Quake({ slot }: { slot: FxSlot }) {
  const ring = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const w = (40 + slot.p.value * 230) * s;
    return { x: x - w / 2, y: y - w * 0.11, width: w, height: w * 0.22 };
  });
  const rx = useDerivedValue(() => ring.value.x);
  const ry = useDerivedValue(() => ring.value.y);
  const rw = useDerivedValue(() => ring.value.width);
  const rh = useDerivedValue(() => ring.value.height);
  const strokeW = useDerivedValue(() => Math.max(0.5, 7 * (1 - slot.p.value)) * slot.at.value.s);
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value));
  return (
    <Group opacity={opacity}>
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
  return <Circle cx={0} cy={0} r={6 - i} color="rgba(200,170,130,0.8)" transform={transform} />;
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

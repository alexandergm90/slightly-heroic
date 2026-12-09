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
import { svgPath } from './paths';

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
  crits: FxSlot[];
  auras: FxSlot[];
  rares: FxSlot[];
  elements: FxSlot[];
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
  const c0 = useFxSlot();
  const a0 = useFxSlot();
  const r0 = useFxSlot();
  const r1 = useFxSlot();
  const el0 = useFxSlot();
  const el1 = useFxSlot();
  const el2 = useFxSlot();
  const el3 = useFxSlot();
  return useMemo(
    () => ({
      elements: [el0, el1, el2, el3],
      crits: [c0],
      auras: [a0],
      rares: [r0, r1],
      sparks: [s0, s1, s2, s3],
      slashes: [sl0, sl1],
      bursts: [b0, b1],
      heals: [h0],
      quakes: [q0],
    }),
    [s0, s1, s2, s3, sl0, sl1, b0, b1, h0, q0, c0, a0, r0, r1, el0, el1, el2, el3],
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
  /** Critical hit: light rays, a shock ring and a quick screen flash. */
  crit: (pool: FxPool, x: number, y: number, s: number, speed: number) => play(pool.crits, x, y, s, 1, 520, speed),
  /** Rare/epic ability windup: a glowing ring and motes rising at the caster's feet. */
  aura: (pool: FxPool, x: number, y: number, s: number, tier: Tier, ms: number, speed: number) =>
    play(pool.auras, x, y, s, TIER_CODE[tier], Math.max(450, ms), speed),
  /** Rare/epic ability impact: a coloured star burst; epic adds a pillar of light. */
  rare: (pool: FxPool, x: number, y: number, s: number, tier: Tier, speed: number) =>
    play(pool.rares, x, y, s, TIER_CODE[tier], tier === 'epic' ? 760 : 560, speed),
  /** Elemental impact: fire, frost shards, a cloud of sand, a feathery poof, arcane sparkle. */
  element: (pool: FxPool, x: number, y: number, s: number, kind: Element, speed: number) =>
    play(pool.elements, x, y, s, ELEMENT_CODE[kind], kind === 'poof' ? 620 : 520, speed),
};

export type Element = 'fire' | 'frost' | 'dust' | 'poof' | 'arcane';
const ELEMENT_CODE: Record<Element, number> = { fire: 1, frost: 2, dust: 3, poof: 4, arcane: 5 };
/** [outline, main, light] per element code. */
const ELEMENT_COLORS: Record<number, [string, string, string]> = {
  1: ['#3a0f08', '#ff6a1a', '#ffe27a'],
  2: ['#0f2a4a', '#6cc8ff', '#eaf8ff'],
  3: ['#3a2a12', '#c9a35a', '#f3e2b0'],
  4: ['#3a3040', '#e8e0ee', '#ffffff'],
  5: ['#2a1450', '#9b5cff', '#ecd4ff'],
};

export type Tier = 'rare' | 'epic';
const TIER_CODE: Record<Tier, number> = { rare: 1, epic: 2 };
/** [main, light, dark] per tier code. */
const TIER_COLORS: Record<number, [string, string, string]> = {
  1: ['#b06bff', '#ecd4ff', '#3a1660'],
  2: ['#ffb51f', '#fff4c2', '#5a2a08'],
};
const RAYS = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2 + (i % 2) * 0.12);
const MOTES = [0, 1, 2, 3, 4, 5].map((i) => ({ dx: ((i * 23) % 48) - 24, delay: i * 0.1 }));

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
      <Path path={svgPath(IMPACT)} style="stroke" strokeWidth={1.7} color="#472022" />
      <Path path={svgPath(IMPACT)} color="#ffbd1d" />
      <Path path={svgPath(IMPACT)} transform={[{ scale: 0.62 }]} color="#fffde0" />
      <Path path={svgPath('M-21 -12L-27 -17 -23 -10ZM21 9L29 11 23 13ZM0 -20L2 -26 4 -22Z')} color="#ffed88" />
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
      <Path path={svgPath(SLASH)} color="#ffb512" />
      <Path path={svgPath('M-26 -48Q44 -17 -4 48Q31 -18 -26 -48ZM-8 -43Q27 -25 19 9Q22 -23 -8 -43')} color="#fffce1" />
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
        <Path path={svgPath(BONK)} color="#301421" style="stroke" strokeWidth={3} />
        <Path path={svgPath(BONK)} color="#ff7021" />
        <Path path={svgPath(BONK)} color="#ffe033" transform={[{ scale: 0.79 }]} />
        <Path path={svgPath(BONK)} color="#fffadb" transform={[{ scale: 0.55 }]} />
      </Group>
      <Group transform={scatter}>
        <Path path={svgPath(SPLINTERS)} color="#2c1715" style="stroke" strokeWidth={2} />
        <Path path={svgPath(SPLINTERS)} color="#dc9046" />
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
        <Path path={svgPath(PLUS)} color="#cbff97" style="stroke" strokeWidth={3} />
      ) : (
        <Path path={svgPath('M-4 4Q-7 -3 6 -6Q6 6 -2 4L3 -2Z')} color="#91ff68" />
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
        path={svgPath('M-89 7L-42 -3 -46 2 0 -4 27 1 32 -2 92 5 35 2 31 6 6 2 17 9 -7 16 6 10 -6 2 -56 7 -49 1Z')}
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
      <Path path={svgPath('M-9 3Q-14 -4 -6 -5Q0 -13 5 -5Q13 -4 9 4Z')} color="#efc997be" />
      <Path path={svgPath('M-3 -10L0 -15 4 -12 2 -8Z')} color="#563941" />
    </Group>
  );
}

function CritBurst({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const rays = useDerivedValue(() => {
    const p = slot.p.value;
    const r0 = 12 + p * 50;
    const r1 = 30 + Math.min(1, p * 3) * 75;
    return RAYS.map((a, i) => {
      const len = i % 2 ? 0.7 : 1;
      const w = 0.07 * (1 - p);
      return `M${Math.cos(a - w) * r0} ${Math.sin(a - w) * r0}L${Math.cos(a) * r1 * len} ${Math.sin(a) * r1 * len}L${Math.cos(a + w) * r0} ${Math.sin(a + w) * r0}Z`;
    }).join(' ');
  });
  const ringR = useDerivedValue(() => 10 + slot.p.value * 80);
  const ringW = useDerivedValue(() => Math.max(0.3, 9 * (1 - slot.p.value)));
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value ** 3));
  const flash = useDerivedValue(() => Math.max(0, 0.45 - slot.p.value * 2.2));
  return (
    <Group>
      <Group transform={transform} opacity={flash}>
        <Circle cx={0} cy={0} r={900}>
          <RadialGradient c={vec(0, 0)} r={900} colors={['#fff6d6', '#ffe08a99', '#ffd06000']} />
        </Circle>
      </Group>
      <Group transform={transform} opacity={opacity}>
        <Path path={rays} color="#ffe14a" />
        <Path path={rays} color="#fffbe6" transform={[{ scale: 0.6 }]} />
        <Circle cx={0} cy={0} r={ringR} color="#fff3b0" style="stroke" strokeWidth={ringW} />
      </Group>
    </Group>
  );
}

function Aura({ slot }: { slot: FxSlot }) {
  const ring = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const w = (70 + Math.sin(slot.p.value * Math.PI) * 30) * s;
    return { x: x - w / 2, y: y - w * 0.13, width: w, height: w * 0.26 };
  });
  const rx = useDerivedValue(() => ring.value.x);
  const ry = useDerivedValue(() => ring.value.y);
  const rw = useDerivedValue(() => ring.value.width);
  const rh = useDerivedValue(() => ring.value.height);
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : Math.min(1, slot.p.value * 4) * (1 - slot.p.value ** 4)));
  const main = useDerivedValue(() => TIER_COLORS[slot.at.value.f]?.[0] ?? '#fff');
  const light = useDerivedValue(() => TIER_COLORS[slot.at.value.f]?.[1] ?? '#fff');
  return (
    <Group opacity={opacity}>
      <Oval x={rx} y={ry} width={rw} height={rh} color={main} style="stroke" strokeWidth={5} />
      <Oval x={rx} y={ry} width={rw} height={rh} color={light} style="stroke" strokeWidth={1.6} />
      {MOTES.map((m, i) => (
        <Mote key={i} slot={slot} dx={m.dx} delay={m.delay} color={light} />
      ))}
    </Group>
  );
}

function Mote({ slot, dx, delay, color }: { slot: FxSlot; dx: number; delay: number; color: SharedValue<string> }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const q = Math.max(0, Math.min(1, (slot.p.value - delay) / 0.5));
    return [{ translateX: x + dx * s }, { translateY: y - q * 110 * s }, { scale: s * (1 - q * 0.5) }];
  });
  const opacity = useDerivedValue(() => {
    const q = (slot.p.value - delay) / 0.5;
    return q <= 0 || q >= 1 ? 0 : Math.sin(q * Math.PI);
  });
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={svgPath('M0 -6L1.5 -1.5 6 0 1.5 1.5 0 6 -1.5 1.5 -6 0 -1.5 -1.5Z')} color={color} />
    </Group>
  );
}

const STAR8 = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  const r = i % 2 ? 14 : 40;
  return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
}).join('') + 'Z';

function RareHit({ slot }: { slot: FxSlot }) {
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    const p = slot.p.value;
    return [{ translateX: x }, { translateY: y }, { scale: s * (0.25 + Math.min(1, p * 3) * (slot.at.value.f === 2 ? 0.6 : 0.45)) }, { rotate: p * 0.8 }];
  });
  const pillar = useDerivedValue(() => {
    const { x, y, s, f } = slot.at.value;
    const p = slot.p.value;
    const w = (f === 2 ? 34 : 0) * s * (1 - p);
    return [{ translateX: x - w / 2 }, { translateY: y - 1000 }, { scaleX: Math.max(0.001, w) }];
  });
  const ringR = useDerivedValue(() => (10 + slot.p.value * 46) * slot.at.value.s);
  const ringW = useDerivedValue(() => Math.max(0.3, 6 * (1 - slot.p.value)) * slot.at.value.s);
  const cx = useDerivedValue(() => slot.at.value.x);
  const cy = useDerivedValue(() => slot.at.value.y);
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value ** 2));
  const main = useDerivedValue(() => TIER_COLORS[slot.at.value.f]?.[0] ?? '#fff');
  const light = useDerivedValue(() => TIER_COLORS[slot.at.value.f]?.[1] ?? '#fff');
  const dark = useDerivedValue(() => TIER_COLORS[slot.at.value.f]?.[2] ?? '#000');
  return (
    <Group opacity={opacity}>
      <Group transform={pillar} opacity={0.75}>
        <Path path={svgPath('M0 0L1 0 1 1000 0 1000Z')} color={light} />
      </Group>
      <Circle cx={cx} cy={cy} r={ringR} color={main} style="stroke" strokeWidth={ringW} />
      <Group transform={transform}>
        <Path path={svgPath(STAR8)} color={dark} style="stroke" strokeWidth={3} />
        <Path path={svgPath(STAR8)} color={main} />
        <Path path={svgPath(STAR8)} color={light} transform={[{ scale: 0.55 }]} />
      </Group>
    </Group>
  );
}

/** All effect slots, drawn above the characters. */
const PUFF = 'M-13 3Q-22 -8 -9 -9Q-3 -21 4 -11Q18 -13 13 0Q17 12 4 9Q-8 17 -13 3Z';
const SHARDS = Array.from({ length: 5 }, (_, i) => (i / 5) * Math.PI * 2 + 0.3);

function ElementBurst({ slot }: { slot: FxSlot }) {
  const outline = useDerivedValue(() => (ELEMENT_COLORS[slot.at.value.f] ?? ELEMENT_COLORS[4]!)[0]);
  const main = useDerivedValue(() => (ELEMENT_COLORS[slot.at.value.f] ?? ELEMENT_COLORS[4]!)[1]);
  const light = useDerivedValue(() => (ELEMENT_COLORS[slot.at.value.f] ?? ELEMENT_COLORS[4]!)[2]);
  const transform = useDerivedValue(() => {
    const { x, y, s } = slot.at.value;
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const opacity = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value ** 2));
  const puff = useDerivedValue(() => [{ scale: 1 + slot.p.value * 1.6 }]);
  const ringR = useDerivedValue(() => 8 + slot.p.value * 34);
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={ringR} color={main} style="stroke" strokeWidth={3} />
      <Group transform={puff}>
        <Path path={svgPath(PUFF)} color={outline} style="stroke" strokeWidth={2.5} />
        <Path path={svgPath(PUFF)} color={main} />
        <Path path={svgPath(PUFF)} color={light} transform={[{ scale: 0.55 }]} />
      </Group>
      {SHARDS.map((a, i) => (
        <Shard key={i} slot={slot} angle={a} color={i % 2 ? light : main} outline={outline} />
      ))}
    </Group>
  );
}

function Shard({ slot, angle, color, outline }: { slot: FxSlot; angle: number; color: SharedValue<string>; outline: SharedValue<string> }) {
  const transform = useDerivedValue(() => {
    const d = 10 + slot.p.value * 38;
    return [{ translateX: Math.cos(angle) * d }, { translateY: Math.sin(angle) * d - slot.p.value * 8 }, { rotate: angle + slot.p.value * 3 }];
  });
  return (
    <Group transform={transform}>
      <Path path={svgPath('M-4 0L0 -5 4 0 0 5Z')} color={outline} style="stroke" strokeWidth={1.5} />
      <Path path={svgPath('M-4 0L0 -5 4 0 0 5Z')} color={color} />
    </Group>
  );
}

/** Which effect families this fight can produce. Skia replays every node every frame, even invisible ones. */
export interface FxUse {
  elements: boolean;
  slashes: boolean;
  quakes: boolean;
  /** Rare/epic auras and bursts (only reachable through the dev preview today). */
  rare: boolean;
}

export function EffectsLayer({ pool, use }: { pool: FxPool; use: FxUse }) {
  return (
    <Group>
      {use.elements &&
        pool.elements.map((q, i) => (
          <ElementBurst key={`el${i}`} slot={q} />
        ))}
      {use.rare &&
        pool.auras.map((q, i) => (
          <Aura key={`a${i}`} slot={q} />
        ))}
      {use.quakes &&
        pool.quakes.map((q, i) => (
          <Quake key={`q${i}`} slot={q} />
        ))}
      {use.slashes &&
        pool.slashes.map((q, i) => (
          <Slash key={`sl${i}`} slot={q} />
        ))}
      {pool.bursts.map((q, i) => (
        <Burst key={`b${i}`} slot={q} />
      ))}
      {pool.sparks.map((q, i) => (
        <Spark key={`s${i}`} slot={q} />
      ))}
      {use.rare &&
        pool.rares.map((q, i) => (
          <RareHit key={`r${i}`} slot={q} />
        ))}
      {pool.crits.map((q, i) => (
        <CritBurst key={`c${i}`} slot={q} />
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

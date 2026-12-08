import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

/**
 * The Questionable Caverns: a former mining operation. Layers, back to front:
 * cave wall → distant rock → mine supports + torches → floor. Foreground
 * stalactites and the dripping water are drawn by <CaveForeground/>.
 */
interface Props {
  width: number;
  height: number;
  groundY: number;
  clock: SharedValue<number>;
}

export function CaveBackground({ width: w, height: h, groundY, clock }: Props) {
  const beamL = w * 0.12;
  const beamR = w * 0.84;
  const beamTop = h * 0.16;

  return (
    <Group>
      {/* Distant cave wall */}
      <Rect x={0} y={0} width={w} height={h}>
        <LinearGradient start={vec(0, 0)} end={vec(0, h)} colors={['#140e18', '#2c1f2e', '#3b2a31']} />
      </Rect>

      {/* Far rock silhouettes */}
      <Path
        path={`M0 ${h * 0.55} L${w * 0.08} ${h * 0.4} L${w * 0.2} ${h * 0.47} L${w * 0.33} ${h * 0.33} L${w * 0.46} ${h * 0.45}
               L${w * 0.6} ${h * 0.36} L${w * 0.74} ${h * 0.48} L${w * 0.88} ${h * 0.38} L${w} ${h * 0.46} L${w} ${groundY} L0 ${groundY} Z`}
        color="#2a1d26"
      />
      <Path
        path={`M0 ${h * 0.66} L${w * 0.14} ${h * 0.58} L${w * 0.3} ${h * 0.64} L${w * 0.5} ${h * 0.56} L${w * 0.68} ${h * 0.63}
               L${w * 0.86} ${h * 0.57} L${w} ${h * 0.62} L${w} ${groundY} L0 ${groundY} Z`}
        color="#33242b"
      />

      {/* Mine supports: two posts and a lintel, slightly crooked */}
      <MineBeam x={beamL} top={beamTop} bottom={groundY} />
      <MineBeam x={beamR} top={beamTop} bottom={groundY} />
      <Group transform={[{ rotate: -0.025 }]} origin={vec(w / 2, beamTop)}>
        <RoundedRect x={beamL - 14} y={beamTop - 14} width={beamR - beamL + 28} height={16} r={3} color="#5c3d24" />
        <Rect x={beamL - 14} y={beamTop + 2} width={beamR - beamL + 28} height={3} color="#3f2916" />
      </Group>

      {/* Torches */}
      <Torch x={beamL + 18} y={h * 0.38} clock={clock} seed={0} />
      <Torch x={beamR - 18} y={h * 0.38} clock={clock} seed={2.1} />

      {/* Floor */}
      <Rect x={0} y={groundY - 6} width={w} height={h - groundY + 6}>
        <LinearGradient start={vec(0, groundY)} end={vec(0, h)} colors={['#5a4236', '#3d2c25']} />
      </Rect>
      <Rect x={0} y={groundY - 6} width={w} height={3} color="#6f5444" />
      {PEBBLES.map(([px, py, r], i) => (
        <Circle key={i} cx={px * w} cy={groundY + py * (h - groundY)} r={r} color="#2e211b" />
      ))}
      {/* An abandoned minecart rail */}
      <Rect x={0} y={groundY + (h - groundY) * 0.55} width={w} height={3} color="#4b4b52" />
      {RAIL_TIES.map((t) => (
        <Rect key={t} x={t * w} y={groundY + (h - groundY) * 0.5} width={6} height={10} color="#3a2a20" />
      ))}
    </Group>
  );
}

const PEBBLES: [number, number, number][] = [
  [0.05, 0.2, 3],
  [0.19, 0.75, 2],
  [0.41, 0.3, 2.5],
  [0.58, 0.85, 3],
  [0.77, 0.25, 2],
  [0.93, 0.7, 3.5],
];
const RAIL_TIES = [0.02, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92];

function MineBeam({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  return (
    <Group>
      <RoundedRect x={x - 9} y={top} width={18} height={bottom - top} r={3} color="#5c3d24" />
      <Rect x={x - 9} y={top} width={4} height={bottom - top} color="#3f2916" />
    </Group>
  );
}

function Torch({ x, y, clock, seed }: { x: number; y: number; clock: SharedValue<number>; seed: number }) {
  const flicker = () => {
    'worklet';
    const t = clock.value / 1000;
    return 0.85 + Math.sin(t * 11 + seed) * 0.07 + Math.sin(t * 17.3 + seed * 3) * 0.05;
  };
  const glowR = useDerivedValue(() => 70 * flicker());
  const flameR = useDerivedValue(() => 7 * flicker());
  const innerR = useDerivedValue(() => 3.5 * flicker());
  const flameY = useDerivedValue(() => y - 10 - Math.sin(clock.value / 90 + seed) * 1.2);

  return (
    <Group>
      <Circle cx={x} cy={y - 10} r={glowR}>
        <RadialGradient c={vec(x, y - 10)} r={70} colors={['rgba(255,170,70,0.35)', 'rgba(255,140,50,0)']} />
      </Circle>
      <RoundedRect x={x - 3} y={y - 4} width={6} height={22} r={2} color="#4a2f1a" />
      <Circle cx={x} cy={flameY} r={flameR} color="#ff8c2a" />
      <Circle cx={x} cy={flameY} r={innerR} color="#ffe27a" />
    </Group>
  );
}

/** Drawn above the characters. */
export function CaveForeground({ width: w, height: h, clock }: { width: number; height: number; clock: SharedValue<number> }) {
  const dripX = w * 0.58;
  const dripTop = h * 0.09;
  // One drip every 2.4 s: hangs, falls, gone.
  const dropY = useDerivedValue(() => {
    const p = (clock.value % 2400) / 2400;
    if (p < 0.55) return dripTop;
    const f = (p - 0.55) / 0.45;
    return dripTop + f * f * h * 0.85;
  });
  const dropR = useDerivedValue(() => {
    const p = (clock.value % 2400) / 2400;
    return p < 0.55 ? 1 + p * 3.5 : 2.6;
  });

  return (
    <Group>
      <Path
        path={`M0 0 L${w} 0 L${w} ${h * 0.05} L${w * 0.9} ${h * 0.08} L${w * 0.86} ${h * 0.14} L${w * 0.8} ${h * 0.06}
               L${w * 0.66} ${h * 0.07} L${dripX} ${dripTop} L${w * 0.53} ${h * 0.06} L${w * 0.38} ${h * 0.05}
               L${w * 0.3} ${h * 0.12} L${w * 0.25} ${h * 0.05} L${w * 0.1} ${h * 0.07} L${w * 0.05} ${h * 0.11} L0 ${h * 0.06} Z`}
        color="#120c14"
      />
      <Circle cx={dripX} cy={dropY} r={dropR} color="rgba(150,200,230,0.8)" />
      {/* Foreground rocks, slightly blurred feel via darkness */}
      <Path
        path={`M0 ${h} L0 ${h * 0.86} Q${w * 0.06} ${h * 0.8} ${w * 0.12} ${h * 0.9} L${w * 0.16} ${h} Z`}
        color="#0f0a10"
      />
      <Path
        path={`M${w} ${h} L${w} ${h * 0.84} Q${w * 0.93} ${h * 0.82} ${w * 0.9} ${h * 0.93} L${w * 0.86} ${h} Z`}
        color="#0f0a10"
      />
    </Group>
  );
}

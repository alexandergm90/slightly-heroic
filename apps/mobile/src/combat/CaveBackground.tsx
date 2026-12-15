import { Circle, Group, Image, Oval, Path, RadialGradient, Rect, vec, type SkImage } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { svgPath } from './paths';

type Scene = { width: number; height: number; clock: SharedValue<number> };

/** The painted scene behind a fight: the mine, or a Tavern adventure's arrival scene (same format). */
export function CaveBackground({
  width,
  height,
  clock,
  mine,
  lanterns = true,
  fireflies = false,
  dust = false,
}: Scene & { groundY: number; mine: SkImage | null; lanterns?: boolean; fireflies?: boolean; dust?: boolean }) {
  // Preserve the painted floor line on wide screens. Centre-crop the side galleries on phones.
  const h = height + 12;
  const w = Math.max(width + 24, Math.min(h * 1.65, width * 1.57));
  const x = (width - w) / 2;
  return (
    <Group>
      <Rect x={-12} y={-6} width={width + 24} height={h} color="#312339" />
      <Image image={mine} x={x} y={-6} width={w} height={h} fit="fill" />
      {/* Calm the busy middle of the painting so the fighters read first. */}
      <Rect x={-12} y={-6} width={width + 24} height={h}>
        <RadialGradient
          c={vec(width / 2, height * 0.48)}
          r={Math.max(width, height) * 0.42}
          colors={['#0c0814a6', '#0c08146b', '#0c081400']}
          positions={[0, 0.55, 1]}
        />
      </Rect>
      {lanterns &&
        [0.288, 0.716].map((u) => (
          <Lantern key={u} x={x + w * u} y={h * 0.318 - 6} radius={h * 0.16} clock={clock} />
        ))}
      {dust && Array.from({ length: 18 }, (_, i) => <Mote key={i} i={i} width={width} height={height} clock={clock} />)}
      {fireflies && Array.from({ length: 14 }, (_, i) => <Firefly key={i} i={i} width={width} height={height} clock={clock} />)}
    </Group>
  );
}

/** A firefly: wanders slowly through the upper two-thirds and pulses on and off. */
function Firefly({ i, width, height, clock }: Scene & { i: number }) {
  const x = width * (0.06 + ((i * 0.377) % 0.88));
  const y = height * (0.12 + ((i * 0.291) % 0.55));
  const transform = useDerivedValue(() => [
    { translateX: 26 * Math.sin(clock.value / (2600 + i * 170) + i) },
    { translateY: 16 * Math.cos(clock.value / (2100 + i * 130) + i * 2) },
  ]);
  const glow = useDerivedValue(() => Math.max(0, Math.sin(clock.value / (700 + i * 60) + i * 1.7)) ** 2);
  return (
    <Group transform={transform} opacity={glow} blendMode="plus">
      <Circle cx={x} cy={y} r={7}>
        <RadialGradient c={vec(x, y)} r={7} colors={['#e9ff8acc', '#b8f04a44', '#8fd02a00']} />
      </Circle>
      <Circle cx={x} cy={y} r={1.4} color="#f7ffd0" />
    </Group>
  );
}

function Lantern({ x, y, radius, clock }: { x: number; y: number; radius: number; clock: SharedValue<number> }) {
  const light = useDerivedValue(() => 0.62 + 0.18 * Math.sin(clock.value / 69 + x) + 0.15 * Math.sin(clock.value / 113));
  return (
    <Group opacity={light} blendMode="plus">
      <Circle cx={x} cy={y} r={radius}>
        <RadialGradient c={vec(x, y)} r={radius} colors={['#ffd652bb', '#ff831344', '#fe550000']} />
      </Circle>
    </Group>
  );
}

function Mote({ i, width, height, clock }: Scene & { i: number }) {
  const x = width * ((i * 0.371) % 1);
  const y = height * (0.25 + ((i * 0.213) % 0.5));
  const transform = useDerivedValue(() => [
    { translateX: 12 * Math.sin(clock.value / 2300 + i) },
    { translateY: 19 * Math.cos(clock.value / 1800 + i) },
  ]);
  return <Circle cx={x} cy={y} r={1.1} transform={transform} color="#ffdb8780" />;
}

/** A spark off the lanterns, drifting up and fading. */
function Ember({ i, width, height, clock }: Scene & { i: number }) {
  const period = 4200 + i * 700;
  const x0 = width * (0.2 + ((i * 0.317) % 0.6));
  const p = useDerivedValue(() => ((clock.value + i * 1900) % period) / period);
  const cx = useDerivedValue(() => x0 + 14 * Math.sin(p.value * 6 + i));
  const cy = useDerivedValue(() => height * (0.82 - 0.6 * p.value));
  const opacity = useDerivedValue(() => Math.sin(p.value * Math.PI) * 0.85);
  return <Circle cx={cx} cy={cy} r={1.4} color="#ff9a3c" opacity={opacity} />;
}

/** Every so often the ceiling sheds a little: a few grains falling. */
function DustFall({ width, height, clock }: Scene) {
  const period = 9000;
  const x = width * 0.63;
  const p = useDerivedValue(() => (clock.value % period) / period);
  const fall = useDerivedValue(() => Math.max(0, (p.value - 0.8) / 0.2));
  const opacity = useDerivedValue(() => (fall.value > 0 ? 0.7 * (1 - fall.value) : 0));
  return (
    <Group opacity={opacity}>
      {[0, 1, 2, 3, 4].map((k) => (
        <DustGrain key={k} k={k} x={x} height={height} fall={fall} />
      ))}
    </Group>
  );
}

function DustGrain({ k, x, height, fall }: { k: number; x: number; height: number; fall: SharedValue<number> }) {
  const cy = useDerivedValue(() => 8 + fall.value * height * (0.35 + k * 0.08));
  return <Circle cx={x + (k - 2) * 5} cy={cy} r={1 + (k % 2) * 0.5} color="#c9b49a" />;
}

export function CaveForeground({ width, height, clock }: Scene) {
  const x = 26;
  const p = useDerivedValue(() => (clock.value % 3200) / 3200);
  const y = useDerivedValue(() => 42 + Math.min(1, Math.max(0, (p.value - 0.63) / 0.28)) ** 2 * (height * 0.95 - 42));
  const radius = useDerivedValue(() => (p.value > 0.91 ? 0 : Math.min(2.2, p.value * 4)));
  const splash = useDerivedValue(() => Math.max(0, (p.value - 0.91) / 0.09));
  const fade = useDerivedValue(() => (splash.value ? 1 - splash.value : 0));
  const ripple = useDerivedValue(() => [{ translateX: x }, { translateY: height * 0.95 }, { scale: splash.value }]);
  return (
    <Group>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Mote key={i} {...{ i, width, height, clock }} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Ember key={`e${i}`} {...{ i, width, height, clock }} />
      ))}
      <DustFall width={width} height={height} clock={clock} />
      {[-1, 1].map((side) => (
        <Group key={side} transform={[{ translateX: side === 1 ? 0 : width }, { scaleX: side }]}>
          <Path color="#16121e" path={svgPath('M-14 -12H85L57 7 47 5 38 18 34 15 26 45 18 27 9 32 -14 70Z')} />
          <Path color="#40334a" path={svgPath('M4 -4L24 0 25 32 19 15 16 21ZM30 0L42 1 36 11Z')} />
          <Group transform={[{ translateY: height }]}>
            <Path color="#15131e" path={svgPath('M-12 9V-60L14 -40 19 -23 30 -28 42 -10 59 -12 80 9Z')} />
            <Path color="#47394c" path={svgPath('M0 -46L12 -37 17 -16 7 -25ZM20 -21L29 -25 39 -10 26 -15Z')} />
          </Group>
        </Group>
      ))}
      <Circle cx={x} cy={y} r={radius} color="#9bdcffaa" />
      <Group transform={ripple} opacity={fade}>
        <Oval x={-12} y={-3} width={24} height={6} color="#b4eaff" style="stroke" strokeWidth={1.3} />
        <Path path={svgPath('M-4 -5L-9 -12 -6 -6M4 -4L8 -10 8 -7Z')} color="#b4eaff" />
      </Group>
    </Group>
  );
}

import { Circle, Group, Path } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { ProjectileAnim, ProjectileLook } from './animations';
import { Shapes } from './Puppet';
import { svgPath } from './paths';

const ARROW = 'M-17 0H10';

/** An arrow (or a spell) on a shallow arc; invisible while not in flight. */
/**
 * `looks` limits what gets drawn: Skia replays every node every frame, visible or not,
 * so a pool that only ever fires arrows shouldn't carry the spell drawings.
 */
export function Arrow({ p, scale, looks = ['arrow'] }: { p: ProjectileAnim; scale: number; looks?: ProjectileLook[] }) {
  const transform = useDerivedValue(() => {
    const v = p.progress.value;
    const { x: x0, y: y0 } = p.from.value;
    const { x: x1, y: y1 } = p.to.value;
    const h = p.look.value === 3 ? 46 : p.look.value === 0 ? 28 : 10;
    const arc = Math.sin(v * Math.PI) * h * scale;
    const x = x0 + (x1 - x0) * v;
    const y = y0 + (y1 - y0) * v - arc;
    // Tangent of the arc for the arrow's angle.
    const dx = x1 - x0;
    const dy = y1 - y0 - Math.cos(v * Math.PI) * Math.PI * h * scale;
    return [{ translateX: x }, { translateY: y }, { rotate: Math.atan2(dy, dx) }, { scale }];
  });
  const flying = () => {
    'worklet';
    return p.progress.value > 0 && p.progress.value < 1;
  };
  const opacity = useDerivedValue(() => (flying() && p.look.value === 0 ? 1 : 0));
  const stickOpacity = useDerivedValue(() => (flying() && p.look.value === 3 ? 1 : 0));
  const spin = useDerivedValue(() => [{ rotate: p.progress.value * Math.PI * 3 }]);
  const boltOpacity = useDerivedValue(() => (flying() && p.look.value === 1 ? 1 : 0));
  const fireOpacity = useDerivedValue(() => (flying() && p.look.value === 2 ? 1 : 0));
  // Spells wobble a little in flight.
  const wobble = useDerivedValue(() => [{ scale: 1 + Math.sin(p.progress.value * 40) * 0.12 }]);
  const puff = useDerivedValue(() => {
    const q = Math.max(0, (p.progress.value - 0.76) / 0.24);
    return [{ translateX: p.to.value.x }, { translateY: p.to.value.y }, { scale: q * scale }];
  });
  const dust = useDerivedValue(() => Math.sin(Math.max(0, (p.progress.value - 0.76) / 0.24) * Math.PI));
  return (
    <Group>
      <Group transform={puff} opacity={dust}>
        <Path path={svgPath('M-13 3Q-22 -8 -9 -9Q-3 -21 4 -11Q18 -13 13 0Q17 12 4 9Q-8 17 -13 3Z')} color="#ffedcdba" />
      </Group>
      {looks.includes('dynamite') && (
        <Group transform={transform} opacity={stickOpacity}>
          <Group transform={spin}>
            <Shapes shapes={[{ kind: 'image', part: 'characters/dynamite_intern/stick', dx: 2, dy: 49 }]} />
          </Group>
        </Group>
      )}
      {looks.includes('arrow') && (
      <Group transform={transform} opacity={opacity}>
        <Path path={svgPath('M-47 0L-19 -1V1ZM-31 -4L-21 -4 -21 -3Z')} color="#fff8b799" />
        <Path path={svgPath(ARROW)} color="#26151b" style="stroke" strokeWidth={3.5} />
        <Path path={svgPath(ARROW)} color="#ce8c42" style="stroke" strokeWidth={1.6} />
        <Path path={svgPath('M5 -4L16 0 5 4 7 0Z')} color="#e0e5ef" />
        <Path path={svgPath('M-20 -4L-12 -4 -8 0 -12 4 -20 4 -16 0Z')} color="#ea5834" />
        <Path path={svgPath('M5 -4L16 0 5 4 7 0ZM-20 -4L-12 -4 -8 0 -12 4 -20 4 -16 0Z')} style="stroke" strokeWidth={1} color="#20151b" />
      </Group>
      )}
      {looks.includes('bolt') && (
      <Group transform={transform} opacity={boltOpacity}>
        <Path path={svgPath('M-34 0Q-16 -6 0 -5L0 5Q-16 6 -34 0Z')} color="#b388ff66" />
        <Group transform={wobble}>
          <Circle cx={0} cy={0} r={8} color="#9b5cff88" />
          <Circle cx={0} cy={0} r={5.5} color="#2a1450" />
          <Circle cx={0} cy={0} r={4.5} color="#c9a6ff" />
          <Circle cx={-1} cy={-1} r={2} color="#ffffff" />
        </Group>
      </Group>
      )}
      {looks.includes('fireball') && (
      <Group transform={transform} opacity={fireOpacity}>
        <Path path={svgPath('M-48 0Q-24 -12 0 -11L0 11Q-24 12 -48 0Z')} color="#ff8a1a55" />
        <Path path={svgPath('M-36 0Q-18 -8 0 -8L0 8Q-18 8 -36 0Z')} color="#ffd35a77" />
        <Group transform={wobble}>
          <Circle cx={0} cy={0} r={13} color="#ff6a1a66" />
          <Circle cx={0} cy={0} r={10} color="#3a0f08" />
          <Circle cx={0} cy={0} r={9} color="#ff7a1a" />
          <Circle cx={2} cy={-1} r={5.5} color="#ffd35a" />
          <Circle cx={3} cy={-2} r={2.5} color="#fff6d0" />
        </Group>
      </Group>
      )}
    </Group>
  );
}

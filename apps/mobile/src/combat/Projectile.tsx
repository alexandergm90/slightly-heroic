import { Group, Path } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { ProjectileAnim } from './animations';

const ARROW = 'M-17 0H10';

/** An arrow on a shallow arc; invisible while not in flight. */
export function Arrow({ p, scale }: { p: ProjectileAnim; scale: number }) {
  const transform = useDerivedValue(() => {
    const v = p.progress.value;
    const { x: x0, y: y0 } = p.from.value;
    const { x: x1, y: y1 } = p.to.value;
    const arc = Math.sin(v * Math.PI) * 28 * scale;
    const x = x0 + (x1 - x0) * v;
    const y = y0 + (y1 - y0) * v - arc;
    // Tangent of the arc for the arrow's angle.
    const dx = x1 - x0;
    const dy = y1 - y0 - Math.cos(v * Math.PI) * Math.PI * 28 * scale;
    return [{ translateX: x }, { translateY: y }, { rotate: Math.atan2(dy, dx) }, { scale }];
  });
  const opacity = useDerivedValue(() => (p.progress.value > 0 && p.progress.value < 1 ? 1 : 0));
  const puff = useDerivedValue(() => {
    const q = Math.max(0, (p.progress.value - 0.76) / 0.24);
    return [{ translateX: p.to.value.x }, { translateY: p.to.value.y }, { scale: q * scale }];
  });
  const dust = useDerivedValue(() => Math.sin(Math.max(0, (p.progress.value - 0.76) / 0.24) * Math.PI));
  return (
    <Group>
      <Group transform={puff} opacity={dust}>
        <Path path="M-13 3Q-22 -8 -9 -9Q-3 -21 4 -11Q18 -13 13 0Q17 12 4 9Q-8 17 -13 3Z" color="#ffedcdba" />
      </Group>
      <Group transform={transform} opacity={opacity}>
        <Path path="M-47 0L-19 -1V1ZM-31 -4L-21 -4 -21 -3Z" color="#fff8b799" />
        <Path path={ARROW} color="#26151b" style="stroke" strokeWidth={3.5} />
        <Path path={ARROW} color="#ce8c42" style="stroke" strokeWidth={1.6} />
        <Path path="M5 -4L16 0 5 4 7 0Z" color="#e0e5ef" />
        <Path path="M-20 -4L-12 -4 -8 0 -12 4 -20 4 -16 0Z" color="#ea5834" />
        <Path path="M5 -4L16 0 5 4 7 0ZM-20 -4L-12 -4 -8 0 -12 4 -20 4 -16 0Z" style="stroke" strokeWidth={1} color="#20151b" />
      </Group>
    </Group>
  );
}

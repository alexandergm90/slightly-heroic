import { Group, Path } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { ProjectileAnim } from './animations';

const ARROW = 'M-14 0 L10 0 M10 0 L4 -3 M10 0 L4 3 M-14 0 L-18 -3 M-14 0 L-18 3';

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
  return (
    <Group transform={transform} opacity={opacity}>
      <Path path={ARROW} color="#e8dcc0" style="stroke" strokeWidth={2.2} strokeCap="round" />
    </Group>
  );
}

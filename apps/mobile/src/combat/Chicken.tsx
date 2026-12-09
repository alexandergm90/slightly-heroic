import { Group } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { PuppetAnim } from './animations';
import { Shapes } from './Puppet';
import type { Shape } from './rigs';

const BODY: Shape[] = [{ kind: 'image', part: 'characters/chicken/body' }];

/**
 * The Ranger's Distracting Chicken. Not a full puppet: it bobs, flaps on its pecks,
 * flinches when hit and vanishes in a puff of feathers. Hidden until summoned (posX 0).
 */
export function Chicken({ anim, clock, sceneScale }: { anim: PuppetAnim; clock: SharedValue<number>; sceneScale: number }) {
  const transform = useDerivedValue(() => {
    const alive = 1 - anim.dead.value;
    const bob = Math.abs(Math.sin(clock.value / 95)) * 5 * alive;
    const shove = anim.nudge.value - anim.hit.value * 10;
    return [
      { translateX: anim.posX.value + shove * sceneScale },
      { translateY: anim.posY.value - (bob + anim.hop.value) * sceneScale },
      { rotate: -anim.lean.value * 0.35 + anim.hit.value * 0.4 + Math.sin(clock.value / 60) * 0.05 * anim.moving.value },
      { scale: sceneScale * 1.15 * (1 + anim.flash.value * 0.1) },
    ];
  });
  const opacity = useDerivedValue(() => (anim.posX.value === 0 ? 0 : 1 - anim.dead.value));
  return (
    <Group transform={transform} opacity={opacity}>
      <Shapes shapes={BODY} />
    </Group>
  );
}

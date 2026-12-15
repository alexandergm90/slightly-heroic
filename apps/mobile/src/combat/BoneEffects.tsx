import type { ReactNode } from 'react';
import { ColorMatrix, Group, Image, rect, useImage, usePathValue, type SkImage } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { PuppetAnim } from './animations';
import { colorMatrix } from './Puppet';
import type { Tint } from './rigs';

type Props = {
  anim: PuppetAnim;
  tint: Tint;
  scale: number;
  battleTime: SharedValue<number>;
  boss: boolean;
  children: ReactNode;
};

/** One eight-cell row, clipped in rig coordinates before camera and scene scaling. */
function Burst({ image, anim, kind, size, y }: {
  image: SkImage | null;
  anim: PuppetAnim;
  kind: 'break' | 'split' | 'rise';
  size: number;
  y: number;
}) {
  const opacity = useDerivedValue(() => Number(anim.bones.value?.kind === kind && anim.boneFx.value < 1));
  const x = useDerivedValue(() => -size * (0.5 + Math.min(7, Math.floor(8 * anim.boneFx.value))));
  return (
    <Group opacity={opacity} clip={rect(-size / 2, y, size, size)}>
      <Image image={image} x={x} y={y} width={size * 8} height={size} fit="fill" />
    </Group>
  );
}

/** Only reassembling enemies mount this layer. All art follows the fighter's feet. */
export function BoneEffects({ anim, tint, scale, battleTime, boss, children }: Props) {
  const pile = useImage(require('../../assets/ui/bone_pile.png'));
  const track = useImage(require('../../assets/ui/pile_ring_track.png'));
  const fill = useImage(require('../../assets/ui/pile_ring_fill.png'));
  const pull = useImage(require('../../assets/ui/fx_bone_pull.png'));
  const scatter = useImage(require('../../assets/ui/fx_pile_break.png'));
  const plates = useImage(boss ? require('../../assets/ui/fx_falls_to_pieces.png') : null);
  const position = useDerivedValue(() => [
    { translateX: anim.posX.value }, { translateY: anim.posY.value }, { scale },
  ]);
  const standing = useDerivedValue(() => {
    const kind = anim.bones.value?.kind;
    if (!kind) return 1;
    if (kind === 'rise') return Math.min(1, anim.boneFx.value * 2);
    if (kind === 'break') return 0;
    return Math.max(0, 1 - anim.boneFx.value * (kind === 'pile' ? 1.8 : 4));
  });
  const heaped = useDerivedValue(() => anim.bones.value?.kind === 'pile' ? 1 - standing.value : 0);
  const twitch = useDerivedValue(() => {
    if (!heaped.value) return [{ rotate: 0 }];
    const t = battleTime.value % 1130;
    return [{ rotate: t < 180 ? 0.045 * Math.sin(t / 14) : 0 }];
  });
  const left = useDerivedValue(() => {
    const state = anim.bones.value;
    if (!state || !('until' in state)) return 0;
    return Math.min(1, Math.max(0, (state.until - battleTime.value) / Math.max(1, state.until - state.from)));
  });
  const counting = useDerivedValue(() => Number(left.value > 0));
  const sweep = usePathValue((path) => {
    'worklet';
    if (left.value > 0) {
      path.moveTo(0, 0).arcToOval(rect(-64, -64, 128, 128), -90, 359.99 * left.value, false).close();
    }
  });
  return (
    <Group>
      <Group opacity={standing}>{children}</Group>
      <Group transform={position}>
        <Group opacity={counting} transform={[{ translateY: -32 }, { scaleY: 0.76 }]}>
          <Image image={track} x={-54} y={-54} width={108} height={108} />
          <Group clip={sweep}>
            <Image image={fill} x={-54} y={-54} width={108} height={108} />
          </Group>
        </Group>
        <Group opacity={heaped} transform={twitch}>
          <Image image={pile} x={-41} y={-43} width={82} height={41}>
            <ColorMatrix matrix={colorMatrix(tint)} />
          </Image>
        </Group>
        <Burst image={scatter} anim={anim} kind="break" size={140} y={-112} />
        <Burst image={pull} anim={anim} kind="rise" size={146} y={-131} />
        {boss && <Burst image={plates} anim={anim} kind="split" size={176} y={-152} />}
      </Group>
    </Group>
  );
}

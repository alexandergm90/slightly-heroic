import {
  Circle,
  ColorMatrix,
  Group,
  Oval,
  Paint,
  Path,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { PuppetAnim } from './animations';
import { OUTLINE_COLOR, type Part, type PuppetRig, type Shape } from './rigs';

const OUTLINE_W = 2;

function Outlined({ color, outline }: { color: string; outline?: boolean }) {
  return (
    <>
      <Paint color={color} />
      {outline !== false && <Paint color={OUTLINE_COLOR} style="stroke" strokeWidth={OUTLINE_W} />}
    </>
  );
}

function ShapeView({ s }: { s: Shape }) {
  switch (s.kind) {
    case 'rect':
      return (
        <RoundedRect x={s.x} y={s.y} width={s.w} height={s.h} r={s.r ?? 0}>
          <Outlined color={s.color} outline={s.outline} />
        </RoundedRect>
      );
    case 'circle':
      return (
        <Circle cx={s.cx} cy={s.cy} r={s.r}>
          <Outlined color={s.color} outline={s.outline} />
        </Circle>
      );
    case 'oval':
      return (
        <Oval x={s.x} y={s.y} width={s.w} height={s.h}>
          <Outlined color={s.color} outline={s.outline} />
        </Oval>
      );
    case 'path':
      return s.stroke ? (
        <Path path={s.d} color={s.color} style="stroke" strokeWidth={s.stroke} strokeCap="round" />
      ) : (
        <Path path={s.d}>
          <Outlined color={s.color} outline={s.outline} />
        </Path>
      );
  }
}

function Shapes({ shapes }: { shapes?: Shape[] }) {
  if (!shapes) return null;
  return (
    <>
      {shapes.map((s, i) => (
        <ShapeView key={i} s={s} />
      ))}
    </>
  );
}

function PartGroup({
  part,
  rotation,
  children,
}: {
  part: Part;
  rotation: SharedValue<{ rotate: number }[]>;
  children?: React.ReactNode;
}) {
  return (
    <Group origin={vec(part.pivot.x, part.pivot.y)} transform={rotation}>
      <Shapes shapes={part.shapes} />
      {children}
    </Group>
  );
}

export interface PuppetProps {
  rig: PuppetRig;
  anim: PuppetAnim;
  /** Milliseconds, from Skia's useClock(). Drives idle motion. */
  clock: SharedValue<number>;
  /** Screen position of the feet. */
  x: number;
  groundY: number;
  /** 1 = facing right (hero), -1 = facing left (enemies). */
  facing: 1 | -1;
  /** How far (px) a melee lunge travels toward the target. */
  approach: number;
  /** Extra screen-space scale (scene scales with screen size). */
  sceneScale: number;
}

export function Puppet({ rig, anim, clock, x, groundY, facing, approach, sceneScale }: PuppetProps) {
  const phase = rig.idlePhase;
  const s = rig.scale * sceneScale;

  const world = useDerivedValue(() => [
    { translateX: x + facing * (anim.lunge.value * approach - anim.hit.value * 14 * sceneScale) },
    { translateY: groundY - anim.hop.value * sceneScale },
    { scaleX: facing * s },
    { scaleY: s },
  ]);

  // Fall over backwards, pivoting on the heels, and settle slightly into the floor.
  const deathTilt = useDerivedValue(() => [
    { translateY: -10 * anim.dead.value },
    { rotate: (-anim.dead.value * Math.PI) / 2 },
  ]);

  const flash = useDerivedValue(() => {
    const f = anim.flash.value;
    const k = 1 - f;
    // prettier-ignore
    return [
      k, 0, 0, 0, f,
      0, k, 0, 0, f,
      0, 0, k, 0, f,
      0, 0, 0, 1, 0,
    ];
  });

  const alive = () => {
    'worklet';
    return 1 - anim.dead.value;
  };
  const t = () => {
    'worklet';
    return clock.value / 1000;
  };

  // Breathing: the upper body bobs, legs stay planted.
  const upper = useDerivedValue(() => [{ translateY: Math.sin(t() * 2.6 + phase) * 1.8 * alive() }]);

  // Legs scissor while running in and back out.
  const legBack = useDerivedValue(() => [{ rotate: Math.sin(anim.lunge.value * Math.PI * 3) * 0.55 }]);
  const legFront = useDerivedValue(() => [
    { rotate: -Math.sin(anim.lunge.value * Math.PI * 3) * 0.55 - anim.cheer.value * 0.2 },
  ]);

  const armFront = useDerivedValue(() => [
    {
      rotate:
        Math.sin(t() * 2.6 + phase + 0.8) * 0.06 * alive() +
        anim.arm.value -
        anim.cheer.value * 2.3 -
        anim.dead.value * 1.2,
    },
  ]);
  const armBack = useDerivedValue(() => [
    {
      rotate:
        Math.sin(t() * 2.6 + phase + 2) * 0.07 * alive() +
        anim.hit.value * -0.9 -
        anim.dead.value * 2 +
        anim.cheer.value * 0.4,
    },
  ]);

  const head = useDerivedValue(() => [
    { rotate: Math.sin(t() * 1.3 + phase) * 0.05 * alive() + anim.hit.value * -0.35 - anim.cheer.value * 0.15 },
  ]);

  const eyesOpacity = useDerivedValue(() => (anim.dead.value > 0.25 ? 0 : 1));
  const deadEyesOpacity = useDerivedValue(() => (anim.dead.value > 0.25 ? 1 : 0));

  // Headgear spins off on death and lands behind the body.
  const headgear = useDerivedValue(() => {
    const d = anim.dead.value;
    const arc = Math.sin(Math.min(d * 1.4, 1) * Math.PI);
    return [{ translateX: -d * 50 }, { translateY: -arc * 60 + d * 4 }, { rotate: -d * Math.PI * 3 }];
  });

  // The tooth: up, spinning, then down to the floor in front of the body.
  const tooth = useDerivedValue(() => {
    const d = anim.dead.value;
    return [
      { translateX: -12 - d * 60 },
      { translateY: -82 - Math.sin(d * Math.PI) * 80 + d * 80 },
      { rotate: d * 14 },
    ];
  });
  const toothOpacity = useDerivedValue(() => (anim.dead.value > 0.02 ? 1 : 0));

  return (
    <Group transform={world}>
      <Group
        layer={
          <Paint>
            <ColorMatrix matrix={flash} />
          </Paint>
        }
      >
        <Group transform={deathTilt}>
          <PartGroup part={rig.legBack} rotation={legBack} />
          <Group transform={upper}>
            <PartGroup part={rig.armBack} rotation={armBack}>
              <Shapes shapes={rig.offHand} />
            </PartGroup>
          </Group>
          <PartGroup part={rig.legFront} rotation={legFront} />
          <Group transform={upper}>
            <Shapes shapes={rig.torso.shapes} />
            <PartGroup part={rig.head} rotation={head}>
              <Group opacity={eyesOpacity}>
                <Shapes shapes={rig.eyes} />
              </Group>
              <Group opacity={deadEyesOpacity}>
                <Shapes shapes={rig.deadEyes} />
              </Group>
              {rig.headgear && (
                <Group origin={vec(0, -110)} transform={headgear}>
                  <Shapes shapes={rig.headgear} />
                </Group>
              )}
            </PartGroup>
            <PartGroup part={rig.armFront} rotation={armFront}>
              <Shapes shapes={rig.mainHand} />
            </PartGroup>
          </Group>
        </Group>
      </Group>
      {rig.losesTooth && (
        <Group opacity={toothOpacity} transform={tooth}>
          <RoundedRect x={-2.5} y={-3} width={5} height={6} r={1}>
            <Outlined color="#f5f0dc" />
          </RoundedRect>
        </Group>
      )}
    </Group>
  );
}

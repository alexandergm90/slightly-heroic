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
  /** 1 = facing right (hero), -1 = facing left (enemies). */
  facing: 1 | -1;
  /** Screen-space scale for the whole scene. */
  sceneScale: number;
  /** Per-character size (bosses are big). */
  size?: number;
}

const STAR = 'M0 -4 L1.2 -1.2 L4 0 L1.2 1.2 L0 4 L-1.2 1.2 L-4 0 L-1.2 -1.2 Z';

function StunStar({ index, clock, cx, cy }: { index: number; clock: SharedValue<number>; cx: number; cy: number }) {
  const transform = useDerivedValue(() => {
    const a = clock.value / 260 + (index * Math.PI * 2) / 3;
    return [{ translateX: cx + Math.cos(a) * 20 }, { translateY: cy + Math.sin(a) * 6 }];
  });
  return (
    <Group transform={transform}>
      <Path path={STAR} color="#ffe27a" />
    </Group>
  );
}

export function Puppet({ rig, anim, clock, facing, sceneScale, size = 1 }: PuppetProps) {
  const phase = rig.idlePhase;
  const s = rig.scale * sceneScale * size;

  const world = useDerivedValue(() => {
    const tremble = anim.charge.value * Math.sin(clock.value / 22) * 1.6;
    const shove = anim.nudge.value - anim.hit.value * 14 - anim.dodge.value * 34;
    return [
      { translateX: anim.posX.value + facing * shove * sceneScale + tremble },
      {
        translateY:
          anim.posY.value -
          (anim.hop.value + anim.dodge.value * 10 + Math.abs(Math.sin(clock.value / 105)) * 13 * anim.tantrum.value) * sceneScale,
      },
      { scaleX: facing * s },
      { scaleY: s },
    ];
  });

  // Fall over backwards, pivoting on the heels, and settle slightly into the floor.
  const deathTilt = useDerivedValue(() => [
    { translateY: -10 * anim.dead.value },
    { rotate: (-anim.dead.value * Math.PI) / 2 },
  ]);

  const tint = useDerivedValue(() => {
    const f = anim.flash.value;
    const g = anim.glow.value;
    const k = 1 - f;
    // prettier-ignore
    return [
      k * (1 - 0.35 * g), 0, 0, 0, f,
      0, k, 0, 0, f + 0.3 * g,
      0, 0, k * (1 - 0.35 * g), 0, f,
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

  // Breathing bob, plus the lean: back on wind-up, into the hit on impact.
  const upper = useDerivedValue(() => [
    { translateY: Math.sin(t() * 2.6 + phase) * 1.8 * alive() },
    { rotate: anim.lean.value * 0.28 - anim.charge.value * 0.22 - anim.dodge.value * 0.3 },
  ]);

  // Legs scissor while walking.
  const stride = () => {
    'worklet';
    return Math.sin(anim.posX.value / 9 + anim.posY.value / 9) * 0.6 * anim.moving.value;
  };
  const legBack = useDerivedValue(() => [{ rotate: stride() + anim.dodge.value * 0.3 }]);
  const legFront = useDerivedValue(() => [{ rotate: -stride() - anim.cheer.value * 0.2 - anim.dodge.value * 0.4 }]);

  const armFront = useDerivedValue(() => [
    {
      rotate:
        Math.sin(t() * 2.6 + phase + 0.8) * 0.06 * alive() +
        anim.arm.value -
        anim.cheer.value * 2.3 -
        anim.dead.value * 1.2 -
        anim.charge.value * (2.7 + Math.sin(clock.value / 30) * 0.06) +
        anim.tantrum.value * Math.sin(clock.value / 80) * 0.9,
    },
  ]);
  const armBack = useDerivedValue(() => [
    {
      rotate:
        Math.sin(t() * 2.6 + phase + 2) * 0.07 * alive() +
        anim.offArm.value +
        anim.hit.value * -0.9 -
        anim.dead.value * 2 +
        anim.cheer.value * 0.4 -
        anim.charge.value * 0.6 -
        anim.tantrum.value * (1.4 + Math.sin(clock.value / 80 + 2) * 1.1),
    },
  ]);

  const head = useDerivedValue(() => [
    {
      rotate:
        Math.sin(t() * 1.3 + phase) * 0.05 * alive() +
        anim.hit.value * -0.35 -
        anim.cheer.value * 0.15 +
        anim.stun.value * Math.sin(t() * 7) * 0.18 +
        anim.tantrum.value * Math.sin(clock.value / 62) * 0.16,
    },
  ]);

  const eyeScale = useDerivedValue(() => [{ scale: 1 + anim.eyes.value * 0.7 }]);
  const eyesOpacity = useDerivedValue(() => (anim.dead.value > 0.25 ? 0 : 1));
  const deadEyesOpacity = useDerivedValue(() => (anim.dead.value > 0.25 ? 1 : 0));

  // Headgear spins off on death and lands behind the body. Crowns also bounce
  // during a tantrum and slide down over the eyes when the tantrum is interrupted.
  const headgear = useDerivedValue(() => {
    const d = Math.max(0, (anim.dead.value - 0.12) / 0.88);
    const arc = Math.sin(Math.min(d * 1.4, 1) * Math.PI);
    const bounce = Math.abs(Math.sin(clock.value / 105 + 0.9)) * 9 * anim.tantrum.value;
    const wobble = Math.sin(clock.value / 70) * 0.18 * anim.tantrum.value;
    const slip = anim.crownSlip.value;
    return [
      { translateX: -d * 50 + slip * 2 },
      { translateY: -arc * 60 + d * 4 - bounce + slip * 21 },
      { rotate: -d * Math.PI * 3 + wobble + slip * 0.14 },
      { scale: 1 + slip * 0.12 },
    ];
  });

  // The tooth: up, spinning, then down to the floor.
  const tooth = useDerivedValue(() => {
    const d = Math.max(0, (anim.dead.value - 0.12) / 0.88);
    return [{ translateX: -12 - d * 60 }, { translateY: -82 - Math.sin(d * Math.PI) * 80 + d * 80 }, { rotate: d * 14 }];
  });
  const toothOpacity = useDerivedValue(() => (anim.dead.value > 0.14 ? 1 : 0));

  // Stun stars orbit the head.
  const starOpacity = useDerivedValue(() => anim.stun.value);

  return (
    <Group transform={world}>
      <Group
        layer={
          <Paint>
            <ColorMatrix matrix={tint} />
          </Paint>
        }
      >
        <Group transform={deathTilt}>
          <PartGroup part={rig.legBack} rotation={legBack} />
          <Group origin={vec(0, rig.torso.pivot.y)} transform={upper}>
            <PartGroup part={rig.armBack} rotation={armBack}>
              <Shapes shapes={rig.offHand} />
            </PartGroup>
          </Group>
          <PartGroup part={rig.legFront} rotation={legFront} />
          <Group origin={vec(0, rig.torso.pivot.y)} transform={upper}>
            <Shapes shapes={rig.torso.shapes} />
            <PartGroup part={rig.head} rotation={head}>
              <Group origin={vec(rig.eyeCenter.x, rig.eyeCenter.y)} transform={eyeScale}>
                <Group opacity={eyesOpacity}>
                  <Shapes shapes={rig.eyes} />
                </Group>
              </Group>
              <Group opacity={deadEyesOpacity}>
                <Shapes shapes={rig.deadEyes} />
              </Group>
              {rig.headgear && (
                <Group origin={vec(0, -110)} transform={headgear}>
                  <Shapes shapes={rig.headgear} />
                </Group>
              )}
              <Group opacity={starOpacity}>
                {[0, 1, 2].map((i) => (
                  <StunStar key={i} index={i} clock={clock} cx={rig.eyeCenter.x - 6} cy={rig.eyeCenter.y - 26} />
                ))}
              </Group>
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

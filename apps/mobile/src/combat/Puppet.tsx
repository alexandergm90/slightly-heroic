import {
  Canvas,
  Circle,
  Image,
  FilterMode,
  MipmapMode,
  ColorMatrix,
  Group,
  Oval,
  Paint,
  Path,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { createContext, memo, useContext } from 'react';
import { parts, type PartId, type usePartImages } from './art/manifest';
import type { PuppetAnim } from './animations';
import { OUTLINE_COLOR, type Part, type PuppetRig, type Shape, type Tint } from './rigs';
import { svgPath } from './paths';

export const ArtContext = createContext<ReturnType<typeof usePartImages> | null>(null);
const Skin = createContext<Tint | undefined>(undefined);

export function colorMatrix([r, g, b]: Tint) {
  return [r, 0, 0, 0, 0, 0, g, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, 1, 0];
}

function Sprite({ id, dx = 0, dy = 0, tint }: { id: PartId; dx?: number; dy?: number; tint?: Tint | null }) {
  const images = useContext(ArtContext);
  const skin = useContext(Skin);
  const { x, y, w, h } = parts[id];
  const color = tint === undefined && id.startsWith('characters/') && !id.includes('/eyes_') ? skin : tint;
  return (
    <Image
      image={images?.[id] ?? null}
      x={x + dx}
      y={y + dy}
      width={w}
      height={h}
      fit="fill"
      sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }}
    >
      {color && <ColorMatrix matrix={colorMatrix(color)} />}
    </Image>
  );
}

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
    case 'image': {
      const sprite = <Sprite id={s.part} dx={s.dx} dy={s.dy} tint={s.tint} />;
      return s.clip ? <Group clip={s.clip}>{sprite}</Group> : sprite;
    }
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
        <Path path={svgPath(s.d)} color={s.color} style="stroke" strokeWidth={s.stroke} strokeCap="round" />
      ) : (
        <Path path={svgPath(s.d)}>
          <Outlined color={s.color} outline={s.outline} />
        </Path>
      );
  }
}

export function Shapes({ shapes }: { shapes?: Shape[] }) {
  if (!shapes) return null;
  return (
    <>
      {shapes.map((s, i) => (
        <ShapeView key={i} s={s} />
      ))}
    </>
  );
}

function BodyArt({ part }: { part: Part }) {
  return (
    <>
      {!part.armour?.coversBase && <Shapes shapes={part.shapes} />}
      {!part.armour?.coversBase && part.under && <Sprite id={part.under} tint={null} />}
      {part.armour && <Sprite id={part.armour.part} />}
    </>
  );
}

// These layers follow the head, independently of the animated eyes and detachable hat.
function Features({ rig }: { rig: PuppetRig }) {
  const look = rig.appearance;
  if (!look) return null;
  const hair = rig.headgear?.length && look.hatHair && look.hair ? look.hatHair : look.hair;
  return (
    <>
      {hair && <Sprite id={hair} tint={look.tints?.hair ?? null} />}
      {look.face && <Sprite id={look.face} tint={look.tints?.face} />}
      {look.beard && <Sprite id={look.beard} tint={look.tints?.beard ?? null} />}
    </>
  );
}

/** Head layers that sit on top of the hat but stay on the head when it flies off (elf ears, braids). */
function OverHat({ rig }: { rig: PuppetRig }) {
  const look = rig.appearance;
  if (!look) return null;
  return (
    <>
      {look.ears && <Sprite id={look.ears} />}
      {look.hairSide && <Sprite id={look.hairSide} tint={look.tints?.hair ?? null} />}
      {look.accessory && <Sprite id={look.accessory} tint={null} />}
    </>
  );
}

/** A single hair layer in head space (back hair behind the body, fringe over the eyes). */
function HairLayer({ rig, which }: { rig: PuppetRig; which: 'hairBack' | 'hairFront' }) {
  const id = rig.appearance?.[which];
  return id ? <Sprite id={id} tint={rig.appearance?.tints?.hair ?? null} /> : null;
}

export const HeroPortrait = memo(function HeroPortrait({ rig, images }: { rig: PuppetRig; images: ReturnType<typeof usePartImages> }) {
  return (
    <Canvas style={{ width: 52, height: 52 }}>
      <ArtContext.Provider value={images}>
        <Skin.Provider value={rig.skin}>
          <Group transform={[{ translateX: 23 }, { translateY: 121 }]}>
            <HairLayer rig={rig} which="hairBack" />
            <BodyArt part={rig.head} />
            <Features rig={rig} />
            <Shapes shapes={rig.eyes} />
            <HairLayer rig={rig} which="hairFront" />
            <Shapes shapes={rig.headgear} />
            <OverHat rig={rig} />
          </Group>
        </Skin.Provider>
      </ArtContext.Provider>
    </Canvas>
  );
});

type Transform = { translateX: number } | { translateY: number } | { scaleX: number } | { scaleY: number };

/**
 * Static placement of each limb for a rig's build: stretch the limb around its pivot and move the
 * pivot to where the stretched parent puts it. Null when the rig has no build (drawn as authored).
 */
function buildPlacement(rig: PuppetRig) {
  const b = rig.build;
  if (!b) return null;
  const hipY = rig.torso.pivot.y;
  const newHipY = hipY * b.legLength;
  const at = (p: { x: number; y: number }, sx: number, sy: number, nx: number, ny: number): Transform[] => [
    { translateX: nx },
    { translateY: ny },
    { scaleX: sx },
    { scaleY: sy },
    { translateX: -p.x },
    { translateY: -p.y },
  ];
  // Points on the upper body follow the torso's stretch around the hip.
  const onTorso = (p: { x: number; y: number }, scale: number) =>
    at(p, scale, scale, p.x * b.torsoWidth, newHipY + (p.y - hipY) * b.torsoLength);
  const leg = (p: { x: number; y: number }) => at(p, b.legWidth, b.legLength, p.x * b.torsoWidth, p.y * b.legLength);
  return {
    hipY: newHipY,
    legBack: leg(rig.legBack.pivot),
    legFront: leg(rig.legFront.pivot),
    torso: at(rig.torso.pivot, b.torsoWidth, b.torsoLength, 0, newHipY),
    armBack: onTorso(rig.armBack.pivot, b.armScale),
    armFront: onTorso(rig.armFront.pivot, b.armScale),
    head: onTorso(rig.head.pivot, b.headScale),
  };
}

/**
 * A head-and-shoulders portrait of a rig for choice cards (no animation, no build stretch).
 * `size` is in points; the head fills about two thirds of it.
 */
export const Bust = memo(function Bust({
  rig,
  size,
  images,
}: {
  rig: PuppetRig;
  size: number;
  images: ReturnType<typeof usePartImages> | null;
}) {
  const k = size / 62;
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <ArtContext.Provider value={images}>
        <Skin.Provider value={rig.skin}>
          <Group transform={[{ translateX: size * 0.47 - 3 * k }, { translateY: size * 0.5 + 92 * k }, { scale: k }]}>
            <HairLayer rig={rig} which="hairBack" />
            <BodyArt part={rig.torso} />
            <Shapes shapes={rig.outfit} />
            <BodyArt part={rig.head} />
            <Features rig={rig} />
            <Shapes shapes={rig.eyes} />
            <HairLayer rig={rig} which="hairFront" />
            <Shapes shapes={rig.headgear} />
            <OverHat rig={rig} />
          </Group>
        </Skin.Provider>
      </ArtContext.Provider>
    </Canvas>
  );
});

function PartGroup({ part, rotation, children }: { part: Part; rotation: SharedValue<{ rotate: number }[]>; children?: React.ReactNode }) {
  return (
    <Group origin={vec(part.pivot.x, part.pivot.y)} transform={rotation}>
      <BodyArt part={part} />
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
  /** Status visuals this character can show in this fight; omitted ones aren't drawn at all. */
  statusFx?: StatusFxUse;
}

const STAR = 'M0 -6L2 -2 6 -1 3 2 4 6 0 4 -4 6 -3 1 -6 -2 -2 -2Z';

function StunStar({ index, clock, cx, cy }: { index: number; clock: SharedValue<number>; cx: number; cy: number }) {
  const transform = useDerivedValue(() => {
    const a = clock.value / 260 + (index * Math.PI * 2) / 3;
    return [{ translateX: cx + Math.cos(a) * 20 }, { translateY: cy + Math.sin(a) * 6 }];
  });
  return (
    <Group transform={transform}>
      <Path path={svgPath(STAR)} style="stroke" strokeWidth={2} color="#22131b" />
      <Path path={svgPath(STAR)} color="#ffdc35" />
    </Group>
  );
}

/** Aim the rear sleeve at the fist painted on the miner's moving pickaxe. */
function SupportingArm({ rig, arm, wrist }: {
  rig: PuppetRig;
  arm: SharedValue<{ rotate: number }[]>;
  wrist: SharedValue<{ rotate: number }[]>;
}) {
  const grip = rig.rearGrip!;
  const shoulder = rig.armFront.pivot;
  const rear = rig.armBack.pivot;
  const pose = useDerivedValue(() => {
    const a = arm.value[0]!.rotate;
    const b = a + wrist.value[0]!.rotate;
    // Front shoulder to wrist (-6, -41), then wrist to rear grip.
    const x = shoulder.x - rear.x + (-6 - shoulder.x) * Math.cos(a) + (41 + shoulder.y) * Math.sin(a)
      + (grip.x + 6) * Math.cos(b) - (grip.y + 41) * Math.sin(b);
    const y = shoulder.y - rear.y + (-6 - shoulder.x) * Math.sin(a) - (41 + shoulder.y) * Math.cos(a)
      + (grip.x + 6) * Math.sin(b) + (grip.y + 41) * Math.cos(b);
    const dx = grip.x - rear.x;
    const dy = grip.y - rear.y;
    return [
      { rotate: Math.atan2(y, x) },
      { scaleX: Math.hypot(x, y) / Math.hypot(dx, dy) },
      { rotate: -Math.atan2(dy, dx) },
    ];
  });
  return <Group origin={vec(rear.x, rear.y)} transform={pose}><BodyArt part={rig.armBack} /></Group>;
}

/** Headgear that's thrown off when the fight changes phase (Grubbert's crown): `rig.phaseProp`. */
function PhaseProp({ anim, rig, transform }: {
  anim: PuppetAnim;
  rig: PuppetRig;
  transform: React.ComponentProps<typeof Group>['transform'];
}) {
  const worn = useDerivedValue(() => Number(anim.propToss.value === 0));
  const flying = useDerivedValue(() => Number(anim.propToss.value > 0 && anim.propToss.value < 1));
  const flight = useDerivedValue(() => {
    const t = anim.propToss.value;
    return [
      { translateX: -66 * t },
      { translateY: -110 - 46 * Math.sin(t * Math.PI) + 108 * t * t },
      { rotate: -t * 10 },
      { scale: 1.65 },
    ];
  });
  return (
    <>
      <Group opacity={worn} origin={vec(0, -110)} transform={transform}>
        <Shapes shapes={rig.headgear} />
      </Group>
      <Group opacity={flying} transform={flight}>
        <Sprite id={rig.phaseProp!} tint={null} />
      </Group>
    </>
  );
}

export function Puppet({ rig, anim, clock, facing, sceneScale, size = 1, statusFx }: PuppetProps) {
  const phase = rig.idlePhase;
  const place = buildPlacement(rig);
  const hipY = place?.hipY ?? rig.torso.pivot.y;
  const s = rig.scale * sceneScale * size;

  const flying = !!rig.flying;
  const world = useDerivedValue(() => {
    const tremble = anim.charge.value * Math.sin(clock.value / 22) * 1.6;
    const shove = anim.nudge.value - anim.hit.value * 14 - anim.dodge.value * 34;
    // Flyers hover off the floor with a slow bob, and drop to it when they fall.
    const hover = flying ? (16 + Math.sin(clock.value / 380 + phase) * 6) * (1 - anim.dead.value) : 0;
    return [
      { translateX: anim.posX.value + facing * shove * sceneScale + tremble },
      {
        translateY:
          anim.posY.value -
          (hover + anim.hop.value + anim.dodge.value * 10 + Math.abs(Math.sin(clock.value / 105)) * 13 * anim.tantrum.value) * sceneScale,
      },
      { scaleX: facing * s },
      { scaleY: s },
    ];
  });

  // Fall over backwards, pivoting on the heels, and settle slightly into the floor.
  const deathTilt = useDerivedValue(() => [{ translateY: -10 * anim.dead.value }, { rotate: (-anim.dead.value * Math.PI) / 2 }]);

  const tint = useDerivedValue(() => {
    const f = anim.flash.value;
    const g = anim.glow.value;
    const c = anim.chill.value;
    const k = 1 - f;
    // prettier-ignore
    return [
      k * (1 - 0.35 * g) * (1 - 0.22 * c), 0, 0, 0, f,
      0, k * (1 - 0.1 * c), 0, 0, f + 0.3 * g + 0.04 * c,
      0, 0, k * (1 - 0.35 * g), 0, f + 0.14 * c,
      0, 0, 0, 1 - 0.5 * anim.ghost.value, 0,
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
  // Keep the grip closed around its item as the elbow winds up. The bow stays upright.
  const ranged = !!rig.ranged;
  const wrist = useDerivedValue(() => [
    { rotate: ranged ? -anim.arm.value : Math.max(0, -anim.arm.value - 0.6) * 0.86 + anim.charge.value * 2.1 + anim.cheer.value * 1.7 },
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

  // Eyes widen before big hits, and blink now and then (a different rhythm per character).
  const eyeScale = useDerivedValue(() => {
    const k = 1 + anim.eyes.value * 0.7;
    const cycle = (clock.value + phase * 1700) % 4300;
    const blink = cycle < 70 ? 1 - cycle / 70 : cycle < 150 ? (cycle - 70) / 80 : 1;
    return [{ scaleX: k }, { scaleY: k * (0.1 + 0.9 * blink) }];
  });
  const illustrated = !!rig.wide;
  const expression = useDerivedValue(() => {
    if (anim.dead.value > 0.25) return 'dead';
    if (!illustrated) return 'open';
    if (anim.stun.value > 0.5) return 'dizzy';
    if (anim.hit.value > 0.3) return 'hurt';
    if (anim.cheer.value > 0.3) return 'happy';
    if (anim.eyes.value > 0.5) return 'wide';
    return anim.lowHp.value > 0.5 ? 'worried' : 'open';
  });
  const eyesOpacity = useDerivedValue(() => Number(expression.value === 'open'));
  const wide = useDerivedValue(() => Number(expression.value === 'wide'));
  const hurt = useDerivedValue(() => Number(expression.value === 'hurt'));
  const dizzy = useDerivedValue(() => Number(expression.value === 'dizzy'));
  const happy = useDerivedValue(() => Number(expression.value === 'happy'));
  const worried = useDerivedValue(() => Number(expression.value === 'worried'));
  const rage = useDerivedValue(() => Number(anim.tantrum.value > 0.3 && anim.dead.value < 0.1));
  const attached = useDerivedValue(() => Number(anim.dead.value <= 0.14));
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
      { translateX: -d * 50 + slip * 7 },
      { translateY: -arc * 60 + d * 4 - bounce + slip * 14 },
      { rotate: -d * Math.PI * 3 + wobble + slip * 0.08 },
      { scale: 1 + slip * 0.12 },
    ];
  });

  // The tooth: up, spinning, then down to the floor.
  const tooth = useDerivedValue(() => {
    const d = Math.max(0, (anim.dead.value - 0.12) / 0.88);
    return [{ translateX: 10 - d * 60 }, { translateY: -79 - Math.sin(d * Math.PI) * 80 + d * 76 }, { rotate: d * 14 }];
  });
  const toothOpacity = useDerivedValue(() => (anim.dead.value > 0.14 ? 1 : 0));

  // Stun stars orbit the head.
  const starOpacity = useDerivedValue(() => anim.stun.value);

  return (
    <Skin.Provider value={rig.skin}>
      <Group transform={world}>
        <LandingDust anim={anim} />
        <Group
          layer={
            <Paint>
              <ColorMatrix matrix={tint} />
            </Paint>
          }
        >
          <Group transform={deathTilt}>
            <Group origin={vec(0, hipY)} transform={upper}>
              <Group transform={place?.torso}>
                <Shapes shapes={rig.cape} />
              </Group>
              {rig.appearance?.hairBack && (
                <Group transform={place?.head}>
                  <Group origin={vec(rig.head.pivot.x, rig.head.pivot.y)} transform={head}>
                    <HairLayer rig={rig} which="hairBack" />
                  </Group>
                </Group>
              )}
            </Group>
            <Group transform={place?.legBack}>
              <PartGroup part={rig.legBack} rotation={legBack} />
            </Group>
            <Group origin={vec(0, hipY)} transform={upper}>
              <Group transform={place?.armBack}>
                {rig.rearGrip ? (
                  <SupportingArm rig={rig} arm={armFront} wrist={wrist} />
                ) : (
                  <PartGroup part={rig.armBack} rotation={armBack}>
                    <Shapes shapes={rig.offHand} />
                  </PartGroup>
                )}
              </Group>
            </Group>
            <Group transform={place?.legFront}>
              <PartGroup part={rig.legFront} rotation={legFront} />
            </Group>
            <Group origin={vec(0, hipY)} transform={upper}>
              <Group transform={place?.torso}>
                <BodyArt part={rig.torso} />
                <Shapes shapes={rig.outfit} />
              </Group>
              <Group transform={place?.head}>
              <PartGroup part={rig.head} rotation={head}>
                <Features rig={rig} />
                <Group opacity={rage}>
                  <Shapes shapes={rig.rage} />
                </Group>
                <Group opacity={attached}>
                  <Shapes shapes={rig.tooth} />
                </Group>
                <Group opacity={hurt}>
                  <Shapes shapes={rig.hurt} />
                </Group>
                <Group opacity={dizzy}>
                  <Shapes shapes={rig.dizzy} />
                </Group>
                <Group opacity={happy}>
                  <Shapes shapes={rig.happy} />
                </Group>
                <Group opacity={worried}>
                  <Shapes shapes={rig.worried} />
                </Group>
                <Group origin={vec(rig.eyeCenter.x, rig.eyeCenter.y)} transform={eyeScale}>
                  <Group opacity={wide}>
                    <Shapes shapes={rig.wide} />
                  </Group>
                  <Group opacity={eyesOpacity}>
                    <Shapes shapes={rig.eyes} />
                  </Group>
                </Group>
                <Group opacity={deadEyesOpacity}>
                  <Shapes shapes={rig.deadEyes} />
                </Group>
                <HairLayer rig={rig} which="hairFront" />
                {rig.phaseProp ? (
                  <PhaseProp anim={anim} rig={rig} transform={headgear} />
                ) : rig.headgear && (
                  <Group origin={vec(0, -110)} transform={headgear}>
                    <Shapes shapes={rig.headgear} />
                  </Group>
                )}
                <OverHat rig={rig} />
                <Group opacity={starOpacity}>
                  {[0, 1, 2].map((i) => (
                    <StunStar key={i} index={i} clock={clock} cx={rig.eyeCenter.x - 6} cy={rig.eyeCenter.y - 26} />
                  ))}
                </Group>
              </PartGroup>
              </Group>
              <Group transform={place?.armFront}>
              <PartGroup part={rig.armFront} rotation={armFront}>
                <Group origin={vec(-6, rig.losesTooth ? -41 : -49)} transform={rig.grip ? wrist : undefined}>
                  <Shapes shapes={rig.mainHand} />
                  <Shapes shapes={rig.grip} />
                </Group>
              </PartGroup>
              </Group>
            </Group>
          </Group>
        </Group>
        {rig.losesTooth && (
          <Group opacity={toothOpacity} transform={tooth}>
            {rig.tooth ? (
              <Group transform={[{ translateX: -10 }, { translateY: 79 }]}>
                <Shapes shapes={rig.tooth} />
              </Group>
            ) : (
              <RoundedRect x={-2.5} y={-3} width={5} height={6} r={1}>
                <Outlined color="#f5f0dc" />
              </RoundedRect>
            )}
          </Group>
        )}
        {statusFx && (statusFx.burn || statusFx.blind || statusFx.barrier) && (
          <StatusFx anim={anim} clock={clock} height={rig.height} use={statusFx} />
        )}
      </Group>
    </Skin.Provider>
  );
}

const FLAME = 'M0 0Q-7 -4 -5 -12Q-3 -9 -1 -10Q-2 -17 3 -22Q2 -14 6 -11Q8 -6 5 0Z';

/** Status visuals drawn on the character: flames, a blinding dust swirl, a magic bubble. */
export interface StatusFxUse {
  burn?: boolean;
  blind?: boolean;
  barrier?: boolean;
}

function StatusFx({ anim, clock, height, use }: { anim: PuppetAnim; clock: SharedValue<number>; height: number; use: StatusFxUse }) {
  const burnOpacity = useDerivedValue(() => anim.burn.value * (1 - anim.dead.value));
  const blindOpacity = useDerivedValue(() => anim.blind.value * (1 - anim.dead.value));
  const barrierOpacity = useDerivedValue(() => anim.barrier.value * (0.75 + Math.sin(clock.value / 160) * 0.15));
  const swirl = useDerivedValue(() => [{ translateY: -height - 4 }, { rotate: clock.value / 260 }, { scaleY: 0.45 }]);
  const bubble = useDerivedValue(() => [{ translateY: -height * 0.5 }, { scale: 0.9 + anim.barrier.value * 0.1 + Math.sin(clock.value / 300) * 0.015 }]);
  return (
    <>
      {use.burn && (
      <Group opacity={burnOpacity}>
        {[
          [-14, -18, 0],
          [10, -34, 1.7],
          [-4, -52, 3.1],
        ].map(([x, y, ph], i) => (
          <Flame key={i} clock={clock} x={x!} y={y!} phase={ph!} />
        ))}
      </Group>
      )}
      {use.blind && (
      <Group opacity={blindOpacity} transform={swirl}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Circle key={i} cx={Math.cos((i / 5) * Math.PI * 2) * 20} cy={Math.sin((i / 5) * Math.PI * 2) * 20} r={3 + (i % 2)} color="#e9cf8a" />
        ))}
      </Group>
      )}
      {use.barrier && (
      <Group opacity={barrierOpacity} transform={bubble}>
        <Oval x={-48} y={-height * 0.62} width={96} height={height * 1.24} color="#9b5cff33" />
        <Oval x={-48} y={-height * 0.62} width={96} height={height * 1.24} color="#d9c2ff" style="stroke" strokeWidth={2.5} />
        <Path path={svgPath(`M-30 ${-height * 0.4}Q-20 ${-height * 0.55} 0 ${-height * 0.58}`)} color="#ffffffaa" style="stroke" strokeWidth={3} />
      </Group>
      )}
    </>
  );
}

function Flame({ clock, x, y, phase }: { clock: SharedValue<number>; x: number; y: number; phase: number }) {
  const transform = useDerivedValue(() => {
    const f = Math.sin(clock.value / 70 + phase);
    return [{ translateX: x }, { translateY: y }, { scaleX: 1 + f * 0.15 }, { scaleY: 1.1 + Math.cos(clock.value / 55 + phase) * 0.25 }];
  });
  return (
    <Group transform={transform}>
      <Path path={svgPath(FLAME)} color="#3a0f08" style="stroke" strokeWidth={1.6} />
      <Path path={svgPath(FLAME)} color="#ff7a1a" />
      <Path path={svgPath(FLAME)} color="#ffd35a" transform={[{ translateY: -1 }, { scale: 0.55 }]} />
    </Group>
  );
}

function LandingDust({ anim }: { anim: PuppetAnim }) {
  const p = useDerivedValue(() => Math.max(0, Math.min(1, (anim.dead.value - 0.72) / 0.28)));
  const opacity = useDerivedValue(() => Math.sin(p.value * Math.PI) * 0.8);
  const transform = useDerivedValue(() => [{ translateX: -52 }, { translateY: -9 * p.value }, { scale: 0.4 + p.value }]);
  return (
    <Group opacity={opacity} transform={transform}>
      <Path color="#e5b97f" path={svgPath('M-25 0Q-31 -9 -19 -9Q-14 -22 -3 -12Q6 -21 12 -9Q25 -10 23 0Z')} />
      <Circle cx={-34} cy={-11} r={3} color="#e5b97f" />
    </Group>
  );
}

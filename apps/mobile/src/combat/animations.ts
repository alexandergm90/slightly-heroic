import { useMemo } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

type BoneState = { kind: 'pile' | 'split'; from: number; until: number } | { kind: 'break' | 'rise' };

/**
 * Animation channels for one puppet. Combat events trigger these; the puppet
 * derives its part transforms from them on the UI thread.
 *
 * All durations are in battle-ms and get divided by the playback speed.
 */
export interface PuppetAnim {
  /** Screen position of the feet. Characters walk by animating these. */
  posX: SharedValue<number>;
  posY: SharedValue<number>;
  /** 1 while walking (drives the leg scissor). */
  moving: SharedValue<number>;
  /** Upper-body lean: negative = leaning back (wind-up), positive = into the hit. */
  lean: SharedValue<number>;
  /** Extra rotation (radians) on the weapon arm. Negative = raised forward. */
  arm: SharedValue<number>;
  /** Extra rotation on the off-hand (shield) arm. */
  offArm: SharedValue<number>;
  /** Quick forward nudge (px) on the impact frame. */
  nudge: SharedValue<number>;
  /** 0..1(+) recoil from being hit. */
  hit: SharedValue<number>;
  /** 0..1 white flash on hit. */
  flash: SharedValue<number>;
  /** 0..1 green glow on heal. */
  glow: SharedValue<number>;
  /** 0..1 wide eyes (before a crit, when something big is coming). */
  eyes: SharedValue<number>;
  /** 0..1 charging a special: weapon high, trembling. */
  charge: SharedValue<number>;
  /** 1 while stunned: stars circle the head. */
  stun: SharedValue<number>;
  /** 0..1 quick hop back out of the way. */
  dodge: SharedValue<number>;
  /** 0..1 dramatic collapse. */
  dead: SharedValue<number>;
  bones: SharedValue<BoneState | null>;
  boneFx: SharedValue<number>;
  /** Vertical hop in px (victory). */
  hop: SharedValue<number>;
  /** 0..1 arm raised in celebration. */
  cheer: SharedValue<number>;
  /** 0..1 royal tantrum: stomping, flailing, crown bouncing. */
  tantrum: SharedValue<number>;
  /** 0..1 crown slid down over the eyes (interrupted mid-tantrum). */
  crownSlip: SharedValue<number>;
  propToss: SharedValue<number>;
  /** 1 while below 30% HP: worried face. */
  lowHp: SharedValue<number>;
  /** Status visuals, 0..1: on fire, frosted (blue tint), blinded (dust swirl), evasive (see-through), shielded (bubble). */
  burn: SharedValue<number>;
  chill: SharedValue<number>;
  blind: SharedValue<number>;
  ghost: SharedValue<number>;
  barrier: SharedValue<number>;
}

const CHANNELS = [
  'moving',
  'lean',
  'arm',
  'offArm',
  'nudge',
  'hit',
  'flash',
  'glow',
  'eyes',
  'charge',
  'stun',
  'dodge',
  'dead',
  'boneFx',
  'hop',
  'cheer',
  'tantrum',
  'crownSlip',
  'propToss',
  'lowHp',
  'burn',
  'chill',
  'blind',
  'ghost',
  'barrier',
] as const;

export function usePuppetAnim(): PuppetAnim {
  const posX = useSharedValue(0);
  const posY = useSharedValue(0);
  const moving = useSharedValue(0);
  const lean = useSharedValue(0);
  const arm = useSharedValue(0);
  const offArm = useSharedValue(0);
  const nudge = useSharedValue(0);
  const hit = useSharedValue(0);
  const flash = useSharedValue(0);
  const glow = useSharedValue(0);
  const eyes = useSharedValue(0);
  const charge = useSharedValue(0);
  const stun = useSharedValue(0);
  const dodge = useSharedValue(0);
  const dead = useSharedValue(0);
  const bones = useSharedValue<BoneState | null>(null);
  const boneFx = useSharedValue(0);
  const hop = useSharedValue(0);
  const cheer = useSharedValue(0);
  const tantrum = useSharedValue(0);
  const crownSlip = useSharedValue(0);
  const propToss = useSharedValue(0);
  const lowHp = useSharedValue(0);
  const burn = useSharedValue(0);
  const chill = useSharedValue(0);
  const blind = useSharedValue(0);
  const ghost = useSharedValue(0);
  const barrier = useSharedValue(0);
  // Stable identity, so effects that depend on it don't restart every render.
  return useMemo(
    () => ({
      posX,
      posY,
      moving,
      lean,
      arm,
      offArm,
      nudge,
      hit,
      flash,
      glow,
      eyes,
      charge,
      stun,
      dodge,
      dead,
      bones,
      boneFx,
      hop,
      cheer,
      tantrum,
      lowHp,
      crownSlip,
      propToss,
      burn,
      chill,
      blind,
      ghost,
      barrier,
    }),
    // prettier-ignore
    [posX, posY, moving, lean, arm, offArm, nudge, hit, flash, glow, eyes, charge, stun, dodge, dead, bones, boneFx, hop, cheer, tantrum, crownSlip, propToss, lowHp,
      burn, chill, blind, ghost, barrier],
  );
}

export function resetPuppet(a: PuppetAnim, x: number, y: number): void {
  a.bones.value = null;
  for (const key of CHANNELS) {
    cancelAnimation(a[key]);
    a[key].value = 0;
  }
  cancelAnimation(a.posX);
  cancelAnimation(a.posY);
  a.posX.value = x;
  a.posY.value = y;
}

const t = (ms: number, speed: number) => Math.max(16, ms / speed);

/** Walk to a spot. Returns nothing; legs scissor while moving. */
export function walkTo(a: PuppetAnim, x: number, y: number, ms: number, speed: number): void {
  const d = t(ms, speed);
  a.posX.value = withTiming(x, {
    duration: d,
    easing: Easing.inOut(Easing.quad),
  });
  a.posY.value = withTiming(y, {
    duration: d,
    easing: Easing.inOut(Easing.quad),
  });
  a.moving.value = withSequence(withTiming(1, { duration: 40 }), withDelay(Math.max(0, d - 80), withTiming(0, { duration: 80 })));
}

/**
 * Melee swing timed so the weapon connects exactly `windupMs` from now:
 * lean back and raise (70%), snap forward (30%) = impact frame, hold, settle.
 * `power` > 1 exaggerates everything (Heavy Swing, specials).
 */
export function playMeleeSwing(a: PuppetAnim, windupMs: number, speed: number, power = 1): void {
  const back = t(windupMs * 0.7, speed);
  const snap = t(windupMs * 0.3, speed);
  const hold = t(110 * power, speed);
  const settle = t(320, speed);
  a.lean.value = withSequence(
    withTiming(-0.9 * power, {
      duration: back,
      easing: Easing.out(Easing.quad),
    }),
    withTiming(0.55 * power, {
      duration: snap,
      easing: Easing.in(Easing.cubic),
    }),
    withDelay(hold, withTiming(0, { duration: settle, easing: Easing.inOut(Easing.quad) })),
  );
  a.arm.value = withSequence(
    withTiming(-2.4 - 0.4 * (power - 1), {
      duration: back,
      easing: Easing.out(Easing.quad),
    }),
    withTiming(-0.3, { duration: snap, easing: Easing.in(Easing.cubic) }),
    withDelay(hold, withTiming(0, { duration: settle })),
  );
  a.nudge.value = withSequence(
    withDelay(
      back,
      withTiming(10 * power, {
        duration: snap,
        easing: Easing.in(Easing.quad),
      }),
    ),
    withDelay(hold, withTiming(0, { duration: settle })),
  );
}

/** Shield Bash: shove the off-hand forward with the whole body. */
export function playShieldBash(a: PuppetAnim, windupMs: number, speed: number): void {
  const back = t(windupMs * 0.6, speed);
  const snap = t(windupMs * 0.4, speed);
  const settle = t(300, speed);
  a.lean.value = withSequence(
    withTiming(-0.5, { duration: back }),
    withTiming(0.8, { duration: snap, easing: Easing.in(Easing.cubic) }),
    withDelay(t(120, speed), withTiming(0, { duration: settle })),
  );
  a.offArm.value = withSequence(
    withTiming(0.4, { duration: back }),
    withTiming(-1.5, { duration: snap, easing: Easing.in(Easing.cubic) }),
    withDelay(t(120, speed), withTiming(0, { duration: settle })),
  );
  a.nudge.value = withSequence(
    withDelay(back, withTiming(18, { duration: snap, easing: Easing.in(Easing.quad) })),
    withDelay(t(120, speed), withTiming(0, { duration: settle })),
  );
}

/** Off-hand stab (second dagger): the back arm winds up and jabs forward. */
export function playOffSwing(a: PuppetAnim, windupMs: number, speed: number): void {
  const back = t(windupMs * 0.65, speed);
  const snap = t(Math.max(60, windupMs * 0.35), speed);
  a.offArm.value = withSequence(
    withTiming(0.7, { duration: back, easing: Easing.out(Easing.quad) }),
    withTiming(-1.7, { duration: snap, easing: Easing.in(Easing.cubic) }),
    withDelay(t(80, speed), withTiming(0, { duration: t(220, speed) })),
  );
  a.lean.value = withSequence(
    withTiming(-0.25, { duration: back }),
    withTiming(0.55, { duration: snap, easing: Easing.in(Easing.cubic) }),
    withDelay(t(80, speed), withTiming(0, { duration: t(260, speed) })),
  );
  a.nudge.value = withSequence(
    withDelay(back, withTiming(10, { duration: snap })),
    withDelay(t(80, speed), withTiming(0, { duration: t(260, speed) })),
  );
}

/** Dirty Trick: a quick underhand fling from the off hand. */
export function playThrow(a: PuppetAnim, windupMs: number, speed: number): void {
  const back = t(windupMs * 0.6, speed);
  const snap = t(windupMs * 0.4, speed);
  a.offArm.value = withSequence(
    withTiming(1.2, { duration: back }),
    withTiming(-1.9, { duration: snap, easing: Easing.out(Easing.cubic) }),
    withDelay(t(160, speed), withTiming(0, { duration: t(260, speed) })),
  );
  a.lean.value = withSequence(withTiming(-0.3, { duration: back }), withTiming(0.4, { duration: snap }), withTiming(0, { duration: t(300, speed) }));
}

/**
 * Spellcasting: staff raised, leaning back while the spell gathers, then thrust forward on release.
 * `releaseMs` is when the spell leaves the staff (battle-ms after the windup starts).
 */
export function playCast(a: PuppetAnim, windupMs: number, releaseMs: number, speed: number, big = false): void {
  const gather = t(Math.max(60, releaseMs), speed);
  const hold = t(Math.max(0, windupMs - releaseMs), speed);
  a.arm.value = withSequence(
    withTiming(big ? -2.1 : -1.5, { duration: gather, easing: Easing.out(Easing.quad) }),
    withTiming(-0.9, { duration: t(90, speed), easing: Easing.in(Easing.cubic) }),
    withDelay(hold + t(120, speed), withTiming(0, { duration: t(320, speed) })),
  );
  a.lean.value = withSequence(
    withTiming(big ? -0.55 : -0.3, { duration: gather }),
    withTiming(0.4, { duration: t(90, speed) }),
    withDelay(hold + t(120, speed), withTiming(0, { duration: t(320, speed) })),
  );
  a.offArm.value = withSequence(
    withTiming(-0.9, { duration: gather }),
    withDelay(hold + t(200, speed), withTiming(0, { duration: t(320, speed) })),
  );
  if (big) a.eyes.value = withSequence(withTiming(1, { duration: gather }), withTiming(0, { duration: t(300, speed) }));
}

/** Fade a status visual in or out. */
export function setStatusFx(a: PuppetAnim, key: 'burn' | 'chill' | 'blind' | 'ghost' | 'barrier', on: boolean, speed: number): void {
  a[key].value = withTiming(on ? 1 : 0, { duration: t(on ? 160 : 260, speed) });
}

/** Second Wind: a deep breath, a flex, a green glow. */
export function playSecondWind(a: PuppetAnim, windupMs: number, speed: number): void {
  const w = t(windupMs, speed);
  a.lean.value = withSequence(withTiming(-0.5, { duration: w }), withTiming(0, { duration: t(300, speed) }));
  a.cheer.value = withSequence(withTiming(0.6, { duration: w }), withDelay(t(200, speed), withTiming(0, { duration: t(300, speed) })));
}

/** Draw the bow; the arrow is released `flightMs` before impact. */
export function playBowDraw(a: PuppetAnim, windupMs: number, flightMs: number, speed: number): void {
  const draw = t(windupMs - flightMs, speed);
  a.arm.value = withSequence(
    withTiming(-1.45, {
      duration: draw * 0.4,
      easing: Easing.out(Easing.quad),
    }),
    withTiming(-1.55, { duration: draw * 0.6 }),
    withTiming(-1.2, { duration: t(60, speed) }),
    withDelay(t(200, speed), withTiming(0, { duration: t(300, speed) })),
  );
  a.lean.value = withSequence(
    withTiming(-0.35, { duration: draw }),
    withTiming(0.15, { duration: t(60, speed) }),
    withDelay(t(200, speed), withTiming(0, { duration: t(300, speed) })),
  );
}

/** Telegraphed special: weapon up, trembling, for the whole charge. */
export function playCharge(a: PuppetAnim, chargeMs: number, speed: number): void {
  a.charge.value = withTiming(1, {
    duration: t(chargeMs, speed),
    easing: Easing.out(Easing.quad),
  });
  a.eyes.value = withTiming(1, { duration: t(400, speed) });
}

/** The special lands: the charge releases into an exaggerated swing. */
export function releaseCharge(a: PuppetAnim, speed: number): void {
  a.charge.value = withTiming(0, {
    duration: t(120, speed),
    easing: Easing.in(Easing.cubic),
  });
  a.eyes.value = withTiming(0, { duration: t(300, speed) });
  a.lean.value = withSequence(
    withTiming(1, { duration: t(90, speed), easing: Easing.in(Easing.cubic) }),
    withDelay(t(200, speed), withTiming(0, { duration: t(380, speed) })),
  );
  a.nudge.value = withSequence(
    withTiming(22, { duration: t(90, speed) }),
    withDelay(t(200, speed), withTiming(0, { duration: t(380, speed) })),
  );
}

/**
 * A royal tantrum: stomping and flailing for the whole charge, then one big
 * jump that lands exactly on the impact (the ground slam).
 */
export function playTantrum(a: PuppetAnim, chargeMs: number, speed: number): void {
  const total = t(chargeMs, speed);
  const jump = Math.min(total * 0.45, t(520, speed));
  a.charge.value = withTiming(0.55, { duration: t(400, speed) });
  a.eyes.value = withTiming(1, { duration: t(300, speed) });
  a.tantrum.value = withSequence(
    withTiming(1, { duration: t(200, speed) }),
    withDelay(Math.max(0, total - jump - t(200, speed)), withTiming(0, { duration: t(120, speed) })),
  );
  a.hop.value = withSequence(
    withDelay(
      total - jump,
      withTiming(46, {
        duration: jump * 0.62,
        easing: Easing.out(Easing.quad),
      }),
    ),
    withTiming(0, { duration: jump * 0.38, easing: Easing.in(Easing.cubic) }),
  );
}

/** Interrupted mid-tantrum: the crown drops over the eyes until the stun wears off. */
export function playCrownSlip(a: PuppetAnim, speed: number): void {
  a.tantrum.value = withTiming(0, { duration: t(120, speed) });
  cancelAnimation(a.hop);
  a.hop.value = withTiming(0, {
    duration: t(160, speed),
    easing: Easing.in(Easing.quad),
  });
  a.crownSlip.value = withTiming(1, {
    duration: t(260, speed),
    easing: Easing.bounce,
  });
}

export function restoreCrown(a: PuppetAnim, speed: number): void {
  a.crownSlip.value = withTiming(0, {
    duration: t(300, speed),
    easing: Easing.out(Easing.back(2)),
  });
}

export function cancelAttack(a: PuppetAnim, speed: number): void {
  for (const ch of [a.lean, a.arm, a.offArm, a.nudge, a.charge, a.eyes, a.tantrum]) {
    cancelAnimation(ch);
    ch.value = withTiming(0, { duration: t(220, speed) });
  }
}

export function playEyesWiden(a: PuppetAnim, windupMs: number, speed: number): void {
  a.eyes.value = withSequence(
    withTiming(1, { duration: t(windupMs * 0.6, speed) }),
    withDelay(t(windupMs * 0.4 + 250, speed), withTiming(0, { duration: t(300, speed) })),
  );
}

/** Recoil. `pauseMs` holds the impact frame first (hit-pause on crits and slams). */
export function playHit(a: PuppetAnim, speed: number, strength = 1, pauseMs = 0): void {
  a.hit.value = withDelay(
    t(pauseMs, speed) * (pauseMs > 0 ? 1 : 0),
    withSequence(
      withTiming(strength, {
        duration: t(60, speed),
        easing: Easing.out(Easing.quad),
      }),
      withTiming(0, {
        duration: t(320, speed),
        easing: Easing.out(Easing.back(2)),
      }),
    ),
  );
  // A soft, short tint rather than a full-body white-out.
  a.flash.value = withSequence(
    withTiming(0.4 + 0.1 * Math.min(strength, 2), { duration: t(30, speed) }),
    withTiming(0, { duration: t(130, speed) }),
  );
}

export function playBlock(a: PuppetAnim, speed: number): void {
  a.offArm.value = withSequence(
    withTiming(-1.3, { duration: t(70, speed) }),
    withDelay(t(220, speed), withTiming(0, { duration: t(250, speed) })),
  );
  a.hit.value = withSequence(withTiming(0.35, { duration: t(60, speed) }), withTiming(0, { duration: t(250, speed) }));
}

export function playDodge(a: PuppetAnim, speed: number): void {
  a.dodge.value = withSequence(
    withTiming(1, { duration: t(110, speed), easing: Easing.out(Easing.quad) }),
    withDelay(
      t(160, speed),
      withTiming(0, {
        duration: t(300, speed),
        easing: Easing.inOut(Easing.quad),
      }),
    ),
  );
}

export function playHeal(a: PuppetAnim, speed: number): void {
  a.glow.value = withSequence(withTiming(0.8, { duration: t(120, speed) }), withTiming(0, { duration: t(700, speed) }));
}

export function setStunned(a: PuppetAnim, stunned: boolean, speed: number): void {
  a.stun.value = withTiming(stunned ? 1 : 0, {
    duration: t(stunned ? 120 : 250, speed),
  });
}

/** Let the last burst finish even when the killing blow stops the battle clock. */
export function playBones(a: PuppetAnim, state: BoneState, speed: number) {
  a.bones.value = state;
  a.boneFx.value = 0;
  a.boneFx.value = withTiming(1, { duration: t(state.kind === 'split' ? 760 : 540, speed), easing: Easing.linear });
}

export function playDeath(a: PuppetAnim, speed: number): void {
  for (const ch of [a.arm, a.offArm, a.lean, a.nudge, a.charge, a.stun, a.moving, a.tantrum, a.crownSlip, a.hop]) {
    cancelAnimation(ch);
    ch.value = withTiming(0, { duration: t(200, speed) });
  }
  a.eyes.value = withSequence(withTiming(1, { duration: t(80, speed) }), withDelay(t(200, speed), withTiming(0, { duration: 100 })));
  // A brief, wobbly stagger, then down.
  a.dead.value = withSequence(
    withTiming(0.12, { duration: t(160, speed) }),
    withTiming(0.04, { duration: t(160, speed) }),
    withTiming(1, { duration: t(900, speed), easing: Easing.bounce }),
  );
}

export function playVictory(a: PuppetAnim): void {
  a.cheer.value = withTiming(1, {
    duration: 300,
    easing: Easing.out(Easing.back(2)),
  });
  a.hop.value = withDelay(
    200,
    withRepeat(
      withSequence(
        withTiming(16, { duration: 170, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) }),
        withTiming(0, { duration: 260 }),
      ),
      -1,
    ),
  );
}

/** Run in, wait for the hit to land, run home: for enemies not already toe-to-toe with the hero. */
export function lungeAndReturn(
  a: PuppetAnim,
  dest: { x: number; y: number },
  home: { x: number; y: number },
  windupMs: number,
  holdMs: number,
  speed: number,
): void {
  const go = t(windupMs * 0.55, speed);
  const hold = t(windupMs * 0.45 + holdMs, speed);
  const back = t(380, speed);
  a.posX.value = withSequence(
    withTiming(dest.x, { duration: go, easing: Easing.out(Easing.quad) }),
    withDelay(hold, withTiming(home.x, { duration: back, easing: Easing.inOut(Easing.quad) })),
  );
  a.posY.value = withSequence(
    withTiming(dest.y, { duration: go, easing: Easing.out(Easing.quad) }),
    withDelay(hold, withTiming(home.y, { duration: back, easing: Easing.inOut(Easing.quad) })),
  );
  a.moving.value = withSequence(
    withTiming(1, { duration: 30 }),
    withDelay(go - 30, withTiming(0, { duration: 60 })),
    withDelay(hold - 60, withTiming(1, { duration: 30 })),
    withDelay(back - 30, withTiming(0, { duration: 60 })),
  );
}

/** One arrow in flight per archer. */
export interface ProjectileAnim {
  progress: SharedValue<number>;
  from: SharedValue<{ x: number; y: number }>;
  to: SharedValue<{ x: number; y: number }>;
  /** What is flying: 0 arrow, 1 magic bolt, 2 fireball. */
  look: SharedValue<number>;
}

export type ProjectileLook = 'arrow' | 'bolt' | 'fireball' | 'dynamite';
const LOOKS: Record<ProjectileLook, number> = { arrow: 0, bolt: 1, fireball: 2, dynamite: 3 };

export function useProjectileAnim(): ProjectileAnim {
  const progress = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0 });
  const to = useSharedValue({ x: 0, y: 0 });
  const look = useSharedValue(0);
  return useMemo(() => ({ progress, from, to, look }), [progress, from, to, look]);
}

export const ARROW_FLIGHT_MS = 280;

export function fireArrow(
  p: ProjectileAnim,
  from: { x: number; y: number },
  to: { x: number; y: number },
  releaseInMs: number,
  speed: number,
  look: ProjectileLook = 'arrow',
  flightMs = ARROW_FLIGHT_MS,
): void {
  p.from.value = from;
  p.to.value = to;
  p.look.value = LOOKS[look];
  cancelAnimation(p.progress);
  p.progress.value = 0;
  p.progress.value = withSequence(
    withDelay(
      t(releaseInMs, speed),
      withTiming(1, {
        duration: t(flightMs, speed),
        easing: Easing.linear,
      }),
    ),
    withTiming(0, { duration: 0 }),
  );
}

export function resetProjectile(p: ProjectileAnim): void {
  cancelAnimation(p.progress);
  p.progress.value = 0;
}

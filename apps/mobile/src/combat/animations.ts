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

/**
 * Animation channels for one puppet. Combat events trigger these; the puppet
 * derives its part transforms from them on the UI thread.
 */
export interface PuppetAnim {
  /** 0 = home position, 1 = in melee range of the target. */
  lunge: SharedValue<number>;
  /** Extra rotation (radians) on the weapon arm. Negative = raised forward. */
  arm: SharedValue<number>;
  /** 0..1 recoil from being hit. */
  hit: SharedValue<number>;
  /** 0..1 white flash on hit. */
  flash: SharedValue<number>;
  /** 0..1 dramatic collapse. */
  dead: SharedValue<number>;
  /** Vertical hop in px (victory). */
  hop: SharedValue<number>;
  /** 0..1 arm raised in celebration. */
  cheer: SharedValue<number>;
}

const CHANNELS = ['lunge', 'arm', 'hit', 'flash', 'dead', 'hop', 'cheer'] as const;

export function usePuppetAnim(): PuppetAnim {
  const lunge = useSharedValue(0);
  const arm = useSharedValue(0);
  const hit = useSharedValue(0);
  const flash = useSharedValue(0);
  const dead = useSharedValue(0);
  const hop = useSharedValue(0);
  const cheer = useSharedValue(0);
  // Stable identity, so effects that depend on it don't restart every render.
  return useMemo(
    () => ({ lunge, arm, hit, flash, dead, hop, cheer }),
    [lunge, arm, hit, flash, dead, hop, cheer],
  );
}

export function resetPuppet(a: PuppetAnim): void {
  for (const key of CHANNELS) {
    cancelAnimation(a[key]);
    a[key].value = 0;
  }
}

/**
 * Time from the start of the melee animation to the moment the weapon
 * connects. The playback schedules the animation this long before the
 * engine's ATTACK timestamp so the hit lands exactly on the event.
 */
export const MELEE_IMPACT_MS = 380;

export function playMeleeAttack(a: PuppetAnim): void {
  // Run in, hold while swinging, jog back.
  a.lunge.value = withSequence(
    withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }),
    withDelay(220, withTiming(0, { duration: 320, easing: Easing.inOut(Easing.quad) })),
  );
  // Wind up over the head, then whack. 170 + 150 + 60 = MELEE_IMPACT_MS.
  a.arm.value = withSequence(
    withDelay(170, withTiming(-2.5, { duration: 150, easing: Easing.out(Easing.quad) })),
    withTiming(-0.35, { duration: 60, easing: Easing.in(Easing.quad) }),
    withDelay(140, withTiming(0, { duration: 260 })),
  );
}

export function playHit(a: PuppetAnim, critical = false): void {
  const strength = critical ? 1.6 : 1;
  a.hit.value = withSequence(
    withTiming(strength, { duration: 70, easing: Easing.out(Easing.quad) }),
    withTiming(0, { duration: 280, easing: Easing.out(Easing.back(2)) }),
  );
  a.flash.value = withSequence(withTiming(0.85, { duration: 50 }), withTiming(0, { duration: 220 }));
}

export function playDeath(a: PuppetAnim): void {
  cancelAnimation(a.arm);
  a.arm.value = withTiming(0, { duration: 200 });
  a.lunge.value = withTiming(0, { duration: 350, easing: Easing.out(Easing.quad) });
  a.dead.value = withDelay(120, withTiming(1, { duration: 900, easing: Easing.bounce }));
}

export function playVictory(a: PuppetAnim): void {
  a.cheer.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.back(2)) });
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

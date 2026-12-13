import { BlurMask, Canvas, Oval, useClock } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { BarkeepLine, FatigueStageKey } from '@slightly-heroic/game-data';
import type { HeroDto } from '@slightly-heroic/shared';
import { playBowDraw, playCast, playMeleeSwing, resetPuppet, usePuppetAnim } from '../combat/animations';
import { ArtContext, Puppet } from '../combat/Puppet';
import { heroRig } from '../character/heroRig';
import { useSharedPartImages } from '../game/partImages';
import { BREE, C } from '../intro/palette';
import { FlipBook, useFrame } from '../intro/scene';
import { TAVERN_ART, TAVERN_LAYOUT } from './art';

/** Hero height on the rug, in design pixels (the counter is waist-high). */
const HERO_H = 560;

/**
 * The upper part of the Tipsy Hen: a band of the tavern with Gunther at the bar, the fire, the cat
 * and the hero on the rug. `dim` blurs it back while quest details are shown over it.
 */
export function TavernStage({
  w,
  h,
  hero,
  line,
  onGunther,
  spots = [],
  tired = 'fresh',
  dim,
  children,
}: {
  w: number;
  h: number;
  hero: HeroDto | null;
  line: BarkeepLine | null;
  onGunther: () => void;
  /** Things to do in the room, as markers on the scenery. */
  spots?: StageSpot[];
  /** The hero's fatigue stage: how they stand on the rug (cosmetic only). */
  tired?: FatigueStageKey;
  dim?: boolean;
  children?: ReactNode;
}) {
  const D = TAVERN_LAYOUT.design;
  const s = w / D.w;
  // Put the hero's feet near the bottom of the band.
  const cropTop = TAVERN_LAYOUT.heroFoot.y - (h * 0.93) / s;
  const at = (x: number, y: number, ww: number, hh: number) => ({
    position: 'absolute' as const,
    left: x * s,
    top: (y - cropTop) * s,
    width: ww * s,
    height: hh * s,
  });
  // Gunther's poses hold for a beat; idle drifts into mug polishing (frames per mood vary).
  const beat = useFrame(4, 1500);
  const flame = useFrame(3, 140);
  const tail = useFrame(2, 2300);
  // Ambient life: the combat chicken visits the counter now and then (one visit at a time).
  const [visit, setVisit] = useState(0);
  const [onCounter, setOnCounter] = useState(false);
  const chickenAround = visit > 0;
  useEffect(() => {
    if (dim || chickenAround) return;
    const t = setTimeout(() => setVisit(Date.now()), AMBIENT_MIN_MS + Math.random() * (AMBIENT_MAX_MS - AMBIENT_MIN_MS));
    return () => clearTimeout(t);
  }, [dim, chickenAround]);
  const mood = line?.mood ?? (onCounter ? 'surprised' : 'idle');

  return (
    <View style={[styles.stage, { width: w, height: h }]}>
      <Image source={TAVERN_ART.bg} style={at(0, 0, D.w, D.h)} blurRadius={dim ? 10 : 0} />
      <FlipBook frames={TAVERN_ART.gunther[mood]} index={beat % TAVERN_ART.gunther[mood].length} style={at(...TAVERN_LAYOUT.gunther)} />
      <Image source={TAVERN_ART.counter} style={at(...TAVERN_LAYOUT.counter)} blurRadius={dim ? 10 : 0} />
      {chickenAround && !dim && (
        <CounterChicken
          key={visit}
          s={s}
          cropTop={cropTop}
          onLanded={setOnCounter}
          onDone={() => {
            setOnCounter(false);
            setVisit(0);
          }}
        />
      )}
      <FlipBook frames={TAVERN_ART.fire} index={flame} style={at(...TAVERN_LAYOUT.fire)} />
      <FlipBook frames={TAVERN_ART.cat} index={tail} style={at(...TAVERN_LAYOUT.cat)} />
      {/* The sign hangs on the back wall: behind the hero. */}
      {!dim && <Sign width={Math.min(150, w * 0.34)} right={w * 0.06} />}
      {!dim && (
        <HeroOnRug hero={hero} x={TAVERN_LAYOUT.heroFoot.x * s} y={(TAVERN_LAYOUT.heroFoot.y - cropTop) * s} scale={(HERO_H * s) / 125} tired={tired} />
      )}
      {!dim && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Talk to Gunther"
          onPress={onGunther}
          style={at(TAVERN_LAYOUT.gunther[0] + 60, TAVERN_LAYOUT.gunther[1], TAVERN_LAYOUT.gunther[2] - 60, TAVERN_LAYOUT.gunther[3])}
        />
      )}
      {dim && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#140b0899' }]} pointerEvents="none" />}

      {!dim && spots.map((sp, i) => <SpotMarker key={sp.key} spot={sp} x={sp.at[0] * s} y={(sp.at[1] - cropTop) * s} phase={i} />)}

      {!dim && line && (
        <Animated.View
          key={line.text}
          entering={FadeIn.duration(220)}
          exiting={FadeOut.duration(200)}
          style={[styles.bubbleWrap, bubbleAt(w, s, cropTop).box]}
          pointerEvents="none"
        >
          <View style={[styles.bubbleTail, { marginTop: bubbleAt(w, s, cropTop).tail }]} />
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{line.text}</Text>
          </View>
        </Animated.View>
      )}
      {children}
    </View>
  );
}

export interface StageSpot {
  key: string;
  label: string;
  /** Where on the scenery, in design pixels (the marker's centre). */
  at: readonly [number, number];
  icon: ImageSourcePropType | string;
  soon?: boolean;
  onPress: () => void;
}

const SPOT = 38;

/** A round marker on the scenery with its name underneath, bobbing gently so it reads as tappable. */
function SpotMarker({ spot, x, y, phase }: { spot: StageSpot; x: number; y: number; phase: number }) {
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withDelay(
      phase * 400,
      withRepeat(withSequence(withTiming(-3, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) })), -1),
    );
  }, [bob, phase]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  return (
    <Animated.View style={[styles.spot, { left: x - 50, top: y - SPOT / 2 }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spot.soon ? `${spot.label}, coming soon` : spot.label}
        onPress={spot.onPress}
        hitSlop={8}
        style={({ pressed }) => [styles.spotHit, pressed && { transform: [{ scale: 0.92 }] }]}
      >
        <View style={[styles.spotRing, spot.soon && styles.spotSoon]}>
          {typeof spot.icon === 'string' ? (
            <Text style={styles.spotEmoji}>{spot.icon}</Text>
          ) : (
            <Image source={spot.icon} style={{ width: SPOT - 12, height: SPOT - 12 }} resizeMode="contain" />
          )}
        </View>
        <View style={styles.spotLabel}>
          <Text style={styles.spotText} numberOfLines={1}>
            {spot.label}
            {spot.soon ? <Text style={styles.spotSoonText}> · soon</Text> : null}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Gunther's speech bubble hangs from the top of the scene beside his head, wide enough that most
 * lines take two rows, so it stays above the hero's hat; the tail points down-left at his mouth.
 */
function bubbleAt(w: number, s: number, cropTop: number) {
  const [gx, gy, gw, gh] = TAVERN_LAYOUT.gunther;
  const mouthY = (gy + gh * 0.36 - cropTop) * s;
  const left = (gx + gw * 0.76) * s;
  const top = 4;
  return { box: { left, top, width: Math.min(270, w - left - 8) }, tail: Math.max(8, Math.min(34, mouthY - top - 8)) };
}

const AMBIENT_MIN_MS = 8_000;
const AMBIENT_MAX_MS = 20_000;
const CHICKEN = [require('../../assets/art/characters/chicken/body.png'), require('../../assets/art/characters/chicken/flap.png')];
/** Chicken height in design pixels, and the counter top its feet land on. */
const CHICKEN_H = 180;
const COUNTER_TOP = 900;

/**
 * The combat chicken jumps in from the left onto the bar, struts, pecks at something Gunther
 * would rather it didn't, turns and leaves. About five seconds; Gunther is surprised meanwhile.
 */
function CounterChicken({ s, cropTop, onLanded, onDone }: { s: number; cropTop: number; onLanded: (on: boolean) => void; onDone: () => void }) {
  const size = CHICKEN_H * s;
  const px = (x: number) => x * s;
  const py = (y: number) => (y - cropTop) * s;
  const x = useSharedValue(px(-140));
  const y = useSharedValue(py(COUNTER_TOP - 40));
  const face = useSharedValue(1);
  const flap = useSharedValue(0);
  useEffect(() => {
    const lin = Easing.linear;
    // In: one hop from off-screen onto the bar.
    x.value = withSequence(
      withTiming(px(110), { duration: 520, easing: lin }),
      withTiming(px(330), { duration: 1100, easing: lin }),
      withDelay(900, withTiming(px(330), { duration: 1 })),
      withTiming(px(150), { duration: 900, easing: lin }),
      withTiming(px(-160), { duration: 520, easing: lin }),
    );
    y.value = withSequence(
      withTiming(py(COUNTER_TOP - 120), { duration: 260, easing: Easing.out(Easing.quad) }),
      withTiming(py(COUNTER_TOP), { duration: 260, easing: Easing.in(Easing.quad) }),
      // Strut: little bobs.
      withRepeat(withSequence(withTiming(py(COUNTER_TOP - 12), { duration: 140 }), withTiming(py(COUNTER_TOP), { duration: 135 })), 4),
      // Peck, peck.
      withRepeat(withSequence(withTiming(py(COUNTER_TOP + 10), { duration: 120 }), withTiming(py(COUNTER_TOP), { duration: 180 })), 3),
      withRepeat(withSequence(withTiming(py(COUNTER_TOP - 12), { duration: 140 }), withTiming(py(COUNTER_TOP), { duration: 135 })), 3),
      withTiming(py(COUNTER_TOP - 120), { duration: 260, easing: Easing.out(Easing.quad) }),
      withTiming(py(COUNTER_TOP + 60), { duration: 260, easing: Easing.in(Easing.quad) }),
    );
    face.value = withDelay(2520, withTiming(-1, { duration: 1 }));
    flap.value = withSequence(
      withTiming(1, { duration: 1 }),
      withDelay(520, withTiming(0, { duration: 1 })),
      withDelay(2000, withRepeat(withSequence(withTiming(1, { duration: 1 }), withDelay(130, withTiming(0, { duration: 1 })), withDelay(130, withTiming(0, { duration: 1 }))), 3)),
      withDelay(500, withTiming(1, { duration: 1 })),
    );
    const landed = setTimeout(() => onLanded(true), 520);
    const leaving = setTimeout(() => onLanded(false), 3420);
    const done = setTimeout(onDone, 4100);
    return () => {
      clearTimeout(landed);
      clearTimeout(leaving);
      clearTimeout(done);
    };
    // One run per mount (the parent remounts it per visit).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const body = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - size / 2 }, { translateY: y.value - size * 0.95 }, { scaleX: face.value }],
  }));
  const still = useAnimatedStyle(() => ({ opacity: 1 - flap.value }));
  const flapping = useAnimatedStyle(() => ({ opacity: flap.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, body]}>
      <Animated.Image source={CHICKEN[0]} style={[StyleSheet.absoluteFill, { width: size, height: size }, still]} resizeMode="contain" />
      <Animated.Image source={CHICKEN[1]} style={[StyleSheet.absoluteFill, { width: size, height: size }, flapping]} resizeMode="contain" />
    </Animated.View>
  );
}

/** The tavern sign, hanging from the top of the stage and swaying a little. */
function Sign({ width, right }: { width: number; right: number }) {
  const sway = useSharedValue(-1);
  useEffect(() => {
    sway.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [sway]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * 2.2}deg` }] }));
  return (
    <Animated.Image
      accessibilityLabel="The Tipsy Hen"
      source={TAVERN_ART.sign}
      resizeMode="contain"
      style={[{ position: 'absolute', top: -width * 0.06, right, width, height: (width * 560) / 640, transformOrigin: 'top' }, style]}
    />
  );
}

/** The live hero, in their real gear. Poke to see a practice swing. */
/**
 * How each fatigue stage carries itself (docs/tavern-spec.md §3). Cosmetic only, and the gear stays
 * in view: a lean, a worried face, sweat, breathing, stars at the very end.
 */
const TIRED_POSE: Record<FatigueStageKey, { lean: number; worried: boolean; sweat: boolean; breath: number; dizzy: boolean }> = {
  fresh: { lean: 0, worried: false, sweat: false, breath: 0, dizzy: false },
  winded: { lean: 0, worried: false, sweat: false, breath: 0.12, dizzy: false },
  sweaty: { lean: 0.1, worried: false, sweat: true, breath: 0.12, dizzy: false },
  regretting: { lean: 0.35, worried: true, sweat: true, breath: 0.15, dizzy: false },
  spite: { lean: 0.45, worried: true, sweat: true, breath: 0.3, dizzy: false },
  done: { lean: 0.6, worried: true, sweat: true, breath: 0.2, dizzy: true },
};

/** Set the standing pose on the puppet (a function, so the hook's values aren't written in render). */
function holdPose(anim: ReturnType<typeof usePuppetAnim>, tired: FatigueStageKey) {
  const p = TIRED_POSE[tired];
  anim.lowHp.value = p.worried ? 1 : 0;
  anim.stun.value = p.dizzy ? 1 : 0;
  // Breathing: the slump deepens and eases, slower and heavier as the hero tires.
  anim.lean.value = p.breath
    ? withRepeat(
        withSequence(
          withTiming(p.lean + p.breath, { duration: tired === 'spite' ? 700 : 1600, easing: Easing.inOut(Easing.sin) }),
          withTiming(p.lean, { duration: tired === 'spite' ? 700 : 1600, easing: Easing.inOut(Easing.sin) }),
          // Winded: one deep breath now and then, not constant panting.
          withTiming(p.lean, { duration: tired === 'winded' ? 5000 : 200 }),
        ),
        -1,
      )
    : withTiming(p.lean, { duration: 400 });
}

function HeroOnRug({ hero, x, y, scale, tired }: { hero: HeroDto | null; x: number; y: number; scale: number; tired: FatigueStageKey }) {
  const { images, ready } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const anim = usePuppetAnim();
  const clock = useClock();
  useEffect(() => {
    resetPuppet(anim, x, y);
    holdPose(anim, tired);
  }, [anim, x, y, hero?.id, tired]);
  if (!hero || !rig || !ready) return null;
  const poke = () => {
    if (hero.look.cls === 'ranger') playBowDraw(anim, 700, 280, 1);
    else if (hero.look.cls === 'wizard') playCast(anim, 650, 450, 1, true);
    else playMeleeSwing(anim, 520, 1, 1.2);
    // The swing leaves the lean at 0: slump back into the tired pose afterwards.
    setTimeout(() => holdPose(anim, tired), 1300);
  };
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <ArtContext.Provider value={images}>
          <Oval x={x - 24 * scale} y={y - 4 * scale} width={48 * scale} height={8 * scale} color="#00000055">
            <BlurMask blur={2.5 * scale} style="normal" />
          </Oval>
          <Puppet rig={rig} anim={anim} clock={clock} facing={-1} sceneScale={scale} />
        </ArtContext.Provider>
      </Canvas>
      {TIRED_POSE[tired].sweat && <Sweat x={x} top={y - 118 * scale} scale={scale} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Poke ${hero.name}`}
        onPress={poke}
        style={{ position: 'absolute', left: x - 40 * scale, width: 80 * scale, top: y - 125 * scale, height: 125 * scale }}
      />
    </>
  );
}


/** Two drops sliding off the hero's brow, one after the other. */
function Sweat({ x, top, scale }: { x: number; top: number; scale: number }) {
  return (
    <>
      <Drop left={x - 16 * scale} top={top} scale={scale} delay={0} />
      <Drop left={x + 12 * scale} top={top + 6 * scale} scale={scale} delay={900} />
    </>
  );
}

function Drop({ left, top, scale, delay }: { left: number; top: number; scale: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 700 })), -1));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({ opacity: t.value < 0.05 ? t.value * 20 : 1 - t.value, transform: [{ translateY: t.value * 22 * scale }, { rotate: '45deg' }] }));
  const size = Math.max(5, 7 * scale);
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left, top, width: size, height: size * 1.35, borderRadius: size, borderTopLeftRadius: 0, backgroundColor: '#9fd6ff', borderWidth: 1, borderColor: '#2b5d82' }, style]}
    />
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden', backgroundColor: '#2a1810' },
  spot: { position: 'absolute', width: 100, alignItems: 'center' },
  spotHit: { alignItems: 'center' },
  spotRing: {
    width: SPOT,
    height: SPOT,
    borderRadius: SPOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1d130ee0',
    borderWidth: 2,
    borderColor: C.gold,
  },
  spotSoon: { borderColor: '#b9a27a', opacity: 0.85 },
  spotEmoji: { fontSize: 19 },
  spotLabel: { marginTop: 2, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 8, backgroundColor: '#1d130ed0' },
  spotText: { fontFamily: BREE, fontSize: 10.5, color: C.cream },
  spotSoonText: { color: '#d8c49a' },
  bubbleWrap: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start' },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: C.cream,
    borderWidth: 2,
    borderColor: '#3b2716',
  },
  bubbleText: { fontFamily: BREE, fontSize: 12.5, color: C.ink, lineHeight: 16 },
  // A diamond tucked under the bubble's left edge, showing two borders: a tail pointing left.
  bubbleTail: {
    width: 12,
    height: 12,
    marginRight: -7,
    zIndex: 1,
    backgroundColor: C.cream,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#3b2716',
    transform: [{ rotate: '45deg' }],
  },
});

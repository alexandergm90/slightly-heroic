import { BlurMask, Canvas, Oval, useClock } from '@shopify/react-native-skia';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { BarkeepLine } from '@slightly-heroic/game-data';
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
  dim,
  children,
}: {
  w: number;
  h: number;
  hero: HeroDto | null;
  line: BarkeepLine | null;
  onGunther: () => void;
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
  const mood = line?.mood ?? 'idle';

  return (
    <View style={[styles.stage, { width: w, height: h }]}>
      <Image source={TAVERN_ART.bg} style={at(0, 0, D.w, D.h)} blurRadius={dim ? 10 : 0} />
      <FlipBook frames={TAVERN_ART.gunther[mood]} index={beat % TAVERN_ART.gunther[mood].length} style={at(...TAVERN_LAYOUT.gunther)} />
      <Image source={TAVERN_ART.counter} style={at(...TAVERN_LAYOUT.counter)} blurRadius={dim ? 10 : 0} />
      <FlipBook frames={TAVERN_ART.fire} index={flame} style={at(...TAVERN_LAYOUT.fire)} />
      <FlipBook frames={TAVERN_ART.cat} index={tail} style={at(...TAVERN_LAYOUT.cat)} />
      {!dim && <HeroOnRug hero={hero} x={TAVERN_LAYOUT.heroFoot.x * s} y={(TAVERN_LAYOUT.heroFoot.y - cropTop) * s} scale={(HERO_H * s) / 125} />}
      {!dim && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Talk to Gunther"
          onPress={onGunther}
          style={at(TAVERN_LAYOUT.gunther[0] + 60, TAVERN_LAYOUT.gunther[1], TAVERN_LAYOUT.gunther[2] - 60, TAVERN_LAYOUT.gunther[3])}
        />
      )}
      {dim && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#140b0899' }]} pointerEvents="none" />}

      {!dim && <Sign width={Math.min(150, w * 0.34)} right={w * 0.06} />}

      {!dim && line && (
        <Animated.View
          key={line.text}
          entering={FadeIn.duration(220)}
          exiting={FadeOut.duration(200)}
          style={[styles.bubbleWrap, { left: 12, top: Math.max(58, (TAVERN_LAYOUT.gunther[1] - cropTop) * s - 70), maxWidth: w * 0.62 }]}
          pointerEvents="none"
        >
          <View style={styles.bubble}>
            <Text style={styles.bubbleName}>Gunther</Text>
            <Text style={styles.bubbleText}>{line.text}</Text>
          </View>
          <View style={styles.bubbleTail} />
        </Animated.View>
      )}
      {children}
    </View>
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
function HeroOnRug({ hero, x, y, scale }: { hero: HeroDto | null; x: number; y: number; scale: number }) {
  const { images, ready } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const anim = usePuppetAnim();
  const clock = useClock();
  useEffect(() => {
    resetPuppet(anim, x, y);
  }, [anim, x, y, hero?.id]);
  if (!hero || !rig || !ready) return null;
  const poke = () => {
    if (hero.look.cls === 'ranger') playBowDraw(anim, 700, 280, 1);
    else if (hero.look.cls === 'wizard') playCast(anim, 650, 450, 1, true);
    else playMeleeSwing(anim, 520, 1, 1.2);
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Poke ${hero.name}`}
        onPress={poke}
        style={{ position: 'absolute', left: x - 40 * scale, width: 80 * scale, top: y - 125 * scale, height: 125 * scale }}
      />
    </>
  );
}


const styles = StyleSheet.create({
  stage: { overflow: 'hidden', backgroundColor: '#2a1810' },
  bubbleWrap: { position: 'absolute', alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: C.cream,
    borderWidth: 2,
    borderColor: '#3b2716',
  },
  bubbleName: { fontFamily: BREE, fontSize: 11, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  bubbleText: { fontFamily: BREE, fontSize: 13.5, color: C.ink, lineHeight: 18 },
  bubbleTail: {
    width: 12,
    height: 12,
    marginTop: -7,
    marginLeft: 30,
    backgroundColor: C.cream,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#3b2716',
    transform: [{ rotate: '45deg' }],
  },
});

import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { BREE, C } from '../intro/palette';
import { FlipBook, useFrame } from '../intro/scene';

const art = {
  bg: require('../../assets/art/intro/intro_bg.jpg'),
  logo: require('../../assets/art/intro/logo.png'),
  warrior: [require('../../assets/art/intro/intro_warrior.png'), require('../../assets/art/intro/intro_warrior_b.png')],
  chicken: [require('../../assets/art/intro/intro_chicken.png'), require('../../assets/art/intro/intro_chicken_b.png')],
};

/** Shown while a screen loads its fonts, art or data. Rotates through these unless given a line. */
const LINES = [
  'Polishing the saucepan…',
  'Negotiating with the chicken…',
  'Sharpening the slightly sharp sword…',
  'Waking the barkeep…',
  'Counting the gold. Twice.',
  'Looking for the other boot…',
];

/**
 * The loading screen between pages: the village art, softly blurred and darkened, the logo, the
 * warrior fleeing the chicken in miniature, and a silly status line. Fades in so a very quick load
 * doesn't flash it.
 */
export function LoadingScreen({ line, fonts = true }: { line?: string; /** false while Bree isn't loaded yet. */ fonts?: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const [n, setN] = useState(() => Math.floor(Math.random() * LINES.length));
  useEffect(() => {
    if (line) return;
    const t = setInterval(() => setN((i) => (i + 1) % LINES.length), 2200);
    return () => clearInterval(t);
  }, [line]);
  const step = useFrame(2, 150);
  const flap = useFrame(2, 120);

  const hop = useSharedValue(0);
  useEffect(() => {
    hop.value = withRepeat(withTiming(1, { duration: 150, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [hop]);
  const runStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.value * 4 }] }));
  const chickStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - hop.value) * 6 }] }));

  const logoW = Math.min(W * 0.72, 340);
  const k = Math.min(1, Math.min(W, 420) / 390);
  return (
    <View style={styles.root}>
      <Image source={art.bg} style={[StyleSheet.absoluteFill, { width: W, height: H }]} resizeMode="cover" blurRadius={10} />
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <Animated.View entering={FadeIn.delay(120).duration(260)} style={styles.center}>
        <Image source={art.logo} style={{ width: logoW, height: (logoW * 505) / 900 }} resizeMode="contain" />
        <View style={[styles.chase, { width: 220 * k, height: 130 * k }]}>
          <Animated.View style={[{ position: 'absolute', left: 0, bottom: 0, width: 62 * k, height: 62 * k }, chickStyle]}>
            <FlipBook frames={art.chicken} index={flap} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 60 * k, bottom: 0, width: 106 * k, height: 130 * k }, runStyle]}>
            <FlipBook frames={art.warrior} index={step} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
        <Text style={[styles.line, fonts && { fontFamily: BREE }]}>{line ?? LINES[n]}</Text>
        <Dots />
      </Animated.View>
    </View>
  );
}

function Dots() {
  return (
    <View style={styles.dots}>
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 160} />
      ))}
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 280 }), withTiming(0, { duration: 320 })), -1, false));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 0.4 + t.value * 0.6, transform: [{ translateY: -t.value * 5 }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1b1420', overflow: 'hidden' },
  shade: { backgroundColor: 'rgba(27,20,32,0.5)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  chase: { marginTop: 6 },
  line: { fontSize: 18, color: C.cream, textAlign: 'center', textShadowColor: C.ink, textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.gold, borderWidth: 1, borderColor: C.ink },
});

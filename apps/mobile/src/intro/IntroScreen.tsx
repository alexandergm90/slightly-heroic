import { BreeSerif_400Regular, useFonts } from '@expo-google-fonts/bree-serif';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NineSlice, NineSliceSwap } from '../combat/NineSlice';
import { CLASS_INFO, RACE_LABEL } from '../character/creation';
import { useHero } from '../stores/heroStore';
import { BREE, C } from './palette';
import { FlipBook, PhoneFrame, SheetCell, useFrame, type Scene } from './scene';
import { SignInSheet } from './SignInSheet';
import { LoadingScreen } from '../ui/LoadingScreen';

const art = {
  logo: require('../../assets/art/intro/logo.png'),
  bg: require('../../assets/art/intro/intro_bg.jpg'),
  clouds: require('../../assets/art/intro/intro_clouds.png'),
  bannerA: require('../../assets/art/intro/intro_banner_a.png'),
  bannerB: require('../../assets/art/intro/intro_banner_b.png'),
  warrior: [require('../../assets/art/intro/intro_warrior.png'), require('../../assets/art/intro/intro_warrior_b.png')],
  chicken: [
    require('../../assets/art/intro/intro_chicken.png'),
    require('../../assets/art/intro/intro_chicken_b.png'),
    require('../../assets/art/intro/intro_chicken_squawk.png'),
  ],
  dust: require('../../assets/art/intro/intro_dust.png'),
  feathers: require('../../assets/art/intro/intro_feathers.png'),
  brand: require('../../assets/art/intro/charged_games.png'),
};
const LOGO_ASPECT = 900 / 505;

/**
 * Title screen: logo, tagline, the warrior fleeing the chicken, Continue / Begin adventure, Sign in.
 * New players go to character creation; returning players continue with their last hero.
 */
export function IntroScreen() {
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  if (!fonts && !fontError) return <LoadingScreen />;
  return (
    <View style={[styles.screen, { backgroundColor: C.sky }]}>
      <PhoneFrame background={art.bg}>{(sc) => <Intro sc={sc} />}</PhoneFrame>
    </View>
  );
}

function Intro({ sc }: { sc: Scene }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const heroes = useHero((s) => s.heroes);
  const last = useHero((s) => s.lastPlayed);
  const play = useHero((s) => s.play);
  const status = useHero((s) => s.status);
  const load = useHero((s) => s.load);
  const [signIn, setSignIn] = useState(false);
  useEffect(() => {
    void load();
  }, [load]);

  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [bob]);
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 + bob.value * 8 }, { rotate: `${-0.6 + bob.value * 1.2}deg` }],
  }));

  const logoW = Math.min(sc.w * 0.92, 460);
  const begin = () => (heroes.length === 0 ? router.push('/create-hero') : router.push('/heroes'));
  const cont = () => {
    if (!last) return;
    // Enter town right away; recording "last played" can catch up.
    play(last.id).catch((e) => console.warn('Recording last played failed', e));
    router.push('/town');
  };

  return (
    <>
      <Clouds sc={sc} />
      <Banner sc={sc} source={art.bannerA} x={-40} bottom={1900} k={0.62} delay={0} />
      <Banner sc={sc} source={art.bannerB} x={1060} bottom={1420} k={0.55} delay={700} />
      <Chase sc={sc} />
      <Fade color={SHADE_RGB} size={sc.h * 0.26} max={0.45} />

      <View pointerEvents="box-none" style={[styles.content, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 12 }]}>
        <Animated.View style={logoStyle}>
          <Image source={art.logo} style={{ width: logoW, height: logoW / LOGO_ASPECT }} resizeMode="contain" accessibilityLabel="Slightly Heroic" />
        </Animated.View>
        <Text style={styles.tagline}>Great deeds. Questionable heroes.</Text>

        <View pointerEvents="none" style={{ flex: 1 }} />

        <View style={[styles.buttons, { width: Math.min(sc.w - 48, 380) }]}>
          {last ? (
            <BigButton label="Continue" sub={`${last.name} · ${RACE_LABEL[last.look.race].name} ${CLASS_INFO[last.look.cls].name} · Lv ${last.level}`} onPress={cont} />
          ) : (
            <BigButton label="Begin adventure" onPress={begin} />
          )}
          <View style={styles.row}>
            {last && <SmallButton label="Choose hero" onPress={() => router.push('/heroes')} />}
            <SmallButton label="Sign in" onPress={() => setSignIn(true)} />
          </View>
          {status === 'offline' && <Text style={styles.offline}>Can't reach the Guild. Your heroes will appear once it's back.</Text>}
        </View>
        <View style={styles.brandPlate}>
          <Image source={art.brand} style={styles.brand} resizeMode="contain" accessibilityLabel="Charged Games" />
        </View>
      </View>
      {signIn && <SignInSheet onClose={() => setSignIn(false)} />}
    </>
  );
}

// ─── Scene layers (positions in design pixels, 1290 × 2796) ───────────────────

/** Two copies of the cloud strip drifting left forever. */
function Clouds({ sc }: { sc: Scene }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 140_000, easing: Easing.linear }), -1, false);
  }, [t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -t.value * 2600 * sc.s }] }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Image source={art.clouds} style={sc.at(0, 760, 2600, 700)} />
      <Image source={art.clouds} style={sc.at(2600, 760, 2600, 700)} />
    </Animated.View>
  );
}

/** A banner swaying gently around the foot of its pole. */
function Banner({ sc, source, x, bottom, k, delay }: { sc: Scene; source: number; x: number; bottom: number; k: number; delay: number }) {
  const sway = useSharedValue(0);
  useEffect(() => {
    sway.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [sway, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.2 + sway.value * 2.4}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[sc.at(x, bottom, 440 * k, 920 * k), { transformOrigin: 'bottom' }, style]}>
      <Image source={source} style={{ width: '100%', height: '100%' }} />
    </Animated.View>
  );
}

const WARRIOR = { x: 330, bottom: 2170, w: 900, h: 1100 };
const CHICKEN = { x: 10, bottom: 2140, w: 420, h: 420 };

/** The warrior running in place, the chicken chasing, dust and loose feathers. Tap the chicken. */
function Chase({ sc }: { sc: Scene }) {
  const [squawk, setSquawk] = useState(0);
  const step = useFrame(2, 150);
  const flap = useFrame(2, 120, squawk > 0);

  const hop = useSharedValue(0);
  useEffect(() => {
    hop.value = withRepeat(withTiming(1, { duration: 150, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [hop]);
  const runStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.value * 12 * sc.s }] }));
  const chickStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - hop.value) * 16 * sc.s }] }));

  const burst = useSharedValue(0);
  const poke = () => {
    setSquawk((n) => n + 1);
    burst.value = 0;
    burst.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
    setTimeout(() => setSquawk((n) => Math.max(0, n - 1)), 700);
  };

  return (
    <>
      <Feather sc={sc} index={1} x={260} y={1820} period={4200} delay={0} />
      <Feather sc={sc} index={3} x={120} y={1760} period={5200} delay={1800} />
      <Animated.View style={[sc.at(CHICKEN.x, CHICKEN.bottom, CHICKEN.w, CHICKEN.h), chickStyle]}>
        <Pressable accessibilityLabel="An angry chicken" onPress={poke} style={StyleSheet.absoluteFill}>
          <FlipBook frames={art.chicken} index={squawk > 0 ? 2 : flap} style={StyleSheet.absoluteFill} />
        </Pressable>
      </Animated.View>
      <BurstFeathers sc={sc} t={burst} />
      {[0, 1, 2].map((i) => (
        <Dust key={i} sc={sc} index={i} delay={i * 300} />
      ))}
      <Animated.View pointerEvents="none" style={[sc.at(WARRIOR.x, WARRIOR.bottom, WARRIOR.w, WARRIOR.h), runStyle]}>
        <FlipBook frames={art.warrior} index={step} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </>
  );
}

/** A dust puff kicked up behind the warrior's back foot, drifting left and fading. */
function Dust({ sc, index, delay }: { sc: Scene; index: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }), -1, false));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.9 * (1 - t.value),
    transform: [{ translateX: -t.value * 160 * sc.s }, { translateY: -t.value * 30 * sc.s }, { scale: 0.6 + t.value * 0.7 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[sc.at(360, 2190, 230, 201), style]}>
      <SheetCell sheet={art.dust} cells={3} index={index} sheetW={768} sheetH={224} size={230 * sc.s} />
    </Animated.View>
  );
}

/** A loose feather drifting down and away from the chicken. */
function Feather({ sc, index, x, y, period, delay }: { sc: Scene; index: number; x: number; y: number; period: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: period, easing: Easing.linear }), -1, false));
  }, [t, period, delay]);
  const style = useAnimatedStyle(() => {
    const v = t.value;
    return {
      opacity: v < 0.1 ? v * 10 : 1 - Math.max(0, (v - 0.7) / 0.3),
      transform: [
        { translateX: (-v * 220 + Math.sin(v * 9) * 40) * sc.s },
        { translateY: v * 300 * sc.s },
        { rotate: `${Math.sin(v * 7) * 40}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: sc.ox + x * sc.s, top: sc.y(y) }, style]}>
      <SheetCell sheet={art.feathers} cells={4} index={index} sheetW={896} sheetH={224} size={110 * sc.s} />
    </Animated.View>
  );
}

/** Feathers flying out when the chicken is poked. */
function BurstFeathers({ sc, t }: { sc: Scene; t: SharedValue<number> }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <BurstFeather key={i} sc={sc} t={t} i={i} />
      ))}
    </>
  );
}

function BurstFeather({ sc, t, i }: { sc: Scene; t: SharedValue<number>; i: number }) {
  const angle = -Math.PI / 2 + (i - 1.5) * 0.7;
  const style = useAnimatedStyle(() => {
    const v = t.value;
    return {
      opacity: v === 0 || v === 1 ? 0 : 1 - v,
      transform: [
        { translateX: Math.cos(angle) * v * 260 * sc.s },
        { translateY: (Math.sin(angle) * v * 260 + v * v * 200) * sc.s },
        { rotate: `${v * (i % 2 ? 260 : -260)}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: sc.ox + 190 * sc.s, top: sc.y(1880) }, style]}>
      <SheetCell sheet={art.feathers} cells={4} index={i} sheetW={896} sheetH={224} size={100 * sc.s} />
    </Animated.View>
  );
}

// ─── Buttons ───────────────────────────────────────────────────────────────

function BigButton({ label, sub, onPress }: { label: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.big, sub ? { height: 78 } : null]}>
      {({ pressed }) => (
        <>
          <NineSliceSwap off="cc_begin" on="cc_begin_down" active={pressed} />
          <Text style={[styles.bigText, pressed && { marginTop: 3 }]}>{label}</Text>
          {sub ? (
            <Text style={styles.bigSub} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

export function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.small, pressed && { opacity: 0.8, transform: [{ translateY: 2 }] }]}>
      <NineSlice name="btn_menu" />
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

const SHADE_RGB = '30,20,12';
const FADE_STEPS = 8;

/** A soft bottom shade behind the buttons, without a gradient package: stacked bands easing to 0. */
function Fade({ color, size, max }: { color: string; size: number; max: number }) {
  const band = size / FADE_STEPS;
  return (
    <View pointerEvents="none" style={[styles.fade, { height: size, bottom: 0 }]}>
      {Array.from({ length: FADE_STEPS }, (_, i) => {
        const t = 1 - i / FADE_STEPS;
        return (
          <View
            key={i}
            style={{ position: 'absolute', left: 0, right: 0, height: band + 1, bottom: i * band, backgroundColor: `rgba(${color},${(max * t * t).toFixed(3)})` }}
          />
        );
      })}
    </View>
  );
}

const outline = { textShadowColor: C.ink, textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  fade: { position: 'absolute', left: 0, right: 0 },
  content: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  tagline: { fontFamily: BREE, fontSize: 21, color: C.cream, marginTop: 2, ...outline },
  buttons: { gap: 12, alignItems: 'stretch' },
  big: { height: 58, alignItems: 'center', justifyContent: 'center' },
  bigText: { fontFamily: BREE, fontSize: 27, color: C.ink },
  bigSub: { fontFamily: BREE, fontSize: 16, color: C.inkSoft, marginTop: -1 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  small: { height: 44, minWidth: 140, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  // btn_menu is a light parchment plate, so the label needs dark ink to be readable.
  smallText: { fontFamily: BREE, fontSize: 18, color: C.ink },
  offline: { fontFamily: BREE, fontSize: 13, color: C.cream, textAlign: 'center', ...outline },
  // A dark plate behind the gold wordmark keeps it readable over the bright road.
  brandPlate: { marginTop: 10, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(27,20,14,0.72)', borderWidth: 1, borderColor: 'rgba(242,193,78,0.45)' },
  brand: { width: 150, height: 30 },
});

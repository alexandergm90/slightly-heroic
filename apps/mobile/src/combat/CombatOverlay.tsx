import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme';

/** HP bar with a pale "chip" that drains a moment after the real bar. */
export function HealthBar({
  hp,
  maxHp,
  width,
  height = 8,
}: {
  hp: number;
  maxHp: number;
  width: number;
  height?: number;
}) {
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  const fill = useSharedValue(ratio);
  const chip = useSharedValue(ratio);

  useEffect(() => {
    if (ratio >= fill.value) {
      // Restart / heal: snap both.
      fill.value = withTiming(ratio, { duration: 200 });
      chip.value = withTiming(ratio, { duration: 200 });
    } else {
      fill.value = withTiming(ratio, { duration: 120, easing: Easing.out(Easing.quad) });
      chip.value = withDelay(450, withTiming(ratio, { duration: 400, easing: Easing.inOut(Easing.quad) }));
    }
  }, [ratio, fill, chip]);

  const fillStyle = useAnimatedStyle(() => ({ width: fill.value * (width - 2) }));
  const chipStyle = useAnimatedStyle(() => ({ width: chip.value * (width - 2) }));

  return (
    <View style={[styles.barOuter, { width, height: height + 2, borderRadius: (height + 2) / 2 }]}>
      <Animated.View style={[styles.barChip, { height, borderRadius: height / 2 }, chipStyle]} />
      <Animated.View style={[styles.barFill, { height, borderRadius: height / 2 }, fillStyle]} />
    </View>
  );
}

/** "-16" that pops, drifts up and fades. */
export function FloatingNumber({
  id,
  x,
  y,
  text,
  critical,
  onDone,
}: {
  id: number;
  x: number;
  y: number;
  text: string;
  critical: boolean;
  /** Must be stable (useCallback). */
  onDone: (id: number) => void;
}) {
  const p = useSharedValue(0);
  // Small horizontal drift, varied per number so consecutive ones don't stack.
  const drift = ((id * 37) % 31) - 15;

  useEffect(() => {
    p.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) });
    const t = setTimeout(() => onDone(id), 1050);
    return () => clearTimeout(t);
  }, [p, id, onDone]);

  const style = useAnimatedStyle(() => {
    const pop = p.value < 0.15 ? 0.6 + (p.value / 0.15) * 0.8 : 1.4 - Math.min(0.4, (p.value - 0.15) * 1.2);
    return {
      opacity: p.value < 0.7 ? 1 : 1 - (p.value - 0.7) / 0.3,
      transform: [
        { translateX: drift * p.value },
        { translateY: -p.value * 55 },
        { scale: pop * (critical ? 1.4 : 1) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.floater, { left: x - 50, top: y }, style]}>
      <Text style={[styles.floaterText, critical && styles.critText]}>
        {text}
        {critical ? '!' : ''}
      </Text>
    </Animated.View>
  );
}

/** Victory / defeat stamp that slams in. */
export function OutcomeBanner({ outcome }: { outcome: 'victory' | 'defeat' | 'timeout' }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1.15, { duration: 220, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 140 }));
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.5),
    transform: [{ scale: 2.2 - p.value * 1.2 }, { rotate: `${-6 + p.value * 3}deg` }],
  }));

  const label = outcome === 'victory' ? 'VICTORY' : outcome === 'defeat' ? 'DEFEAT' : 'STALEMATE';
  const sub =
    outcome === 'victory'
      ? 'The goblin has been let go. Permanently.'
      : outcome === 'defeat'
        ? 'Outmanaged by an intern.'
        : 'Everyone got bored.';
  const color = outcome === 'victory' ? colors.victory : colors.defeat;

  return (
    <View pointerEvents="none" style={styles.bannerWrap}>
      <Animated.View style={[styles.banner, { borderColor: color }, style]}>
        <Text style={[styles.bannerText, { color }]}>{label}</Text>
        <Text style={styles.bannerSub}>{sub}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  barOuter: {
    backgroundColor: colors.hpBack,
    borderColor: '#000',
    borderWidth: 1,
    overflow: 'hidden',
  },
  barChip: { position: 'absolute', left: 0, top: 0, backgroundColor: colors.hpChip },
  barFill: { position: 'absolute', left: 0, top: 0, backgroundColor: colors.hp },
  floater: { position: 'absolute', width: 100, alignItems: 'center' },
  floaterText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 1,
  },
  critText: { color: colors.gold },
  bannerWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-start', paddingTop: '6%' },
  banner: {
    backgroundColor: 'rgba(20,12,20,0.85)',
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
    alignItems: 'center',
  },
  bannerText: { fontSize: 38, fontWeight: '900', letterSpacing: 4 },
  bannerSub: { color: colors.text, fontSize: 13, marginTop: 2, fontStyle: 'italic' },
});

import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { ui } from '../combat/art/ui';
import { NineSlice } from '../combat/NineSlice';
import { BREE, C } from '../intro/palette';

const frac = (xp: number, need: number) => Math.max(0, Math.min(1, need > 0 ? xp / need : 0));

/**
 * A framed XP bar that fills smoothly to `xp / need`. `from` (XP) starts it part-way, so a reward
 * screen can show the bar growing by what was just earned; `delay` (ms) waits before filling.
 */
export function XpBar({ xp, need, height = 18, label = true, from = 0, delay = 0, duration = 700, color = 'orange' }: { xp: number; need: number; height?: number; label?: boolean; from?: number; delay?: number; duration?: number; color?: 'orange' | 'green' }) {
  const p = useSharedValue(frac(from, need));
  useEffect(() => {
    fillTo(p, frac(xp, need), delay, duration);
  }, [p, xp, need, delay, duration]);
  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={{ height, justifyContent: 'center' }}>
      {/* The frame's middle is solid, so it goes first and the fill sits on it. */}
      <NineSlice name="bar_frame" />
      <View style={[styles.track, { borderRadius: height / 2 }]}>
        <Animated.View style={[styles.fill, fill]}>
          <Image source={color === 'green' ? ui.bar_fill_green : ui.bar_fill_orange} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="stretch" />
        </Animated.View>
      </View>
      {label && (
        <Text style={[styles.text, { fontSize: Math.max(10, height * 0.62) }]}>
          {xp} / {need} XP
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { ...StyleSheet.absoluteFill, left: 4, right: 4, top: 3, bottom: 3, overflow: 'hidden', backgroundColor: '#2a1a12' },
  fill: { height: '100%', overflow: 'hidden' },
  text: {
    position: 'absolute',
    width: '100%',
    textAlign: 'center',
    fontFamily: BREE,
    color: C.cream,
    textShadowColor: '#120c0a',
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 1 },
  },
});

function fillTo(p: { value: number }, to: number, delay: number, duration: number) {
  p.value = withDelay(delay, withTiming(to, { duration, easing: Easing.out(Easing.cubic) }));
}

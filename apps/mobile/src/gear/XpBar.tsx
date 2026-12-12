import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ui } from '../combat/art/ui';
import { NineSlice } from '../combat/NineSlice';
import { BREE, C } from '../intro/palette';

/** A framed XP bar that fills smoothly to `xp / need`. */
export function XpBar({ xp, need, height = 18, label = true }: { xp: number; need: number; height?: number; label?: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, need > 0 ? xp / need : 0)), { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [p, xp, need]);
  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={{ height, justifyContent: 'center' }}>
      <View style={[styles.track, { borderRadius: height / 2 }]}>
        <Animated.View style={[styles.fill, fill]}>
          <Image source={ui.bar_fill_orange} style={StyleSheet.absoluteFill} resizeMode="stretch" />
        </Animated.View>
      </View>
      <NineSlice name="bar_frame" />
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

import { BlurMask, Canvas, Circle } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/** Light sources in the hero's room, as fractions of the room art (x of width, y of height). */
const LIGHTS = [
  { x: 0.155, y: 0.126, r: 0.15, color: '#ffb54a', base: 0.22 }, // hanging lantern
  { x: 0.726, y: 0.28, r: 0.075, color: '#ffc861', base: 0.3 }, // candle in the window
];

/** A soft warm glow over the room's lantern and candle that flickers a little. Cheap: two blurred circles. */
export function RoomLights({ w, h }: { w: number; h: number }) {
  const flicker = useSharedValue(1);
  useEffect(() => {
    flicker.value = withRepeat(
      withSequence(
        withTiming(0.78, { duration: 140 }),
        withTiming(1, { duration: 320 }),
        withTiming(0.9, { duration: 220 }),
        withTiming(0.68, { duration: 90 }),
        withTiming(1, { duration: 520 }),
      ),
      -1,
    );
  }, [flicker]);
  if (!w || !h) return null;
  const top = h * 0.4;
  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width: w, height: top }} pointerEvents="none">
      {LIGHTS.map((l, i) => (
        <Glow key={i} cx={l.x * w} cy={l.y * h} r={l.r * w} color={l.color} base={l.base} flicker={flicker} />
      ))}
    </Canvas>
  );
}

function Glow({ cx, cy, r, color, base, flicker }: { cx: number; cy: number; r: number; color: string; base: number; flicker: SharedValue<number> }) {
  const opacity = useDerivedValue(() => base * flicker.value);
  return (
    <Circle cx={cx} cy={cy} r={r} color={color} opacity={opacity}>
      <BlurMask blur={r * 0.6} style="normal" />
    </Circle>
  );
}

const STARS = 8;

/** A quick burst of golden sparkles around (x, y). Mount with a new key to play it again. */
export function Sparkles({ x, y }: { x: number; y: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) });
  }, [p]);
  return (
    <>
      {Array.from({ length: STARS }, (_, i) => (
        <Star key={i} p={p} x={x} y={y} angle={(i / STARS) * Math.PI * 2 + 0.3} start={46 + (i % 2) * 10} dist={30 + (i % 3) * 12} size={18 + (i % 3) * 5} />
      ))}
    </>
  );
}

function Star({ p, x, y, angle, start, dist, size }: { p: SharedValue<number>; x: number; y: number; angle: number; start: number; dist: number; size: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.12 ? p.value / 0.12 : p.value < 0.6 ? 1 : 1 - (p.value - 0.6) / 0.4,
    transform: [
      { translateX: x - size / 2 + Math.cos(angle) * (start + dist * p.value) },
      { translateY: y - size / 2 + Math.sin(angle) * (start * 1.3 + dist * p.value) },
      { scale: 0.5 + p.value * 0.7 },
      { rotate: `${p.value * 90}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.star, style]} pointerEvents="none">
      <Text style={[styles.starText, { fontSize: size, lineHeight: size + 2 }]}>✦</Text>
    </Animated.View>
  );
}

/** Gentle breathing for a sleeping animal (or a very tired hero). */
export function useBreathing(periodMs = 2600) {
  const b = useSharedValue(0);
  useEffect(() => {
    b.value = withRepeat(withTiming(1, { duration: periodMs / 2, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [b, periodMs]);
  return useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + b.value * 0.035 }, { translateY: -b.value * 1.5 }] }));
}

const styles = StyleSheet.create({
  star: { position: 'absolute', left: 0, top: 0 },
  starText: { color: '#ffd86b', textShadowColor: '#a8620e', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
});

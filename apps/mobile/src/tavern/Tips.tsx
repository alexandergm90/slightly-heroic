import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { BREE, C } from '../intro/palette';

export type TipItem = { key: string; label: string; tip: string; node: ReactNode };

const TIP_MS = 4500;

/**
 * A row of values (rewards, chips) that explain themselves: tapping one pops a little note up over
 * the content above the row (already on screen, so no scrolling to read it), its arrow at the value
 * that was tapped. Tap it again, or wait, to close it.
 */
export function TipRow({ items, gap = 10 }: { items: TipItem[]; gap?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const [xs, setXs] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(null), TIP_MS);
    return () => clearTimeout(t);
  }, [open]);
  const tip = items.find((i) => i.key === open);
  return (
    <View style={{ zIndex: tip ? 10 : 0 }}>
      <View style={[styles.row, { gap }]}>
        {items.map((i) => (
          <Pressable
            key={i.key}
            accessibilityRole="button"
            accessibilityLabel={`${i.label}. ${i.tip}`}
            accessibilityState={{ expanded: open === i.key }}
            onPress={() => setOpen((o) => (o === i.key ? null : i.key))}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setXs((m) => (m[i.key] === x + width / 2 ? m : { ...m, [i.key]: x + width / 2 }));
            }}
            hitSlop={6}
            style={({ pressed }) => [styles.item, open === i.key && styles.itemOn, pressed && { opacity: 0.7 }]}
          >
            {i.node}
          </Pressable>
        ))}
      </View>
      {tip && (
        <Animated.View key={tip.key} entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={styles.tipWrap}>
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>{tip.label}</Text>
            <Text style={styles.tipText}>{tip.tip}</Text>
          </View>
          <View style={[styles.caret, { left: Math.max(10, (xs[tip.key] ?? 20) - 6) }]} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  item: { borderRadius: 8, paddingHorizontal: 3, paddingVertical: 1 },
  itemOn: { backgroundColor: '#5a3a2222' },
  tipWrap: { position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: 8 },
  caret: {
    position: 'absolute',
    bottom: -5,
    width: 12,
    height: 12,
    backgroundColor: '#2b1d14',
    transform: [{ rotate: '45deg' }],
  },
  tip: {
    backgroundColor: '#2b1d14',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 1,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  tipTitle: { fontFamily: BREE, fontSize: 12.5, color: C.gold },
  tipText: { fontFamily: BREE, fontSize: 12.5, color: C.cream, lineHeight: 16 },
});

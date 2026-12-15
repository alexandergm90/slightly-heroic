import { StyleSheet, Text, View } from 'react-native';
import { useCombatStore } from '../stores/combatStore';

/**
 * Over a bone pile (docs/crypt-spec.md §2, readability): a purple countdown until it gets back up,
 * and a bar for how much more damage breaks it for good. Over a split boss: the countdown alone.
 * Subscribes to the battle clock itself, so only this re-renders as it ticks.
 */
export function PileTimer({ id, width = 64 }: { id: string; width?: number }) {
  const now = useCombatStore((s) => s.now);
  const f = useCombatStore((s) => s.fighters[id]);
  const timer = f?.downed ?? (f?.split ? { ...f.split, durability: 0, taken: 0 } : undefined);
  if (!timer) return null;
  const left = Math.max(0, timer.until - now);
  const span = Math.max(1, timer.until - timer.from);
  const durability = timer.durability > 0 ? Math.max(0, 1 - timer.taken / timer.durability) : null;
  return (
    <View style={[styles.wrap, { width, left: -width / 2 }]} pointerEvents="none">
      <Text style={styles.label}>{f?.split ? 'Pulling together…' : 'Reassembling…'} {Math.ceil(left / 1000)}s</Text>
      <View style={styles.track}>
        <View style={[styles.time, { width: `${(left / span) * 100}%` }]} />
      </View>
      {durability !== null && (
        <View style={[styles.track, styles.thin]}>
          <View style={[styles.bones, { width: `${durability * 100}%` }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: -2, alignItems: 'center', gap: 2 },
  label: { color: '#e3c6ff', fontSize: 10, fontWeight: '800', textShadowColor: '#120a10', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 1 },
  track: { width: '100%', height: 5, borderRadius: 3, backgroundColor: 'rgba(18,10,16,0.75)', overflow: 'hidden', borderWidth: 1, borderColor: '#120a10' },
  thin: { height: 4 },
  time: { height: '100%', backgroundColor: '#a35cff' },
  bones: { height: '100%', backgroundColor: '#e9e3cd' },
});

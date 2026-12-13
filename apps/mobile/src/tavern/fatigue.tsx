import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FATIGUE, fatigueNow, fatigueStage, fatigueTimes, type FatigueStage, type FatigueStageKey } from '@slightly-heroic/game-data';
import type { HeroDto, TavernDto } from '@slightly-heroic/shared';
import { heroRig } from '../character/heroRig';
import { Bust } from '../combat/Puppet';
import { useSharedPartImages } from '../game/partImages';
import { BREE, C } from '../intro/palette';
import { useServerClock } from './clock';

/**
 * Fatigue (docs/tavern-spec.md §3). The server sends the value and when it was true; it recovers
 * on its own, so the screen works the live value out with the same rule as the server.
 */
export interface LiveFatigue {
  value: number;
  stage: FatigueStage;
  /** When the next point comes back, and when the hero is fully rested (null when fresh). */
  nextAt: number | null;
  restedAt: number | null;
  mealAvailable: boolean;
}

export function useFatigue(tavern: TavernDto | null): LiveFatigue | null {
  const f = tavern?.fatigue;
  // Points come back every 15 minutes: a slow tick is plenty, and only while there's something to recover.
  const now = useServerClock(!!f && f.value > 0, 5000);
  if (!f) return null;
  const state = { value: f.value, at: new Date(f.at) };
  const at = new Date(now);
  const value = fatigueNow(state, at).value;
  const times = fatigueTimes(state, at);
  return {
    value,
    stage: fatigueStage(value),
    nextAt: times.nextAt?.getTime() ?? null,
    restedAt: times.restedAt?.getTime() ?? null,
    mealAvailable: f.mealAvailable,
  };
}

/** How many sweat drops each stage shows on the face (until the illustrated faces in docs/tavern-art-prompt.md §Fatigue faces exist). */
const DROPS: Record<FatigueStageKey, number> = { fresh: 0, winded: 0, sweaty: 1, regretting: 1, spite: 2, done: 2 };

/** A drawn sweat drop: the fatigue mark wherever a cost or a face is shown. */
export function SweatDrop({ size = 12 }: { size?: number }) {
  return (
    <View
      style={{
        width: size * 0.78,
        height: size * 0.78,
        marginTop: size * 0.18,
        borderRadius: size,
        borderTopLeftRadius: 0,
        transform: [{ rotate: '45deg' }],
        backgroundColor: '#7cc8f0',
        borderWidth: Math.max(1, size * 0.11),
        borderColor: '#1f4a66',
      }}
    />
  );
}

/** The hero's own face in a ring coloured by fatigue, sweating more as the stages go by. */
export function FatigueFace({ hero, value, stage, size = 34 }: { hero: HeroDto | null; value: number; stage: FatigueStageKey; size?: number }) {
  const { images } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const drops = DROPS[stage];
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.faceRing, { width: size, height: size, borderRadius: size / 2, borderColor: fatigueColor(value) }, stage === 'done' && { opacity: 0.75 }]}>
        {rig && <Bust rig={rig} size={size - 4} images={images} />}
      </View>
      {drops > 0 && (
        <View style={{ position: 'absolute', right: -3, top: -2 }}>
          <SweatDrop size={size * 0.36} />
        </View>
      )}
      {drops > 1 && (
        <View style={{ position: 'absolute', left: -2, top: size * 0.3 }}>
          <SweatDrop size={size * 0.28} />
        </View>
      )}
    </View>
  );
}

/** Green when fresh, through yellow and orange, to red. */
export function fatigueColor(value: number): string {
  if (value < 40) return '#5fa83a';
  if (value < 60) return '#d6b13a';
  if (value < 80) return '#e0872f';
  return '#c9442f';
}

/** "3 h 10 min", "25 min", "under a minute". */
export function waitText(ms: number): string {
  const m = Math.ceil(ms / 60_000);
  if (m < 1) return 'under a minute';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** The meter: face, stage, a bar that fills as the hero tires, and the number. */
export function FatigueBar({ fatigue, hero, onPress }: { fatigue: LiveFatigue; hero: HeroDto | null; onPress: () => void }) {
  const { value, stage } = fatigue;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fatigue ${value} of ${FATIGUE.max}, ${stage.label}`}
      onPress={onPress}
      style={styles.bar}
    >
      <FatigueFace hero={hero} value={value} stage={stage.key} />
      <View style={styles.labels}>
        <Text style={styles.label}>Fatigue</Text>
        <Text style={styles.stage} numberOfLines={1}>
          {stage.label}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(value / FATIGUE.max) * 100}%`, backgroundColor: fatigueColor(value) }]} />
      </View>
      <Text style={[styles.value, { color: value >= 80 ? '#ff9a7a' : C.gold }]}>
        {value}/{FATIGUE.max}
      </Text>
    </Pressable>
  );
}

/** "+5" with a sweat drop: what an adventure adds. */
export function FatigueCost({ cost, size = 13, dim }: { cost: number; size?: number; dim?: boolean }) {
  return (
    <View style={styles.cost}>
      <SweatDrop size={size} />
      <Text style={[styles.costText, { fontSize: size }, dim && { color: '#b0302a' }]}>+{cost}</Text>
    </View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  bar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#8a6430',
    backgroundColor: '#1d130ee6',
  },
  faceRing: { borderWidth: 2, overflow: 'hidden', backgroundColor: '#e8d6b0', alignItems: 'center', justifyContent: 'center' },
  labels: { maxWidth: 150, flexShrink: 1 },
  label: { fontFamily: BREE, fontSize: 13, color: '#d8c49a', lineHeight: 15 },
  stage: { fontFamily: BREE, fontSize: 15, color: C.cream, lineHeight: 18, ...shadow },
  track: { flex: 1, minWidth: 90, height: 12, borderRadius: 5, backgroundColor: '#3b2716', overflow: 'hidden', borderWidth: 1, borderColor: '#000' },
  fill: { height: '100%' },
  value: { fontFamily: BREE, fontSize: 15, minWidth: 52, textAlign: 'right', ...shadow },
  cost: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  costText: { fontFamily: BREE, color: C.ink },
});

import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useCombatStore } from '../stores/combatStore';
import { colors } from '../theme';
import { NineSlice } from './NineSlice';

/** How long the last blow and the victory hop get before heading back to the Tavern. */
const LINGER_MS = 1400;

/**
 * The end of an adventure fight: a stamp while the server checks the replay, then back to the
 * Tipsy Hen, where the victory or defeat screen lives (tavernStore.result).
 */
export function AdventureEnd({ outcome }: { outcome: 'victory' | 'defeat' | 'timeout' }) {
  const status = useCombatStore((s) => s.resultStatus);
  const verdict = useCombatStore((s) => s.adventureResult);
  const retry = useCombatStore((s) => s.submitResult);
  const won = (verdict?.outcome ?? outcome) === 'victory';

  useEffect(() => {
    if (status !== 'done') return;
    const t = setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/quests')), LINGER_MS);
    return () => clearTimeout(t);
  }, [status]);

  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.veil} pointerEvents="box-none">
      <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.stamp}>
        <NineSlice name={won ? 'banner_victory' : 'banner_defeat'} />
        <Text style={[styles.stampText, { color: won ? colors.victory : '#ff9974' }]}>{won ? 'VICTORY' : 'DEFEAT'}</Text>
      </Animated.View>
      {status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.retry}>
          <NineSlice name="cc_begin" />
          <Text style={styles.retryText}>Can&apos;t reach the Guild. Try again</Text>
        </Pressable>
      ) : (
        <Text style={styles.note}>Heading back to the Tipsy Hen…</Text>
      )}
    </Animated.View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  veil: { ...StyleSheet.absoluteFill, backgroundColor: '#0d080699', alignItems: 'center', justifyContent: 'center', gap: 16 },
  stamp: { width: 280, height: 110, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: BREE, fontSize: 40, ...shadow },
  note: { fontFamily: BREE, fontSize: 15, color: C.cream, ...shadow },
  retry: { height: 52, paddingHorizontal: 26, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: BREE, fontSize: 16, color: C.onGold, ...onGoldShadow },
});

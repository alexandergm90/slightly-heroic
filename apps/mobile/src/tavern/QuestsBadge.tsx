import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { useTavern } from '../stores/tavernStore';
import { clock } from './cards';
import { useServerClock } from './clock';

const ALERT = require('../../assets/ui/tavern/tab_story_alert.png');
const PILL = require('../../assets/ui/tavern/nav_badge.png');

/** Where the hero's adventure stands, for the Quests tab: nothing, a countdown, or arrived. */
export type QuestsStatus = { kind: 'idle' } | { kind: 'travelling'; left: number } | { kind: 'arrived' };

export function useQuestsStatus(): QuestsStatus {
  const heroId = useHero((s) => s.hero?.id);
  const active = useTavern((s) => (s.heroId === heroId ? s.tavern?.active : null));
  const now = useServerClock(!!active && !active.arrived, 1000);
  if (!active) return { kind: 'idle' };
  const left = Date.parse(active.arrivesAt) - now;
  return active.arrived || left <= 0 ? { kind: 'arrived' } : { kind: 'travelling', left };
}

/** Load the Tipsy Hen for the selected hero, so the Quests badge is right on every page. */
export function useTavernSync() {
  const heroId = useHero((s) => s.hero?.id);
  useEffect(() => {
    if (heroId) void useTavern.getState().load();
  }, [heroId]);
}

/** On the Quests tab: the countdown while travelling, a bouncing red "!" once the hero has arrived. */
export function QuestsBadge({ status }: { status: QuestsStatus }) {
  if (status.kind === 'idle') return null;
  if (status.kind === 'arrived') return <Alert />;
  return (
    <View style={styles.pill} pointerEvents="none">
      <Image source={PILL} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="stretch" />
      <Text style={styles.pillText}>{clock(status.left)}</Text>
    </View>
  );
}

function Alert() {
  const hop = useSharedValue(0);
  useEffect(() => {
    hop.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 260, easing: Easing.bounce }),
        withTiming(0, { duration: 1300 }),
      ),
      -1,
    );
  }, [hop]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  return (
    <Animated.View style={[styles.alert, style]} pointerEvents="none">
      <Image source={ALERT} style={{ width: 26, height: 26 }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { position: 'absolute', top: -6, right: -16, minWidth: 44, height: 22, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: BREE, fontSize: 11.5, color: C.cream, textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  alert: { position: 'absolute', top: -8, right: -10 },
});

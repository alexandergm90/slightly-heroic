import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  ABILITIES,
  abilitiesUnlockedBetween,
  ATTRIBUTE_INFO,
  ATTRIBUTES,
  CLASS_PROGRESSION,
  PASSIVES,
  passivesUnlockedBetween,
  PER_POINT,
  type HeroClass,
} from '@slightly-heroic/game-data';
import { ABILITY_ICONS } from '../combat/art/abilityIcons';
import { passiveIconOf } from '../combat/art/passiveIcons';
import { NineSlice } from '../combat/NineSlice';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';

/** What N levels give a class: attribute points and health. */
export function levelGains(cls: HeroClass, levels: number) {
  const p = CLASS_PROGRESSION[cls];
  const attrs = ATTRIBUTES.filter((a) => p.growth[a] > 0).map((a) => `+${p.growth[a] * levels} ${ATTRIBUTE_INFO[a].short}`);
  const hp = (p.hpPerLevel + p.growth.vit * PER_POINT.vitHp) * levels;
  return [`+${hp} HP`, ...attrs];
}

/**
 * "LEVEL UP!": stamps in, lists what the hero gained, and waits for a tap. Mounted in town and in
 * combat; whichever is on screen shows it, and dismissing it clears it everywhere.
 */
export function LevelUpPopup({ delayMs = 0 }: { delayMs?: number }) {
  const levelUp = useHero((s) => s.levelUp);
  const cls = useHero((s) => s.hero?.look.cls as HeroClass | undefined);
  const dismiss = useHero((s) => s.dismissLevelUp);
  // Which level-up the delay has run out for (so a second level-up waits again).
  const [waited, setWaited] = useState<typeof levelUp>(null);
  useEffect(() => {
    if (!levelUp || delayMs === 0) return;
    const t = setTimeout(() => setWaited(levelUp), delayMs);
    return () => clearTimeout(t);
  }, [levelUp, delayMs]);
  const ready = delayMs === 0 || waited === levelUp;

  const pop = useSharedValue(0);
  const glow = useSharedValue(0);
  const show = !!levelUp && !!cls && ready;
  useEffect(() => {
    if (!show) return;
    pop.value = 0;
    pop.value = withSequence(withTiming(1.12, { duration: 260, easing: Easing.out(Easing.back(2)) }), withTiming(1, { duration: 160 }));
    glow.value = withDelay(300, withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [show, pop, glow]);
  const card = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 1.6), transform: [{ scale: 0.4 + pop.value * 0.6 }] }));
  const ray = useAnimatedStyle(() => ({ opacity: 0.25 + glow.value * 0.25, transform: [{ scale: 1 + glow.value * 0.06 }] }));
  if (!show) return null;

  const levels = levelUp.to - levelUp.from;
  const unlocked = abilitiesUnlockedBetween(cls, levelUp.from, levelUp.to);
  const passives = passivesUnlockedBetween(cls, levelUp.from, levelUp.to);
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={styles.dim}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={dismiss} />
      <Animated.View pointerEvents="none" style={[styles.ray, ray]} />
      <Animated.View style={[styles.card, card]}>
        <NineSlice name="banner_victory" />
        <Text style={styles.kicker}>{levels > 1 ? `${levels} LEVELS!` : 'LEVEL UP!'}</Text>
        <View style={styles.levels}>
          <Text style={styles.from}>{levelUp.from}</Text>
          <Text style={styles.arrow}>›</Text>
          <Text style={styles.to}>{levelUp.to}</Text>
        </View>
        <Text style={styles.quip}>Slightly more heroic than before.</Text>
        <View style={styles.gains}>
          {levelGains(cls, levels).map((g) => (
            <Text key={g} style={styles.gain}>
              {g}
            </Text>
          ))}
        </View>
        {unlocked.map((id) => (
          <View key={id} style={styles.unlock} accessible accessibilityLabel={`New ability: ${ABILITIES[id].name}`}>
            <Image source={ABILITY_ICONS[id] ?? ABILITY_ICONS.heavy_swing!} style={styles.unlockIcon} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.unlockKicker}>New ability</Text>
              <Text style={styles.unlockName}>{ABILITIES[id].name}</Text>
            </View>
          </View>
        ))}
        {passives.map((id) => (
          <View key={id} style={styles.unlock} accessible accessibilityLabel={`New passive: ${PASSIVES[id].name}`}>
            <Image source={passiveIconOf(id)} style={[styles.unlockIcon, { backgroundColor: '#3a2a1e' }]} resizeMode="contain" />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.unlockKicker}>New passive</Text>
              <Text style={styles.unlockName}>{PASSIVES[id].name}</Text>
            </View>
          </View>
        ))}
        {unlocked.length + passives.length > 0 && (
          <Text
            style={styles.quip}
          >{`Pick ${unlocked.length + passives.length > 1 ? 'them' : 'it'} on the Hero screen, under Abilities.`}</Text>
        )}
        <Pressable accessibilityRole="button" onPress={dismiss} style={styles.btn}>
          <NineSlice name="btn_menu_primary" />
          <Text style={styles.btnText}>Excellent</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040ad8', alignItems: 'center', justifyContent: 'center', zIndex: 80 },
  ray: { position: 'absolute', width: 380, height: 380, borderRadius: 190, backgroundColor: '#f2c14e' },
  card: { width: 300, paddingHorizontal: 26, paddingTop: 22, paddingBottom: 20, alignItems: 'center', gap: 4 },
  kicker: { fontFamily: BREE, fontSize: 30, color: '#ffe07a', ...shadow },
  levels: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  from: { fontFamily: BREE, fontSize: 30, color: '#e6d7b8', ...shadow },
  arrow: { fontFamily: BREE, fontSize: 30, color: C.gold },
  to: { fontFamily: BREE, fontSize: 52, color: C.cream, ...shadow },
  quip: { fontFamily: BREE, fontSize: 13, color: '#f3e4c2', fontStyle: 'italic' },
  gains: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginVertical: 8 },
  gain: { fontFamily: BREE, fontSize: 15, color: '#b9f08c', ...shadow },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', marginBottom: 4 },
  unlockIcon: { width: 44, height: 44, borderRadius: 8, borderWidth: 2, borderColor: C.gold },
  unlockKicker: { fontFamily: BREE, fontSize: 12, color: '#ffe07a', textTransform: 'uppercase', ...shadow },
  unlockName: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  btn: { width: 180, height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { fontFamily: BREE, fontSize: 17, color: C.ink },
});

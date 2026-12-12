import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { DUNGEONS, ENCOUNTERS, ITEMS, RARITY_INFO } from '@slightly-heroic/game-data';
import type { OwnedItemDto } from '@slightly-heroic/shared';
import { GOLD_ICON } from '../gear/art';
import { ItemIcon } from '../gear/ItemIcon';
import { ItemSheet } from '../gear/ItemSheet';
import { LevelUpPopup } from '../gear/LevelUp';
import { XpBar } from '../gear/XpBar';
import { BREE, C } from '../intro/palette';
import { useCombatStore } from '../stores/combatStore';
import { useHero } from '../stores/heroStore';
import { colors } from '../theme';
import { NineSlice } from './NineSlice';

const DEFEAT_TIPS = [
  'Check the Hero screen: something in your bag may be better than what you wear.',
  'Interrupt big wind-ups with a stun, or heal through them.',
  'A level or two makes a real difference. So does not standing in the Tantrum.',
];

/**
 * The end of a real fight. The server replays it and answers with the rewards; this shows them:
 * XP filling the bar, gold, each drop in its rarity frame (tap to inspect), and the level-up popup.
 * Defeat gets its own screen with a tip and a retry.
 */
export function BattleResults({
  outcome,
  onAgain,
  onNext,
  onLeave,
}: {
  outcome: 'victory' | 'defeat' | 'timeout';
  onAgain: () => void;
  onNext: (key: string) => void;
  onLeave: () => void;
}) {
  const result = useCombatStore((s) => s.result);
  const status = useCombatStore((s) => s.resultStatus);
  const run = useCombatStore((s) => s.run);
  const retry = useCombatStore((s) => s.submitResult);
  const hero = useHero((s) => s.hero);
  const [inspect, setInspect] = useState<OwnedItemDto | null>(null);
  const [tip] = useState(() => DEFEAT_TIPS[Math.floor(Math.random() * DEFEAT_TIPS.length)]!);

  // The server's replay is the truth (normally it agrees with what was on screen).
  const final = result?.outcome ?? outcome;
  const won = final === 'victory';
  const rewards = result?.rewards;

  const enc = run?.encounter;
  const next = enc && won ? ENCOUNTERS.find((e) => e.dungeon === enc.dungeon && e.room === enc.room + 1) : undefined;
  const nextDungeon = enc?.boss && won ? DUNGEONS[DUNGEONS.findIndex((d) => d.key === enc.dungeon) + 1] : undefined;
  const nextOpen = nextDungeon && hero && hero.level >= nextDungeon.unlockLevel ? ENCOUNTERS.find((e) => e.dungeon === nextDungeon.key && e.room === 1) : undefined;

  // Count the gold up.
  const [goldShown, setGoldShown] = useState(0);
  useEffect(() => {
    if (!rewards?.gold) return;
    let n = 0;
    const step = Math.max(1, Math.ceil(rewards.gold / 20));
    const id = setInterval(() => {
      n = Math.min(rewards.gold, n + step);
      setGoldShown(n);
      if (n >= rewards.gold) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [rewards?.gold]);

  const stamp = useSharedValue(0);
  useEffect(() => {
    stamp.value = withSequence(withTiming(1.15, { duration: 220, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 140 }));
  }, [stamp]);
  const stampStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.value * 1.5),
    transform: [{ scale: 2 - stamp.value }, { rotate: `${-5 + stamp.value * 3}deg` }],
  }));

  return (
    <Animated.View entering={FadeIn.delay(500).duration(250)} style={styles.dim}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <Animated.View style={[styles.stamp, stampStyle]}>
          <NineSlice name={won ? 'banner_victory' : 'banner_defeat'} />
          <Text style={[styles.stampText, { color: won ? colors.victory : '#ff9974' }]}>{won ? 'VICTORY' : final === 'defeat' ? 'DEFEAT' : 'STALEMATE'}</Text>
          <Text style={styles.stampSub}>{won ? enc?.name ?? 'Room cleared' : final === 'defeat' ? 'Outmanaged by a goblin.' : 'Everyone got bored and went home.'}</Text>
        </Animated.View>

        <View style={styles.panel}>
          <NineSlice name="sheet_parchment" />
          {status === 'sending' || status === 'idle' ? (
            <Text style={styles.wait}>{won ? 'Counting the loot…' : 'Filing the incident report…'}</Text>
          ) : status === 'error' ? (
            <View style={{ gap: 8, alignItems: 'center' }}>
              <Text style={styles.wait}>Couldn&apos;t reach the Guild to claim this. Nothing is lost: try again.</Text>
              <Btn label="Try again" primary onPress={() => void retry()} />
            </View>
          ) : won && rewards ? (
            <View style={{ gap: 12 }}>
              <View style={styles.row}>
                <Animated.Text entering={ZoomIn.delay(150)} style={styles.xp}>
                  +{rewards.xp} XP
                </Animated.Text>
                <Animated.View entering={ZoomIn.delay(300)} style={styles.gold}>
                  <Image source={GOLD_ICON} style={{ width: 24, height: 24 }} />
                  <Text style={styles.goldText}>+{goldShown}</Text>
                </Animated.View>
              </View>
              {hero && (
                <View style={{ gap: 4 }}>
                  <Text style={styles.label}>
                    Level {hero.level}
                    {result && result.levelAfter > result.levelBefore ? <Text style={styles.levelUp}>  Level up!</Text> : null}
                  </Text>
                  <XpBar xp={hero.xp ?? 0} need={hero.xpForNextLevel ?? 100} />
                </View>
              )}
              <View style={{ gap: 6 }}>
                <Text style={styles.label}>{rewards.items.length ? 'Loot' : 'Loot'}</Text>
                {rewards.items.length === 0 ? (
                  <Text style={styles.none}>Just pocket lint this time.</Text>
                ) : (
                  <View style={styles.loot}>
                    {rewards.items.map((i, n) => {
                      const def = ITEMS[i.itemId];
                      if (!def) return null;
                      return (
                        <Animated.View key={i.id} entering={FadeInDown.delay(450 + n * 220).springify()} style={styles.lootItem}>
                          <ItemIcon item={def} size={64} isNew onPress={() => setInspect(i)} />
                          <Text style={[styles.lootName, { color: RARITY_INFO[def.rarity].color }]} numberOfLines={2}>
                            {def.name}
                          </Text>
                        </Animated.View>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>No rewards this time</Text>
              <Text style={styles.tip}>{tip}</Text>
            </View>
          )}
        </View>

        <View style={styles.buttons}>
          {won && (next || nextOpen) ? (
            <Btn label={`${(next ?? nextOpen)!.boss ? 'Boss' : 'Next room'} ›`} primary onPress={() => onNext((next ?? nextOpen)!.key)} />
          ) : (
            <Btn label={won ? '↺ Fight again' : '↺ Try again'} primary onPress={onAgain} />
          )}
          <Btn label="Back to town" onPress={onLeave} />
        </View>
      </ScrollView>
      {inspect && hero && <ItemSheet owned={inspect} hero={hero} onClose={() => setInspect(null)} />}
      {status === 'done' && <LevelUpPopup delayMs={1400} />}
    </Animated.View>
  );
}

function Btn({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.btn, pressed && { transform: [{ translateY: 2 }] }]}>
      <NineSlice name={primary ? 'btn_menu_primary' : 'btn_menu'} />
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040ab8', zIndex: 40 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 12 },
  stamp: { width: 280, height: 110, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: BREE, fontSize: 40, ...shadow },
  stampSub: { fontFamily: BREE, fontSize: 13.5, color: '#f3e4c2' },
  panel: { width: '100%', maxWidth: 380, paddingHorizontal: 22, paddingVertical: 20 },
  wait: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, textAlign: 'center', paddingVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  xp: { fontFamily: BREE, fontSize: 26, color: '#a3661b' },
  gold: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goldText: { fontFamily: BREE, fontSize: 26, color: '#8a5a14' },
  label: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  levelUp: { color: '#2f7d1f', textTransform: 'none', fontSize: 14 },
  none: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, fontStyle: 'italic' },
  loot: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  lootItem: { width: 84, alignItems: 'center', gap: 4 },
  lootName: { fontFamily: BREE, fontSize: 12, textAlign: 'center', textShadowColor: '#2b1d14', textShadowRadius: 1.5, textShadowOffset: { width: 0, height: 1 } },
  tip: { fontFamily: BREE, fontSize: 14.5, color: C.ink, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: 380 },
  btn: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: BREE, fontSize: 16, color: C.ink },
});

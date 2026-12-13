import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { ITEMS, RARITY_INFO } from '@slightly-heroic/game-data';
import type { DungeonRoomResultDto, OwnedItemDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { GOLD_ICON } from '../gear/art';
import { ItemIcon } from '../gear/ItemIcon';
import { ItemSheet } from '../gear/ItemSheet';
import { LevelUpPopup } from '../gear/LevelUp';
import { XpBar } from '../gear/XpBar';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { colors } from '../theme';
import { Btn } from './ui';

const DEFEAT_TIPS = [
  'Check the Hero screen: something in your bag may be better than what you wear.',
  'Interrupt big wind-ups with a stun, or heal through them.',
  'Elites hit harder than they look. So does the Foreman.',
];

export interface RoomResultActions {
  /** Fight the next room (or try this one again). */
  onFight: () => void;
  /** Back to the dungeon's overview (next room is a chest, the run is over, or just leaving). */
  onDungeon: () => void;
  onGear: () => void;
}

/**
 * The end of a dungeon room: a fight won, lost or a chest opened. Shows the rewards (the boss's
 * daily chest and first finds called out) and what comes next.
 */
export function RoomResult({ result, sending, failed, onRetrySend, title, nextIsTreasure, ...act }: RoomResultActions & {
  result: DungeonRoomResultDto | null;
  sending?: boolean;
  /** Claiming the result failed: offer to send it again. */
  failed?: boolean;
  onRetrySend?: () => void;
  /** The room's name. */
  title: string;
  nextIsTreasure?: boolean;
}) {
  const hero = useHero((s) => s.hero);
  const [inspect, setInspect] = useState<OwnedItemDto | null>(null);
  const [tip] = useState(() => DEFEAT_TIPS[Math.floor(Math.random() * DEFEAT_TIPS.length)]!);
  const won = result ? result.status === 'next' || result.status === 'cleared' : false;
  const rewards = result?.rewards;
  const banner = !result ? null : result.status === 'cleared' ? 'DUNGEON CLEARED' : won ? (result.battleId ? 'VICTORY' : 'TREASURE') : 'DEFEAT';
  const sub = !result
    ? ''
    : result.status === 'retry'
      ? 'Shake it off. One more go at this room.'
      : result.status === 'failed'
        ? 'Carried out by two very tired goblins. The run is over.'
        : result.status === 'cleared'
          ? 'Every room, every goblin. They will be back tomorrow.'
          : title;

  return (
    <Animated.View entering={FadeIn.delay(400).duration(250)} style={styles.dim}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        {banner && (
          <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.stamp}>
            <NineSlice name={won ? 'banner_victory' : 'banner_defeat'} />
            <Text style={[styles.stampText, { color: won ? colors.victory : '#ff9974' }, banner.length > 9 && { fontSize: 27 }]}>{banner}</Text>
            <Text style={styles.stampSub}>{sub}</Text>
          </Animated.View>
        )}
        <View style={styles.panel}>
          <NineSlice name="sheet_parchment" />
          {failed ? (
            <View style={{ gap: 8, alignItems: 'center' }}>
              <Text style={styles.wait}>Couldn&apos;t reach the Guild to claim this. Nothing is lost: try again.</Text>
              {onRetrySend && <Btn label="Try again" primary onPress={onRetrySend} />}
            </View>
          ) : sending || !result ? (
            <Text style={styles.wait}>Counting the loot…</Text>
          ) : won && rewards ? (
            <View style={{ gap: 12 }}>
              {result.chest && (
                <Animated.Text entering={ZoomIn.delay(200)} style={styles.chest}>
                  🎁 Daily boss chest opened!
                </Animated.Text>
              )}
              <View style={styles.row}>
                <Animated.Text entering={ZoomIn.delay(150)} style={styles.xp}>
                  +{rewards.xp} XP
                </Animated.Text>
                <Animated.View entering={ZoomIn.delay(300)} style={styles.gold}>
                  <Image source={GOLD_ICON} style={{ width: 24, height: 24 }} />
                  <Text style={styles.goldText}>+{rewards.gold}</Text>
                </Animated.View>
              </View>
              {hero && (
                <View style={{ gap: 4 }}>
                  <Text style={styles.label}>
                    Level {hero.level}
                    {result.levelAfter > result.levelBefore ? <Text style={styles.levelUp}>  Level up!</Text> : null}
                  </Text>
                  <XpBar xp={hero.xp ?? 0} need={hero.xpForNextLevel ?? 100} />
                </View>
              )}
              <Text style={styles.label}>Loot</Text>
              {rewards.items.length === 0 ? (
                <Text style={styles.none}>Just pocket lint this time.</Text>
              ) : (
                <View style={styles.loot}>
                  {rewards.items.map((i, n) => {
                    const def = ITEMS[i.itemId];
                    if (!def) return null;
                    const first = result.discovered.includes(i.itemId);
                    return (
                      <Animated.View key={i.id} entering={FadeInDown.delay(450 + n * 220).springify()} style={styles.lootItem}>
                        <ItemIcon item={def} size={64} isNew onPress={() => setInspect(i)} />
                        <Text style={[styles.lootName, { color: RARITY_INFO[def.rarity].color }]} numberOfLines={2}>
                          {def.name}
                        </Text>
                        {first && <Text style={styles.firstFind}>New in collection</Text>}
                      </Animated.View>
                    );
                  })}
                </View>
              )}
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>{result.status === 'retry' ? 'Last free retry' : 'No rewards for this room'}</Text>
              <Text style={styles.tip}>{tip}</Text>
              {result.status === 'failed' && <Text style={styles.tip}>Everything you earned in earlier rooms is yours to keep.</Text>}
            </View>
          )}
        </View>

        {result && !sending && !failed && (
          <View style={styles.buttons}>
            {result.status === 'next' && (nextIsTreasure ? <Btn label="Onwards ›" primary onPress={act.onDungeon} /> : <Btn label="Next room ›" primary onPress={act.onFight} />)}
            {result.status === 'retry' && <Btn label="↺ Try again" primary onPress={act.onFight} />}
            {result.status === 'retry' && <Btn label="Change gear" onPress={act.onGear} />}
            {(result.status === 'cleared' || result.status === 'failed') && <Btn label="Back to the dungeon" primary onPress={act.onDungeon} />}
            {result.status === 'next' && <Btn label="Rest here" onPress={act.onDungeon} />}
          </View>
        )}
      </ScrollView>
      {inspect && hero && <ItemSheet owned={inspect} hero={hero} onClose={() => setInspect(null)} />}
      {result && <LevelUpPopup delayMs={1400} />}
    </Animated.View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040ab8', zIndex: 40 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 12 },
  stamp: { width: 300, height: 110, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: BREE, fontSize: 38, ...shadow },
  stampSub: { fontFamily: BREE, fontSize: 13, color: '#f3e4c2', textAlign: 'center', paddingHorizontal: 22 },
  panel: { width: '100%', maxWidth: 380, paddingHorizontal: 22, paddingVertical: 20 },
  wait: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, textAlign: 'center', paddingVertical: 10 },
  chest: { fontFamily: BREE, fontSize: 18, color: '#a0521b', textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  xp: { fontFamily: BREE, fontSize: 26, color: '#a3661b' },
  gold: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goldText: { fontFamily: BREE, fontSize: 26, color: '#8a5a14' },
  label: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  levelUp: { color: '#2f7d1f', textTransform: 'none', fontSize: 14 },
  none: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, fontStyle: 'italic' },
  loot: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  lootItem: { width: 84, alignItems: 'center', gap: 3 },
  lootName: { fontFamily: BREE, fontSize: 12, textAlign: 'center', textShadowColor: '#2b1d14', textShadowRadius: 1.5, textShadowOffset: { width: 0, height: 1 } },
  firstFind: { fontFamily: BREE, fontSize: 10.5, color: '#2f7d1f' },
  tip: { fontFamily: BREE, fontSize: 14.5, color: C.ink, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: 380 },
});

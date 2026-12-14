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
import { Portrait } from '../combat/CombatHud';
import { dungeonIcons } from './icons';
import { bossKey, Btn, enemyPortrait } from './ui';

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
 * The end of a dungeon room: a fight won or lost, or an event settled. Shows the rewards (the boss's
 * daily chest and first finds called out) and what comes next.
 */
export function RoomResult({ result, sending, failed, onRetrySend, title, nextIsEvent, ending, dungeon, boss: fought, insets, ...act }: RoomResultActions & {
  result: DungeonRoomResultDto | null;
  /** Space the HUD and tab bar take, when shown on a game page: the item sheet stays clear of them. */
  insets?: { top: number; bottom: number };
  sending?: boolean;
  /** Claiming the result failed: offer to send it again. */
  failed?: boolean;
  onRetrySend?: () => void;
  /** The room's name. */
  title: string;
  /** The next room is an event: no fight to start, back to the dungeon to choose. */
  nextIsEvent?: boolean;
  /** An event settled without a fight: how it ended. */
  ending?: string;
  /** The dungeon's key: the cleared screen shows its boss and the run's tally. */
  dungeon?: string;
  /** Who was in the last room (the intro run ends on the bodyguard, not the king). */
  boss?: { key: string; name: string };
}) {
  const hero = useHero((s) => s.hero);
  const [inspect, setInspect] = useState<OwnedItemDto | null>(null);
  const [tip] = useState(() => DEFEAT_TIPS[Math.floor(Math.random() * DEFEAT_TIPS.length)]!);
  const won = result ? result.status === 'next' || result.status === 'cleared' : false;
  const rewards = result?.rewards;
  const cleared = result?.status === 'cleared';
  const card = dungeon ? result?.dungeons.dungeons.find((c) => c.key === dungeon) : undefined;
  const boss = fought?.key ?? (dungeon ? bossKey(dungeon) : undefined);
  const bossFace = boss ? enemyPortrait(boss) : undefined;
  const banner = !result ? null : result.status === 'cleared' ? 'DUNGEON CLEARED' : won ? (result.battleId ? 'VICTORY' : 'WELL DONE') : 'DEFEAT';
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
        {cleared && bossFace && (
          <Animated.View entering={ZoomIn.delay(150).springify().damping(10)} style={styles.bossDown}>
            <Portrait source={bossFace} size={92} ring="#ffd45c" />
            <Text style={styles.bossDownX}>✕</Text>
            <Text style={styles.bossDownName}>{fought?.name ?? card?.bossName ?? 'The boss'} has been dealt with</Text>
          </Animated.View>
        )}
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
              {ending && <Text style={styles.ending}>{ending}</Text>}
              {result.buff && (
                <Animated.Text entering={ZoomIn.delay(200)} style={styles.chest}>
                  ✨ {result.buff}: lasts the rest of the run
                </Animated.Text>
              )}
              {result.chest && (
                <Animated.View entering={ZoomIn.delay(250).springify().damping(9)} style={styles.chestRow}>
                  <Image source={dungeonIcons.icon_chest_glow} style={styles.chestIcon} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chest}>Daily boss chest opened!</Text>
                    <Text style={styles.chestSub}>Its loot is below. A fresh one is back tomorrow.</Text>
                  </View>
                </Animated.View>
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
              {cleared && card && (
                <Animated.View entering={FadeIn.delay(900)} style={styles.tally}>
                  <Text style={styles.label}>The run</Text>
                  <View style={styles.tallyRow}>
                    <Tally value={`${card.clears}×`} label="Cleared" />
                    <Tally value={`${card.loot.found.length}/${card.loot.total}`} label="Collection" />
                    <Tally value={`${result.discovered.length}`} label="New finds" />
                  </View>
                  <View style={styles.collectBar}>
                    <View style={[styles.collectFill, { width: `${(100 * card.loot.found.length) / Math.max(1, card.loot.total)}%` }]} />
                  </View>
                </Animated.View>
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
            {result.status === 'next' && (nextIsEvent ? <Btn label="Onwards ›" primary onPress={act.onDungeon} /> : <Btn label="Next room ›" primary onPress={act.onFight} />)}
            {result.status === 'retry' && <Btn label="↺ Try again" primary onPress={act.onFight} />}
            {result.status === 'retry' && <Btn label="Change gear" onPress={act.onGear} />}
            {(result.status === 'cleared' || result.status === 'failed') && <Btn label="Back to the dungeon" primary onPress={act.onDungeon} />}
            {result.status === 'next' && <Btn label="Rest here" onPress={act.onDungeon} />}
          </View>
        )}
      </ScrollView>
      {inspect && hero && <ItemSheet owned={inspect} hero={hero} onClose={() => setInspect(null)} insets={insets} />}
      {result && <LevelUpPopup delayMs={1400} />}
    </Animated.View>
  );
}

function Tally({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={styles.tallyValue}>{value}</Text>
      <Text style={styles.tallyLabel}>{label}</Text>
    </View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  ending: { fontFamily: BREE, fontSize: 14, lineHeight: 19, color: C.ink, fontStyle: 'italic', textAlign: 'center' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040ab8', zIndex: 40 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 12 },
  stamp: { width: 300, height: 110, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: BREE, fontSize: 38, ...shadow },
  stampSub: { fontFamily: BREE, fontSize: 13, color: '#f3e4c2', textAlign: 'center', paddingHorizontal: 22 },
  panel: { width: '100%', maxWidth: 380, paddingHorizontal: 22, paddingVertical: 20 },
  wait: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, textAlign: 'center', paddingVertical: 10 },
  chest: { fontFamily: BREE, fontSize: 18, color: '#a0521b' },
  chestSub: { fontFamily: BREE, fontSize: 12.5, color: C.muted },
  chestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, backgroundColor: '#ffd45c33', borderWidth: 1.5, borderColor: '#d9a032' },
  chestIcon: { width: 54, height: 54 },
  bossDown: { alignItems: 'center', gap: 4, marginBottom: -6 },
  bossDownX: { position: 'absolute', top: 14, zIndex: 2, elevation: 2, fontSize: 56, color: '#e04a35cc', fontWeight: '900', ...shadow },
  bossDownName: { fontFamily: BREE, fontSize: 15, color: '#f3d27a', ...shadow },
  tally: { gap: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#5a3a2233' },
  tallyRow: { flexDirection: 'row', justifyContent: 'space-around' },
  tallyValue: { fontFamily: BREE, fontSize: 20, color: C.ink },
  tallyLabel: { fontFamily: BREE, fontSize: 11, color: C.muted, textTransform: 'uppercase' },
  collectBar: { height: 8, borderRadius: 4, backgroundColor: '#5a3a2233', overflow: 'hidden' },
  collectFill: { height: '100%', backgroundColor: '#d9a032' },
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

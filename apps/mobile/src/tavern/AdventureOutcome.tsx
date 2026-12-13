import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { DEFEAT_TITLES, ITEMS, QUEST_GIVERS, RARITY_INFO, TEMPLATE_BY_ID } from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, OwnedItemDto, TavernFightResultDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { compactBalance } from '../game/hudValues';
import { GOLD_ICON } from '../gear/art';
import { ItemIcon } from '../gear/ItemIcon';
import { ItemSheet } from '../gear/ItemSheet';
import { XpBar } from '../gear/XpBar';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { colors } from '../theme';
import { GiverBadge } from './cards';

/**
 * How an adventure ended, in the Tipsy Hen's panel. Victory: the giver's thanks, XP, gold and the
 * loot (tap to inspect). A defeat with a retry left: what went wrong and the two ways on. The last
 * defeat: the consolation 30% and a title for the occasion.
 */
export function AdventureOutcome({ fight, adventure }: { fight: TavernFightResultDto; adventure: ActiveAdventureDto }) {
  const hero = useHero((s) => s.hero);
  const [inspect, setInspect] = useState<OwnedItemDto | null>(null);
  const [title] = useState(() => DEFEAT_TITLES[Math.floor(Math.random() * DEFEAT_TITLES.length)]!);
  const t = TEMPLATE_BY_ID[adventure.templateId];
  const giver = QUEST_GIVERS[t?.giver ?? ''];
  const won = fight.status === 'won';
  const retry = fight.status === 'retry';
  const rewards = fight.rewards;

  return (
    <View style={styles.root}>
      <Animated.View entering={ZoomIn.springify().damping(13)} style={styles.stamp}>
        <NineSlice name={won ? 'banner_victory' : 'banner_defeat'} />
        <Text style={[styles.stampText, { color: won ? colors.victory : '#ff9974' }]}>{won ? 'VICTORY' : retry ? 'DEFEAT' : title}</Text>
      </Animated.View>
      <Text style={styles.title}>{t?.title}</Text>

      <View style={styles.quote}>
        <GiverBadge giver={t?.giver ?? ''} size={46} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.who}>{giver?.name}</Text>
          <Text style={styles.says}>{won ? t?.victory : t?.defeat}</Text>
        </View>
      </View>

      {rewards && (
        <View style={{ gap: 10 }}>
          <View style={styles.row}>
            <Animated.Text entering={ZoomIn.delay(150)} style={styles.xp}>
              +{compactBalance(rewards.xp)} XP
            </Animated.Text>
            <Animated.View entering={ZoomIn.delay(300)} style={styles.gold}>
              <Image source={GOLD_ICON} style={{ width: 22, height: 22 }} />
              <Text style={styles.goldText}>+{compactBalance(rewards.gold)}</Text>
            </Animated.View>
          </View>
          {!won && <Text style={styles.small}>You kept 30% for showing up. Gunther calls it a participation trophy.</Text>}
          {hero && (
            <View style={{ gap: 4 }}>
              <Text style={styles.label}>
                Level {hero.level}
                {fight.levelAfter > fight.levelBefore ? <Text style={styles.levelUp}>  Level up!</Text> : null}
              </Text>
              <XpBar xp={hero.xp ?? 0} need={hero.xpForNextLevel ?? 100} />
            </View>
          )}
          {won && (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Loot</Text>
              {rewards.items.length === 0 ? (
                <Text style={styles.small}>No gear this time. The gold will have to do.</Text>
              ) : (
                <View style={styles.loot}>
                  {rewards.items.map((i, n) => {
                    const def = ITEMS[i.itemId];
                    if (!def) return null;
                    return (
                      <Animated.View key={i.id} entering={FadeInDown.delay(450 + n * 220).springify()} style={styles.lootItem}>
                        <ItemIcon item={def} size={60} isNew onPress={() => setInspect(i)} />
                        <Text style={[styles.lootName, { color: RARITY_INFO[def.rarity].color }]} numberOfLines={2}>
                          {def.name}
                        </Text>
                      </Animated.View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {inspect && hero && <ItemSheet owned={inspect} hero={hero} onClose={() => setInspect(null)} />}
    </View>
  );
}

/** The ways on from an outcome, pinned under the panel so they never scroll away. */
export function OutcomeActions({
  fight,
  adventure,
  onDone,
  onRetry,
  onRetreat,
  busy,
}: {
  fight: TavernFightResultDto;
  adventure: ActiveAdventureDto;
  onDone: () => void;
  onRetry: () => void;
  onRetreat: () => void;
  busy: boolean;
}) {
  const keep = adventure.rewards;
  if (fight.status !== 'retry') return <Btn label="Back to the Tipsy Hen" primary onPress={onDone} />;
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.small}>
        One more go is free. Or walk away with {compactBalance(Math.floor(keep.xp * 0.3))} XP and {compactBalance(Math.floor(keep.gold * 0.3))} gold.
      </Text>
      <View style={styles.buttons}>
        <Btn label="↺ Try again" primary disabled={busy} onPress={onRetry} />
        <Btn label="Retreat" disabled={busy} onPress={onRetreat} />
      </View>
    </View>
  );
}

function Btn({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, disabled && { opacity: 0.6 }, pressed && { transform: [{ translateY: 2 }] }]}
    >
      <NineSlice name={primary ? 'cc_begin' : 'cc_subtab_on'} />
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  root: { gap: 10 },
  stamp: { alignSelf: 'center', width: 210, height: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  stampText: { fontFamily: BREE, fontSize: 24, textAlign: 'center', ...shadow },
  title: { fontFamily: BREE, fontSize: 18, color: C.ink, textAlign: 'center', marginTop: -2 },
  quote: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: 10, backgroundColor: '#5a3a2214' },
  who: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
  says: { fontFamily: BREE, fontSize: 14.5, color: C.ink, fontStyle: 'italic' },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22 },
  xp: { fontFamily: BREE, fontSize: 24, color: '#7a4fc9' },
  gold: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goldText: { fontFamily: BREE, fontSize: 24, color: '#a86f12' },
  label: { fontFamily: BREE, fontSize: 14, color: C.inkSoft },
  levelUp: { color: colors.victory },
  small: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, textAlign: 'center' },
  loot: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  lootItem: { width: 78, alignItems: 'center', gap: 4 },
  lootName: { fontFamily: BREE, fontSize: 12, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { fontFamily: BREE, fontSize: 17, color: C.cream, ...shadow },
});

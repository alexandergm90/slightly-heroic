import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { DEFEAT_TITLES, ITEMS, RARITY_INFO, TEMPLATE_BY_ID } from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, OwnedItemDto, TavernFightResultDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { compactBalance } from '../game/hudValues';
import { GOLD_ICON, STAT_ICON } from '../gear/art';
import { ItemIcon } from '../gear/ItemIcon';
import { XpBar } from '../gear/XpBar';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { colors } from '../theme';
import { LoadoutStrip } from './Encounter';
import { SceneOutcome } from './Scene';

/**
 * How an adventure ended, in the Tipsy Hen's panel (the giver is on stage above, happy or not).
 * Victory: a ribbon, their thanks, big reward tiles, the XP bar growing, then the loot, each piece
 * lit in its rarity colour (tap to inspect or equip). A defeat with a retry left: the abilities
 * and gear to change before going again. The last defeat: the consolation 30% and a title.
 */
export function AdventureOutcome({ fight, adventure, onInspect }: { fight: TavernFightResultDto; adventure: ActiveAdventureDto; onInspect: (item: OwnedItemDto) => void }) {
  const hero = useHero((s) => s.hero);
  const t = TEMPLATE_BY_ID[adventure.templateId];
  const won = fight.status === 'won';
  const retry = fight.status === 'retry';
  const rewards = fight.rewards;
  const levelled = fight.levelAfter > fight.levelBefore;
  const xpNow = hero?.xp ?? 0;
  // Where the bar was before this fight's XP (from empty after a level up).
  const xpFrom = levelled ? 0 : Math.max(0, xpNow - (rewards?.xp ?? 0));

  return (
    <View style={styles.root}>
      <Text style={styles.title}>{t?.title}</Text>
      {fight.ending && <SceneOutcome templateId={adventure.templateId} entry={fight.ending} hero={hero} gold={adventure.rewards.gold} />}
      <Animated.Text entering={FadeIn.delay(200)} style={styles.says}>
        “{won ? t?.victory : t?.defeat}”
      </Animated.Text>

      {rewards && (
        <View style={styles.tiles}>
          <RewardTile icon={STAT_ICON.xp} value={`+${compactBalance(rewards.xp)}`} label="XP" color="#6a3fb8" delay={250} />
          <RewardTile icon={GOLD_ICON} value={`+${compactBalance(rewards.gold)}`} label="Gold" color="#9a650e" delay={400} />
          {won && rewards.items.length > 0 && <Text style={styles.plus}>+ gear</Text>}
        </View>
      )}
      {rewards && !won && <Text style={styles.small}>You kept 30% for showing up. Gunther calls it a participation trophy.</Text>}

      {rewards && hero && (
        <View style={{ gap: 4 }}>
          <Text style={styles.label}>
            Level {hero.level}
            {levelled ? <Text style={styles.levelUp}>  ★ Level up!</Text> : null}
          </Text>
          <XpBar xp={xpNow} need={hero.xpForNextLevel ?? 100} from={xpFrom} delay={600} duration={1100} color="green" />
        </View>
      )}

      {won && rewards && rewards.items.length > 0 && (
        <View style={{ gap: 6 }}>
          <View style={styles.loot}>
            {rewards.items.map((i, n) => {
              const def = ITEMS[i.itemId];
              if (!def) return null;
              return <LootCard key={i.id} owned={i} delay={900 + n * 260} onPress={() => onInspect(i)} />;
            })}
          </View>
          <Text style={styles.hint}>Tap the gear to inspect it or put it on.</Text>
        </View>
      )}

      {retry && hero && (
        <View style={styles.prep}>
          <Text style={styles.prepTitle}>Before you go again</Text>
          <LoadoutStrip hero={hero} title="Change abilities or gear" />
        </View>
      )}

    </View>
  );
}

/** The ribbon over the giver's illustration: VICTORY, DEFEAT, or a title for the final defeat. */
export function OutcomeRibbon({ fight, adventure, width }: { fight: TavernFightResultDto; adventure: ActiveAdventureDto; width: number }) {
  const won = fight.status === 'won';
  const n = [...adventure.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 3);
  // Settled without a fight: talked round (sorted), or found the way through (explored).
  const text = won ? (fight.ending ? (adventure.kind === 'exploration' ? 'EXPLORED' : 'SORTED') : 'VICTORY') : fight.status === 'retry' ? 'DEFEAT' : DEFEAT_TITLES[n % DEFEAT_TITLES.length]!;
  return (
    <Animated.View entering={ZoomIn.springify().damping(13)} style={[styles.stamp, { width, height: width * 0.3 }]}>
      <NineSlice name={won ? 'banner_victory' : 'banner_defeat'} />
      <Text style={[styles.stampText, { color: won ? colors.victory : '#ff9974', fontSize: width * 0.11 }]} numberOfLines={1} adjustsFontSizeToFit>
        {text}
      </Text>
    </Animated.View>
  );
}

function RewardTile({ icon, value, label, color, delay }: { icon: ImageSourcePropType; value: string; label: string; color: string; delay: number }) {
  return (
    <Animated.View entering={ZoomIn.delay(delay).springify().damping(12)} style={styles.tile} accessible accessibilityLabel={`${value} ${label}`}>
      <Image source={icon} style={{ width: 54, height: 54 }} />
      <Text style={[styles.tileValue, { color }]}>
        {value} <Text style={styles.tileLabel}>{label}</Text>
      </Text>
    </Animated.View>
  );
}

/** A dropped item, lit in its rarity colour; rare and better pulse and arrive with a bit more fuss. */
function LootCard({ owned, delay, onPress }: { owned: OwnedItemDto; delay: number; onPress: () => void }) {
  const def = ITEMS[owned.itemId]!;
  const rarity = RARITY_INFO[def.rarity];
  const special = rarity.rank >= 2;
  const glow = useSharedValue(0.55);
  useEffect(() => {
    if (special) pulse(glow, delay);
  }, [special, glow, delay]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <Animated.View entering={(special ? ZoomIn.delay(delay).springify().damping(9) : FadeInDown.delay(delay).springify())} style={styles.lootItem}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${def.name}, ${rarity.label}. Inspect`} onPress={onPress} style={[styles.lootCard, { borderColor: rarity.color }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.lootGlow, { backgroundColor: rarity.color }, glowStyle]} />
        <ItemIcon item={def} size={64} isNew />
      </Pressable>
      <Text style={[styles.lootName, { color: shade(rarity.color) }]} numberOfLines={2}>
        {def.name}
      </Text>
      <Text style={styles.lootRarity}>{rarity.label}</Text>
    </Animated.View>
  );
}

function pulse(v: { value: number }, delay: number) {
  v.value = withDelay(delay, withRepeat(withSequence(withTiming(0.9, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1));
}

/** Rarity colours are made for dark backgrounds: darken them for text on parchment. */
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.62).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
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
  root: { gap: 9 },
  stamp: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  stampText: { fontFamily: BREE, fontSize: 26, textAlign: 'center', ...shadow },
  title: { fontFamily: BREE, fontSize: 17, color: C.ink, textAlign: 'center' },
  says: { fontFamily: BREE, fontSize: 15, color: C.ink, fontStyle: 'italic', textAlign: 'center', paddingHorizontal: 6, lineHeight: 20 },
  tiles: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34 },
  tile: { alignItems: 'center', gap: 2 },
  tileValue: { fontFamily: BREE, fontSize: 26, lineHeight: 30 },
  tileLabel: { fontFamily: BREE, fontSize: 14, color: C.muted },
  plus: { fontFamily: BREE, fontSize: 16, color: C.inkSoft },
  label: { fontFamily: BREE, fontSize: 14, color: C.inkSoft },
  levelUp: { color: colors.victory },
  small: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, textAlign: 'center' },
  hint: { fontFamily: BREE, fontSize: 12, color: C.muted, fontStyle: 'italic', textAlign: 'center' },
  loot: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
  lootItem: { width: 96, alignItems: 'center', gap: 3 },
  lootCard: { padding: 8, borderRadius: 14, borderWidth: 2, backgroundColor: '#2a1a12', overflow: 'hidden' },
  lootGlow: { borderRadius: 12, opacity: 0.5 },
  lootName: { fontFamily: BREE, fontSize: 12.5, textAlign: 'center' },
  lootRarity: { fontFamily: BREE, fontSize: 10.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  prep: { gap: 8, padding: 10, borderRadius: 12, backgroundColor: '#5a3a2214' },
  prepTitle: { fontFamily: BREE, fontSize: 16, color: C.ink },
  buttons: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { fontFamily: BREE, fontSize: 17, color: C.onGold, ...onGoldShadow },
});

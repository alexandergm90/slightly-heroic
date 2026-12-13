import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { LOCATIONS, QUEST_GIVERS, SPECIALIZATION_INFO, TEMPLATE_BY_ID, type Specialization } from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, AdventureOfferDto, AdventureRewardsPreviewDto, TavernDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { compactBalance } from '../game/hudValues';
import { STAT_ICON } from '../gear/art';
import { BREE, C } from '../intro/palette';
import { GIVER_COLOR, GIVER_PORTRAIT, RIBBON, TAVERN_UI } from './art';
import type { TipItem } from './Tips';

/** "10 s", "3 min", "1 h 5 min". */
export function duration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** A countdown: "1:24". */
export function clock(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** The giver's portrait in a round frame (a coloured medallion with their initial if one is missing). */
export function GiverBadge({ giver, size }: { giver: string; size: number }) {
  const art = GIVER_PORTRAIT[giver];
  if (art) {
    return (
      <View style={[styles.medallion, { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: GIVER_COLOR[giver] ?? C.wood }]}>
        <Image source={art} style={{ width: size, height: size }} resizeMode="cover" />
      </View>
    );
  }
  const name = QUEST_GIVERS[giver]?.name ?? '?';
  const initial = name.replace(/^(Widow|Clerk|Brother) /, '')[0] ?? '?';
  return (
    <View style={[styles.medallion, { width: size, height: size, borderRadius: size / 2, backgroundColor: GIVER_COLOR[giver] ?? C.wood }]}>
      <Text style={[styles.medallionText, { fontSize: size * 0.46 }]}>{initial}</Text>
    </View>
  );
}

export function Ribbon({ spec, style }: { spec: Specialization; style?: object }) {
  const r = RIBBON[spec];
  if (!r) return null;
  return (
    <View style={[styles.ribbon, style]}>
      <Image source={r.art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="stretch" />
      <Text style={[styles.ribbonText, { color: r.fg }]} numberOfLines={1}>
        {SPECIALIZATION_INFO[spec].label}
      </Text>
    </View>
  );
}

/** What each reward means, for the tap-to-explain notes. */
export function rewardTips(rewards: AdventureRewardsPreviewDto): TipItem[] {
  const pct = Math.round(rewards.gearChance * 100);
  const size = 24;
  return [
    {
      key: 'xp',
      label: `${compactBalance(rewards.xp)} XP`,
      tip: 'Experience for your hero. Fill the bar at the top to reach the next level.',
      node: <Reward icon={STAT_ICON.xp} text={`${compactBalance(rewards.xp)} XP`} size={size} />,
    },
    {
      key: 'gold',
      label: `${compactBalance(rewards.gold)} gold`,
      tip: 'Paid on victory. Spend it at the Smithy and the Market, or on rerolling offers.',
      node: <Reward icon={STAT_ICON.gold} text={compactBalance(rewards.gold)} size={size} />,
    },
    ...(rewards.gearChance > 0
      ? [
          {
            key: 'gear',
            label: `${pct}% gear chance`,
            tip: `A ${pct}% chance the giver throws in a piece of gear for your class when you win. Longer and Well-equipped adventures raise it.`,
            node: <Reward icon={TAVERN_UI.gearChance} text={`${pct}%`} size={size} soft />,
          },
        ]
      : []),
  ];
}

/** XP, gold and gear chance, in a row. */
export function RewardRow({ rewards, size = 18 }: { rewards: AdventureRewardsPreviewDto; size?: number }) {
  return (
    <View style={styles.rewards}>
      <Reward icon={STAT_ICON.xp} text={`${compactBalance(rewards.xp)} XP`} size={size} />
      <Reward icon={STAT_ICON.gold} text={compactBalance(rewards.gold)} size={size} />
      {rewards.gearChance > 0 && <Reward icon={TAVERN_UI.gearChance} text={`${Math.round(rewards.gearChance * 100)}%`} size={size} soft />}
    </View>
  );
}

function Reward({ icon, text, size, soft }: { icon: ImageSourcePropType; text: string; size: number; soft?: boolean }) {
  return (
    <View style={styles.reward}>
      <Image source={icon} style={{ width: size, height: size }} />
      <Text style={[styles.rewardText, { fontSize: size * (soft ? 0.72 : 0.8) }, soft && { color: C.inkSoft }]}>{text}</Text>
    </View>
  );
}

/** One of the three people asking for help. */
export function OfferCard({ offer, onPress, locked }: { offer: AdventureOfferDto; onPress: () => void; locked?: boolean }) {
  const t = TEMPLATE_BY_ID[offer.templateId];
  const shortened = offer.travelSeconds < offer.minutes * 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t?.title ?? 'Adventure'}, ${offer.minutes} minutes, ${offer.rewards.xp} XP, ${offer.rewards.gold} gold`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, RIBBON[offer.specialization as Specialization] && styles.cardRibboned, locked && { opacity: 0.72 }, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <NineSlice name="card_hero" />
      <GiverBadge giver={t?.giver ?? ''} size={52} />
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {t?.title ?? offer.templateId}
        </Text>
        <RewardRow rewards={offer.rewards} />
      </View>
      <View style={styles.cardTime}>
        <Image source={TAVERN_UI.clock} style={styles.clockIcon} />
        <Text style={styles.time}>{shortened ? duration(offer.travelSeconds) : `${offer.minutes} min`}</Text>
        {shortened && (
          <View style={styles.costRow}>
            <Image source={TAVERN_UI.hourglass} style={{ width: 12, height: 12 }} />
            <Text style={styles.cost}>{offer.minutes} min</Text>
          </View>
        )}
      </View>
      <Ribbon spec={offer.specialization as Specialization} style={styles.cardRibbon} />
    </Pressable>
  );
}

/** The adventure under way: progress, or "arrived" with what to do next. */
export function RoadCard({
  active,
  now,
  onPress,
  onFight,
  onRetreat,
  busy,
}: {
  active: ActiveAdventureDto;
  now: number;
  onPress: () => void;
  onFight: () => void;
  onRetreat: () => void;
  busy: boolean;
}) {
  const t = TEMPLATE_BY_ID[active.templateId];
  const place = LOCATIONS[t?.location ?? '']?.name ?? 'somewhere';
  const start = Date.parse(active.departedAt);
  const end = Date.parse(active.arrivesAt);
  const arrived = now >= end;
  const p = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)));
  const keep = { xp: Math.floor(active.rewards.xp * 0.3), gold: Math.floor(active.rewards.gold * 0.3) };
  return (
    <View style={styles.road}>
      <NineSlice name="card_hero" />
      <View style={styles.roadGlow} pointerEvents="none" />
      <Pressable accessibilityRole="button" accessibilityLabel={`${t?.title ?? 'Adventure'}: ${arrived ? 'arrived' : 'on the road'}`} onPress={onPress} style={styles.roadTop}>
        <GiverBadge giver={t?.giver ?? ''} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={styles.roadLabel}>{arrived ? 'Arrived' : 'On the road'}</Text>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {t?.title}
          </Text>
        </View>
        {!arrived && <Text style={styles.countdown}>{clock(end - now)}</Text>}
      </Pressable>
      {arrived ? (
        <>
          <Text style={styles.roadSub}>You have reached {place}. {active.defeats === 0 ? 'Trouble is waiting.' : active.retriesLeft > 0 ? 'Round two. On the house.' : 'Last try. Lose again and you keep 30%.'}</Text>
          <View style={styles.roadButtons}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onFight} style={({ pressed }) => [styles.fight, pressed && { transform: [{ translateY: 2 }] }]}>
              <NineSlice name="cc_begin" />
              <Text style={styles.fightText}>{active.defeats > 0 ? 'Retry' : 'Fight!'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onRetreat} style={styles.retreat}>
              <Text style={styles.retreatText}>Retreat</Text>
              <Text style={styles.retreatSub}>
                keep {compactBalance(keep.xp)} XP, {compactBalance(keep.gold)} gold
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${p * 100}%` }]} />
          </View>
          <Text style={styles.roadSub}>Walking to {place}.</Text>
        </>
      )}
    </View>
  );
}

/** The Adventure Time bar. */
export function Hourglass({ tavern, onPress }: { tavern: TavernDto; onPress: () => void }) {
  const { minutes, dailyMinutes } = tavern.hourglass;
  const empty = minutes < 1;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Adventure Time, ${minutes} minutes left`} onPress={onPress} style={[styles.hourglass, empty && { opacity: 0.7 }]}>
      <Image source={empty ? TAVERN_UI.hourglassEmpty : TAVERN_UI.hourglass} style={styles.hgIcon} />
      <Text style={styles.hgLabel}>Adventure Time</Text>
      <View style={styles.hgTrack}>
        <View style={[styles.hgFill, { width: `${Math.min(1, minutes / dailyMinutes) * 100}%` }, empty && { backgroundColor: '#6b6256' }]} />
      </View>
      <Text style={styles.hgValue}>{minutes} min</Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  medallion: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: C.ink },
  medallionText: { fontFamily: BREE, color: C.cream, ...shadow },
  ribbon: { width: 128, height: 30, paddingLeft: 30, paddingRight: 16, paddingBottom: 2, justifyContent: 'center' },
  ribbonText: { fontFamily: BREE, fontSize: 11, ...shadow, textShadowColor: '#00000055' },
  rewards: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  rewardText: { fontFamily: BREE, color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 74 },
  // The ribbon hangs over the top edge: start the content below it, clear of the clock.
  cardRibboned: { paddingTop: 24 },
  cardBody: { flex: 1, gap: 4 },
  cardTitle: { fontFamily: BREE, fontSize: 16, color: C.ink },
  cardTime: { alignItems: 'center', minWidth: 52 },
  clockIcon: { width: 20, height: 20 },
  time: { fontFamily: BREE, fontSize: 13.5, color: C.ink },
  costRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cost: { fontFamily: BREE, fontSize: 10.5, color: C.muted },
  cardRibbon: { position: 'absolute', top: -8, right: 6 },
  road: { paddingHorizontal: 12, paddingVertical: 11, gap: 7 },
  roadGlow: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, margin: 3, borderRadius: 10, borderWidth: 2.5, borderColor: C.gold },
  roadTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  roadLabel: { fontFamily: BREE, fontSize: 11, color: C.teal, textTransform: 'uppercase', letterSpacing: 0.8 },
  roadSub: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
  countdown: { fontFamily: BREE, fontSize: 20, color: C.ink },
  track: { height: 10, borderRadius: 5, backgroundColor: '#3b2716', overflow: 'hidden', borderWidth: 1.5, borderColor: C.ink },
  trackFill: { height: '100%', backgroundColor: C.gold },
  roadButtons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fight: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
  fightText: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  retreat: { alignItems: 'center', paddingHorizontal: 8 },
  retreatText: { fontFamily: BREE, fontSize: 15, color: C.teal, textDecorationLine: 'underline' },
  retreatSub: { fontFamily: BREE, fontSize: 10.5, color: C.muted },
  hourglass: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#8a6430',
    backgroundColor: '#1d130ee6',
  },
  hgIcon: { width: 24, height: 24 },
  hgLabel: { fontFamily: BREE, fontSize: 14, color: C.cream, ...shadow },
  hgTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#3b2716', overflow: 'hidden', borderWidth: 1, borderColor: '#000' },
  hgFill: { height: '100%', backgroundColor: C.gold },
  hgValue: { fontFamily: BREE, fontSize: 15, color: C.gold, minWidth: 50, textAlign: 'right', ...shadow },
});

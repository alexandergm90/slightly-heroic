import { useState } from 'react';
import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { ADVENTURE_KIND_INFO, LOCATIONS, QUEST_GIVERS, SPECIALIZATION_INFO, TEMPLATE_BY_ID, type Specialization } from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, AdventureOfferDto, AdventureRewardsPreviewDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { compactBalance } from '../game/hudValues';
import { STAT_ICON } from '../gear/art';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { GIVER_COLOR, GIVER_PORTRAIT, RIBBON, TAVERN_UI } from './art';
import { FatigueCost } from './fatigue';
import { talking } from './Scene';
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

/** The ribbon art (220 × 80): emblem, a plain middle that can stretch, and the forked tail. */
const RIBBON_ART = { w: 220, h: 80, emblem: 54, tail: 24 };

/**
 * A specialization ribbon sized to its label. Drawn in three parts so the emblem and the tail keep
 * their shape and only the plain middle stretches (stretching the whole image widened the emblem
 * over the first letters).
 */
export function Ribbon({ spec, style, height = 26 }: { spec: Specialization; style?: object; height?: number }) {
  const r = RIBBON[spec];
  const [mid, setMid] = useState(0);
  if (!r) return null;
  const k = height / RIBBON_ART.h;
  const full = RIBBON_ART.w * k;
  const left = RIBBON_ART.emblem * k;
  const right = RIBBON_ART.tail * k;
  const span = RIBBON_ART.w - RIBBON_ART.emblem - RIBBON_ART.tail;
  // The middle slice, stretched to `mid` wide.
  const stretch = mid / (span * k);
  const piece = (w: number, x: number, scaleX: number) => (
    <View style={{ width: w, height, overflow: 'hidden' }}>
      <Image source={r.art} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: -x * scaleX, width: full * scaleX, height }} />
    </View>
  );
  return (
    <View style={[styles.ribbon, { height }, style]} accessibilityLabel={SPECIALIZATION_INFO[spec].label}>
      {piece(left, 0, 1)}
      <View style={{ height, justifyContent: 'center' }} onLayout={(e) => setMid(e.nativeEvent.layout.width)}>
        <View style={StyleSheet.absoluteFill}>{mid > 0 && piece(mid, left, stretch)}</View>
        <Text style={[styles.ribbonText, { color: r.fg, fontSize: height * 0.44, paddingLeft: height * 0.3, paddingRight: height * 0.36 }]} numberOfLines={1}>
          {SPECIALIZATION_INFO[spec].label}
        </Text>
      </View>
      {piece(right, full - right, 1)}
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
export function OfferCard({
  offer,
  onPress,
  locked,
  tooTired,
}: {
  offer: AdventureOfferDto;
  onPress: () => void;
  locked?: boolean;
  /** It doesn't fit in the hero's fatigue: still readable, marked "Too tired". */
  tooTired?: boolean;
}) {
  const t = TEMPLATE_BY_ID[offer.templateId];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t?.title ?? 'Adventure'}${offer.kind !== 'combat' ? `, ${ADVENTURE_KIND_INFO[offer.kind].label.toLowerCase()}` : ''}, ${duration(offer.travelSeconds)} away, plus ${offer.fatigue} fatigue${tooTired ? ', too tired' : ''}, ${offer.rewards.xp} XP, ${offer.rewards.gold} gold`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, RIBBON[offer.specialization as Specialization] && styles.cardRibboned, (locked || tooTired) && { opacity: 0.72 }, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <NineSlice name="card_hero" />
      <View>
        <GiverBadge giver={t?.giver ?? ''} size={52} />
        {offer.kind !== 'combat' && (
          <View style={styles.kindBadge}>
            <Text style={styles.kindIcon}>{ADVENTURE_KIND_INFO[offer.kind].icon}</Text>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {t?.title ?? offer.templateId}
        </Text>
        <RewardRow rewards={offer.rewards} />
      </View>
      <View style={styles.cardTime}>
        <Image source={TAVERN_UI.clock} style={styles.clockIcon} />
        <Text style={styles.time}>{duration(offer.travelSeconds)}</Text>
        {tooTired ? <Text style={styles.tired}>Too tired</Text> : <FatigueCost cost={offer.fatigue} size={12} />}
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
            {/* A scene under way opens the road view, where the choices are. */}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={talking(active) ? onPress : onFight}
              style={({ pressed }) => [styles.fight, pressed && { transform: [{ translateY: 2 }] }]}
            >
              <NineSlice name="cc_begin" />
              <Text style={styles.fightText}>{talking(active) ? ADVENTURE_KIND_INFO[active.kind].action : active.defeats > 0 ? 'Retry' : 'Fight!'}</Text>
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

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  kindBadge: {
    position: 'absolute',
    right: -4,
    bottom: -3,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fbf0d6',
    borderWidth: 1.5,
    borderColor: '#8a6239',
  },
  kindIcon: { fontSize: 12 },
  medallion: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: C.ink },
  medallionText: { fontFamily: BREE, color: C.cream, ...shadow },
  ribbon: { flexDirection: 'row', alignSelf: 'flex-start' },
  ribbonText: { fontFamily: BREE, marginTop: -1, ...shadow, textShadowColor: '#00000055' },
  rewards: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  rewardText: { fontFamily: BREE, color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9, minHeight: 70 },
  // The ribbon hangs over the top edge: start the content below it, clear of the clock.
  cardRibboned: { paddingTop: 16 },
  cardBody: { flex: 1, gap: 4 },
  cardTitle: { fontFamily: BREE, fontSize: 15.5, color: C.ink, lineHeight: 19 },
  cardTime: { alignItems: 'center', minWidth: 52 },
  clockIcon: { width: 20, height: 20 },
  time: { fontFamily: BREE, fontSize: 13.5, color: C.ink },
  tired: { fontFamily: BREE, fontSize: 11, color: '#b0302a' },
  cardRibbon: { position: 'absolute', top: -12, right: 6 },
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
  fightText: { fontFamily: BREE, fontSize: 18, color: C.onGold, ...onGoldShadow },
  retreat: { alignItems: 'center', paddingHorizontal: 8 },
  retreatText: { fontFamily: BREE, fontSize: 15, color: C.teal, textDecorationLine: 'underline' },
  retreatSub: { fontFamily: BREE, fontSize: 10.5, color: C.muted },
});

import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ADVENTURE_KIND_INFO,
  canAfford,
  FATIGUE,
  LOCATIONS,
  QUEST_GIVERS,
  SPECIALIZATION_INFO,
  TEMPLATE_BY_ID,
  TIER_INFO,
  type AdventureTier,
  type Specialization,
} from '@slightly-heroic/game-data';
import type { AdventureOfferDto } from '@slightly-heroic/shared';
import { ui } from '../combat/art/ui';
import { fillImage, NineSlice } from '../combat/NineSlice';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { GIVER_POSE, TAVERN_ART } from './art';
import { FoeList } from './Encounter';
import { SweatDrop } from './fatigue';
import { duration, GiverBadge, Ribbon, rewardTips } from './cards';
import { TipRow } from './Tips';

/** Over the dimmed tavern: whoever is asking (or thanking you), with their name plate. */
export function GiverOnStage({ giver: key, height, happy, ribbon }: { giver: string; height: number; happy?: boolean; ribbon?: ReactNode }) {
  const giver = QUEST_GIVERS[key];
  const pose = GIVER_POSE[key];
  const portrait = key === 'gunther' ? TAVERN_ART.portrait : undefined;
  const art = pose ? (happy ? pose.happy : pose.ask) : portrait;
  return (
    <View style={[StyleSheet.absoluteFill, styles.giverStage]} pointerEvents="none">
      {art ? (
        <Image source={art} style={{ width: height * 1.02, height: height * 1.02, marginBottom: -height * 0.1 }} resizeMode="contain" />
      ) : (
        <GiverBadge giver={key} size={Math.min(150, height * 0.55)} />
      )}
      {ribbon ? (
        // An outcome: just the name, top left, and the ribbon across the bottom of the illustration.
        <>
          <View style={styles.plateCorner}>
            <NineSlice name="cc_label" />
            <Text style={styles.plateName}>{giver?.name}</Text>
          </View>
          <View style={styles.ribbonSpot}>{ribbon}</View>
        </>
      ) : (
        <View style={styles.plate}>
          <NineSlice name="cc_label" />
          <Text style={styles.plateName}>{giver?.name}</Text>
          <Text style={styles.plateSub} numberOfLines={1}>
            {giver?.epithet}
          </Text>
        </View>
      )}
    </View>
  );
}

/** What the giver wants, who's in the way, and what it pays. */
export function QuestDetails({ offer, heroLevel, onClose }: { offer: AdventureOfferDto; heroLevel: number; onClose: () => void }) {
  const t = TEMPLATE_BY_ID[offer.templateId];
  if (!t) return null;
  const spec = offer.specialization as Specialization;
  const shortened = offer.travelSeconds < TIER_INFO[offer.tier as AdventureTier].minutes * 60;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
          {t.title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Image source={ui.btn_square} style={fillImage} />
          <Text style={styles.closeX}>✕</Text>
        </Pressable>
      </View>
      <Text style={styles.desc}>{t.description}</Text>
      <TipRow
        gap={4}
        items={[
          {
            key: 'where',
            label: LOCATIONS[t.location]?.name ?? t.location,
            tip: 'Where the trouble is. Your hero walks there, then fights whatever is waiting.',
            node: <Chip text={`📍 ${LOCATIONS[t.location]?.name ?? t.location}`} />,
          },
          ...(offer.kind !== 'combat'
            ? [
                {
                  key: 'kind',
                  label: ADVENTURE_KIND_INFO[offer.kind].label,
                  tip: ADVENTURE_KIND_INFO[offer.kind].blurb,
                  node: <Chip text={ADVENTURE_KIND_INFO[offer.kind].chip} />,
                },
              ]
            : []),
          {
            key: 'time',
            label: `${duration(offer.travelSeconds)} walk`,
            tip: shortened
              ? `How long the walk takes. New heroes know a shortcut: ${duration(offer.travelSeconds)} instead of ${duration(TIER_INFO[offer.tier as AdventureTier].minutes * 60)}.`
              : 'How long the walk takes. Wait it out here, or go and do something useful in town.',
            node: <Chip text={`🕑 ${duration(offer.travelSeconds)}`} />,
          },
        ]}
      />

      <View style={styles.rewardsHead}>
        <Text style={[styles.section, { flex: 1 }]}>
          Rewards
        </Text>
        {spec !== 'dangerous' && spec !== 'standard' && (
          <TipRow items={[{ key: 'spec', label: SPECIALIZATION_INFO[spec].label, tip: `${SPECIALIZATION_INFO[spec].blurb} on this one.`, node: <Ribbon spec={spec} height={24} /> }]} />
        )}
      </View>
      <TipRow items={rewardTips(offer.rewards)} gap={12} />

      <FoeList templateId={t.id} tier={offer.tier} specialization={offer.specialization} level={heroLevel} label={offer.kind === 'negotiation' ? 'If it comes to blows' : offer.kind === 'exploration' ? 'Might run into' : 'Foes'} />
    </View>
  );
}

/** Start Adventure, pinned under the details so it never scrolls away. */
export function StartButton({
  offer,
  fatigue,
  busyOnRoad,
  busy,
  onStart,
}: {
  offer: AdventureOfferDto;
  /** The hero's fatigue now. */
  fatigue: number;
  /** Another adventure is under way. */
  busyOnRoad: boolean;
  busy: boolean;
  onStart: () => void;
}) {
  const tired = !canAfford(fatigue, offer.tier as AdventureTier);
  const blocked = busyOnRoad || tired;
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        disabled={blocked || busy}
        onPress={onStart}
        style={({ pressed }) => [styles.start, (blocked || busy) && { opacity: 0.55 }, pressed && { transform: [{ translateY: 2 }] }]}
      >
        <NineSlice name="cc_begin" />
        <Text style={styles.startText}>Start Adventure</Text>
        <View style={styles.startCost}>
          <SweatDrop size={16} />
          <Text style={styles.startText}>+{offer.fatigue}</Text>
        </View>
      </Pressable>
      {blocked && (
        <Text style={styles.why}>{busyOnRoad
            ? 'One adventure at a time. Finish the one you are on.'
            : `Too tired for this one (${fatigue} + ${offer.fatigue} is over ${FATIGUE.max}). Rest, eat, or pick a shorter one.`}</Text>
      )}
    </View>
  );
}

function Chip({ text }: { text: string }) {
  return <Text style={styles.chip}>{text}</Text>;
}


const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  giverStage: { alignItems: 'center', justifyContent: 'flex-end' },
  plate: { position: 'absolute', bottom: 8, paddingHorizontal: 26, paddingVertical: 8, alignItems: 'center', maxWidth: '90%' },
  plateCorner: { position: 'absolute', top: 8, left: 10, paddingHorizontal: 18, paddingVertical: 6, alignItems: 'center' },
  ribbonSpot: { position: 'absolute', bottom: 0, alignItems: 'center' },
  plateName: { fontFamily: BREE, fontSize: 17, color: C.ink },
  plateSub: { fontFamily: BREE, fontSize: 12, color: C.inkSoft, fontStyle: 'italic' },
  root: { gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: BREE, fontSize: 19, color: C.ink },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeX: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  desc: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, lineHeight: 19 },
  chip: {
    fontFamily: BREE,
    fontSize: 12,
    color: C.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#e8d4a8',
    borderWidth: 1.5,
    borderColor: '#a8865a',
    overflow: 'hidden',
  },
  section: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 },
  rewardsHead: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  start: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  startText: { fontFamily: BREE, fontSize: 18, color: C.onGold, ...onGoldShadow },
  startCost: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, borderLeftWidth: 1.5, borderLeftColor: '#3b241040' },
  why: { fontFamily: BREE, fontSize: 12.5, color: '#a0402a', textAlign: 'center' },
});

import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  adventureEncounter,
  ENEMIES,
  LOCATIONS,
  QUEST_GIVERS,
  SPECIALIZATION_INFO,
  TEMPLATE_BY_ID,
  type AdventureTier,
  type EnemyKey,
  type Specialization,
} from '@slightly-heroic/game-data';
import type { AdventureOfferDto } from '@slightly-heroic/shared';
import { ui } from '../combat/art/ui';
import { fillImage, NineSlice } from '../combat/NineSlice';
import { STAT_ICON } from '../gear/art';
import { BREE, C } from '../intro/palette';
import { ENEMY_PORTRAIT, GIVER_POSE, TAVERN_ART } from './art';
import { duration, GiverBadge, Ribbon, RewardRow } from './cards';

/** Over the dimmed tavern: whoever is asking (or thanking you), with their name plate. */
export function GiverOnStage({ giver: key, height, happy }: { giver: string; height: number; happy?: boolean }) {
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
      <View style={styles.plate}>
        <NineSlice name="cc_label" />
        <Text style={styles.plateName}>{giver?.name}</Text>
        <Text style={styles.plateSub} numberOfLines={1}>
          {giver?.epithet}
        </Text>
      </View>
    </View>
  );
}

/** What the giver wants, who's in the way, and what it pays. */
export function QuestDetails({
  offer,
  heroLevel,
  minutesLeft,
  busyOnRoad,
  busy,
  onStart,
  onClose,
}: {
  offer: AdventureOfferDto;
  heroLevel: number;
  minutesLeft: number;
  /** Another adventure is under way. */
  busyOnRoad: boolean;
  busy: boolean;
  onStart: () => void;
  onClose: () => void;
}) {
  const t = TEMPLATE_BY_ID[offer.templateId];
  if (!t) return null;
  const spec = offer.specialization as Specialization;
  const encounter = adventureEncounter({ templateId: t.id, tier: offer.tier as AdventureTier, specialization: spec }, heroLevel);
  const foes = countFoes(t.enemies);
  const short = minutesLeft < offer.minutes;
  const blocked = busyOnRoad || short;
  const shortened = offer.travelSeconds < offer.minutes * 60;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title}>{t.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Image source={ui.btn_square} style={fillImage} />
          <Text style={styles.closeX}>✕</Text>
        </Pressable>
      </View>
      <Text style={styles.desc}>{t.description}</Text>
      <View style={styles.chips}>
        <Chip text={`📍 ${LOCATIONS[t.location]?.name ?? t.location}`} />
        <Chip text={`🕑 ${shortened ? duration(offer.travelSeconds) : `${offer.minutes} min`}`} />
        {spec !== 'dangerous' && <Ribbon spec={spec} />}
      </View>

      <Text style={styles.section}>Foes</Text>
      {foes.map(([key, n]) => (
        <View key={key} style={styles.foe}>
          <View style={styles.foePortrait}>{ENEMY_PORTRAIT[key] && <Image source={ENEMY_PORTRAIT[key]} style={fillImage} resizeMode="contain" />}</View>
          <View style={{ flex: 1 }}>
            <Text style={styles.foeName}>
              {ENEMIES[key].name}
              {n > 1 ? ` ×${n}` : ''}
            </Text>
            <Text style={styles.foeSub}>Level {encounter.level}</Text>
          </View>
        </View>
      ))}
      <View style={styles.difficulty}>
        <Text style={[styles.diffChip, spec === 'dangerous' ? styles.diffDanger : styles.diffNormal]}>{spec === 'dangerous' ? 'Dangerous' : 'Normal'}</Text>
        <Text style={styles.foeSub}>{SPECIALIZATION_INFO[spec].blurb}</Text>
      </View>

      <Text style={styles.section}>Rewards</Text>
      <RewardRow rewards={offer.rewards} size={24} />

      <Pressable
        accessibilityRole="button"
        disabled={blocked || busy}
        onPress={onStart}
        style={({ pressed }) => [styles.start, (blocked || busy) && { opacity: 0.55 }, pressed && { transform: [{ translateY: 2 }] }]}
      >
        <NineSlice name="cc_begin" />
        <Text style={styles.startText}>Start Adventure</Text>
        <View style={styles.startCost}>
          <Image source={STAT_ICON.speed} style={{ width: 20, height: 20 }} />
          <Text style={styles.startText}>{offer.minutes} min</Text>
        </View>
      </Pressable>
      {blocked && (
        <Text style={styles.why}>{busyOnRoad ? 'One adventure at a time. Finish the one you are on.' : 'Not enough Adventure Time left today.'}</Text>
      )}
    </View>
  );
}

function Chip({ text }: { text: string }) {
  return <Text style={styles.chip}>{text}</Text>;
}

function countFoes(enemies: EnemyKey[]): [EnemyKey, number][] {
  const m = new Map<EnemyKey, number>();
  for (const e of enemies) m.set(e, (m.get(e) ?? 0) + 1);
  return [...m.entries()];
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  giverStage: { alignItems: 'center', justifyContent: 'flex-end' },
  plate: { position: 'absolute', bottom: 8, paddingHorizontal: 26, paddingVertical: 8, alignItems: 'center', maxWidth: '90%' },
  plateName: { fontFamily: BREE, fontSize: 17, color: C.ink },
  plateSub: { fontFamily: BREE, fontSize: 12, color: C.inkSoft, fontStyle: 'italic' },
  root: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: BREE, fontSize: 22, color: C.ink },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeX: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  desc: { fontFamily: BREE, fontSize: 14.5, color: C.inkSoft, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  chip: {
    fontFamily: BREE,
    fontSize: 12.5,
    color: C.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#e8d4a8',
    borderWidth: 1.5,
    borderColor: '#a8865a',
    overflow: 'hidden',
  },
  section: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 },
  foe: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  foePortrait: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#3b2716', borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  foeName: { fontFamily: BREE, fontSize: 16, color: C.ink },
  foeSub: { fontFamily: BREE, fontSize: 12.5, color: C.muted },
  difficulty: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diffChip: { fontFamily: BREE, fontSize: 12, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', color: C.cream },
  diffNormal: { backgroundColor: '#3f7f3a' },
  diffDanger: { backgroundColor: '#b0302a' },
  start: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 8 },
  startText: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  startCost: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, borderLeftWidth: 1.5, borderLeftColor: '#fff4dc66' },
  why: { fontFamily: BREE, fontSize: 12.5, color: '#a0402a', textAlign: 'center' },
});

import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { FATIGUE } from '@slightly-heroic/game-data';
import { ui } from '../combat/art/ui';
import { fillImage, NineSlice } from '../combat/NineSlice';
import { BREE, C } from '../intro/palette';
import type { HeroDto } from '@slightly-heroic/shared';
import { FatigueFace, fatigueColor, waitText, type LiveFatigue } from './fatigue';

/**
 * The hero lounge by the fire: where a tired hero recovers. Gunther's stew once a day, the chair
 * (recovery that happens anyway, explained), and the other heroes. More food arrives with phase 2.
 */
export function Lounge({
  fatigue,
  hero,
  now,
  resetsAt,
  busy,
  onEat,
  onSwitchHero,
  onClose,
}: {
  fatigue: LiveFatigue;
  hero: HeroDto | null;
  now: number;
  /** When the next pot of stew is on (the next game day). */
  resetsAt: string;
  busy: boolean;
  onEat: () => void;
  onSwitchHero: () => void;
  onClose: () => void;
}) {
  const fresh = fatigue.value === 0;
  const canEat = fatigue.mealAvailable && !fresh;
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title}>Hero lounge</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Image source={ui.btn_square} style={fillImage} />
          <Text style={styles.closeX}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.condition}>
        <FatigueFace hero={hero} value={fatigue.value} stage={fatigue.stage.key} size={72} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.stage}>{fatigue.stage.label}</Text>
          <View style={styles.meter}>
            <View style={[styles.meterFill, { width: `${(fatigue.value / FATIGUE.max) * 100}%`, backgroundColor: fatigueColor(fatigue.value) }]} />
          </View>
          <Text style={styles.sub}>
            Fatigue {fatigue.value}/{FATIGUE.max}
            {fresh ? ' · fully rested' : ` · next point back in ${waitText((fatigue.nextAt ?? now) - now)} · fully rested in ${waitText((fatigue.restedAt ?? now) - now)}`}
          </Text>
        </View>
      </View>
      <Text style={styles.note}>
        Only Tipsy Hen adventures tire your hero. Dungeons and other fights don&apos;t, and nothing here gets weaker when tired. Levelling up takes off {FATIGUE.levelUpRecovery}.
      </Text>

      <View style={styles.row}>
        <Text style={styles.icon}>🍲</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>Bowl of Yesterday&apos;s Stew</Text>
          <Text style={styles.sub}>
            Takes off {FATIGUE.mealRecovery} fatigue. Free, once a day. Gunther won&apos;t say what&apos;s in it.
          </Text>
          {!fatigue.mealAvailable ? (
            <Text style={styles.note}>Eaten. The next pot is on in {waitText(Date.parse(resetsAt) - now)}.</Text>
          ) : fresh ? (
            <Text style={styles.note}>You&apos;re fresh. Save it for when it counts.</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Eat the stew, minus ${FATIGUE.mealRecovery} fatigue`}
          disabled={!canEat || busy}
          onPress={onEat}
          style={({ pressed }) => [styles.eat, (!canEat || busy) && { opacity: 0.5 }, pressed && { transform: [{ translateY: 2 }] }]}
        >
          <NineSlice name="cc_begin" />
          <Text style={styles.eatText}>Eat</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Text style={styles.icon}>🪑</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>A Suspiciously Comfortable Chair</Text>
          <Text style={styles.sub}>
            Your hero recovers 1 fatigue every {FATIGUE.recoverEveryMinutes} min, wherever they are.{' '}
            {fresh ? 'Already fully rested.' : `Fully rested in ${waitText((fatigue.restedAt ?? now) - now)}.`}
          </Text>
        </View>
      </View>

      <Pressable accessibilityRole="button" onPress={onSwitchHero} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
        <Text style={styles.icon}>🔥</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>Switch hero</Text>
          <Text style={styles.sub}>Your other heroes are dozing by the fire. Each one tires on their own.</Text>
        </View>
        <Text style={styles.chev}>›</Text>
      </Pressable>

      <Text style={styles.later}>More food once the Market stocks some. Gunther calls that &quot;competition&quot;.</Text>
    </View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  condition: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 12, backgroundColor: '#5a3a2214' },
  stage: { fontFamily: BREE, fontSize: 18, color: C.ink },
  meter: { height: 12, borderRadius: 6, backgroundColor: '#3b2716', overflow: 'hidden', borderWidth: 1, borderColor: '#000' },
  meterFill: { height: '100%' },
  root: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: BREE, fontSize: 22, color: C.ink },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeX: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  desc: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, lineHeight: 19 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#5a3a2214',
    borderWidth: 1.5,
    borderColor: '#a8865a55',
  },
  icon: { fontSize: 26, width: 34, textAlign: 'center' },
  name: { fontFamily: BREE, fontSize: 15.5, color: C.ink },
  sub: { fontFamily: BREE, fontSize: 12.5, color: C.inkSoft, lineHeight: 16 },
  note: { fontFamily: BREE, fontSize: 12, color: C.muted, fontStyle: 'italic' },
  eat: { width: 72, height: 44, alignItems: 'center', justifyContent: 'center' },
  eatText: { fontFamily: BREE, fontSize: 16, color: '#3b2716' },
  chev: { fontFamily: BREE, fontSize: 26, color: C.muted },
  later: { fontFamily: BREE, fontSize: 12, color: C.muted, fontStyle: 'italic', textAlign: 'center' },
});

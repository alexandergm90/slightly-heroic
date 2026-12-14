import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NineSlice } from '../../combat/NineSlice';
import { DungeonCard, KeyBar } from '../../dungeons/ui';
import { Page, Para } from '../../game/Page';
import { BREE, C } from '../../intro/palette';
import { useDungeons } from '../../stores/dungeonStore';
import { useHero } from '../../stores/heroStore';

/**
 * Dungeon selection: one illustrated card per dungeon, keys on top (docs/dungeon-spec.md §7).
 * A card opens the dungeon's overview. The illustrated world map comes later, for regions.
 */
export default function World() {
  const router = useRouter();
  const hero = useHero((s) => s.hero);
  const d = useDungeons((s) => s.dungeons);
  const status = useDungeons((s) => s.status);
  const error = useDungeons((s) => s.error);
  const load = useDungeons((s) => s.load);
  useFocusEffect(
    useCallback(() => {
      if (hero) void load(true);
    }, [hero?.id, load]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <Page title="Dungeons" bare backdrop={require('../../../assets/art/dungeons/wood.webp')}>
      {d ? (
        <>
          <KeyBar keys={d.keys} introFree={d.introFree} />
          {d.run && (
            <Text style={styles.note}>
              You left a run in {d.dungeons.find((x) => x.key === d.run!.dungeon)?.name}, at room {d.run.room + 1} of {d.run.rooms.length}.
            </Text>
          )}
          <View style={{ gap: 12 }}>
            {d.dungeons.map((card) => (
              <DungeonCard
                key={card.key}
                card={card}
                active={d.run?.dungeon === card.key}
                onPress={() => router.push({ pathname: '/dungeon/[key]', params: { key: card.key } })}
              />
            ))}
          </View>
        </>
      ) : status === 'error' ? (
        <Para>{error ?? 'The map is missing.'}</Para>
      ) : (
        <Para>Unrolling the map…</Para>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.push('/combat')} style={({ pressed }) => [styles.yard, pressed && { opacity: 0.8 }]}>
        <NineSlice name="cc_label" />
        <Text style={styles.yardTitle}>Practice yard ›</Text>
        <Text style={styles.yardSub}>Any class, any room, nothing counts</Text>
      </Pressable>
    </Page>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: BREE, fontSize: 13.5, color: '#f3d27a', textAlign: 'center', fontStyle: 'italic' },
  yard: { paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', marginTop: 4 },
  yardTitle: { fontFamily: BREE, fontSize: 16, color: C.ink },
  yardSub: { fontFamily: BREE, fontSize: 12.5, color: C.muted },
});

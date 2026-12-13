import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DungeonCard, KeyBar } from '../../dungeons/ui';
import { Page, Para, Row, Section } from '../../game/Page';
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
    <Page title="Dungeons">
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
                keyCost={d.introFree ? '· free' : '🗝️ 1'}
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
      <Section>Elsewhere</Section>
      <Row title="Practice yard" sub="Any class, any room, nothing counts" right="›" onPress={() => router.push('/combat')} />
      <Para>The world map, with regions to gather in, opens here later.</Para>
    </Page>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, textAlign: 'center', fontStyle: 'italic' },
});

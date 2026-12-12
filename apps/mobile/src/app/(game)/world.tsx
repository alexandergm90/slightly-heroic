import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { DUNGEONS, ENCOUNTERS } from '@slightly-heroic/game-data';
import { NineSlice } from '../../combat/NineSlice';
import { Page, Para, Row, Section } from '../../game/Page';
import { BREE, C } from '../../intro/palette';
import { useHero } from '../../stores/heroStore';

const MINE = require('../../../assets/art/mine.webp');

/** Regions and dungeons. Each dungeon lists its rooms with their level; the right one for you is marked. */
export default function World() {
  const router = useRouter();
  const level = useHero((s) => s.hero?.level ?? 1);
  // Suggest the toughest room at or below the hero's level.
  const suggested = [...ENCOUNTERS].filter((e) => e.level <= level).sort((a, b) => b.level - a.level)[0]?.key;
  return (
    <Page title="World">
      <Section>Dungeons</Section>
      {DUNGEONS.map((d) => {
        const locked = level < d.unlockLevel;
        const rooms = ENCOUNTERS.filter((e) => e.dungeon === d.key).sort((a, b) => a.room - b.room);
        return (
          <View key={d.key} style={[styles.card, locked && { opacity: 0.6 }]}>
            <Image source={MINE} style={[styles.art, d.key !== 'old_mine' && styles.night]} resizeMode="cover" />
            <View style={styles.cardBody}>
              <NineSlice name="card_hero_on" />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{d.name}</Text>
                <Text style={styles.cardSub}>{d.blurb}</Text>
              </View>
              <Text style={styles.levels}>
                Lv {d.levels[0]}–{d.levels[1]}
              </Text>
            </View>
            {locked ? (
              <Text style={styles.locked}>Opens at level {d.unlockLevel}. The goblins on this shift bite.</Text>
            ) : (
              <View style={styles.rooms}>
                {rooms.map((r) => (
                  <Pressable
                    key={r.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.name}, level ${r.level}`}
                    onPress={() => router.push({ pathname: '/combat', params: { encounter: r.key } })}
                    style={({ pressed }) => [styles.room, r.key === suggested && styles.roomSuggested, pressed && { transform: [{ scale: 0.97 }] }]}
                  >
                    <Text style={styles.roomNum}>{r.boss ? '☠' : r.room}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.roomName}>{r.name}</Text>
                      <Text style={styles.roomDesc} numberOfLines={1}>
                        {r.description}
                      </Text>
                    </View>
                    <Text style={[styles.roomLevel, r.level > level && { color: '#ff9974' }]}>Lv {r.level}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      })}
      <Section>Regions</Section>
      <Row title="Whispering Woods" sub="Gathering and something that whispers back" right="Soon" dim />
      <Row title="Soggy Marshes" sub="Bring spare socks" right="Soon" dim />
      <Row title="Practice yard" sub="Any class, any room, nothing counts" right="›" onPress={() => router.push('/combat')} />
      <Para>The full world map opens from here and from the Town Gate.</Para>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: C.ink, backgroundColor: '#1d1410' },
  art: { width: '100%', height: 96 },
  night: { opacity: 0.55 },
  cardBody: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  cardTitle: { fontFamily: BREE, fontSize: 17, color: C.cream },
  cardSub: { fontFamily: BREE, fontSize: 12.5, color: '#cfe3dc' },
  levels: { fontFamily: BREE, fontSize: 14, color: C.gold },
  locked: { fontFamily: BREE, fontSize: 13.5, color: '#e6d7b8', padding: 12, fontStyle: 'italic' },
  rooms: { padding: 8, gap: 6 },
  room: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#2c1f17',
    borderWidth: 1.5,
    borderColor: '#4a3626',
  },
  roomSuggested: { borderColor: C.gold, backgroundColor: '#3a2a17' },
  roomNum: { width: 26, textAlign: 'center', fontFamily: BREE, fontSize: 17, color: C.gold },
  roomName: { fontFamily: BREE, fontSize: 15, color: C.cream },
  roomDesc: { fontFamily: BREE, fontSize: 12, color: '#bfae8e' },
  roomLevel: { fontFamily: BREE, fontSize: 13.5, color: '#b9f08c' },
});

import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { NineSlice } from '../../../combat/NineSlice';
import { BigButton, Page, Para, Row, Section } from '../../../game/Page';
import { BREE, C } from '../../../intro/palette';
import { TOWN_ART } from '../../../town/art';
import { BUILDING_ART, buildingById } from '../../../town/world';

const BACKDROP = require('../../../../assets/art/town/town_backdrop.jpg');
const ART_H = 170;

/** A building's own screen: its picture from the town, what it's for and what's planned. */
export default function BuildingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const b = buildingById(id ?? '');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/town'));
  if (!b) {
    return (
      <Page title="Nowhere" onBack={back}>
        <Para>This building wandered off.</Para>
      </Page>
    );
  }
  // The building's own sprite, standing on a softly blurred view of the town.
  const header = (
    <View style={styles.art}>
      <Image source={BACKDROP} style={styles.backdrop} resizeMode="cover" blurRadius={8} />
      <Image source={TOWN_ART[BUILDING_ART[b.id]]} style={styles.sprite} resizeMode="contain" />
      <View style={styles.artFrame} pointerEvents="none" />
    </View>
  );
  return (
    <Page title={b.name} onBack={back} header={header}>
      <Para>{b.purpose}</Para>
      {b.id === 'tavern' && <BigButton label="Find an adventure" onPress={() => router.replace('/quests')} />}
      <View style={styles.bubble}>
        <NineSlice name="cc_label" />
        <Text style={styles.quip}>{b.quip}</Text>
      </View>
      <Section>{b.open ? 'Inside' : 'Planned'}</Section>
      {b.features.map((f) =>
        b.id === 'tavern' && f === 'Switch hero' ? (
          <Row key={f} title={f} sub="The hero lounge, by the fire" onPress={() => router.push('/heroes')} />
        ) : (
          <Row key={f} title={f} right="Soon" dim />
        ),
      )}
      {b.id === 'gate' && <BigButton label="To the world map" onPress={() => router.replace('/world')} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  art: { height: ART_H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#3d6b2c', alignItems: 'center', justifyContent: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', opacity: 0.85 },
  sprite: { width: '92%', height: ART_H - 14 },
  artFrame: { ...StyleSheet.absoluteFill, borderRadius: 12, borderWidth: 3, borderColor: C.ink },
  bubble: { paddingHorizontal: 14, paddingVertical: 10 },
  quip: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, fontStyle: 'italic' },
});

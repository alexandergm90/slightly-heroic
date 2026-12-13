import { router } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { adventureEncounter, ENEMIES, SPECIALIZATION_INFO, TEMPLATE_BY_ID, type AdventureTier, type EnemyKey, type Specialization } from '@slightly-heroic/game-data';
import type { HeroDto } from '@slightly-heroic/shared';
import { ABILITY_ICONS } from '../combat/art/abilityIcons';
import { NineSlice } from '../combat/NineSlice';
import { statsOf } from '../gear/format';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { ENEMY_PORTRAIT } from './art';

const fillImage = { width: '100%', height: '100%' } as const;

/** Each kind of foe once, with how many of it. */
export function countFoes(enemies: readonly EnemyKey[]): [EnemyKey, number][] {
  const m = new Map<EnemyKey, number>();
  for (const e of enemies) m.set(e, (m.get(e) ?? 0) + 1);
  return [...m.entries()];
}

/** Who is in the way: a heading with their level and the difficulty, then the foes side by side. */
export function FoeList({
  templateId,
  tier,
  specialization,
  level,
}: {
  templateId: string;
  tier: string;
  specialization: string;
  /** The hero level the encounter is built for. */
  level: number;
}) {
  const t = TEMPLATE_BY_ID[templateId];
  const spec = specialization as Specialization;
  const encounter = useMemo(
    () => (t ? adventureEncounter({ templateId: t.id, tier: tier as AdventureTier, specialization: spec }, level) : null),
    [t, tier, spec, level],
  );
  if (!t || !encounter) return null;
  const dangerous = spec === 'dangerous';
  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <Text style={[styles.section, { flex: 1 }]}>Foes · level {encounter.level}</Text>
        <Text style={[styles.diffChip, dangerous ? styles.diffDanger : styles.diffNormal]}>{dangerous ? 'Dangerous' : 'Normal'}</Text>
      </View>
      {dangerous && <Text style={styles.sub}>{SPECIALIZATION_INFO[spec].blurb}</Text>}
      <View style={styles.foes}>
        {countFoes(t.enemies).map(([key, n]) => (
          <View key={key} style={styles.foe}>
            <View style={styles.portrait}>{ENEMY_PORTRAIT[key] && <Image source={ENEMY_PORTRAIT[key]} style={fillImage} resizeMode="contain" />}</View>
            <Text style={styles.name} numberOfLines={2}>
              {ENEMIES[key].name}
              {n > 1 ? ` ×${n}` : ''}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The abilities the hero takes into the fight, and a way to change them first. */
export function LoadoutStrip({ hero, title = 'Your abilities' }: { hero: HeroDto; title?: string }) {
  const abilities = useMemo(() => statsOf(hero).spec.abilities ?? [], [hero]);
  return (
    <View style={styles.block}>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.loadout}>
        {abilities.map((a) => (
          <View key={a.id} style={styles.ability} accessibilityLabel={a.name}>
            <View style={styles.abilityIcon}>{ABILITY_ICONS[a.id] && <Image source={ABILITY_ICONS[a.id]!} style={fillImage} />}</View>
            <Text style={styles.abilityName} numberOfLines={2}>
              {a.name}
            </Text>
          </View>
        ))}
        <View style={styles.edits}>
          <EditButton label="Abilities" onPress={() => router.navigate({ pathname: '/hero', params: { tab: 'abilities', from: 'adventure' } })} />
          <EditButton label="Gear" onPress={() => router.navigate({ pathname: '/hero', params: { tab: 'bag', from: 'adventure' } })} />
        </View>
      </View>
    </View>
  );
}

function EditButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Change ${label.toLowerCase()}`}
      onPress={onPress}
      style={({ pressed }) => [styles.edit, pressed && { transform: [{ translateY: 1 }] }]}
    >
      <NineSlice name="cc_subtab_on" />
      <Text style={styles.editText}>✎ {label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  block: { gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 1 },
  sub: { fontFamily: BREE, fontSize: 12.5, color: C.muted },
  diffChip: { fontFamily: BREE, fontSize: 12, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', color: C.cream },
  diffNormal: { backgroundColor: '#3f7f3a' },
  diffDanger: { backgroundColor: '#b0302a' },
  foes: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 10 },
  foe: { flexBasis: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  portrait: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#3b2716', borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  name: { flex: 1, fontFamily: BREE, fontSize: 16, color: C.ink },
  loadout: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  ability: { width: 58, alignItems: 'center', gap: 3 },
  abilityIcon: { width: 46, height: 46, borderRadius: 10, borderWidth: 2, borderColor: C.ink, overflow: 'hidden', backgroundColor: '#3b2716' },
  abilityName: { fontFamily: BREE, fontSize: 10.5, color: C.inkSoft, textAlign: 'center', lineHeight: 12 },
  edits: { flex: 1, gap: 6, alignItems: 'stretch' },
  edit: { height: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  editText: { fontFamily: BREE, fontSize: 13.5, color: C.onGold, ...onGoldShadow },
});

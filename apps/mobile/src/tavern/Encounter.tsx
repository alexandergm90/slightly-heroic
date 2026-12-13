import { router } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { adventureEncounter, ENEMIES, TEMPLATE_BY_ID, type AdventureTier, type EnemyKey, type Specialization } from '@slightly-heroic/game-data';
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
  foeLevels = 0,
  label = 'Foes',
}: {
  templateId: string;
  tier: string;
  specialization: string;
  /** The hero level the encounter is built for. */
  level: number;
  /** How a scene changed their level. */
  foeLevels?: number;
  label?: string;
}) {
  const t = TEMPLATE_BY_ID[templateId];
  const spec = specialization as Specialization;
  const encounter = useMemo(
    () => (t ? adventureEncounter({ templateId: t.id, tier: tier as AdventureTier, specialization: spec }, level, foeLevels) : null),
    [t, tier, spec, level, foeLevels],
  );
  if (!t || !encounter) return null;
  const dangerous = spec === 'dangerous';
  return (
    <View style={styles.block}>
      <Text style={styles.section}>{label}</Text>
      <View style={styles.foeRow}>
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
        <View style={styles.levelBox}>
          <Text style={styles.level}>Lv {encounter.level}</Text>
          <Text style={[styles.diffChip, dangerous ? styles.diffDanger : styles.diffNormal]}>{dangerous ? 'Dangerous' : 'Normal'}</Text>
        </View>
      </View>
    </View>
  );
}

/** The abilities the hero takes into the fight, and one button to change them (or the gear) first. */
export function LoadoutStrip({ hero, title = 'Your abilities' }: { hero: HeroDto; title?: string }) {
  const abilities = useMemo(() => statsOf(hero).spec.abilities ?? [], [hero]);
  return (
    <View style={styles.block}>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.loadout}>
        {abilities.map((a) => (
          <View key={a.id} style={styles.abilityIcon} accessible accessibilityLabel={a.name}>
            {ABILITY_ICONS[a.id] && <Image source={ABILITY_ICONS[a.id]!} style={fillImage} />}
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Prepare: change abilities or gear"
          onPress={() => router.navigate({ pathname: '/hero', params: { tab: 'abilities', from: 'adventure' } })}
          style={({ pressed }) => [styles.prepare, pressed && { transform: [{ translateY: 1 }] }]}
        >
          <NineSlice name="cc_subtab_on" />
          <Text style={styles.prepareText}>✎ Prepare</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 5 },
  section: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textTransform: 'uppercase', letterSpacing: 1 },
  diffChip: { fontFamily: BREE, fontSize: 12, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', color: C.cream },
  diffNormal: { backgroundColor: '#3f7f3a' },
  diffDanger: { backgroundColor: '#b0302a' },
  foeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  foes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 10 },
  levelBox: { alignItems: 'flex-end', gap: 3 },
  level: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
  foe: { flexBasis: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  portrait: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#3b2716', borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  name: { flex: 1, fontFamily: BREE, fontSize: 16, color: C.ink },
  loadout: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  abilityIcon: { width: 44, height: 44, borderRadius: 10, borderWidth: 2, borderColor: C.ink, overflow: 'hidden', backgroundColor: '#3b2716' },
  prepare: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  prepareText: { fontFamily: BREE, fontSize: 16, color: C.onGold, ...onGoldShadow },
});

import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AbilitySpec } from '@slightly-heroic/combat';
import {
  activePassive,
  classAbilities,
  MAX_ACTIVE_ABILITIES,
  PASSIVE_UNLOCKS,
  PASSIVES,
  type HeroBuild,
  type HeroClass,
  type PassiveDef,
} from '@slightly-heroic/game-data';
import { ABILITY_ICONS } from '../combat/art/abilityIcons';
import { passiveIconOf } from '../combat/art/passiveIcons';
import { BREE, C } from '../intro/palette';
import { ABILITY_FRAME, STAT_ICON } from './art';
import { CLASS_LABEL } from './format';
import { AbilityText, Heading, NappingCat } from './StatsPanel';

const HIGHLIGHT = '#a3401b';
const iconOf = (id: string) => ABILITY_ICONS[id] ?? ABILITY_ICONS.heavy_swing!;

/** What the player tapped first: a slot waiting for an ability, or an ability waiting for a slot. */
type Picked = { slot: number } | { id: string } | null;

/** The loadout after putting `id` into `slot` (an ability already elsewhere in the loadout swaps places). */
export function placeAbility(loadout: readonly string[], slot: number, id: string): string[] {
  const out = [...loadout];
  const from = out.indexOf(id);
  if (slot >= out.length) {
    if (from === -1) out.push(id);
    return out;
  }
  if (from !== -1) out[from] = out[slot]!;
  out[slot] = id;
  return out;
}

/**
 * Up to three abilities go into a fight. Tap a slot then an ability (or an ability then a slot)
 * to swap; with a free slot, tapping an ability just adds it. Saves on every change.
 */
export function AbilitiesPanel({
  build,
  loadout,
  busy,
  onChange,
  onPassive,
}: {
  build: HeroBuild;
  /** The active ability ids, in button order. */
  loadout: readonly string[];
  busy: boolean;
  onChange: (next: string[]) => Promise<void>;
  onPassive: (id: string) => Promise<void>;
}) {
  const cls = build.cls as HeroClass;
  const all = useMemo(() => classAbilities(build), [build]);
  const [picked, setPicked] = useState<Picked>(null);
  const [error, setError] = useState<string | null>(null);

  const unlocked = all.filter((a) => a.level <= build.level);
  const nextLocked = all.find((a) => a.level > build.level);
  const byId = (id: string) => all.find((a) => a.spec.id === id)?.spec;

  const passives = (PASSIVE_UNLOCKS[cls] ?? []).map((u) => ({ def: PASSIVES[u.id] as PassiveDef, level: u.level }));
  const openPassives = passives.filter((p) => p.level <= build.level);
  const nextPassive = passives.find((p) => p.level > build.level);
  const equippedPassive = activePassive(cls, build.level, build.passive);
  const pickPassive = (id: string) => {
    if (busy || id === equippedPassive) return;
    setError(null);
    onPassive(id).catch((e: unknown) => setError(e instanceof Error ? e.message : 'The Guild lost your paperwork. Try again.'));
  };

  const save = (next: string[]) => {
    setPicked(null);
    if (next.join() === loadout.join()) return;
    setError(null);
    onChange(next).catch((e: unknown) => setError(e instanceof Error ? e.message : 'The Guild lost your paperwork. Try again.'));
  };

  const tapSlot = (slot: number) => {
    if (busy) return;
    if (picked && 'id' in picked) return save(placeAbility(loadout, slot, picked.id));
    if (picked && 'slot' in picked) {
      if (picked.slot === slot) return setPicked(null);
      const a = loadout[picked.slot];
      const b = loadout[slot];
      if (a && b) return save(placeAbility(loadout, slot, a));
    }
    setPicked({ slot });
  };

  const tapAbility = (id: string) => {
    if (busy) return;
    if (picked && 'slot' in picked) return save(placeAbility(loadout, picked.slot, id));
    if (picked && 'id' in picked && picked.id === id) return setPicked(null);
    if (!loadout.includes(id) && loadout.length < MAX_ACTIVE_ABILITIES) return save([...loadout, id]);
    setPicked({ id });
  };

  const hint =
    picked && 'slot' in picked
      ? 'Now pick an ability for that slot.'
      : picked && 'id' in picked
        ? 'Now tap the slot it should go in.'
        : unlocked.length > 1
          ? 'Tap a slot, then the ability you want in it. Tap two slots to swap their order.'
          : null;

  return (
    <View style={{ gap: 4 }}>
      <Heading>In the fight</Heading>
      <Text style={styles.hint}>Auto uses them in this order when several are ready.</Text>
      <View style={styles.slots}>
        {Array.from({ length: MAX_ACTIVE_ABILITIES }, (_, i) => {
          const id = loadout[i];
          const spec = id ? byId(id) : undefined;
          const on = !!picked && 'slot' in picked && picked.slot === i;
          const target = !!picked && 'id' in picked;
          return (
            <Pressable
              key={i}
              onPress={() => tapSlot(i)}
              accessibilityRole="button"
              accessibilityLabel={spec ? `Slot ${i + 1}: ${spec.name}` : `Slot ${i + 1}: empty`}
              accessibilityState={{ selected: on, disabled: busy }}
              style={styles.slot}
            >
              <View style={[styles.frame, on && styles.frameOn, target && styles.frameTarget]}>
                {spec ? (
                  <Image source={iconOf(spec.id)} style={styles.icon} resizeMode="cover" />
                ) : (
                  <View style={[styles.icon, styles.emptyIcon]}>
                    <Text style={styles.plus}>+</Text>
                  </View>
                )}
                <Image source={ABILITY_FRAME} style={styles.frameArt} />
              </View>
              <Text style={[styles.slotName, on && styles.slotNameOn]} numberOfLines={2}>
                {`${i + 1}. ${spec?.name ?? 'Empty'}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {hint && <Text style={styles.hint}>{hint}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      <Heading>{`${CLASS_LABEL[cls]} abilities`}</Heading>
      {unlocked.map(({ spec }, i) => {
        const slot = loadout.indexOf(spec.id);
        const on = !!picked && 'id' in picked && picked.id === spec.id;
        return (
          <Pressable
            key={spec.id}
            onPress={() => tapAbility(spec.id)}
            accessibilityRole="button"
            accessibilityLabel={`${spec.name}${slot >= 0 ? `, priority ${slot + 1}` : ''}`}
            accessibilityState={{ selected: on, disabled: busy }}
            style={[styles.row, i > 0 && styles.sep, on && styles.rowOn]}
          >
            <AbilityRow spec={spec} badge={slot >= 0 ? `#${slot + 1}` : undefined} />
          </Pressable>
        );
      })}
      {nextLocked && (
        <View
          style={[styles.row, styles.sep, styles.locked]}
          accessible
          accessibilityLabel={`${nextLocked.spec.name}, unlocks at level ${nextLocked.level}`}
        >
          <AbilityRow spec={nextLocked.spec} lockedAt={nextLocked.level} />
        </View>
      )}

      <Heading>Passive</Heading>
      <Text style={styles.hint}>
        {openPassives.length
          ? 'Always on. Pick one; tap another to switch.'
          : `Your first passive unlocks at Lv ${passives[0]?.level ?? 15}.`}
      </Text>
      {openPassives.map(({ def }, i) => {
        const on = def.id === equippedPassive;
        return (
          <Pressable
            key={def.id}
            onPress={() => pickPassive(def.id)}
            accessibilityRole="button"
            accessibilityLabel={`${def.name}${on ? ', equipped' : ''}`}
            accessibilityState={{ selected: on, disabled: busy }}
            style={[styles.row, i > 0 && styles.sep, on && styles.rowOn]}
          >
            <PassiveRow def={def} badge={on ? 'Equipped' : undefined} />
          </Pressable>
        );
      })}
      {nextPassive && (
        <View
          style={[styles.row, openPassives.length > 0 && styles.sep, styles.locked]}
          accessible
          accessibilityLabel={`${nextPassive.def.name}, unlocks at level ${nextPassive.level}`}
        >
          <PassiveRow def={nextPassive.def} lockedAt={nextPassive.level} />
        </View>
      )}
      <NappingCat />
    </View>
  );
}

function AbilityRow({ spec, badge, lockedAt }: { spec: AbilitySpec; badge?: string; lockedAt?: number }) {
  return (
    <>
      <View style={styles.frame}>
        <Image source={iconOf(spec.id)} style={[styles.icon, lockedAt !== undefined && styles.iconLocked]} resizeMode="cover" />
        <Image source={ABILITY_FRAME} style={styles.frameArt} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.head}>
          <Text style={styles.name} numberOfLines={1}>
            {spec.name}
          </Text>
          {badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
          <View style={styles.cd} accessible accessibilityLabel={`Cooldown ${(spec.cooldownMs / 1000).toFixed(1)} seconds`}>
            <Image source={STAT_ICON.cd} style={styles.clock} />
            <Text style={styles.cdText}>{(spec.cooldownMs / 1000).toFixed(1)}s</Text>
          </View>
        </View>
        {lockedAt !== undefined && <Text style={styles.unlockAt}>{`Unlocks at Lv ${lockedAt}`}</Text>}
        <AbilityText a={spec} />
      </View>
    </>
  );
}

function PassiveRow({ def, badge, lockedAt }: { def: PassiveDef; badge?: string; lockedAt?: number }) {
  return (
    <>
      <View style={styles.frame}>
        <Image
          source={passiveIconOf(def.id)}
          style={[styles.icon, styles.passiveIcon, lockedAt !== undefined && styles.iconLocked]}
          resizeMode="contain"
        />
        <Image source={ABILITY_FRAME} style={styles.frameArt} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.head}>
          <Text style={styles.name} numberOfLines={1}>
            {def.name}
          </Text>
          {badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </View>
        {lockedAt !== undefined && <Text style={styles.unlockAt}>{`Unlocks at Lv ${lockedAt}`}</Text>}
        <Text style={styles.passiveText}>{def.text}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  passiveIcon: { backgroundColor: '#3a2a1e' },
  passiveText: { fontFamily: BREE, fontSize: 16, lineHeight: 21, color: C.inkSoft },
  slots: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 6 },
  slot: { width: 96, alignItems: 'center', gap: 4 },
  slotName: { fontFamily: BREE, fontSize: 14, lineHeight: 17, color: C.ink, textAlign: 'center' },
  slotNameOn: { color: HIGHLIGHT },
  hint: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, fontStyle: 'italic', textAlign: 'center', marginBottom: 4 },
  error: { fontFamily: BREE, fontSize: 14, color: HIGHLIGHT, textAlign: 'center', marginBottom: 4 },

  row: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 10, paddingRight: 10, paddingLeft: 4, borderRadius: 10 },
  rowOn: { backgroundColor: '#f1dfb4' },
  sep: { borderTopWidth: 1.5, borderColor: '#d9c294' },
  locked: { opacity: 0.6 },

  frame: { width: 78, height: 78, padding: 7, borderRadius: 12 },
  frameOn: { backgroundColor: '#f2c14e88' },
  frameTarget: { backgroundColor: '#f2c14e44' },
  // Explicit size: on web an absolute-fill Image falls back to the PNG's own 240 px.
  frameArt: { position: 'absolute', left: 0, top: 0, width: 78, height: 78 },
  icon: { width: 64, height: 64, borderRadius: 8 },
  iconLocked: { opacity: 0.45 },
  emptyIcon: { backgroundColor: '#e8d5a8', alignItems: 'center', justifyContent: 'center' },
  plus: { fontFamily: BREE, fontSize: 30, color: '#b99a63' },

  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontFamily: BREE, fontSize: 19, color: C.ink },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 9,
    backgroundColor: '#e4efd5',
    borderWidth: 1.5,
    borderColor: '#8fb071',
  },
  badgeText: { fontFamily: BREE, fontSize: 12.5, color: '#2f7d1f' },
  cd: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clock: { width: 20, height: 20 },
  cdText: { fontFamily: BREE, fontSize: 15, color: C.ink },
  unlockAt: { fontFamily: BREE, fontSize: 14, color: HIGHLIGHT },
});

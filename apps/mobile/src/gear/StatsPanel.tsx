import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { statusList, type AbilitySpec } from '@slightly-heroic/combat';
import { ATTRIBUTE_INFO, ATTRIBUTES, CLASS_PROGRESSION, type Attribute, type HeroClass, type HeroStats } from '@slightly-heroic/game-data';
import Animated from 'react-native-reanimated';
import { BREE, C } from '../intro/palette';
import { ATTRIBUTE_ICON, NAPPING_CAT, STAT_ICON } from './art';
import { COMBAT_ROWS } from './format';
import { useBreathing } from './HeroFx';

const UP = '#2f7d1f';
const HIGHLIGHT = '#a3401b';
/** The quick bar above the panel already shows these. */
const ON_QUICK_BAR = new Set(['hp', 'dmg', 'def', 'crit']);
/** Only worth a row once something gives them. */
const ONLY_IF_ANY = new Set(['block', 'cd', 'gold', 'xp']);

/** A heading with little rules either side. */
export function Heading({ children }: { children: string }) {
  return (
    <View style={styles.heading}>
      <View style={styles.rule} />
      <Text style={styles.diamond}>◆</Text>
      <Text style={styles.headingText}>{children}</Text>
      <Text style={styles.diamond}>◆</Text>
      <View style={styles.rule} />
    </View>
  );
}

/** Attributes as big tappable rows (tap for where the points come from), then the rest of the combat numbers. */
export function StatsPanel({ stats, cls }: { stats: HeroStats; cls: HeroClass }) {
  const main = CLASS_PROGRESSION[cls].main;
  const [open, setOpen] = useState<Attribute | null>(main);
  const [openStat, setOpenStat] = useState<string | null>(null);
  const a = stats.attributes;
  const rows = COMBAT_ROWS.filter((r) => !ON_QUICK_BAR.has(r.key)).filter((r) => {
    if (!ONLY_IF_ANY.has(r.key)) return true;
    return r.key === 'cd' ? stats.combat.cooldownScale < 1 : r.value(stats.combat) > 0;
  });
  return (
    <View style={{ gap: 6 }}>
      <Heading>Attributes</Heading>
      {ATTRIBUTES.map((k) => {
        const isOpen = open === k;
        const parts = [
          { label: 'Base', value: `${a.base[k]}` },
          { label: 'Level', value: `+${a.level[k]}` },
          { label: 'Gear', value: `+${a.equipment[k]}`, up: a.equipment[k] > 0 },
          ...(a.temporary[k] ? [{ label: 'Buffs', value: `${a.temporary[k] > 0 ? '+' : ''}${a.temporary[k]}` }] : []),
        ];
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${ATTRIBUTE_INFO[k].label} ${a.total[k]}`}
            onPress={() => setOpen(isOpen ? null : k)}
            style={[styles.attrRow, isOpen && styles.attrOpen]}
          >
            <Image source={ATTRIBUTE_ICON[k]} style={[styles.attrIcon, isOpen && styles.attrIconOpen]} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.attrHead}>
                <Text style={styles.attrName}>
                  {ATTRIBUTE_INFO[k].label}
                  {k === main ? <Text style={styles.star}> ★</Text> : null}
                </Text>
                <View style={styles.attrRight}>
                  {!isOpen && a.equipment[k] > 0 && (
                    <View style={styles.gearBadge}>
                      <Text style={styles.gearBadgeText}>Gear +{a.equipment[k]}</Text>
                    </View>
                  )}
                  <Text style={[styles.attrValue, a.equipment[k] > 0 && { color: UP }]}>{a.total[k]}</Text>
                </View>
              </View>
              {isOpen && (
                <>
                  <View style={styles.pills}>
                    {parts.map((p, i) => (
                      <View key={p.label} style={styles.pillCell}>
                        {i > 0 && <View style={styles.pillSep} />}
                        <Text style={styles.pillLabel}>
                          {p.label} <Text style={[styles.pillValue, p.up && { color: UP }]}>{p.value}</Text>
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.attrText}>{ATTRIBUTE_INFO[k].text}</Text>
                </>
              )}
            </View>
          </Pressable>
        );
      })}

      <View style={{ height: 6 }} />
      <Heading>Combat</Heading>
      {rows.map((r) => {
        const now = r.value(stats.combat);
        const bare = r.value(stats.bare);
        const fromGear = Math.abs(now - bare) > 1e-9;
        const isOpen = openStat === r.key;
        return (
          <Pressable
            key={r.key}
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${r.label} ${r.show(stats.combat)}`}
            onPress={() => setOpenStat(isOpen ? null : r.key)}
            style={styles.statRow}
          >
            <View style={styles.statLine}>
              <Image source={STAT_ICON[r.key]} style={styles.statIcon} />
              <Text style={styles.statLabel}>{r.label}</Text>
              <Text style={styles.statValue}>{r.show(stats.combat)}</Text>
            </View>
            {isOpen && (
              <Text style={styles.statBreakdown}>
                {fromGear ? `Without gear ${r.show(stats.bare)} · with gear ${r.show(stats.combat)}` : 'Nothing you wear changes this.'}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** The tavern cat, asleep at the bottom of the list, breathing slowly. */
export function NappingCat() {
  const breathe = useBreathing(3200);
  return <Animated.Image source={NAPPING_CAT} style={[styles.cat, breathe]} resizeMode="contain" />;
}

type Bit = { t: string; hl?: boolean };

/**
 * "Deals 220% damage and stuns for 2s." as text runs, with the numbers marked for highlighting.
 * `enemy` words it from the other side: an enemy special heals "its" health and makes "you" take more damage.
 */
export function describeAbility(a: AbilitySpec, enemy = false): Bit[][] {
  const s = (ms: number) => `${+(ms / 1000).toFixed(1)}s`;
  /** The user of the ability, and whoever it is aimed at. */
  const me = enemy ? { poss: 'its', obj: 'itself' } : { poss: 'your', obj: 'you' };
  const foe = enemy ? { subj: 'you', obj: 'you', poss: 'your', all: 'you and your allies', many: 'targets' } : { subj: 'they', obj: 'them', poss: 'their', all: 'every enemy', many: 'enemies' };
  /** "you hit" / "it hits". */
  const iDo = (verb: string, verbs: string) => (enemy ? `it ${verbs}` : `you ${verb}`);
  const pc = (n: number | undefined) => `${Math.round((n ?? 0.2) * 100)}%`;
  const clauses: Bit[][] = [];
  if (a.trigger === 'fatal') clauses.push([{ t: `once per fight, a hit that would kill ${enemy ? 'it' : 'you'} leaves ${enemy ? 'it' : 'you'} at ` }, { t: '1 HP', hl: true }]);
  if (a.damageMultiplier) {
    const c: Bit[] = [{ t: 'deals ' }, { t: `${Math.round(a.damageMultiplier * 100)}%`, hl: true }, { t: ' damage' }];
    if (a.hits && a.hits > 1) c.push({ t: ' ' }, { t: `${a.hits} times`, hl: true });
    if (a.area) c.push({ t: ` to ${foe.all}` });
    clauses.push(c);
  } else if (a.area) clauses.push([{ t: 'hits ' }, { t: foe.all, hl: true }]);
  if (a.alwaysCrit) clauses.push([{ t: 'always ' }, { t: 'crits', hl: true }]);
  if (a.armorPierce) clauses.push([{ t: 'ignores ' }, { t: pc(a.armorPierce), hl: true }, { t: ' of armour' }]);
  if (a.bonusVs && a.bonusVs.multiplier !== 1) {
    const b = a.bonusVs;
    const who =
      b.belowHp !== undefined
        ? `${foe.many} below ${Math.round(b.belowHp * 100)}% health`
        : `${[...(b.stunned ? ['stunned'] : []), ...(b.statuses ?? []).map((x) => STATUS_ADJ[x] ?? x)].join(' or ')} ${foe.many}`;
    clauses.push([{ t: `×${b.multiplier}`, hl: true }, { t: ` against ${who}` }]);
  }
  if (a.detonate)
    clauses.push([
      { t: `sets off the rest of ${foe.poss} ${a.detonate.status === 'burn' ? 'burning' : a.detonate.status} at once, ` },
      { t: `+${pc(a.detonate.bonus)}`, hl: true },
    ]);
  if (a.pierce) clauses.push([{ t: 'pierces ' }, { t: `${a.pierce}`, hl: true }, { t: a.pierce === 1 ? (enemy ? ' target' : ' enemy') : ` ${foe.many}` }]);
  if (a.stunMs) clauses.push([{ t: 'stuns for ' }, { t: s(a.stunMs), hl: true }]);
  if (a.healPercent) clauses.push([{ t: 'heals ' }, { t: `${Math.round(a.healPercent * 100)}%`, hl: true }, { t: ` of ${me.poss} health` }]);
  for (const st of statusList(a.status)) {
    const d = s(st.durationMs);
    if (st.id === 'poison') {
      const n = st.stacks ?? 1;
      clauses.push([{ t: `poisons ${foe.obj}` }, ...(n > 1 ? [{ t: ' ' }, { t: `×${n}`, hl: true }] : []), { t: ' for ' }, { t: d, hl: true }]);
    } else if (st.id === 'bleed') clauses.push([{ t: `makes ${foe.obj} bleed for ` }, { t: d, hl: true }]);
    else if (st.id === 'vulnerable') clauses.push([{ t: `${foe.subj} take ` }, { t: pc(st.percent), hl: true }, { t: ' more damage for ' }, { t: d, hl: true }]);
    else if (st.id === 'weakened') clauses.push([{ t: `${foe.subj} deal ` }, { t: pc(st.percent), hl: true }, { t: ' less damage for ' }, { t: d, hl: true }]);
    else if (st.id === 'cursed') clauses.push([{ t: `curses ${foe.obj}: ` }, { t: pc(st.percent), hl: true }, { t: ' less healing for ' }, { t: d, hl: true }]);
    else if (st.id === 'hallowed') clauses.push([{ t: `${foe.subj} heal ` }, { t: pc(st.percent), hl: true }, { t: ' less for ' }, { t: d, hl: true }]);
    else {
      const verb = st.id === 'burn' ? `sets ${foe.obj} on fire` : st.id === 'chill' ? `chills ${foe.obj}` : st.id === 'blind' ? `blinds ${foe.obj}` : st.id;
      clauses.push(st.durationMs ? [{ t: `${verb} for ` }, { t: d, hl: true }] : [{ t: verb }]);
    }
  }
  for (const st of statusList(a.selfStatus)) {
    const p = pc(st.percent);
    const d = s(st.durationMs);
    if (st.id === 'barrier') clauses.push([{ t: `shields ${me.obj} for ` }, { t: pc(st.absorbPercent ?? 0), hl: true }, { t: ` of ${me.poss} health` }]);
    else if (st.id === 'evasive') clauses.push([{ t: 'dodges everything for ' }, { t: d, hl: true }]);
    else if (st.id === 'empowered') clauses.push([{ t: `${iDo('hit', 'hits')} ` }, { t: p, hl: true }, { t: ' harder for ' }, { t: d, hl: true }]);
    else if (st.id === 'hasted') clauses.push([{ t: `${iDo('attack', 'attacks')} ` }, { t: p, hl: true }, { t: ' faster for ' }, { t: d, hl: true }]);
    else if (st.id === 'fortified') clauses.push([{ t: `${iDo('take', 'takes')} ` }, { t: p, hl: true }, { t: ' less damage for ' }, { t: d, hl: true }]);
    else if (st.id === 'focused') clauses.push([{ t: `${iDo('get', 'gets')} ` }, { t: `+${p}`, hl: true }, { t: ' critical chance for ' }, { t: d, hl: true }]);
    else if (st.id === 'lifesteal') clauses.push([{ t: `${iDo('heal', 'heals')} for ` }, { t: p, hl: true }, { t: ` of the damage ${enemy ? 'it deals' : 'you deal'} for ` }, { t: d, hl: true }]);
    else if (st.id === 'grudge') clauses.push([{ t: `${iDo('strike', 'strikes')} back at every hit for ` }, { t: p, hl: true }, { t: ' damage for ' }, { t: d, hl: true }]);
    else if (st.id === 'vulnerable') clauses.push([{ t: `${iDo('take', 'takes')} ` }, { t: p, hl: true }, { t: ' more damage too' }]);
  }
  if (a.cooldownCutMs) clauses.push([{ t: 'takes ' }, { t: s(a.cooldownCutMs), hl: true }, { t: ` off ${me.poss} other cooldowns` }]);
  if (a.summon) clauses.push([{ t: 'summons a ' }, { t: `${a.summon.maxHp} HP`, hl: true }, { t: ' chicken' }]);
  return clauses;
}

const STATUS_ADJ: Partial<Record<string, string>> = { chill: 'chilled', burn: 'burning', blind: 'blinded', poison: 'poisoned', bleed: 'bleeding' };

export function AbilityText({ a, enemy }: { a: AbilitySpec; enemy?: boolean }) {
  const clauses = describeAbility(a, enemy);
  const runs: Bit[] = [];
  clauses.forEach((c, i) => {
    if (i > 0) runs.push({ t: i === clauses.length - 1 ? ' and ' : ', ' });
    runs.push(...c);
  });
  if (runs[0]) runs[0] = { ...runs[0], t: runs[0].t.charAt(0).toUpperCase() + runs[0].t.slice(1) };
  return (
    <Text style={styles.abilityText}>
      {runs.map((r, i) => (
        <Text key={i} style={r.hl ? styles.hl : undefined}>
          {r.t}
        </Text>
      ))}
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 2 },
  rule: { flex: 1, height: 1.5, backgroundColor: '#8f7451' },
  diamond: { fontSize: 8, color: '#8f7451' },
  headingText: { fontFamily: BREE, fontSize: 20, color: C.ink },

  attrRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2, paddingHorizontal: 4, borderBottomWidth: 1.5, borderColor: '#d9c294' },
  attrOpen: { alignItems: 'flex-start' },
  attrIcon: { width: 46, height: 46, marginVertical: -3 },
  attrIconOpen: { width: 54, height: 54, marginVertical: 0 },
  attrHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  attrName: { fontFamily: BREE, fontSize: 18, color: C.ink },
  star: { color: '#d99a1c' },
  attrRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  attrValue: { fontFamily: BREE, fontSize: 24, color: C.ink, minWidth: 32, textAlign: 'right' },
  gearBadge: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 9, backgroundColor: '#e4efd5', borderWidth: 1.5, borderColor: '#8fb071' },
  gearBadgeText: { fontFamily: BREE, fontSize: 12.5, color: UP },
  pills: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: '#ead7ad', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  pillCell: { flexDirection: 'row', alignItems: 'center' },
  pillSep: { width: 1.5, height: 14, backgroundColor: '#b99a63', marginHorizontal: 8 },
  pillLabel: { fontFamily: BREE, fontSize: 13, color: C.muted },
  pillValue: { color: C.ink },
  attrText: { fontFamily: BREE, fontSize: 13, color: C.inkSoft, fontStyle: 'italic' },

  statRow: { paddingVertical: 5, borderBottomWidth: 1, borderColor: '#e0cb9c' },
  statLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statBreakdown: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, marginLeft: 44, marginTop: 2 },
  statIcon: { width: 34, height: 34, marginVertical: -3 },
  statLabel: { flex: 1, fontFamily: BREE, fontSize: 16, color: C.ink },
  statValue: { fontFamily: BREE, fontSize: 17, color: C.ink, minWidth: 52, textAlign: 'right' },

  abilityText: { fontFamily: BREE, fontSize: 16, lineHeight: 21, color: C.inkSoft },
  hl: { color: HIGHLIGHT },
  cat: { alignSelf: 'center', width: 180, height: 126, opacity: 0.5, marginTop: 8, marginBottom: 18 },
});

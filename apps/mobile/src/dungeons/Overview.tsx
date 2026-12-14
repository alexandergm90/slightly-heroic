import { useEffect, useState } from 'react';
import { specialsOf, type AbilitySpec, type SpecialSpec } from '@slightly-heroic/combat';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import {
  canUse,
  dungeonCollection,
  ENEMIES,
  enemySpecAt,
  ITEMS,
  lootSources,
  RARITY_INFO,
  recommendedLevel,
  levelVerdict,
  type VerdictTone,
  roomLevel,
  SLOT_LABEL,
  type DungeonDef,
  type HeroClass,
  type EnemyKey,
  type EnemyRank,
} from '@slightly-heroic/game-data';
import type { DungeonCardDto, HeroDto, OwnedItemDto } from '@slightly-heroic/shared';
import { Portrait } from '../combat/CombatHud';
import { NineSlice } from '../combat/NineSlice';
import { ui } from '../combat/art/ui';
import { STAT_ICON } from '../gear/art';
import { ItemIcon } from '../gear/ItemIcon';
import { ItemSheet } from '../gear/ItemSheet';
import { AbilityText } from '../gear/StatsPanel';
import { BREE, C } from '../intro/palette';
import { Lineup } from './Figure';
import { dungeonIcons } from './icons';
import { bossKey, DUNGEON_ART, DUNGEON_BANNERS, enemyPortrait, Fade } from './ui';

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };
const BANNER_H = 190;
const BANNER_ASPECT = 1500 / 640;

/** The dungeon's banner: its art with the boss standing in it, name and the boss's title. Scrolls with the page. */
export function Banner({ def }: { def: DungeonDef }) {
  const [w, setW] = useState(0);
  const boss = bossKey(def.key);
  const painting = DUNGEON_BANNERS[def.key]?.header;
  const art = painting ?? DUNGEON_ART[def.key];
  const bossName = boss ? ENEMIES[boss].name : def.bossName;
  // The whole painting, edge to edge: the height follows the width inside the 3px border.
  const h = painting && w > 0 ? Math.round((w - 6) / BANNER_ASPECT + 6) : BANNER_H;
  return (
    <View style={[styles.banner, { height: h }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {art ? <Image source={art} style={[StyleSheet.absoluteFill, painting ? { width: w - 6, height: h - 6 } : { width: '100%', height: '100%' }]} resizeMode="cover" /> : <Text style={styles.emoji}>{def.emoji}</Text>}
      {!painting && boss && w > 0 && (
        <Lineup spots={[{ enemy: boss, x: w * 0.36, feet: BANNER_H * 1.15, height: BANNER_H * 1.05 / ((ENEMIES[boss] as { size?: number }).size ?? 1) }]} width={w * 0.52} height={BANNER_H} style={styles.bannerBoss} />
      )}
      <Fade width={w} height={h} stops={[0, 0.5, 0.8]} colors={['#120b08ee', '#120b08a0', '#120b0800']} />
      <View style={styles.bannerText}>
        <Text style={styles.bossLabel}>Boss</Text>
        <Text style={[styles.bossName, w > 0 && w < 330 && styles.bossNameSmall]}>{bossName}</Text>
        <Text style={styles.bannerLine}>{def.enemyFamily}</Text>
      </View>
      <View style={styles.bannerFrame} pointerEvents="none" />
    </View>
  );
}

export type DungeonTab = 'overview' | 'encounters' | 'loot';
const TABS: { id: DungeonTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'encounters', label: 'Encounters' },
  { id: 'loot', label: 'Loot' },
];

export function Tabs({ tab, onTab }: { tab: DungeonTab; onTab: (t: DungeonTab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {/* Opaque, so the page scrolls underneath when the bar sticks to the top. */}
      <View style={styles.tabsBack} />
      {TABS.map((t) => (
        <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }} onPress={() => onTab(t.id)} style={styles.tab}>
          <NineSlice name={tab === t.id ? 'cc_tab_on' : 'cc_tab'} />
          <Text style={[styles.tabText, tab === t.id && styles.tabOn]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A parchment panel for content on the dark page. */
export function Panel({ children, style, frame }: { children: React.ReactNode; style?: object; frame?: object }) {
  return (
    <View style={[styles.panel, style]}>
      <NineSlice name="sheet_parchment" />
      {children}
      {frame && <View pointerEvents="none" style={[styles.frame, frame]} />}
    </View>
  );
}

// ─── Overview ──────────────────────────────────────────────────────────────

export function OverviewTab({ def, card, hero }: { def: DungeonDef; card: DungeonCardDto; hero: HeroDto | null }) {
  const rec = recommendedLevel(def);
  const lvl = hero?.level ?? 1;
  const verdict = levelVerdict(def, lvl);
  const tone = TONE_COLOR[verdict.tone];
  return (
    <Panel>
      <Text style={styles.blurb}>{def.blurb}</Text>
      <View style={styles.facts}>
        <Fact label="Enemies" value={`Lv ${def.levels[0]}–${rec}`} />
        <Fact label="Recommended" value={`Lv ${rec}`} color={tone} />
        <Fact label="Cleared" value={`${card.clears}×`} />
      </View>
      <Text style={styles.verdict}>
        You are level {lvl}. <Text style={{ color: tone }}>{verdict.text}</Text>
      </Text>
      <View style={styles.chestRow}>
        <View style={styles.chestIconWrap}>
          {card.chestReady && <Glow />}
          <Image source={card.chestReady ? dungeonIcons.icon_chest_glow : dungeonIcons.icon_chest} style={[{ width: 40, height: 40 }, !card.chestReady && { opacity: 0.5 }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.chestTitle}>{card.chestReady ? 'Daily boss chest: ready' : 'Daily boss chest: opened today'}</Text>
          <Text style={styles.small}>The first boss win each day opens it: one of {def.bossName}&apos;s own items, guaranteed.</Text>
        </View>
      </View>
    </Panel>
  );
}

/** Deadly red … trivial green: the hero's level against the boss's. */
const TONE_COLOR: Record<VerdictTone, string> = {
  deadly: '#a2321b',
  hard: '#b05a12',
  fair: '#8a6a0c',
  easy: '#3f7a1f',
  trivial: '#2f6a52',
};

/** A soft pulse behind the daily chest while it's waiting to be opened. */
function Glow() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1400 }), -1, true);
  }, [t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + 0.45 * t.value, transform: [{ scale: 0.9 + 0.2 * t.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.glow, style]} />;
}

function Fact({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.fact}>
      <Text style={[styles.factValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
  );
}

// ─── Encounters ────────────────────────────────────────────────────────────

interface Variant {
  key: EnemyKey;
  rank?: EnemyRank | 'boss';
  name: string;
  rooms: { name: string; level: number }[];
}

/** Every enemy you can meet here, named variants (elites, mini-bosses, the boss) apart. */
export function enemyVariants(def: DungeonDef): Variant[] {
  const out = new Map<string, Variant>();
  for (const room of (def.rooms ?? []).flat()) {
    for (const e of room.enemies) {
      const rank = room.kind === 'boss' ? 'boss' : e.rank;
      const id = `${e.key}|${rank ?? ''}|${e.name ?? ''}`;
      const v = out.get(id) ?? { key: e.key, rank, name: e.name ?? ENEMIES[e.key].name, rooms: [] };
      if (!v.rooms.some((r) => r.name === room.name)) v.rooms.push({ name: room.name, level: roomLevel(def, room.id) });
      out.set(id, v);
    }
  }
  const order = { undefined: 0, elite: 1, miniboss: 2, boss: 3 } as Record<string, number>;
  return [...out.values()].sort((a, b) => order[String(a.rank)]! - order[String(b.rank)]! || Math.min(...a.rooms.map((r) => r.level)) - Math.min(...b.rooms.map((r) => r.level)));
}

const RANK_TAG: Record<string, { label: string; color: string; ring: string }> = {
  elite: { label: 'Elite', color: '#b3261e', ring: '#b0623a' },
  miniboss: { label: 'Mini-boss', color: '#5d6876', ring: '#c9d1da' },
  boss: { label: 'Boss', color: '#a8730f', ring: '#ffd45c' },
};

/** Normal enemies on plain parchment; elites in reddish bronze, mini-bosses in silver, the boss in gold. */
const RANK_FRAME: Record<string, object> = {
  elite: { borderWidth: 3, borderColor: '#a5512c', boxShadow: 'inset 0px 0px 0px 1px #e0a070' },
  miniboss: { borderWidth: 3, borderColor: '#b9c3ce', boxShadow: 'inset 0px 0px 0px 1px #ffffff, 0px 0px 10px 0px #c9d1da99' },
  boss: { borderWidth: 4, borderColor: '#e9b949', boxShadow: 'inset 0px 0px 0px 1px #fff2b8, 0px 0px 14px 2px #ffd45c99' },
};

/** One stat as a small icon and value; the label is for screen readers. */
function Stat({ icon, label, value }: { icon: number; label: string; value: string }) {
  return (
    <View style={styles.stat} accessibilityLabel={`${label} ${value}`}>
      <Image source={icon} style={styles.statIcon} />
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function EncountersTab({ def }: { def: DungeonDef }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={[styles.small, { textAlign: 'center' }]}>Tap an enemy for its rooms and what its specials do.</Text>
      {enemyVariants(def).map((v) => (
        <EnemyCard key={`${v.key}${v.rank}${v.name}`} v={v} />
      ))}
    </View>
  );
}

/** Compact by default (name, level, stats, the names of its specials); tap for rooms and the details. */
function EnemyCard({ v }: { v: Variant }) {
  const [open, setOpen] = useState(false);
  const base = ENEMIES[v.key];
  const levels = v.rooms.map((r) => r.level);
  const lo = Math.min(...levels);
  const hi = Math.max(...levels);
  const spec = enemySpecAt(v.key, 'x', hi, v.rank === 'boss' ? undefined : v.rank, v.name);
  const tag = v.rank ? RANK_TAG[v.rank] : undefined;
  const portrait = enemyPortrait(v.key);
  const frame = v.rank ? RANK_FRAME[v.rank] : undefined;
  const specials = specialsOf(spec);
  const rages = (spec.passives ?? []).flatMap((p) => (p.onLowHp?.name ? [p.onLowHp] : []));
  const where = v.rooms.length === 1 ? v.rooms[0]!.name : `${v.rooms.length} rooms`;
  return (
    <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <Panel style={styles.enemyCard} frame={frame}>
        <View style={styles.enemyHead}>
          {portrait ? <Portrait source={portrait} size={v.rank === 'boss' ? 52 : 42} ring={tag?.ring} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.enemyName} numberOfLines={1}>
              {v.name}
              {tag ? <Text style={[styles.rankTag, { color: tag.color }]}>{`  ${tag.label}`}</Text> : null}
            </Text>
            <Text style={styles.small} numberOfLines={1}>
              Lv {lo === hi ? lo : `${lo}–${hi}`} · {where}
            </Text>
          </View>
          <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
        </View>
        <View style={styles.statStrip}>
          <Stat icon={STAT_ICON.hp} label="HP" value={`${spec.maxHp}`} />
          <Stat icon={STAT_ICON.dmg} label="Damage" value={`${spec.damageMin}–${spec.damageMax}`} />
          {spec.blockChance ? <Stat icon={STAT_ICON.block} label="Block" value={`${Math.round(spec.blockChance * 100)}%`} /> : null}
          {spec.dodgeChance ? <Stat icon={STAT_ICON.dodge} label="Dodge" value={`${Math.round(spec.dodgeChance * 100)}%`} /> : null}
          <Stat icon={STAT_ICON.speed} label="Attack" value={spec.style === 'ranged' ? 'Ranged' : 'Melee'} />
        </View>
        {!open && (specials.length > 0 || rages.length > 0) && (
          <View style={styles.chips}>
            {specials.map((sp) => (
              <Text key={sp.id} style={styles.chip}>⚡ {sp.name}</Text>
            ))}
            {rages.map((r) => (
              <Text key={r.name} style={styles.chip}>🔥 {r.name}</Text>
            ))}
          </View>
        )}
        {open && (
          <View style={{ gap: 6 }}>
            {v.name !== base.name && <Text style={styles.small}>{base.name}</Text>}
            {(v.rooms.length > 1 || spec.stunResist) && (
              <Text style={styles.small}>
                {[
                  v.rooms.length > 1 ? `${v.rooms.map((r) => r.name).join(', ')}.` : '',
                  lo !== hi ? `Stats at Lv ${hi}.` : '',
                  spec.stunResist ? `Stuns last ${Math.round(spec.stunResist * 100)}% shorter on this one.` : '',
                ].filter(Boolean).join(' ')}
              </Text>
            )}
            {specials.map((sp) => (
              <View key={sp.id} style={styles.special}>
                <Text style={styles.specialName}>
                  ⚡ {sp.name} <Text style={styles.small}>{`(${specialTiming(sp)})`}</Text>
                </Text>
                {sp.summon ? (
                  <View style={styles.summonRow}>
                    {sp.summon.rig && enemyPortrait(sp.summon.rig) && <Portrait source={enemyPortrait(sp.summon.rig)!} size={32} />}
                    <Text style={[styles.small, { flex: 1 }]}>
                      {`Calls ${sp.summon.count && sp.summon.count > 1 ? `${sp.summon.count} ${sp.summon.name}s` : `a ${sp.summon.name}`} (${sp.summon.maxHp} HP, ${sp.summon.damageMin}–${sp.summon.damageMax} damage). They leave when he falls.`}
                    </Text>
                  </View>
                ) : (
                  <AbilityText a={sp as unknown as AbilitySpec} enemy />
                )}
              </View>
            ))}
            {rages.map((r) => (
              <View key={r.name} style={styles.special}>
                <Text style={styles.specialName}>
                  🔥 {r.name} <Text style={styles.small}>{`(below ${Math.round(r.belowHp * 100)}% HP)`}</Text>
                </Text>
                <Text style={styles.small}>
                  {r.statuses
                    .map((st) => `${st.id === 'empowered' || st.id === 'hasted' ? '+' : ''}${Math.round((st.percent ?? 0) * 100)}% ${st.id === 'empowered' ? 'damage' : st.id === 'hasted' ? 'attack speed' : st.id}`)
                    .join(', ')}{' '}
                  for the rest of the fight.
                </Text>
              </View>
            ))}
            {specials.some((sp) => !sp.targetSelf) && <Text style={styles.tip}>A stun during a wind-up cancels it.</Text>}
          </View>
        )}
      </Panel>
    </Pressable>
  );
}

function specialTiming(sp: SpecialSpec): string {
  const windup = `winds up ${+(sp.chargeMs / 1000).toFixed(1)}s`;
  if (sp.once) return `${windup}, once${sp.belowHp ? `, below ${Math.round(sp.belowHp * 100)}% HP` : ''}`;
  return `${windup}, every ${Math.round(sp.cooldownMs / 1000)}s${sp.belowHp ? ` below ${Math.round(sp.belowHp * 100)}% HP` : ''}`;
}

// ─── Loot ──────────────────────────────────────────────────────────────────

export function LootTab({ def, card, heroClass, onPick: setPick }: {
  def: DungeonDef;
  card: DungeonCardDto;
  /** Only this class's items: the others never drop for the hero. */
  heroClass: HeroClass | null;
  onPick: (itemId: string) => void;
}) {
  const all = dungeonCollection(def).filter((id) => !heroClass || canUse(id, heroClass)).sort(
    (a, b) => RARITY_INFO[ITEMS[b]!.rarity].rank - RARITY_INFO[ITEMS[a]!.rarity].rank || ITEMS[a]!.name.localeCompare(ITEMS[b]!.name),
  );
  const found = new Set(card.loot.found);
  const pct = card.loot.total ? card.loot.found.length / card.loot.total : 0;
  return (
    <View style={{ gap: 10 }}>
      <Panel>
        <View style={styles.collHead}>
          <Image source={ui.icon_book} style={{ width: 28, height: 28 }} />
          <Text style={styles.collTitle}>
            Collection {card.loot.found.length}/{card.loot.total}
          </Text>
        </View>
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${Math.round(pct * 100)}%` }]} />
        </View>
        <Text style={styles.small}>Tap anything, found or not, to see where it drops.</Text>
        <View style={styles.grid}>
          {all.map((id) => {
            const item = ITEMS[id]!;
            const color = RARITY_INFO[item.rarity].color;
            return found.has(id) ? (
              <View key={id}>
                <ItemIcon item={item} size={56} onPress={() => setPick(id)} />
                {(card.loot.counts[id] ?? 0) > 1 && <Text style={styles.count}>×{card.loot.counts[id]}</Text>}
              </View>
            ) : (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={`Undiscovered ${RARITY_INFO[item.rarity].label} ${SLOT_LABEL[item.slot]}`}
                onPress={() => setPick(id)}
                style={[styles.unknown, { borderColor: color, shadowColor: color }]}
              >
                <Text style={[styles.unknownText, { color }]}>?</Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>
    </View>
  );
}

/** A collection item opened full-screen: the real thing once found, a mystery before. */
export function LootPick({
  def,
  card,
  hero,
  items,
  itemId,
  onClose,
  insets,
}: {
  def: DungeonDef;
  card: DungeonCardDto;
  hero: HeroDto | null;
  /** Space the HUD and tab bar take: the sheet stays clear of them. */
  insets?: { top: number; bottom: number };
  items: OwnedItemDto[] | null;
  itemId: string;
  onClose: () => void;
}) {
  if (!card.loot.found.includes(itemId) || !hero) return <Undiscovered def={def} card={card} itemId={itemId} onClose={onClose} />;
  return (
    <ItemSheet
      owned={{ id: `preview:${itemId}`, itemId, equippedSlot: null, isNew: false, acquiredAt: '' }}
      hero={hero}
      readOnly
      onClose={onClose}
      insets={insets}
      extra={<Sources def={def} card={card} itemId={itemId} count={card.loot.counts[itemId] ?? 0} owned={(items ?? []).filter((i) => i.itemId === itemId).length} />}
    />
  );
}

const pct = (n: number) => (n >= 0.995 ? '100%' : n >= 0.1 ? `${Math.round(n * 100)}%` : n >= 0.01 ? `${(n * 100).toFixed(1)}%` : `${(n * 100).toFixed(2)}%`);

/** Where an item drops, and how often you've found it. */
/** Where an item drops; the boss's legendary at this hero's own chance (bad-luck protection). */
function sourcesFor(def: DungeonDef, card: DungeonCardDto, itemId: string) {
  const sources = lootSources(def, itemId);
  if (card.legendary?.item !== itemId) return sources;
  return sources.map((s) => (s.label === def.bossName ? { ...s, label: `${s.label} (your next kill)`, chance: card.legendary!.chance } : s));
}

function Sources({ def, card, itemId, count, owned }: { def: DungeonDef; card: DungeonCardDto; itemId: string; count: number; owned: number }) {
  const sources = sourcesFor(def, card, itemId);
  return (
    <View style={styles.sources}>
      <Text style={styles.sourcesTitle}>Drops in {def.name}</Text>
      {sources.map((s) => (
        <View key={s.label} style={styles.sourceRow}>
          <Text style={styles.sourceLabel}>{s.label}</Text>
          <Text style={styles.sourceChance}>{pct(s.chance)} a clear</Text>
        </View>
      ))}
      <Text style={styles.small}>
        Found {count}× · {owned > 0 ? `you have ${owned}` : 'none in your bag right now'}
      </Text>
    </View>
  );
}

/** An item not found yet: its rarity, slot and where it drops, but not what it is. */
function Undiscovered({ def, card, itemId, onClose }: { def: DungeonDef; card: DungeonCardDto; itemId: string; onClose: () => void }) {
  const item = ITEMS[itemId]!;
  const rarity = RARITY_INFO[item.rarity];
  const sources = sourcesFor(def, card, itemId);
  const best = sources[0];
  return (
    <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="Close">
      <Pressable style={styles.mystery} onPress={() => {}}>
        <NineSlice name="sheet_parchment" />
        <View style={[styles.unknown, styles.mysteryIcon, { borderColor: rarity.color, shadowColor: rarity.color }]}>
          <Text style={[styles.unknownText, { color: rarity.color, fontSize: 40 }]}>?</Text>
        </View>
        <Text style={[styles.mysteryTitle, { color: rarity.color }]}>Undiscovered {rarity.label}</Text>
        <Text style={styles.mysterySub}>
          ✦ {rarity.label} · {SLOT_LABEL[item.slot]}
          {item.tag === 'boss' ? ' · Boss drop' : ''}
        </Text>
        <View style={styles.sources}>
          {sources.map((s) => (
            <View key={s.label} style={styles.sourceRow}>
              <Text style={styles.sourceLabel}>{s.label}</Text>
              <Text style={styles.sourceChance}>{pct(s.chance)} a clear</Text>
            </View>
          ))}
        </View>
        {best && <Text style={styles.small}>Best chance: {best.chest ? 'the daily boss chest' : best.label.toLowerCase().startsWith('the ') ? best.label.toLowerCase() : best.label}.</Text>}
        <Text style={styles.tip}>What it is stays a secret until you find one.</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { height: BANNER_H, borderRadius: 14, overflow: 'hidden', backgroundColor: '#2c1f17', borderWidth: 3, borderColor: '#e9b949' },
  bannerBoss: { position: 'absolute', right: 0, top: 0 },
  bannerText: { position: 'absolute', left: 16, bottom: 14, right: '45%', gap: 2 },
  bannerFrame: { ...StyleSheet.absoluteFill, borderRadius: 11, borderWidth: 1, borderColor: '#fff3c955' },
  emoji: { position: 'absolute', right: 30, top: 30, fontSize: 90, opacity: 0.6 },
  bossLabel: { fontFamily: BREE, fontSize: 12, letterSpacing: 2, color: C.gold, textTransform: 'uppercase', ...shadow },
  bossName: { fontFamily: BREE, fontSize: 22, lineHeight: 25, color: C.cream, ...shadow },
  bossNameSmall: { fontSize: 18, lineHeight: 21 },
  bannerLine: { fontFamily: BREE, fontSize: 13, color: '#e8d6b0', ...shadow },
  tabs: { flexDirection: 'row', gap: 6, paddingVertical: 6 },
  tabsBack: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#1a0f0a', borderBottomWidth: 1, borderBottomColor: '#00000066' },
  tab: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: BREE, fontSize: 15, color: '#f3e4c2', ...shadow },
  tabOn: { color: C.ink, textShadowRadius: 0 },
  panel: { paddingVertical: 14, paddingHorizontal: 18, gap: 8 },
  frame: { position: 'absolute', left: 3, right: 3, top: 3, bottom: 3, borderRadius: 10 },
  blurb: { fontFamily: BREE, fontSize: 15, lineHeight: 21, color: C.ink, fontStyle: 'italic' },
  facts: { flexDirection: 'row', gap: 8 },
  fact: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, backgroundColor: '#5a3a2218' },
  factValue: { fontFamily: BREE, fontSize: 18, color: C.ink },
  factLabel: { fontFamily: BREE, fontSize: 12, color: C.muted },
  verdict: { fontFamily: BREE, fontSize: 13.5, color: C.inkSoft, textAlign: 'center' },
  chestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, backgroundColor: '#e9b94922' },
  chestTitle: { fontFamily: BREE, fontSize: 15, color: C.ink },
  small: { fontFamily: BREE, fontSize: 12.5, color: C.muted },
  tip: { fontFamily: BREE, fontSize: 12.5, color: '#6b5a2e', fontStyle: 'italic' },
  enemyCard: { borderWidth: 0, borderRadius: 12, paddingTop: 11, paddingBottom: 15, paddingHorizontal: 14, gap: 6 },
  enemyHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  enemyName: { fontFamily: BREE, fontSize: 16, color: C.ink },
  rankTag: { fontFamily: BREE, fontSize: 12.5 },
  chevron: { fontFamily: BREE, fontSize: 20, color: C.inkSoft, paddingHorizontal: 4 },
  statStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#5a3a2214' },
  statIcon: { width: 16, height: 16 },
  statValue: { fontFamily: BREE, fontSize: 13.5, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  chip: { fontFamily: BREE, fontSize: 12, color: '#8a3b12', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 8, backgroundColor: '#8a3b1214' },
  summonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2 },
  chestIconWrap: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 52, height: 52, borderRadius: 26, backgroundColor: '#ffd45c', boxShadow: '0px 0px 14px 6px #ffd45c' },
  special: { gap: 2, padding: 8, borderRadius: 8, backgroundColor: '#5a3a2214' },
  specialName: { fontFamily: BREE, fontSize: 14.5, color: '#8a3b12' },
  collHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  collTitle: { fontFamily: BREE, fontSize: 18, color: C.ink },
  progress: { height: 10, borderRadius: 5, backgroundColor: '#5a3a2233', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#d9982a' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  count: { position: 'absolute', right: 2, bottom: 0, fontFamily: BREE, fontSize: 12, color: C.cream, ...shadow },
  unknown: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a1d16',
    shadowOpacity: 0.6,
    shadowRadius: 6,
  },
  unknownText: { fontFamily: BREE, fontSize: 26 },
  sources: { gap: 4, paddingVertical: 6 },
  sourcesTitle: { fontFamily: BREE, fontSize: 15, color: C.ink },
  sourceRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  sourceLabel: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, flex: 1 },
  sourceChance: { fontFamily: BREE, fontSize: 14, color: '#8a5a06' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#0d0806bb', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 10 },
  mystery: { width: '100%', maxWidth: 360, padding: 20, gap: 6, alignItems: 'center' },
  mysteryIcon: { width: 84, height: 84, marginBottom: 6 },
  mysteryTitle: { fontFamily: BREE, fontSize: 21 },
  mysterySub: { fontFamily: BREE, fontSize: 14, color: C.inkSoft },
});

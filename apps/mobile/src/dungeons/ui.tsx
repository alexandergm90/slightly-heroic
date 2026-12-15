import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { DUNGEON_BY_KEY, ENEMIES, ITEMS, RARITY_INFO, type EnemyKey } from '@slightly-heroic/game-data';
import type { DungeonCardDto, DungeonRoomDto, DungeonsDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { ui } from '../combat/art/ui';
import { Portrait } from '../combat/CombatHud';
import { ItemIcon } from '../gear/ItemIcon';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { dungeonNow } from '../stores/dungeonStore';
import { EnemyFigure } from './Figure';
import { dungeonIcons } from './icons';

/**
 * Pieces shared by the dungeon screens (docs/dungeon-spec.md §7): the key bar, the selection
 * cards, the room track and the loot collection.
 */

const MINE_ART = require('../../assets/art/mine.webp');

/**
 * Where a dungeon's fights happen: the painted scene (1650×1100, empty, the fighters are drawn
 * separately) and its live layers. A dungeon without one fights in the mine until its art lands.
 */
export interface DungeonScene {
  image: ImageSourcePropType;
  /** Lantern glow over the painted lanterns. */
  lanterns?: boolean;
  /** Dripping rock and dust in front of the fighters. */
  cave?: boolean;
  /** Fireflies drifting through the scene. */
  fireflies?: boolean;
  dust?: boolean;
}
export const DUNGEON_SCENES: Record<string, DungeonScene> = {
  abandoned_mine: { image: MINE_ART, lanterns: true, cave: true },
  darkwood_forest: { image: require('../../assets/art/darkwood.webp'), fireflies: true },
  forgotten_crypt: { image: require('../../assets/art/crypt.webp'), dust: true },
};
export const FALLBACK_SCENE = DUNGEON_SCENES.abandoned_mine!;

/** Empty scenery for encounters, where enemies are drawn separately. */
export const DUNGEON_ART: Record<string, ImageSourcePropType> = Object.fromEntries(Object.entries(DUNGEON_SCENES).map(([k, v]) => [k, v.image]));
export const DUNGEON_BANNERS: Record<string, { card: ImageSourcePropType; header: ImageSourcePropType }> = {
  abandoned_mine: {
    card: require('../../assets/art/dungeons/abandoned_mine_card.webp'),
    header: require('../../assets/art/dungeons/abandoned_mine_header.webp'),
  },
  darkwood_forest: {
    card: require('../../assets/art/dungeons/darkwood_forest_card.webp'),
    header: require('../../assets/art/dungeons/darkwood_forest_header.webp'),
  },
  forgotten_crypt: {
    card: require('../../assets/art/dungeons/forgotten_crypt_card.webp'),
    header: require('../../assets/art/dungeons/forgotten_crypt_header.webp'),
  },
};
const LOCK = require('../../assets/ui/dungeon/locked_overlay.png');

/** A tint per dungeon for the placeholder cards. */
const PLACEHOLDER: Record<string, string> = {
  darkwood_forest: '#1f3a24',
  forgotten_crypt: '#2a2740',
  murky_marshes: '#2b3a22',
  ruined_keep: '#3a3330',
  frostbite_peaks: '#2a3f52',
  sunken_pyramid: '#5a4424',
  molten_depths: '#4a1d12',
  wizards_mistake: '#33224a',
  dread_citadel: '#1d1220',
};

/** An enemy's round portrait, if it has one. */
export function enemyPortrait(key: string): ImageSourcePropType | undefined {
  const all = ui as Record<string, ImageSourcePropType>;
  return all[key] ?? all[(ENEMIES as Record<string, { rig: string }>)[key]?.rig ?? ''];
}

/** The boss of a dungeon: its enemy key (for the portrait). */
export function bossKey(dungeon: string): EnemyKey | undefined {
  const rooms = DUNGEON_BY_KEY[dungeon]?.rooms;
  const last = rooms?.[rooms.length - 1];
  return last && !Array.isArray(last) ? last.enemies[0]?.key : undefined;
}

/** "1h 12m" / "48m" / "30s". */
export function untilText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

/** Re-render every `ms` (for countdowns). */
export function useTick(ms = 15_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** The keys the hero holds, worked out live from the last answer, and the next one's countdown. */
export function liveKeys(keys: DungeonsDto['keys']): { value: number; nextIn: number | null } {
  const now = dungeonNow();
  const step = keys.regenMinutes * 60_000;
  if (keys.value >= keys.max) return { value: keys.max, nextIn: null };
  const at = Date.parse(keys.at);
  const gained = Math.floor(Math.max(0, now - at) / step);
  const value = Math.min(keys.max, keys.value + gained);
  if (value >= keys.max) return { value, nextIn: null };
  return { value, nextIn: at + (gained + 1) * step - now };
}

export function KeyBar({ keys, introFree }: { keys: DungeonsDto['keys']; introFree?: boolean }) {
  useTick(1000);
  const k = liveKeys(keys);
  return (
    <View style={styles.keyBar} accessibilityLabel={`${k.value} of ${keys.max} keys`}>
      <NineSlice name="cc_label" />
      <Image source={dungeonIcons.icon_key} style={{ width: 24, height: 24 }} />
      <Text style={styles.keyText}>
        {k.value}/{keys.max}
      </Text>
      <View style={styles.keyDivider} />
      <Text style={styles.keyText}>{introFree ? 'First run is free' : k.nextIn === null ? 'All keys ready' : `⏱ Next in ${untilText(k.nextIn)}`}</Text>
    </View>
  );
}

/** A soft dark fade over art: from `from` (opaque side) across to transparent. */
export function Fade({ width, height, horizontal = true, stops = [0, 0.72], colors = ['#120b08f0', '#120b0800'] }: {
  width: number;
  height: number;
  horizontal?: boolean;
  stops?: number[];
  colors?: string[];
}) {
  if (!width || !height) return null;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient start={vec(0, 0)} end={horizontal ? vec(width, 0) : vec(0, height)} positions={stops} colors={colors} />
      </Rect>
    </Canvas>
  );
}

// Cover a box with a painting, keeping its shape. Narrow boxes crop its sides and keep the subject
// 76% across. Wide boxes crop mostly from the bottom.
export function panorama(width: number, height: number, aspect: number) {
  const full = Math.max(width, height * aspect);
  const tall = full / aspect;
  return { width: full, height: tall, left: (width - full) * 0.76, top: (height - tall) * 0.25 };
}

const CARD_H = 196;
const CARD_ASPECT = 1500 / 600;

/**
 * A dungeon on the selection screen: its art with the boss stepping into frame on the right, name,
 * levels, collection and chest on the left, and a way in. Opening it costs nothing: the key is
 * spent on the dungeon's own screen.
 */
export function DungeonCard({ card, active, onPress }: { card: DungeonCardDto; active: boolean; onPress: () => void }) {
  const [w, setW] = useState(0);
  const painting = DUNGEON_BANNERS[card.key]?.card;
  const art = painting ?? DUNGEON_ART[card.key];
  const compact = w > 0 && w < 374;
  const closed = card.locked || !card.playable;
  const open = !closed;
  const boss = bossKey(card.key);
  // The painting is shown at full width, pinned to the top (inside the 2px border). Where the card
  // needs more height for its text than the painting gives, the painting fades into the card.
  const artW = Math.max(0, w - 4);
  const artH = artW / CARD_ASPECT;
  const h = painting && w > 0 ? Math.max(CARD_H, Math.round(artH + 4)) : CARD_H;
  const spare = h - 4 - artH;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, levels ${card.levels[0]} to ${card.levels[1]}${closed ? ', locked' : ''}`}
      onPress={onPress}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.card, { height: h }, open && styles.cardOpen, active && styles.cardActive, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {art ? (
        <>
          <Image source={art} style={[StyleSheet.absoluteFill, styles.cardArt, !!painting && { width: artW, height: artH }, closed && { opacity: 0.4 }]} resizeMode="cover" />
          {painting && spare > 1 && (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: artH - 48, width: artW, height: 49 }}>
              <Fade width={artW} height={49} horizontal={false} stops={[0, 1]} colors={['#1d141000', '#1d1410']} />
            </View>
          )}
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: PLACEHOLDER[card.key] ?? '#2c1f17' }]}>
          <Text style={styles.cardEmoji}>{card.emoji}</Text>
        </View>
      )}
      {!painting && boss && open && w > 0 && (
        <EnemyFigure enemy={boss} width={w * 0.56} height={h} figure={h * 1.35} feet={h * 1.22} x={w * 0.3} style={styles.cardBoss} />
      )}
      <Fade width={w} height={h} stops={[0, 0.46, 0.78]} colors={['#120b08f2', '#120b08b0', '#120b0800']} />
      {closed && <Image source={LOCK} style={[StyleSheet.absoluteFill, panorama(w, h, CARD_ASPECT)]} resizeMode="cover" />}
      <View style={[styles.cardBody, compact && styles.compactBody]}>
        <Text style={[styles.cardTitle, compact && styles.compactTitle]} numberOfLines={2}>
          {card.name}
        </Text>
        <View style={styles.cardRule} />
        <Text style={styles.cardLine}>
          Lv {card.levels[0]}–{card.levels[1]}
          {open ? <Text style={styles.cardSoft}>{`  ·  boss ${card.bossName}`}</Text> : null}
        </Text>
        {open ? (
          <>
            <View style={styles.cardRow}>
              <Image source={ui.icon_book} style={styles.cardIcon} />
              <Text style={styles.cardLine}>
                Collection {card.loot.found.length}/{card.loot.total}
              </Text>
            </View>
            <View style={styles.cardRow}>
              <Image source={card.chestReady ? dungeonIcons.icon_chest_glow : dungeonIcons.icon_chest} style={[styles.cardIcon, !card.chestReady && { opacity: 0.45 }]} />
              <Text style={[styles.cardLine, !card.chestReady && styles.cardSoft]}>{card.chestReady ? 'Boss chest ready' : 'Boss chest: tomorrow'}</Text>
            </View>
            <View style={styles.enterBtn}>
              <NineSlice name="cc_begin" />
              <Text style={styles.enterText}>{active ? 'Continue run' : 'View dungeon'}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.cardSoft}>{card.playable ? `Opens at level ${card.unlockLevel}` : 'Still being dug out'}</Text>
        )}
      </View>
    </Pressable>
  );
}

/** The run's rooms, top to bottom: done, current, still to come. */
export function RoomList({ rooms, current }: { rooms: DungeonRoomDto[]; current: number }) {
  return (
    <View style={{ gap: 6 }}>
      {rooms.map((r, i) => {
        const done = i < current;
        const now = i === current;
        const node = r.kind === 'boss' ? ui.node_boss : now ? ui.node_current : done ? ui.node_cleared : ui.node_locked;
        return (
          <View key={r.id} style={[styles.room, now && styles.roomNow, done && { opacity: 0.7 }]}>
            <View style={styles.roomNode}>
              <Image source={node} style={{ position: 'absolute', width: 30, height: 30 }} />
              {r.kind !== 'boss' && !done && <Text style={styles.roomNum}>{i + 1}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.roomName}>
                {r.kind === 'event' ? '❔ ' : ''}
                {r.name}
                {r.kind === 'miniboss' ? <Text style={styles.roomTag}>  Checkpoint</Text> : null}
                {r.kind === 'elite' ? <Text style={styles.roomTag}>  Elite</Text> : null}
              </Text>
              <Text style={styles.roomDesc} numberOfLines={now ? 3 : 1}>
                {now || done ? r.description : r.kind === 'event' ? 'Something is going on in there.' : r.enemies.join(', ')}
              </Text>
            </View>
            <Text style={styles.roomLevel}>Lv {r.level}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Every item the dungeon can drop: found ones in their frame, the rest as "?". */
export function LootGrid({ items, found, onPick }: { items: string[]; found: string[]; onPick: (itemId: string) => void }) {
  const sorted = [...items].sort((a, b) => RARITY_INFO[ITEMS[a]!.rarity].rank - RARITY_INFO[ITEMS[b]!.rarity].rank);
  return (
    <View style={styles.loot}>
      {sorted.map((id) => {
        const def = ITEMS[id]!;
        return found.includes(id) ? (
          <ItemIcon key={id} item={def} size={56} onPress={() => onPick(id)} />
        ) : (
          <View key={id} style={[styles.unknown, { borderColor: RARITY_INFO[def.rarity].color }]} accessibilityLabel={`Undiscovered ${def.rarity} item`}>
            <Text style={styles.unknownText}>?</Text>
          </View>
        );
      })}
    </View>
  );
}

/** The different enemies a dungeon holds, with portraits where they exist. */
export function EnemyStrip({ dungeon }: { dungeon: string }) {
  const keys = [...new Set((DUNGEON_BY_KEY[dungeon]?.rooms ?? []).flat().flatMap((r) => r.enemies.map((e) => e.key)))];
  return (
    <View style={styles.enemies}>
      {keys.map((k) => {
        const p = enemyPortrait(k);
        return (
          <View key={k} style={styles.enemy}>
            {p ? <Portrait source={p} size={52} /> : <Text style={{ fontSize: 28 }}>👾</Text>}
            <Text style={styles.enemyName} numberOfLines={2}>
              {ENEMIES[k].name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function Btn({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, disabled && { opacity: 0.5 }, pressed && { transform: [{ translateY: 2 }] }]}
    >
      <NineSlice name={primary ? 'cc_begin' : 'btn_menu'} />
      <Text style={[styles.btnText, primary && { color: C.onGold, ...onGoldShadow }]}>{label}</Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  keyBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, height: 40, paddingHorizontal: 18, alignSelf: 'center' },
  keyText: { fontFamily: BREE, fontSize: 15, color: C.ink },
  keyDivider: { width: 1.5, height: 20, backgroundColor: C.muted },
  card: { height: CARD_H, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: '#5a3e2a', backgroundColor: '#1d1410' },
  cardOpen: { borderWidth: 3, borderColor: '#e9b949', shadowColor: '#ffcf5c', shadowOpacity: 0.45, shadowRadius: 8 },
  cardActive: { borderColor: '#ffe08a', shadowOpacity: 0.85, shadowRadius: 14 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardIcon: { width: 20, height: 20 },
  cardSoft: { fontFamily: BREE, fontSize: 13, color: '#d9c7a3', ...shadow },
  cardArt: { width: '100%', height: '100%' },
  cardEmoji: { position: 'absolute', right: 26, top: 30, fontSize: 84, opacity: 0.55 },
  // Text sits on the left: darken the whole card a little, the left part more.
  cardBoss: { position: 'absolute', right: 0, top: 0 },
  cardBody: { flex: 1, padding: 14, gap: 4, maxWidth: '64%' },
  compactBody: { padding: 9, gap: 2 },
  compactTitle: { fontSize: 18, lineHeight: 20 },
  cardTitle: { fontFamily: BREE, fontSize: 21, lineHeight: 24, color: C.cream, ...shadow },
  cardRule: { height: 1.5, backgroundColor: '#f3e4c255', marginVertical: 3 },
  cardLine: { fontFamily: BREE, fontSize: 13.5, color: '#f3e4c2', ...shadow },
  enterBtn: { marginTop: 'auto', height: 42, width: 160, maxWidth: '100%', alignItems: 'center', justifyContent: 'center' },
  enterText: { fontFamily: BREE, fontSize: 17, color: C.onGold, ...onGoldShadow },
  room: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, backgroundColor: '#e9d6ad', borderWidth: 1.5, borderColor: '#c9ab78' },
  roomNow: { backgroundColor: '#fff1c9', borderColor: '#d49a2a', borderWidth: 2.5 },
  roomNode: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  roomNum: { fontFamily: BREE, fontSize: 13, color: C.cream },
  roomName: { fontFamily: BREE, fontSize: 15, color: C.ink },
  roomTag: { fontSize: 12, color: '#a0521b' },
  roomDesc: { fontFamily: BREE, fontSize: 12.5, color: C.inkSoft },
  roomLevel: { fontFamily: BREE, fontSize: 13, color: C.muted },
  loot: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  unknown: { width: 56, height: 56, borderRadius: 10, borderWidth: 2.5, backgroundColor: '#3a2a1e', alignItems: 'center', justifyContent: 'center', opacity: 0.8 },
  unknownText: { fontFamily: BREE, fontSize: 24, color: '#d9c49a' },
  enemies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  enemy: { width: 70, alignItems: 'center', gap: 2 },
  enemyName: { fontFamily: BREE, fontSize: 11.5, color: C.inkSoft, textAlign: 'center' },
  btn: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: BREE, fontSize: 16.5, color: C.ink },
});

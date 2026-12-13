import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { DUNGEON_BY_KEY, ENEMIES, ITEMS, RARITY_INFO, type EnemyKey } from '@slightly-heroic/game-data';
import type { DungeonCardDto, DungeonRoomDto, DungeonsDto } from '@slightly-heroic/shared';
import { NineSlice } from '../combat/NineSlice';
import { ui } from '../combat/art/ui';
import { Portrait } from '../combat/CombatHud';
import { ItemIcon } from '../gear/ItemIcon';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { dungeonNow } from '../stores/dungeonStore';

/**
 * Pieces shared by the dungeon screens (docs/dungeon-spec.md §7): the key bar, the selection
 * cards, the room track and the loot collection.
 */

const MINE_ART = require('../../assets/art/mine.webp');

/** Card and overview art. Only the Mine has its own picture so far (see docs/dungeon-art-prompt.md). */
export const DUNGEON_ART: Record<string, ImageSourcePropType> = { abandoned_mine: MINE_ART };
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
  return (ui as Record<string, ImageSourcePropType>)[key];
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
      <Text style={styles.keyText}>
        🗝️ {k.value}/{keys.max}
      </Text>
      <View style={styles.keyDivider} />
      <Text style={styles.keyText}>{introFree ? 'First run is free' : k.nextIn === null ? 'All keys ready' : `⏱ Next in ${untilText(k.nextIn)}`}</Text>
    </View>
  );
}

/** A dungeon on the selection screen: art, name, bracket, collection, and a way in. */
export function DungeonCard({ card, active, keyCost, onPress }: { card: DungeonCardDto; active: boolean; keyCost: string; onPress: () => void }) {
  const art = DUNGEON_ART[card.key];
  const closed = card.locked || !card.playable;
  const boss = bossKey(card.key);
  const portrait = boss ? enemyPortrait(boss) : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, levels ${card.levels[0]} to ${card.levels[1]}${closed ? ', locked' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, active && styles.cardActive, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {art ? (
        <Image source={art} style={[StyleSheet.absoluteFill, styles.cardArt, closed && { opacity: 0.45 }]} resizeMode="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: PLACEHOLDER[card.key] ?? '#2c1f17' }]}>
          <Text style={styles.cardEmoji}>{card.emoji}</Text>
        </View>
      )}
      <View style={styles.cardShade} />
      <View style={styles.cardShadeLeft} />
      {portrait && !closed && (
        <View style={styles.cardBoss}>
          <Portrait source={portrait} size={96} />
        </View>
      )}
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={3}>
          {card.name}
        </Text>
        <View style={styles.cardRule} />
        <Text style={styles.cardLine}>
          {closed ? '🔒 ' : '⚒ '}Lv {card.levels[0]}–{card.levels[1]}
        </Text>
        {card.playable && !card.locked ? (
          <>
            <Text style={styles.cardLine}>🧰 Loot {card.loot.found.length}/{card.loot.total}</Text>
            {card.chestReady && <Text style={styles.cardLine}>🎁 Boss chest ready</Text>}
            <View style={styles.enterBtn}>
              <NineSlice name="cc_begin" />
              <Text style={styles.enterText}>{active ? 'Continue' : `Enter ${keyCost}`}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.cardLine}>{card.playable ? `Opens at level ${card.unlockLevel}` : 'Still being dug out'}</Text>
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
                {r.kind === 'treasure' ? '🎁 ' : ''}
                {r.name}
                {r.kind === 'miniboss' ? <Text style={styles.roomTag}>  Checkpoint</Text> : null}
                {r.kind === 'elite' ? <Text style={styles.roomTag}>  Elite</Text> : null}
              </Text>
              <Text style={styles.roomDesc} numberOfLines={now ? 3 : 1}>
                {now || done ? r.description : r.kind === 'treasure' ? 'Something shiny, probably.' : r.enemies.join(', ')}
              </Text>
            </View>
            {r.kind !== 'treasure' && <Text style={styles.roomLevel}>Lv {r.level}</Text>}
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
  card: { minHeight: 200, borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: '#6b4527', backgroundColor: '#1d1410' },
  cardActive: { borderColor: C.gold, shadowColor: C.gold, shadowOpacity: 0.7, shadowRadius: 10 },
  cardArt: { width: '100%', height: '100%' },
  cardEmoji: { position: 'absolute', right: 26, top: 30, fontSize: 84, opacity: 0.55 },
  // Text sits on the left: darken the whole card a little, the left part more.
  cardShade: { ...StyleSheet.absoluteFill, backgroundColor: '#120b0855' },
  cardShadeLeft: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '66%', backgroundColor: '#120b0888' },
  cardBoss: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  cardBody: { flex: 1, padding: 14, gap: 3, maxWidth: '66%' },
  cardTitle: { fontFamily: BREE, fontSize: 20, lineHeight: 23, color: C.cream, ...shadow },
  cardRule: { height: 1.5, backgroundColor: '#f3e4c255', marginVertical: 3 },
  cardLine: { fontFamily: BREE, fontSize: 13.5, color: '#f3e4c2', ...shadow },
  enterBtn: { marginTop: 8, height: 42, width: 150, alignItems: 'center', justifyContent: 'center' },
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

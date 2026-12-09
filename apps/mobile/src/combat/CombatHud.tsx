import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { formatBattleTime, useCombatStore, type Cast, type LogEntry } from '../stores/combatStore';
import { colors } from '../theme';
import { HealthBar } from './CombatOverlay';

/**
 * Combat HUD pieces laid out like the concept mockup:
 * header (back · title + room track · pause), boss panel, cast panel,
 * player panel, and the bottom bar's modals (pause menu, battle log).
 *
 * Frames are drawn with plain views for now; docs/ui-assets-prompt.md lists the
 * painted assets that should replace them.
 */

const INK = '#170f14';
const WOOD = '#6b4325';
const TEAL = '#0f3a3e';
const PARCHMENT = '#f3dfb2';

// ─── Header ────────────────────────────────────────────────────────────────

export function FramedButton({ label, onPress, size = 46 }: { label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={[styles.framed, { width: size, height: size }]}>
      <View style={styles.framedInner}>
        <Text style={styles.framedText}>{label}</Text>
      </View>
    </Pressable>
  );
}

export interface Room {
  key: string;
  label: string;
  done: boolean;
  current: boolean;
  boss: boolean;
}

/** Room progression: ✓ for cleared rooms, a crown for the boss, the current room glows. */
export function RoomTrack({ rooms, onPick }: { rooms: Room[]; onPick: (key: string) => void }) {
  return (
    <View style={styles.track}>
      {rooms.map((r, i) => (
        <View key={r.key} style={styles.trackItem}>
          {i > 0 && <View style={[styles.trackLine, rooms[i - 1]!.done && styles.trackLineDone]} />}
          <Pressable onPress={() => onPick(r.key)} hitSlop={6} style={[styles.node, r.done && styles.nodeDone, r.current && styles.nodeCurrent]}>
            <Text style={[styles.nodeText, r.done && styles.nodeTextDone]}>{r.boss ? '♛' : r.done ? '✓' : String(i + 1)}</Text>
          </Pressable>
          {r.boss && (
            <View style={styles.bossTag}>
              <Text style={styles.bossTagText}>Boss</Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

// ─── Portraits & panels ────────────────────────────────────────────────────

export function Portrait({ source, size, ring = colors.gold }: { source: ImageSourcePropType; size: number; ring?: string }) {
  return (
    <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 2, borderColor: ring }]}>
      <Image source={source} style={{ width: size - 6, height: size - 6, borderRadius: (size - 6) / 2 }} />
    </View>
  );
}

/** Framed boss panel across the top of the scene: name, HP with numbers, portrait. */
export function BossPanel({ name, hp, maxHp, portrait, width }: { name: string; hp: number; maxHp: number; portrait: ImageSourcePropType; width: number }) {
  const barW = width - 96;
  return (
    <View pointerEvents="none" style={[styles.bossPanel, { width }]}>
      <View style={styles.bossPlate}>
        <Text style={styles.bossName} numberOfLines={1}>
          {name}
        </Text>
        <HealthBar hp={hp} maxHp={maxHp} width={barW} height={16} color="#c9302a" label={`${hp} / ${maxHp}`} />
      </View>
      <View style={styles.bossPortrait}>
        <Portrait source={portrait} size={72} />
      </View>
    </View>
  );
}

/** "Something big is coming": special's icon, name, seconds left and a filling bar. */
export function CastPanel({ cast, icon, battleTime }: { cast: Cast; icon: ImageSourcePropType; battleTime: SharedValue<number> }) {
  const now = useCombatStore((s) => s.now);
  const left = Math.max(0, (cast.impactAt - now) / 1000);
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 280 })), -1);
  }, [pulse]);
  const fill = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, (battleTime.value - cast.start) / (cast.impactAt - cast.start))) * 100}%`,
  }));
  const glow = useAnimatedStyle(() => ({ borderColor: pulse.value > 0.5 ? '#ff8a3d' : '#7a3410' }));
  return (
    <View pointerEvents="none" style={styles.castWrap}>
      <Animated.View style={[styles.castIcon, glow]}>
        <Image source={icon} style={{ width: 34, height: 34 }} resizeMode="contain" />
      </Animated.View>
      <View style={styles.castPlate}>
        <View style={styles.castRow}>
          <Text style={styles.castName} numberOfLines={1}>
            {cast.name}
          </Text>
          <Text style={styles.castTime}>{left.toFixed(1)}s</Text>
        </View>
        <View style={styles.castBar}>
          <Animated.View style={[styles.castFill, fill]} />
        </View>
      </View>
    </View>
  );
}

/** Player strip: portrait, name, level, status effects, HP with numbers. */
export function PlayerPanel({
  name,
  level,
  hp,
  maxHp,
  portrait,
  effects,
  barWidth,
}: {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  portrait: ImageSourcePropType;
  effects: string[];
  barWidth: number;
}) {
  return (
    <View style={styles.player}>
      <Portrait source={portrait} size={58} />
      <View style={styles.playerText}>
        <Text style={styles.playerName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.playerLevel}>
          Lv {level}
          {effects.length > 0 && <Text style={styles.playerEffect}>{'  ' + effects.join(' · ')}</Text>}
        </Text>
      </View>
      <HealthBar hp={hp} maxHp={maxHp} width={barWidth} height={18} color="#6cc035" label={`${hp} / ${maxHp}`} />
    </View>
  );
}

// ─── Modals ────────────────────────────────────────────────────────────────

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <View style={styles.dim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.sheet}>
        <Text style={styles.sheetTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

export function MenuButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.menuBtn, primary && styles.menuBtnPrimary]}>
      <Text style={styles.menuBtnText}>{label}</Text>
    </Pressable>
  );
}

export function PauseMenu({
  onResume,
  onRestart,
  onNew,
  outfit,
  onOutfit,
  onLeave,
}: {
  onResume: () => void;
  onRestart: () => void;
  onNew: () => void;
  outfit: string;
  onOutfit: () => void;
  onLeave: () => void;
}) {
  return (
    <Sheet title="Paused" onClose={onResume}>
      <MenuButton label="Resume" onPress={onResume} primary />
      <MenuButton label="↺ Restart fight" onPress={onRestart} />
      <MenuButton label="⚔ New fight" onPress={onNew} />
      <MenuButton label={`Outfit: ${outfit}`} onPress={onOutfit} />
      <MenuButton label="Leave dungeon" onPress={onLeave} />
    </Sheet>
  );
}

const TONE: Record<LogEntry['tone'], string> = { normal: '#3b2a1e', good: '#2f6b1f', bad: '#9b2a1f', warn: '#b0560f' };

export function BattleLog({ onClose }: { onClose: () => void }) {
  const log = useCombatStore((s) => s.log);
  return (
    <Sheet title="Battle Log" onClose={onClose}>
      <ScrollView style={styles.logScroll} contentContainerStyle={{ paddingBottom: 6 }}>
        {log.length === 0 && <Text style={styles.logEmpty}>Nothing has happened yet. Give it a second.</Text>}
        {[...log].reverse().map((l) => (
          <Text key={l.id} style={styles.logLine}>
            <Text style={styles.logTime}>{formatBattleTime(l.t)} </Text>
            <Text style={{ color: TONE[l.tone] }}>{l.text}</Text>
          </Text>
        ))}
      </ScrollView>
      <MenuButton label="Close" onPress={onClose} primary />
    </Sheet>
  );
}

const shadowText = { textShadowColor: INK, textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 1 } as const;

const styles = StyleSheet.create({
  framed: { borderRadius: 10, backgroundColor: WOOD, borderWidth: 2, borderColor: INK, padding: 3 },
  framedInner: {
    flex: 1,
    borderRadius: 7,
    backgroundColor: TEAL,
    borderWidth: 2,
    borderColor: '#c08a3e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  framedText: { color: colors.gold, fontFamily: 'Bree', fontSize: 22, lineHeight: 26, ...shadowText },
  track: { flexDirection: 'row', alignItems: 'center' },
  trackItem: { flexDirection: 'row', alignItems: 'center' },
  trackLine: { width: 22, height: 4, backgroundColor: '#3c2b24', borderWidth: 1, borderColor: INK },
  trackLineDone: { backgroundColor: '#c99a3a' },
  node: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#2a2a2e',
    borderWidth: 2,
    borderColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { backgroundColor: colors.gold },
  nodeCurrent: { borderColor: '#fff2b0', boxShadow: '0px 0px 8px 2px #ffcc4dcc' },
  nodeText: { color: '#e9d6b0', fontFamily: 'Bree', fontSize: 13, lineHeight: 16 },
  nodeTextDone: { color: INK },
  bossTag: {
    marginLeft: 4,
    backgroundColor: PARCHMENT,
    borderWidth: 1.5,
    borderColor: INK,
    borderRadius: 3,
    paddingHorizontal: 6,
    transform: [{ rotate: '-2deg' }],
  },
  bossTagText: { color: INK, fontFamily: 'Bree', fontSize: 12 },
  portrait: { borderWidth: 3, backgroundColor: '#5a3d2a', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 0px 1px #170f14' },
  bossPanel: { flexDirection: 'row', alignItems: 'center' },
  bossPlate: {
    flex: 1,
    marginRight: -18,
    paddingLeft: 12,
    paddingRight: 26,
    paddingVertical: 6,
    gap: 3,
    backgroundColor: '#123f43ee',
    borderWidth: 2,
    borderColor: '#c08a3e',
    borderRadius: 8,
    boxShadow: '0px 0px 0px 2px #170f14',
  },
  bossName: { color: colors.text, fontFamily: 'Bree', fontSize: 15, ...shadowText },
  bossPortrait: { zIndex: 1 },
  castWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  castIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4a1f5e',
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    boxShadow: '0px 0px 0px 2px #170f14',
  },
  castPlate: {
    flex: 1,
    marginLeft: -14,
    paddingLeft: 20,
    paddingRight: 10,
    paddingVertical: 4,
    backgroundColor: PARCHMENT,
    borderWidth: 2,
    borderColor: INK,
    borderRadius: 4,
    gap: 3,
  },
  castRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  castName: { color: INK, fontFamily: 'Bree', fontSize: 16, flexShrink: 1 },
  castTime: { color: INK, fontFamily: 'Bree', fontSize: 15 },
  castBar: { height: 10, borderRadius: 5, backgroundColor: '#3b2a24', borderWidth: 1.5, borderColor: INK, overflow: 'hidden' },
  castFill: { height: '100%', backgroundColor: '#f07a1a' },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  playerText: { width: 130 },
  playerName: { color: colors.text, fontFamily: 'Bree', fontSize: 15, ...shadowText },
  playerLevel: { color: '#efdbb8', fontFamily: 'Bree', fontSize: 13 },
  playerEffect: { color: '#ffe27a' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040acc', alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  sheet: {
    width: '84%',
    maxWidth: 380,
    maxHeight: '75%',
    backgroundColor: PARCHMENT,
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 10,
    padding: 14,
    gap: 8,
    boxShadow: '0px 0px 0px 4px #6b4325',
  },
  sheetTitle: { color: INK, fontFamily: 'Bree', fontSize: 24, textAlign: 'center', marginBottom: 4 },
  menuBtn: {
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#ffdfa5',
    borderWidth: 2,
    borderColor: INK,
    alignItems: 'center',
  },
  menuBtnPrimary: { backgroundColor: colors.gold },
  menuBtnText: { color: INK, fontFamily: 'Bree', fontSize: 16 },
  logScroll: { maxHeight: 360 },
  logEmpty: { color: '#6b5440', fontStyle: 'italic', textAlign: 'center', paddingVertical: 12 },
  logLine: { fontSize: 13, lineHeight: 19 },
  logTime: { color: '#8a7058', fontFamily: 'Bree' },
});

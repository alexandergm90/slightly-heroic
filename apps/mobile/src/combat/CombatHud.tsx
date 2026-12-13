import { isValidElement, useEffect, type ReactElement, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { formatBattleTime, useCombatStore, type Cast, type LogEntry } from '../stores/combatStore';
import { colors } from '../theme';
import { HealthBar } from './CombatOverlay';

import { ui } from './art/ui';
import { NineSlice, fillImage } from './NineSlice';

const INK = '#170f14';

export function FramedButton({ label, onPress, size = 46 }: { label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '‹' ? 'Back' : label === 'Ⅱ' ? 'Pause' : label}
      onPress={onPress}
      hitSlop={8}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <>
          <Image source={pressed ? ui.btn_square_down : ui.btn_square} style={fillImage} />
          {label === '‹' || label === 'Ⅱ' ? (
            <Image source={label === '‹' ? ui.icon_back : ui.icon_pause} style={{ width: 24, height: 24, marginTop: pressed ? 3 : 0 }} />
          ) : (
            <Text style={styles.framedText}>{label}</Text>
          )}
        </>
      )}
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
export function RoomTrack({ rooms, onPick, compact }: { rooms: Room[]; onPick: (key: string) => void; compact?: boolean }) {
  return (
    <View style={styles.track}>
      {rooms.map((r, i) => (
        <View key={r.key} style={styles.trackItem}>
          {i > 0 && <Image source={ui.track_link} style={{ width: compact ? 6 : 22, height: 6, opacity: rooms[i - 1]!.done ? 1 : 0.6 }} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={r.boss ? 'Boss' : r.label}
            accessibilityState={{ selected: r.current }}
            onPress={() => onPick(r.key)}
            hitSlop={6}
            style={[styles.node, r.current && styles.nodeCurrent]}
          >
            <Image
              source={r.boss ? ui.node_boss : r.current ? ui.node_current : r.done ? ui.node_cleared : ui.node_locked}
              style={{ position: 'absolute', width: r.boss || r.current ? 30 : 26, height: r.boss || r.current ? 30 : 26 }}
            />
            {!r.boss && (!r.done || r.current) && <Text style={[styles.nodeText, r.current && styles.nodeTextDone]}>{i + 1}</Text>}
          </Pressable>
          {r.boss && (
            <View style={styles.bossTag}>
              <NineSlice name="tag_boss" />
              <Text style={styles.bossTagText}>Boss</Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

// ─── Portraits & panels ────────────────────────────────────────────────────

function PortraitFrame({ children, size, ring = colors.gold }: { children: ReactNode; size: number; ring?: string }) {
  const inner = size - 7;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: inner,
          height: inner,
          borderRadius: inner / 2,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: ring,
        }}
      >
        {children}
      </View>
      <Image source={size === 58 ? ui.portrait_ring_small : ui.portrait_ring} style={fillImage} />
    </View>
  );
}

export function Portrait({ source, size, ring = colors.gold }: { source: ImageSourcePropType; size: number; ring?: string }) {
  return (
    <PortraitFrame size={size} ring={ring}>
      <Image source={source} style={{ width: size - 6, height: size - 6 }} />
    </PortraitFrame>
  );
}

/** Framed boss panel across the top of the scene: name, HP with numbers, portrait. */
export function BossPanel({
  name,
  hp,
  maxHp,
  portrait,
  width,
}: {
  name: string;
  hp: number;
  maxHp: number;
  portrait: ImageSourcePropType;
  width: number;
}) {
  const barW = width - 96;
  return (
    <View pointerEvents="none" style={[styles.bossPanel, { width }]}>
      <View style={styles.bossPlate}>
        <NineSlice name="panel_boss" />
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
  const glow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.06 }] }));
  return (
    <View pointerEvents="none" style={styles.castWrap}>
      <Animated.View style={[styles.castIcon, glow]}>
        <Image source={ui.medallion_cast} style={fillImage} />
        <Image source={icon} style={{ width: 34, height: 34 }} resizeMode="contain" />
      </Animated.View>
      <View style={styles.castPlate}>
        <NineSlice name="banner_cast" />
        <View style={styles.castRow}>
          <Text style={styles.castName} numberOfLines={1}>
            {cast.name}
          </Text>
          <Text style={styles.castTime}>{left.toFixed(1)}s</Text>
        </View>
        <View style={styles.castBar}>
          <NineSlice name="bar_frame" />
          <View style={styles.castTrack}>
            <Animated.View style={[styles.castFill, fill]}>
              <Image source={ui.bar_fill_orange} style={fillImage} resizeMode="stretch" />
            </Animated.View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Status badges: red rim = debuff, green rim = buff. Placeholders until the painted set lands. */
export const STATUS_ICONS: Record<string, number> = {
  stunned: require('../../assets/art/status/stunned.png'),
  burn: require('../../assets/art/status/burn.png'),
  chill: require('../../assets/art/status/chill.png'),
  blind: require('../../assets/art/status/blind.png'),
  evasive: require('../../assets/art/status/evasive.png'),
  barrier: require('../../assets/art/status/barrier.png'),
  empowered: require('../../assets/art/status/empowered.png'),
  hasted: require('../../assets/art/status/hasted.png'),
  fortified: require('../../assets/art/status/fortified.png'),
  bleed: require('../../assets/art/status/bleed.png'),
  poison: require('../../assets/art/status/poison.png'),
  vulnerable: require('../../assets/art/status/vulnerable.png'),
  weakened: require('../../assets/art/status/weakened.png'),
  focused: require('../../assets/art/status/focused.png'),
  lifesteal: require('../../assets/art/status/lifesteal.png'),
  grudge: require('../../assets/art/status/grudge.png'),
};

/** Player strip: portrait, name, level, status badges, HP with numbers. */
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
  portrait: ImageSourcePropType | ReactElement;
  /** Active status ids (stunned, burn, chill, blind, evasive, barrier). */
  effects: string[];
  barWidth: number;
}) {
  return (
    <View style={styles.player}>
      {isValidElement(portrait) ? (
        <PortraitFrame size={58}>{portrait}</PortraitFrame>
      ) : (
        <Portrait source={portrait} size={58} />
      )}
      <View style={styles.playerText}>
        <Text style={styles.playerName} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.levelRow}>
          <Text style={styles.playerLevel}>Lv {level}</Text>
          {effects.map((id) =>
            STATUS_ICONS[id] ? (
              <Image key={id} accessibilityLabel={`Status: ${id}`} source={STATUS_ICONS[id]} style={styles.statusIcon} />
            ) : (
              <Text key={id} style={styles.playerEffect}>
                {id}
              </Text>
            ),
          )}
        </View>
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
        <NineSlice name="sheet_parchment" />
        <Text style={styles.sheetTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

export function MenuButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.menuBtn}>
      <NineSlice name={primary ? 'btn_menu_primary' : 'btn_menu'} />
      <Text style={styles.menuBtnText}>{label}</Text>
    </Pressable>
  );
}

export function PauseMenu({
  onResume,
  onRestart,
  onNew,
  dev,
  onLeave,
}: {
  onResume: () => void;
  onRestart: () => void;
  onNew?: () => void;
  /** Playground-only switches (class, outfit, ability FX preview). */
  dev?: {
    outfit: string;
    onOutfit: () => void;
    tier: string;
    onTier: () => void;
    heroClass: string;
    onClass: () => void;
  };
  onLeave: () => void;
}) {
  return (
    <Sheet title="Paused" onClose={onResume}>
      <MenuButton label="Resume" onPress={onResume} primary />
      <MenuButton label="↺ Restart fight" onPress={onRestart} />
      {onNew && <MenuButton label="⚔ New fight" onPress={onNew} />}
      {dev && (
        <>
          <MenuButton label={`Class: ${dev.heroClass}`} onPress={dev.onClass} />
          <MenuButton label={`Outfit: ${dev.outfit}`} onPress={dev.onOutfit} />
          <MenuButton label={`Ability FX: ${dev.tier[0]!.toUpperCase() + dev.tier.slice(1)}`} onPress={dev.onTier} />
        </>
      )}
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
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statusIcon: { width: 22, height: 22 },
  framedText: { color: colors.gold, fontFamily: 'Bree', fontSize: 22, lineHeight: 26, ...shadowText },
  track: { flexDirection: 'row', alignItems: 'center' },
  trackItem: { flexDirection: 'row', alignItems: 'center' },
  node: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  nodeCurrent: { borderRadius: 13, boxShadow: '0px 0px 8px 3px #ffbd24' },
  nodeText: { color: '#e9d6b0', fontFamily: 'Bree', fontSize: 13, lineHeight: 16 },
  nodeTextDone: { color: INK },
  bossTag: { marginLeft: 4, paddingHorizontal: 8, paddingVertical: 2, transform: [{ rotate: '-2deg' }] },
  bossTagText: { color: INK, fontFamily: 'Bree', fontSize: 12 },
  bossPanel: { flexDirection: 'row', alignItems: 'center' },
  bossPlate: {
    flex: 1,
    marginRight: -18,
    paddingLeft: 15,
    paddingRight: 26,
    paddingVertical: 8,
    gap: 3,
  },
  bossName: { color: colors.text, fontFamily: 'Bree', fontSize: 15, ...shadowText },
  bossPortrait: { zIndex: 1 },
  castWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  castIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  castPlate: { flex: 1, marginLeft: -14, paddingLeft: 20, paddingRight: 14, paddingVertical: 6, gap: 3 },
  castRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  castName: { color: INK, fontFamily: 'Bree', fontSize: 16, flexShrink: 1 },
  castTime: { color: INK, fontFamily: 'Bree', fontSize: 15 },
  castBar: { height: 10 },
  castTrack: { ...StyleSheet.absoluteFill, left: 3, right: 3, top: 1.5, bottom: 1.5, borderRadius: 2, overflow: 'hidden' },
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
    padding: 21,
    gap: 8,
  },
  sheetTitle: { color: INK, fontFamily: 'Bree', fontSize: 24, textAlign: 'center', marginBottom: 4 },
  menuBtn: { paddingVertical: 12, alignItems: 'center' },
  menuBtnText: { color: INK, fontFamily: 'Bree', fontSize: 16 },
  logScroll: { maxHeight: 360, flexShrink: 1 },
  logEmpty: { color: '#6b5440', fontStyle: 'italic', textAlign: 'center', paddingVertical: 12 },
  logLine: { fontFamily: 'Bree', fontSize: 13, lineHeight: 19 },
  logTime: { color: '#8a7058', fontFamily: 'Bree' },
});

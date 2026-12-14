import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { dungeonRoom, ENEMIES, type DungeonDef } from '@slightly-heroic/game-data';
import type { DungeonRoomDto, DungeonRunDto } from '@slightly-heroic/shared';
import { Portrait } from '../combat/CombatHud';
import { NineSlice } from '../combat/NineSlice';
import { ui } from '../combat/art/ui';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { Lineup, type FigureSpot } from './Figure';
import { dungeonIcons } from './icons';
import { Panel } from './Overview';
import { DUNGEON_ART, enemyPortrait, Fade } from './ui';

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };
const SCENE_H = 210;

const KIND_TAG: Partial<Record<DungeonRoomDto['kind'], { label: string; color: string }>> = {
  elite: { label: 'Elite', color: '#ff7a6a' },
  miniboss: { label: 'Checkpoint · mini-boss', color: '#d9a8ff' },
  boss: { label: 'Boss', color: '#ffd45c' },
  event: { label: 'Something happens', color: '#9cc3ff' },
};

/** Where the enemies stand in the scene: the first in front, the rest staggered behind. */
function spotsFor(def: DungeonDef, room: DungeonRoomDto, w: number): FigureSpot[] {
  const enemies = dungeonRoom(def, room.id)?.enemies ?? [];
  const n = enemies.length;
  const big = room.kind === 'boss' ? 1.25 : room.kind === 'miniboss' ? 1.12 : 1;
  return enemies.map((e, i) => {
    const rankSize = e.rank === 'miniboss' ? 1.3 : e.rank === 'elite' ? 1.12 : 1;
    const x = n === 1 ? w * 0.62 : w * (0.42 + (0.44 * i) / (n - 1));
    const feet = SCENE_H - 18 - (i % 2) * 14;
    return { enemy: e.key, name: e.name, x, feet, height: SCENE_H * 0.5 * rankSize * big };
  });
}

/**
 * What you're up against next: the room as a scene, its enemies standing in it, the room's name,
 * who's there at what level, and the big button.
 */
export function EncounterCard({
  def,
  run,
  onFight,
  busy,
  children,
}: {
  def: DungeonDef;
  run: DungeonRunDto;
  onFight: () => void;
  busy: boolean;
  /** An event room's panel, in place of the enemy list and Fight. */
  children?: React.ReactNode;
}) {
  const [w, setW] = useState(0);
  const room = run.rooms[run.room]!;
  const tag = KIND_TAG[room.kind];
  const art = DUNGEON_ART[def.key];
  const roomDef = dungeonRoom(def, room.id);
  const showFoes = room.kind !== 'event' || run.event?.moment === null;
  return (
    <View style={{ gap: 0 }}>
      <View style={styles.scene} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {art ? <Image source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" /> : null}
        {showFoes && w > 0 && <Lineup spots={spotsFor(def, room, w)} width={w} height={SCENE_H} style={StyleSheet.absoluteFill} />}
        {room.kind === 'event' && !showFoes && (
          <Animated.Image entering={ZoomIn.springify()} source={dungeonIcons.node_event} style={styles.eventMark} />
        )}
        <Fade width={w} height={SCENE_H} horizontal={false} stops={[0, 0.45, 1]} colors={['#120b08aa', '#120b0800', '#120b08cc']} />
        <View style={styles.sceneTop}>
          <Text style={styles.roomOf}>
            Room {run.room + 1} of {run.rooms.length}
          </Text>
          {tag && <Text style={[styles.kindTag, { color: tag.color }]}>{tag.label}</Text>}
        </View>
        <Text style={styles.roomName}>{room.name}</Text>
        <View style={styles.sceneFrame} pointerEvents="none" />
      </View>
      <Panel style={styles.below}>
        <Text style={styles.desc}>{room.description}</Text>
        {children ?? (
          <>
            <View style={styles.foes}>
              {(roomDef?.enemies ?? []).map((e, i) => {
                const p = enemyPortrait(e.key);
                return (
                  <View key={`${e.id}${i}`} style={styles.foe}>
                    {p ? <Portrait source={p} size={34} /> : null}
                    <View>
                      <Text style={styles.foeName}>{e.name ?? ENEMIES[e.key].name}</Text>
                      <Text style={styles.foeLine}>
                        Lv {room.level + (run.foeLevels || 0)}
                        {e.rank === 'elite' ? ' · Elite' : e.rank === 'miniboss' ? ' · Mini-boss' : room.kind === 'boss' ? ' · Boss' : ''}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onFight} style={({ pressed }) => [styles.fight, busy && { opacity: 0.5 }, pressed && { transform: [{ translateY: 2 }] }]}>
              <NineSlice name="cc_begin" />
              <Text style={styles.fightText}>{room.kind === 'boss' ? '⚔  Face the boss' : '⚔  Fight'}</Text>
            </Pressable>
          </>
        )}
      </Panel>
    </View>
  );
}

/**
 * The run as a track, top to bottom: cleared rooms ticked off, the current one lit up, the rest
 * with who's waiting (elites flagged red, the checkpoint a campfire, events a question mark, the
 * boss a crown).
 */
export function RunTrack({ def, run }: { def: DungeonDef; run: DungeonRunDto }) {
  return (
    <Panel style={{ gap: 0, paddingVertical: 10 }}>
      {run.rooms.map((r, i) => {
        const done = i < run.room;
        const now = i === run.room;
        const last = i === run.rooms.length - 1;
        return (
          <View key={r.id} style={styles.trackRow}>
            <View style={styles.trackRail}>
              {i > 0 && <View style={[styles.railLine, styles.railTop, (done || now) && styles.railDone]} />}
              {!last && <View style={[styles.railLine, styles.railBottom, done && styles.railDone]} />}
              <TrackNode room={r} enemy={dungeonRoom(def, r.id)?.enemies[0]?.key} done={done} now={now} />
            </View>
            <View style={[styles.trackBody, now && styles.trackNow]}>
              <Text style={[styles.trackName, done && styles.trackDone]} numberOfLines={1}>
                {r.name}
              </Text>
              <Text style={styles.trackSub} numberOfLines={1}>
                {done ? 'Cleared' : r.kind === 'event' ? 'Something is going on in there' : r.enemies.join(', ')}
              </Text>
            </View>
            {!done && <Text style={styles.trackLevel}>Lv {r.level}</Text>}
          </View>
        );
      })}
    </Panel>
  );
}

function TrackNode({ room, enemy, done, now }: { room: DungeonRoomDto; enemy?: string; done: boolean; now: boolean }) {
  if (done) {
    return (
      <View style={styles.node}>
        <View style={styles.doneDisc}>
          <Text style={styles.doneTick}>✓</Text>
        </View>
      </View>
    );
  }
  const special =
    room.kind === 'boss' ? ui.node_boss : room.kind === 'event' ? dungeonIcons.node_event : room.kind === 'miniboss' ? dungeonIcons.node_camp : null;
  const portrait = !special && enemy ? enemyPortrait(enemy) : undefined;
  return (
    <View style={[styles.node, now && styles.nodeNow]}>
      {special ? (
        <Image source={special} style={{ width: 34, height: 34 }} />
      ) : portrait ? (
        <Portrait source={portrait} size={34} />
      ) : (
        <Image source={ui.node_locked} style={{ width: 30, height: 30 }} />
      )}
      {room.kind === 'elite' && <Image source={dungeonIcons.badge_elite} style={styles.eliteBadge} />}
    </View>
  );
}

/** Giving up is a quiet link under the run, behind a confirmation. */
export function AbandonDialog({ name, onAbandon, onClose, busy }: { name: string; onAbandon: () => void; onClose: () => void; busy: boolean }) {
  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.dim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Keep going" />
      <View style={styles.dialog}>
        <NineSlice name="sheet_parchment" />
        <Text style={styles.dialogTitle}>Abandon {name}?</Text>
        <Text style={styles.dialogText}>The run ends here and the key stays spent. Everything you earned so far is yours to keep.</Text>
        <View style={styles.dialogButtons}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.dialogBtn}>
            <NineSlice name="cc_begin" />
            <Text style={styles.fightText}>Keep going</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onAbandon} style={[styles.dialogBtn, busy && { opacity: 0.5 }]}>
            <NineSlice name="btn_menu" />
            <Text style={styles.abandonText}>Abandon run</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: {
    height: SCENE_H,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#2c1f17',
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: '#e9b949',
  },
  sceneTop: { position: 'absolute', top: 10, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
  roomOf: { fontFamily: BREE, fontSize: 13, color: '#f3e4c2', ...shadow },
  kindTag: { fontFamily: BREE, fontSize: 13, ...shadow },
  roomName: { position: 'absolute', left: 14, bottom: 10, fontFamily: BREE, fontSize: 24, color: C.cream, ...shadow },
  sceneFrame: { ...StyleSheet.absoluteFill, borderTopLeftRadius: 11, borderTopRightRadius: 11, borderWidth: 1, borderBottomWidth: 0, borderColor: '#fff3c955' },
  eventMark: { position: 'absolute', alignSelf: 'center', top: SCENE_H / 2 - 44, width: 88, height: 88 },
  below: { marginTop: -4, gap: 10 },
  desc: { fontFamily: BREE, fontSize: 14.5, lineHeight: 20, color: C.inkSoft, fontStyle: 'italic' },
  foes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  foe: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foeName: { fontFamily: BREE, fontSize: 14, color: C.ink },
  foeLine: { fontFamily: BREE, fontSize: 12, color: C.muted },
  fight: { height: 54, alignItems: 'center', justifyContent: 'center' },
  fightText: { fontFamily: BREE, fontSize: 20, color: C.onGold, ...onGoldShadow },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50 },
  trackRail: { width: 40, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  railLine: { position: 'absolute', width: 4, left: 18, backgroundColor: '#5a3a2240' },
  railTop: { top: 0, height: '50%' },
  railBottom: { bottom: 0, height: '50%' },
  railDone: { backgroundColor: '#4f8a2c' },
  node: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  nodeNow: { borderWidth: 3, borderColor: '#ffd45c', shadowColor: '#ffd45c', shadowOpacity: 0.9, shadowRadius: 8, backgroundColor: '#ffd45c55' },
  doneDisc: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#4f8a2c', borderWidth: 2, borderColor: '#2a4d16', alignItems: 'center', justifyContent: 'center' },
  doneTick: { fontFamily: BREE, fontSize: 16, color: '#f3ffe0', lineHeight: 18 },
  eliteBadge: { position: 'absolute', right: -4, bottom: -3, width: 18, height: 18 },
  trackBody: { flex: 1, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  trackNow: { backgroundColor: '#ffd45c40', borderWidth: 1.5, borderColor: '#d9a032' },
  trackName: { fontFamily: BREE, fontSize: 15, color: C.ink },
  trackDone: { color: C.muted },
  trackSub: { fontFamily: BREE, fontSize: 12, color: C.muted },
  trackLevel: { fontFamily: BREE, fontSize: 13, color: C.muted, minWidth: 34, textAlign: 'right' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#0d0806bb', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 20 },
  dialog: { width: '100%', maxWidth: 360, padding: 20, gap: 10 },
  dialogTitle: { fontFamily: BREE, fontSize: 21, color: C.ink, textAlign: 'center' },
  dialogText: { fontFamily: BREE, fontSize: 14.5, lineHeight: 20, color: C.inkSoft, textAlign: 'center' },
  dialogButtons: { gap: 8, marginTop: 4 },
  dialogBtn: { height: 48, alignItems: 'center', justifyContent: 'center' },
  abandonText: { fontFamily: BREE, fontSize: 17, color: '#a33a2a' },
});

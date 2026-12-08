import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Canvas, Group, Oval, useClock } from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { CombatEvent } from '@slightly-heroic/combat';
import { useCombatStore } from '../stores/combatStore';
import { useDevCharacter } from '../stores/devCharacterStore';
import { colors } from '../theme';
import {
  MELEE_IMPACT_MS,
  playDeath,
  playHit,
  playMeleeAttack,
  playVictory,
  resetPuppet,
  usePuppetAnim,
  type PuppetAnim,
} from './animations';
import { CaveBackground, CaveForeground } from './CaveBackground';
import { FloatingNumber, HealthBar, OutcomeBanner } from './CombatOverlay';
import { Puppet } from './Puppet';
import { GOBLIN_RIG, HERO_RIG, type PuppetRig } from './rigs';

const HERO_ID = 'hero';
const ENEMY_ID = 'goblin_1';

/** A visual cue derived from an engine event, scheduled on the playback clock. */
type Cue =
  | { at: number; kind: 'swing'; sourceId: string }
  | { at: number; kind: 'event'; event: CombatEvent };

function buildCues(events: readonly CombatEvent[]): Cue[] {
  const cues: Cue[] = [];
  for (const e of events) {
    if (e.type === 'ATTACK') {
      // Start the swing early so the weapon connects exactly at the event time.
      cues.push({ at: Math.max(0, e.timestamp - MELEE_IMPACT_MS), kind: 'swing', sourceId: e.sourceId });
      cues.push({ at: e.timestamp, kind: 'event', event: e });
    } else if (e.type === 'BATTLE_END') {
      // Let the death animation breathe before the verdict.
      cues.push({ at: e.timestamp + 900, kind: 'event', event: e });
    } else {
      cues.push({ at: e.timestamp, kind: 'event', event: e });
    }
  }
  // Stable sort keeps engine order for equal times.
  return cues.map((c, i) => ({ c, i })).sort((a, b) => a.c.at - b.c.at || a.i - b.i).map(({ c }) => c);
}

export function CombatPlayground() {
  const insets = useSafeAreaInsets();
  const { runId, seed, result, hp, maxHp, names, floaters, outcome, start, applyAttack, removeFloater, finish } =
    useCombatStore();
  const hero = useDevCharacter();

  const [scene, setScene] = useState({ w: 0, h: 0 });
  const onSceneLayout = (e: LayoutChangeEvent) =>
    setScene({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const clock = useClock();
  const heroAnim = usePuppetAnim();
  const enemyAnim = usePuppetAnim();
  const anims: Record<string, PuppetAnim> = useMemo(
    () => ({ [HERO_ID]: heroAnim, [ENEMY_ID]: enemyAnim }),
    [heroAnim, enemyAnim],
  );

  const shake = useSharedValue(0);
  const shakeTransform = useDerivedValue(() => [{ translateX: shake.value }]);

  // ── Layout ──────────────────────────────────────────────────────────────
  const groundY = scene.h * 0.8;
  const sceneScale = scene.h > 0 ? Math.min((scene.h * 0.42) / HERO_RIG.height, scene.w / 330) : 1;
  const heroX = scene.w * 0.3;
  const enemyX = scene.w * 0.65;
  const approach = Math.max(0, enemyX - heroX - 62 * sceneScale);
  const headY = (rig: PuppetRig) => groundY - rig.height * rig.scale * sceneScale - 26;
  const screenPos: Record<string, { x: number; y: number }> = {
    [HERO_ID]: { x: heroX, y: headY(HERO_RIG) },
    [ENEMY_ID]: { x: enemyX, y: headY(GOBLIN_RIG) },
  };

  // ── Playback: walk the precomputed event log in real time ───────────────
  const cues = useMemo(() => buildCues(result.events), [result]);
  useEffect(() => {
    const fire = (cue: Cue) => {
      if (cue.kind === 'swing') {
        const a = anims[cue.sourceId];
        if (a) playMeleeAttack(a);
        return;
      }
      const e = cue.event;
      switch (e.type) {
        case 'ATTACK': {
          const target = anims[e.targetId];
          if (target) playHit(target, e.critical);
          shake.value = withSequence(
            withTiming(e.critical ? 7 : 3, { duration: 30 }),
            withTiming(e.critical ? -6 : -3, { duration: 40 }),
            withTiming(0, { duration: 60 }),
          );
          applyAttack(e);
          break;
        }
        case 'DEATH': {
          const a = anims[e.targetId];
          if (a) playDeath(a);
          break;
        }
        case 'BATTLE_END': {
          const winner = e.outcome === 'victory' ? anims[HERO_ID] : e.outcome === 'defeat' ? anims[ENEMY_ID] : null;
          if (winner) playVictory(winner);
          finish(e.outcome);
          break;
        }
      }
    };

    resetPuppet(heroAnim);
    resetPuppet(enemyAnim);
    let i = 0;
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const elapsed = performance.now() - t0;
      while (i < cues.length && cues[i]!.at <= elapsed) fire(cues[i++]!);
      if (i < cues.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runId, cues, anims, heroAnim, enemyAnim, shake, applyAttack, finish]);

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Top HUD — 10% */}
      <View style={[styles.hud, { flex: 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <View style={styles.portrait}>
          <Text style={styles.portraitText}>🍲</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroName}>{hero.name}</Text>
          <Text style={styles.dim}>Level {hero.level}</Text>
        </View>
        <Text style={styles.gold}>{hero.gold} gold</Text>
      </View>

      {/* Dungeon header — 8% */}
      <View style={[styles.header, { flex: 8 }]}>
        <Text style={styles.dungeon}>The Questionable Caverns</Text>
        <Text style={styles.dim}>Combat playground · seed {seed}</Text>
      </View>

      {/* Combat scene — 48% */}
      <View style={{ flex: 48 }} onLayout={onSceneLayout}>
        {scene.w > 0 && (
          <>
            <Canvas style={StyleSheet.absoluteFill}>
              <Group transform={shakeTransform}>
                <CaveBackground width={scene.w} height={scene.h} groundY={groundY} clock={clock} />
                <Shadow anim={heroAnim} x={heroX} y={groundY} facing={1} approach={approach} scale={sceneScale} />
                <Shadow anim={enemyAnim} x={enemyX} y={groundY} facing={-1} approach={approach} scale={sceneScale * 0.9} />
                <Puppet
                  rig={GOBLIN_RIG}
                  anim={enemyAnim}
                  clock={clock}
                  x={enemyX}
                  groundY={groundY}
                  facing={-1}
                  approach={approach}
                  sceneScale={sceneScale}
                />
                <Puppet
                  rig={HERO_RIG}
                  anim={heroAnim}
                  clock={clock}
                  x={heroX}
                  groundY={groundY}
                  facing={1}
                  approach={approach}
                  sceneScale={sceneScale}
                />
                <CaveForeground width={scene.w} height={scene.h} clock={clock} />
              </Group>
            </Canvas>

            {/* Overhead HP bars */}
            {[HERO_ID, ENEMY_ID].map((id) => (
              <View key={id} pointerEvents="none" style={[styles.overhead, { left: screenPos[id]!.x - 30, top: screenPos[id]!.y }]}>
                <HealthBar hp={hp[id] ?? 0} maxHp={maxHp[id] ?? 1} width={60} height={6} />
              </View>
            ))}

            {floaters.map((f) => (
              <FloatingNumber
                key={f.id}
                id={f.id}
                x={screenPos[f.targetId]?.x ?? 0}
                y={(screenPos[f.targetId]?.y ?? 0) - 30}
                text={f.text}
                critical={f.critical}
                onDone={removeFloater}
              />
            ))}

            {outcome && <OutcomeBanner key={runId} outcome={outcome} />}
          </>
        )}
      </View>

      {/* Combat status — 12% */}
      <View style={[styles.status, { flex: 12 }]}>
        {[HERO_ID, ENEMY_ID].map((id) => (
          <View key={id} style={styles.statusCol}>
            <Text style={styles.statusName} numberOfLines={1}>
              {names[id]}
            </Text>
            <HealthBar hp={hp[id] ?? 0} maxHp={maxHp[id] ?? 1} width={150} height={12} />
            <Text style={styles.dim}>
              {hp[id]} / {maxHp[id]}
            </Text>
          </View>
        ))}
      </View>

      {/* Abilities — 15% (Phase 3) */}
      <View style={[styles.abilities, { flex: 15 }]}>
        {['Heavy Swing', 'Shield Bash', 'Second Wind'].map((name) => (
          <View key={name} style={styles.ability}>
            <Text style={styles.abilityText}>{name}</Text>
            <Text style={styles.abilityLock}>soon</Text>
          </View>
        ))}
      </View>

      {/* Controls — 7% */}
      <View style={[styles.controls, { flex: 7 }]}>
        <Pressable style={({ pressed }) => [styles.btn, pressed && styles.pressed]} onPress={() => start(seed)}>
          <Text style={styles.btnText}>↺ Replay seed</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}
          onPress={() => start()}
        >
          <Text style={[styles.btnText, styles.btnPrimaryText]}>⚔ New battle</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Shadow({
  anim,
  x,
  y,
  facing,
  approach,
  scale,
}: {
  anim: PuppetAnim;
  x: number;
  y: number;
  facing: 1 | -1;
  approach: number;
  scale: number;
}) {
  const rx = 30 * scale;
  const ox = useDerivedValue(() => x + facing * anim.lunge.value * approach - rx - facing * anim.dead.value * 30 * scale);
  const w = useDerivedValue(() => rx * 2 * (1 - anim.hop.value / 60) * (1 + anim.dead.value * 1.3));
  return <Oval x={ox} y={y - 5 * scale} width={w} height={10 * scale} color="rgba(0,0,0,0.35)" />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  back: { color: colors.text, fontSize: 34, lineHeight: 36, paddingRight: 4 },
  portrait: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.panelLight,
    borderColor: colors.gold,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitText: { fontSize: 20 },
  heroName: { color: colors.text, fontWeight: '800', fontSize: 16 },
  gold: { color: colors.gold, fontWeight: '800', fontSize: 15 },
  dim: { color: colors.textDim, fontSize: 12 },
  header: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#22192a' },
  dungeon: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
  overhead: { position: 'absolute', width: 60 },
  status: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  statusCol: { alignItems: 'center', gap: 4 },
  statusName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  abilities: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', paddingHorizontal: 8 },
  ability: {
    width: 92,
    height: 72,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.55,
  },
  abilityText: { color: colors.text, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  abilityLock: { color: colors.textDim, fontSize: 10, marginTop: 2 },
  controls: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, alignItems: 'center' },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.panelLight,
    alignItems: 'center',
  },
  btnPrimary: { backgroundColor: colors.gold },
  btnText: { color: colors.text, fontWeight: '800', fontSize: 15 },
  btnPrimaryText: { color: '#2a1a08' },
  pressed: { opacity: 0.8 },
});

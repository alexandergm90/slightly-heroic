import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Canvas, Group, Oval, useClock } from '@shopify/react-native-skia';
import { useShallow } from 'zustand/react/shallow';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { CombatEvent } from '@slightly-heroic/combat';
import { SCENARIOS } from '@slightly-heroic/game-data';
import { getBattle, useCombatStore, type Speed } from '../stores/combatStore';
import { useDevCharacter } from '../stores/devCharacterStore';
import { colors } from '../theme';
import {
  ARROW_FLIGHT_MS,
  cancelAttack,
  fireArrow,
  lungeAndReturn,
  playBlock,
  playBowDraw,
  playCharge,
  playDeath,
  playDodge,
  playEyesWiden,
  playHeal,
  playHit,
  playMeleeSwing,
  playSecondWind,
  playShieldBash,
  playVictory,
  releaseCharge,
  resetPuppet,
  setStunned,
  usePuppetAnim,
  useProjectileAnim,
  walkTo,
  type ProjectileAnim,
  type PuppetAnim,
} from './animations';
import { CaveBackground, CaveForeground } from './CaveBackground';
import { AbilityButton, BossBar, CastBar, FloatingText, HealthBar, OutcomeBanner } from './CombatOverlay';
import { headTop, layoutScene, type SceneLayout, type Slot } from './layout';
import { Arrow } from './Projectile';
import { Puppet } from './Puppet';

const ABILITY_ICONS: Record<string, string> = { heavy_swing: '⚔️', shield_bash: '🛡️', second_wind: '💪' };
const SPEEDS: Speed[] = [1, 2, 3];

export function CombatPlayground() {
  const insets = useSafeAreaInsets();
  // Everything except the 10×/s cooldown clock (`now`), which only the ability bar reads.
  // Re-rendering this whole screen (and the Skia scene) on every tick was the source of the lag.
  const store = useCombatStore(
    useShallow((s) => ({
      runId: s.runId,
      scenario: s.scenario,
      seed: s.seed,
      speed: s.speed,
      auto: s.auto,
      fighters: s.fighters,
      enemyIds: s.enemyIds,
      targetId: s.targetId,
      abilities: s.abilities,
      casts: s.casts,
      stunned: s.stunned,
      floaters: s.floaters,
      outcome: s.outcome,
      start: s.start,
      setSpeed: s.setSpeed,
      setAuto: s.setAuto,
      castAbility: s.castAbility,
      setTarget: s.setTarget,
      removeFloater: s.removeFloater,
      applyEvent: s.applyEvent,
      setNow: s.setNow,
      finish: s.finish,
    })),
  );
  const { runId, scenario, seed, speed, auto, fighters, enemyIds, targetId, abilities, casts, stunned, floaters, outcome } = store;
  const hero = useDevCharacter();

  const [scene, setScene] = useState({ w: 0, h: 0 });
  const onSceneLayout = (e: LayoutChangeEvent) =>
    setScene({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const clock = useClock();
  const battleTime = useSharedValue(0);
  const shake = useSharedValue(0);
  const shakeTransform = useDerivedValue(() => [{ translateX: shake.value }, { translateY: Math.abs(shake.value) * 0.3 }]);

  // Fixed pool of puppets: hero + up to three enemies (hooks can't be dynamic).
  const heroAnim = usePuppetAnim();
  const e0 = usePuppetAnim();
  const e1 = usePuppetAnim();
  const e2 = usePuppetAnim();
  const p0 = useProjectileAnim();
  const p1 = useProjectileAnim();
  const p2 = useProjectileAnim();

  const anims = useMemo(() => {
    const m: Record<string, PuppetAnim> = { hero: heroAnim };
    [e0, e1, e2].forEach((a, i) => {
      if (enemyIds[i]) m[enemyIds[i]] = a;
    });
    return m;
  }, [heroAnim, e0, e1, e2, enemyIds]);
  const arrows = useMemo(() => {
    const m: Record<string, ProjectileAnim> = {};
    [p0, p1, p2].forEach((p, i) => {
      if (enemyIds[i]) m[enemyIds[i]] = p;
    });
    return m;
  }, [p0, p1, p2, enemyIds]);

  const layout: SceneLayout | null = useMemo(
    () =>
      scene.w > 0
        ? layoutScene(
            scene.w,
            scene.h,
            enemyIds.map((id) => ({ id, rig: fighters[id]!.rig, size: fighters[id]!.size })),
          )
        : null,
    // Fighters' rig/size only change with the enemy list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene.w, scene.h, enemyIds],
  );
  const slots = useMemo(() => {
    const m: Record<string, Slot> = {};
    if (layout) {
      m.hero = layout.hero;
      for (const s of layout.enemies) m[s.id] = s;
    }
    return m;
  }, [layout]);

  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const { applyEvent, setNow, finish } = store;

  // ── Playback: run the live engine on a clock and choreograph its events ──
  useEffect(() => {
    const battle = getBattle();
    if (!layout || !battle) return;
    for (const [id, a] of Object.entries(anims)) {
      const s = slots[id];
      if (s) resetPuppet(a, s.x, s.y);
    }

    let engagedWith: string | null = null; // the enemy the hero is standing in front of
    const away = new Set<string>(); // enemies that ran over to the hero
    const sp = () => speedRef.current;
    const heroPos = () => ({ x: heroAnim.posX.value, y: heroAnim.posY.value });
    const frontOf = (id: string) => ({ x: slots[id]!.x - slots[id]!.reach, y: slots[id]!.y });

    const engage = (id: string, windupMs: number) => {
      if (engagedWith === id) return;
      engagedWith = id;
      const spot = frontOf(id);
      const dist = Math.hypot(spot.x - heroAnim.posX.value, spot.y - heroAnim.posY.value);
      walkTo(heroAnim, spot.x, spot.y, Math.min(windupMs * 0.6, 150 + dist * 1.6), sp());
    };
    const bump = (px: number) => {
      shake.value = withSequence(
        withTiming(px, { duration: 30 }),
        withTiming(-px * 0.8, { duration: 45 }),
        withTiming(px * 0.4, { duration: 45 }),
        withTiming(0, { duration: 60 }),
      );
    };

    const handle = (e: CombatEvent) => {
      switch (e.type) {
        case 'WINDUP': {
          const a = anims[e.sourceId];
          if (!a) break;
          const dur = e.impactAt - e.timestamp;
          if (e.sourceId === 'hero') {
            if (e.actionId === 'second_wind') {
              playSecondWind(a, dur, sp());
              break;
            }
            engage(e.targetId, dur);
            if (e.actionId === 'shield_bash') playShieldBash(a, dur, sp());
            else playMeleeSwing(a, dur, sp(), e.actionId === 'heavy_swing' ? 1.6 : 1);
            if (e.critical || e.actionId === 'heavy_swing') playEyesWiden(a, dur, sp());
            break;
          }
          if (e.critical) playEyesWiden(a, dur, sp());
          if (useCombatStore.getState().fighters[e.sourceId]?.style === 'ranged') {
            playBowDraw(a, dur, ARROW_FLIGHT_MS, sp());
            const s = slots[e.sourceId]!;
            const scale = layout.sceneScale * s.size;
            const hp = heroPos();
            fireArrow(
              arrows[e.sourceId]!,
              { x: s.x - 22 * scale, y: s.y - 58 * scale },
              { x: hp.x + 6 * layout.sceneScale, y: hp.y - 60 * layout.sceneScale },
              dur - ARROW_FLIGHT_MS,
              sp(),
            );
            break;
          }
          // Melee enemy: swing in place if the hero is toe-to-toe, otherwise run over and back.
          if (engagedWith !== e.sourceId) {
            const hp = heroPos();
            away.add(e.sourceId);
            lungeAndReturn(a, { x: hp.x + slots[e.sourceId]!.reach, y: hp.y }, slots[e.sourceId]!, dur, 260, sp());
          }
          playMeleeSwing(a, dur, sp(), (slots[e.sourceId]?.size ?? 1) > 1.3 ? 1.3 : 1);
          break;
        }
        case 'CHARGE': {
          const a = anims[e.sourceId];
          if (a) playCharge(a, e.impactAt - e.timestamp, sp());
          break;
        }
        case 'ATTACK': {
          const src = anims[e.sourceId];
          const tgt = anims[e.targetId];
          if (e.kind === 'special' && src) {
            if (engagedWith !== e.sourceId && e.sourceId !== 'hero') {
              const hp = heroPos();
              lungeAndReturn(src, { x: hp.x + slots[e.sourceId]!.reach, y: hp.y }, slots[e.sourceId]!, 160, 300, sp());
            }
            releaseCharge(src, sp());
          }
          if (tgt) {
            if (e.dodged) playDodge(tgt, sp());
            else if (e.blocked) playBlock(tgt, sp());
            else playHit(tgt, sp(), e.kind === 'special' ? 2.2 : e.critical ? 1.7 : e.kind === 'ability' ? 1.4 : 1);
          }
          if (!e.dodged) bump(e.kind === 'special' ? 12 : e.critical ? 8 : e.kind === 'ability' ? 5 : e.blocked ? 1.5 : 3);
          break;
        }
        case 'HEAL': {
          const a = anims[e.targetId];
          if (a) playHeal(a, sp());
          break;
        }
        case 'INTERRUPTED': {
          const a = anims[e.sourceId];
          if (a) cancelAttack(a, sp());
          break;
        }
        case 'STUNNED':
        case 'STUN_END': {
          const a = anims[e.targetId];
          if (a) setStunned(a, e.type === 'STUNNED', sp());
          break;
        }
        case 'TARGET_CHANGED': {
          // Walk over to the new target right away if we were already fighting someone.
          if (engagedWith && engagedWith !== e.targetId) {
            engagedWith = null;
            engage(e.targetId, 700);
          }
          break;
        }
        case 'DEATH': {
          const a = anims[e.targetId];
          if (a) playDeath(a, sp());
          if (engagedWith === e.targetId) engagedWith = null;
          break;
        }
        case 'BATTLE_END': {
          const outcomeNow = e.outcome;
          setTimeout(() => {
            if (outcomeNow === 'victory') playVictory(heroAnim);
            else if (outcomeNow === 'defeat') {
              for (const id of Object.keys(anims)) if (id !== 'hero' && (useCombatStore.getState().fighters[id]?.hp ?? 0) > 0) playVictory(anims[id]!);
            }
            finish(outcomeNow);
          }, 900 / sp());
          break;
        }
      }
      applyEvent(e);
    };

    let raf = 0;
    let last = performance.now();
    let t = battle.time;
    let lastTick = 0; // wall clock, so 3× speed doesn't triple React updates
    battleTime.value = t;
    const tick = () => {
      const wall = performance.now();
      // Clamp big gaps (backgrounded tab) so a fight doesn't resolve in one frame.
      t += Math.min(100, wall - last) * speedRef.current;
      last = wall;
      battleTime.value = t;
      for (const e of battle.advanceTo(t)) handle(e);
      if (wall - lastTick >= 200) {
        lastTick = wall;
        setNow(t);
      }
      if (!battle.finished) raf = requestAnimationFrame(tick);
      else setNow(t);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Restart on a new battle or when the scene is laid out again.
  }, [runId, layout, slots, anims, arrows, heroAnim, battleTime, shake, applyEvent, setNow, finish]);

  // ── Derived UI state ─────────────────────────────────────────────────────
  const heroState = fighters.hero!;
  const aliveEnemies = enemyIds.filter((id) => (fighters[id]?.hp ?? 0) > 0);
  const boss = enemyIds.length === 1 && (fighters[enemyIds[0]!]?.size ?? 1) > 1.3 ? fighters[enemyIds[0]!] : undefined;
  const anyCharging = Object.keys(casts).length > 0;
  const fighting = !outcome;

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Top HUD */}
      <View style={[styles.hud, { flex: 9 }]}>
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

      {/* Dungeon header + scenario picker */}
      <View style={[styles.header, { flex: 9 }]}>
        <Text style={styles.dungeon}>The Questionable Caverns</Text>
        <View style={styles.chips}>
          {SCENARIOS.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => store.start({ scenarioKey: s.key })}
              style={[styles.chip, s.key === scenario.key && styles.chipOn]}
            >
              <Text style={[styles.chipText, s.key === scenario.key && styles.chipTextOn]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Combat scene */}
      <View style={{ flex: 52 }} onLayout={onSceneLayout}>
        {layout && (
          <>
            <SceneCanvas
              runId={runId}
              layout={layout}
              anims={anims}
              arrows={arrows}
              clock={clock}
              shakeTransform={shakeTransform}
              w={scene.w}
              h={scene.h}
            />

            {/* Tap an enemy to focus it */}
            {layout.enemies.map((s) => (
              <Follow key={`tap-${s.id}`} anim={anims[s.id]!} dy={0}>
                <Pressable
                  onPress={() => store.setTarget(s.id)}
                  disabled={!fighting || (fighters[s.id]?.hp ?? 0) <= 0}
                  style={{
                    position: 'absolute',
                    left: -34 * layout.sceneScale * s.size,
                    top: headTop(s, layout.sceneScale, 0),
                    width: 68 * layout.sceneScale * s.size,
                    height: -headTop(s, layout.sceneScale, 0),
                  }}
                />
              </Follow>
            ))}

            {/* Overhead: enemy HP bars, target marker, cast bars */}
            {layout.enemies.map((s) => {
              const f = fighters[s.id]!;
              const top = headTop(s, layout.sceneScale, 0) - 14;
              const isTarget = targetId === s.id && aliveEnemies.length > 1 && f.hp > 0;
              return (
                <Follow key={`hud-${s.id}`} anim={anims[s.id]!} dy={top} passThrough>
                  {casts[s.id] && (
                    <View style={{ position: 'absolute', left: -50, top: -30 }}>
                      <CastBar cast={casts[s.id]!} battleTime={battleTime} width={100} />
                    </View>
                  )}
                  {!boss && f.hp > 0 && (
                    <View style={{ position: 'absolute', left: -26 }}>
                      <HealthBar hp={f.hp} maxHp={f.maxHp} width={52} height={5} />
                    </View>
                  )}
                  {isTarget && <Text style={[styles.targetMarker, { top: casts[s.id] ? -44 : -18 }]}>▼</Text>}
                  {stunned[s.id] && f.hp > 0 && <Text style={styles.stunTag}>STUNNED</Text>}
                </Follow>
              );
            })}

            {floaters.map((fl) => {
              const s = slots[fl.targetId];
              const a = anims[fl.targetId];
              if (!s || !a) return null;
              return (
                <Follow key={fl.id} anim={a} dy={headTop(s, layout.sceneScale, 0) - 40} passThrough>
                  <FloatingText id={fl.id} x={0} y={0} text={fl.text} kind={fl.kind} onDone={store.removeFloater} />
                </Follow>
              );
            })}

            {boss && (
              <View style={styles.bossBar} pointerEvents="none">
                <BossBar name={boss.name} hp={boss.hp} maxHp={boss.maxHp} width={scene.w * 0.86} />
              </View>
            )}

            {outcome && <OutcomeBanner key={runId} outcome={outcome} />}
          </>
        )}
      </View>

      {/* Player status */}
      <View style={[styles.status, { flex: 9 }]}>
        <View style={styles.statusTop}>
          <Text style={styles.statusName}>{heroState.name}</Text>
          <Text style={styles.dim}>
            {heroState.hp} / {heroState.maxHp}
          </Text>
        </View>
        <HealthBar hp={heroState.hp} maxHp={heroState.maxHp} width={Math.max(100, scene.w - 24)} height={12} />
        <View style={styles.effects}>
          {stunned.hero && <Text style={styles.effect}>Stunned</Text>}
          {anyCharging && <Text style={[styles.effect, styles.effectWarn]}>Incoming special!</Text>}
          {!stunned.hero && !anyCharging && <Text style={styles.dim}>No active effects</Text>}
        </View>
      </View>

      {/* Abilities */}
      <View style={[styles.abilities, { flex: 13 }]}>
        {abilities.map((a) => (
          <LiveAbilityButton
            key={a.id}
            ability={a}
            battleTime={battleTime}
            icon={ABILITY_ICONS[a.id] ?? '✨'}
            urgent={a.id === 'shield_bash' && anyCharging && !auto}
            disabled={!fighting}
            onPress={() => store.castAbility(a.id)}
          />
        ))}
      </View>

      {/* Controls */}
      <View style={[styles.controls, { flex: 8 }]}>
        <Pressable style={[styles.btn, auto && styles.btnOn]} onPress={() => store.setAuto(!auto)}>
          <Text style={[styles.btnText, auto && styles.btnOnText]}>Auto {auto ? 'ON' : 'OFF'}</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => store.setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}>
          <Text style={styles.btnText}>{speed}× speed</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => store.start({ seed })}>
          <Text style={styles.btnText}>↺ Replay</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={() => store.start()}>
          <Text style={[styles.btnText, styles.btnPrimaryText]}>⚔ New</Text>
        </Pressable>
      </View>
    </View>
  );
}

type ShakeTransform = SharedValue<{ translateX: number }[] | ({ translateX: number } | { translateY: number })[]>;

/**
 * The Skia scene. Memoised: its props only change on a new battle or relayout, so the
 * canvas never re-renders because of HUD updates; all motion runs through shared values.
 */
const SceneCanvas = memo(function SceneCanvas({
  runId,
  layout,
  anims,
  arrows,
  clock,
  shakeTransform,
  w,
  h,
}: {
  runId: number;
  layout: SceneLayout;
  anims: Record<string, PuppetAnim>;
  arrows: Record<string, ProjectileAnim>;
  clock: SharedValue<number>;
  shakeTransform: ShakeTransform;
  w: number;
  h: number;
}) {
  const everyone = [layout.hero, ...layout.enemies];
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={shakeTransform as never}>
        <CaveBackground width={w} height={h} groundY={layout.groundY} clock={clock} />
        {everyone.map((s) => (
          <Shadow key={`sh-${s.id}`} anim={anims[s.id]!} scale={layout.sceneScale * s.size} facing={s.id === 'hero' ? 1 : -1} />
        ))}
        {/* Back-to-front by floor depth. */}
        {[...everyone]
          .sort((a, b) => a.y - b.y)
          .map((s) => (
            <Puppet
              key={`${runId}-${s.id}`}
              rig={s.rig}
              anim={anims[s.id]!}
              clock={clock}
              facing={s.id === 'hero' ? 1 : -1}
              sceneScale={layout.sceneScale}
              size={s.size}
            />
          ))}
        {layout.enemies.map((s) => (arrows[s.id] ? <Arrow key={`ar-${s.id}`} p={arrows[s.id]!} scale={layout.sceneScale} /> : null))}
        <CaveForeground width={w} height={h} clock={clock} />
      </Group>
    </Canvas>
  );
});

/** Ability button that subscribes to the cooldown clock itself, so only the buttons re-render on it. */
function LiveAbilityButton(props: Omit<Parameters<typeof AbilityButton>[0], 'now'>) {
  const now = useCombatStore((s) => s.now);
  return <AbilityButton {...props} now={now} />;
}

/** An absolutely positioned layer that tracks a puppet's feet. */
function Follow({ anim, dy, children, passThrough }: { anim: PuppetAnim; dy: number; children: ReactNode; passThrough?: boolean }) {
  const style = useAnimatedStyle(() => ({
    // Hidden until the puppet has been placed (posX starts at 0).
    opacity: anim.posX.value === 0 ? 0 : 1,
    transform: [{ translateX: anim.posX.value }, { translateY: anim.posY.value + dy }],
  }));
  return (
    <Animated.View pointerEvents={passThrough ? 'none' : 'box-none'} style={[styles.follow, style]}>
      {children}
    </Animated.View>
  );
}

function Shadow({ anim, scale, facing }: { anim: PuppetAnim; scale: number; facing: 1 | -1 }) {
  const rx = 30 * scale;
  const ox = useDerivedValue(() => anim.posX.value - rx - facing * anim.dead.value * 30 * scale);
  const w = useDerivedValue(() => rx * 2 * (1 - anim.hop.value / 60) * (1 + anim.dead.value * 1.3));
  const y = useDerivedValue(() => anim.posY.value - 5 * scale);
  return <Oval x={ox} y={y} width={w} height={10 * scale} color="rgba(0,0,0,0.35)" />;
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.panelLight,
    borderColor: colors.gold,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitText: { fontSize: 19 },
  heroName: { color: colors.text, fontWeight: '800', fontSize: 16 },
  gold: { color: colors.gold, fontWeight: '800', fontSize: 15 },
  dim: { color: colors.textDim, fontSize: 12 },
  header: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#22192a', gap: 6 },
  dungeon: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.textDim, fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#2a1a08' },
  follow: { position: 'absolute', left: 0, top: 0 },
  targetMarker: { position: 'absolute', left: -7, color: colors.gold, fontSize: 14, fontWeight: '900' },
  stunTag: {
    position: 'absolute',
    left: -30,
    top: -14,
    width: 60,
    textAlign: 'center',
    color: '#ffe27a',
    fontSize: 9,
    fontWeight: '900',
  },
  bossBar: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center' },
  status: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  statusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  statusName: { color: colors.text, fontWeight: '800', fontSize: 14 },
  effects: { flexDirection: 'row', gap: 6, minHeight: 16 },
  effect: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: colors.panelLight,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  effectWarn: { backgroundColor: '#7a1f17', color: '#ffd2cc' },
  abilities: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  controls: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, alignItems: 'center' },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.panelLight, alignItems: 'center' },
  btnOn: { backgroundColor: '#3f6b3a' },
  btnOnText: { color: '#e4ffd9' },
  btnPrimary: { backgroundColor: colors.gold },
  btnText: { color: colors.text, fontWeight: '800', fontSize: 13 },
  btnPrimaryText: { color: '#2a1a08' },
});

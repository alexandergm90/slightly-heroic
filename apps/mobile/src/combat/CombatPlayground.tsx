import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Canvas, Group, Oval, useClock, useImage, type SkImage } from '@shopify/react-native-skia';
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
import { ABILITY_RARITY, SCENARIOS, type AbilityRarity } from '@slightly-heroic/game-data';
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
  playCrownSlip,
  playTantrum,
  restoreCrown,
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
import { AbilityButton, FloatingText, HealthBar, OutcomeBanner, SpeechBubble } from './CombatOverlay';
import { BattleLog, BossPanel, CastPanel, FramedButton, PauseMenu, PlayerPanel, RoomTrack } from './CombatHud';
import { camera, EffectsLayer, fx, useCamera, useFxPool, type Camera, type FxPool } from './Effects';
import { dress, HERO_LOADOUTS } from './equipment';
import { HERO_RIG, type PuppetRig } from './rigs';
import { headTop, layoutScene, type SceneLayout, type Slot } from './layout';
import { Arrow } from './Projectile';
import { ArtContext, HeroPortrait, Puppet } from './Puppet';
import { ui } from './art/ui';
import { NineSlice } from './NineSlice';
import { usePartImages } from './art/manifest';
import { useFonts } from 'expo-font';
import { BreeSerif_400Regular } from '@expo-google-fonts/bree-serif';

const ABILITY_ICONS: Record<string, number> = {
  heavy_swing: require('../../assets/art/heavy_swing.png'),
  shield_bash: require('../../assets/art/shield_bash.png'),
  second_wind: require('../../assets/art/second_wind.png'),
};
const SPEEDS: Speed[] = [1, 2, 3];
const ENEMY_PORTRAITS: Record<string, number> = {
  king_grubbert: ui.king_grubbert, goblin: ui.goblin, goblin_archer: ui.goblin_archer,
  goblin_brute: ui.goblin_brute, goblin_guard: ui.goblin_guard, goblin_intern: ui.goblin_intern,
};
const HERO_PORTRAITS: Record<string, number> = {
  cooking_pot_helmet: ui.hero, goblin_supervisor_helmet: ui.hero_leather, grubbert_crown: ui.hero_royal,
};
/** Scene-space y below which overhead UI must stay (the boss bar lives above it). */
const BOSS_BAR_CLEARANCE = 96;
/** One-liners, keyed by event. Enemy lines can be overridden per rig. */
const LINES = {
  heroCrit: ['Ha! Textbook.', 'Did you see that?!', 'I meant to do that.', 'Nailed it!'],
  heroDodge: ['Missed me!', 'Too slow!', 'Whoa, close one.'],
  heroLow: ['This is fine.', 'Just a flesh wound!', 'I had a plan for this...'],
  heroHeal: ['Second wind... or third?', 'Walk it off, walk it off.'],
  heroKill: ['Next!', 'Who\'s next?', 'Slightly heroic!'],
  heroWin: ['Slightly heroic!', 'Put that on my CV.', 'Easy. Mostly.'],
  enemyOuch: ['Ow! My everything!', 'That\'s going in my report!', 'Not the face!'],
  enemyDodge: ['Nyeh nyeh!', 'Missed!', 'Ha! Blind as a mole.'],
  enemyDeath: ['Tell my manager...', 'I quit!', 'Worth it.', 'Ugh, Mondays.'],
  enemyWin: ['Promotion!', 'Who\'s the hero now?', 'Back to work, lads.'],
  internDeath: ['My internship!', 'Do I still get the reference letter?'],
  internOuch: ['Is this in my contract?!', 'I\'m just the intern!'],
  bossLow: ['My royal knees!', 'Guards! GUARDS?!', 'This is treason!'],
  bossDeath: ['This is... inconvenient.'],
  bossWin: ['Long live ME!'],
} as const;
type LineKey = keyof typeof LINES;
const pick = (lines: readonly string[]) => lines[Math.floor(Math.random() * lines.length)]!;
const TIERS: AbilityRarity[] = ['common', 'rare', 'epic'];
const TANTRUM_LINES = ['I AM THE KING!', 'BOW, PEASANT!', 'ROYAL DECREE: OW!', 'MY CAVE! MY RULES!'];

type Images = ReturnType<typeof usePartImages>;
export function CombatPlayground() {
  const [failed, setFailed] = useState(false);
  const onError = (error: Error) => {
    console.warn('Combat art', error);
    setFailed(true);
  };
  const images = usePartImages(onError);
  const mine = useImage(require('../../assets/art/mine.webp'), onError);
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  if ((!fonts && !fontError) || (!failed && (!mine || Object.values(images).some((image) => !image)))) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={styles.dim}>Entering the caverns…</Text>
      </View>
    );
  }
  return <Battle images={failed ? null : images} mine={mine} />;
}

function Battle({ images, mine }: { images: Images | null; mine: SkImage | null }) {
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
      paused: s.paused,
      cleared: s.cleared,
      setPaused: s.setPaused,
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
  const { runId, scenario, seed, speed, auto, fighters, enemyIds, targetId, abilities, casts, stunned, floaters, outcome, paused, cleared } =
    store;
  const [logOpen, setLogOpen] = useState(false);
  // Dev preview: show every hero ability with rare/epic effects.
  const [tierPreview, setTierPreview] = useState(0);
  const tierRef = useRef(tierPreview);
  useEffect(() => {
    tierRef.current = tierPreview;
  }, [tierPreview]);

  // Barks: occasional one-liners in speech bubbles. One at a time, with a cooldown, so they stay special.
  const [bark, setBark] = useState<{ id: number; who: string; text: string; tone: 'shout' | 'meek' } | null>(null);
  const barkState = useRef({ until: 0, next: 0, id: 0, once: new Set<string>() });
  const say = useCallback((who: string, key: LineKey, chance: number, opts: { force?: boolean; once?: string; meek?: boolean } = {}) => {
    const b = barkState.current;
    const now = performance.now();
    if (opts.once && b.once.has(opts.once)) return;
    if (!opts.force && (now < b.next || Math.random() > chance)) return;
    if (opts.once) b.once.add(opts.once);
    const id = ++b.id;
    b.until = now + 1700;
    b.next = now + 3800;
    setBark({ id, who, text: pick(LINES[key]), tone: opts.meek ? 'meek' : 'shout' });
    setTimeout(() => setBark((cur) => (cur?.id === id ? null : cur)), 1700);
  }, []);
  const hero = useDevCharacter();

  const [scene, setScene] = useState({ w: 0, h: 0 });
  const compact = scene.w < 365;
  const onSceneLayout = (e: LayoutChangeEvent) => setScene({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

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
  const fxPool = useFxPool();
  const cam = useCamera();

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
            enemyIds.map((id) => ({
              id,
              rig: fighters[id]!.rig,
              size: fighters[id]!.size,
            })),
          )
        : null,
    // Fighters' rig/size only change with the enemy list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene.w, scene.h, enemyIds],
  );
  // Cosmetic only: swapping gear restyles the hero without restarting the fight.
  const [gear, setGear] = useState(0);
  const heroRig = useMemo(() => dress(HERO_RIG, 'hero', HERO_LOADOUTS[gear]!.loadout), [gear]);
  // Custom faces and colours still need a portrait assembled from the rig.
  const appearance = heroRig.appearance;
  const paintedPortrait =
    !heroRig.skin && !appearance?.tints &&
    appearance?.hair === 'characters/hero/hair' &&
    appearance.beard === 'characters/hero/beard' &&
    appearance.face === 'characters/hero/face'
      ? HERO_PORTRAITS[HERO_LOADOUTS[gear]!.loadout.head ?? '']
      : undefined;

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

    barkState.current.once.clear();
    barkState.current.next = 0;
    const rigOf = (id: string) => useCombatStore.getState().fighters[id]?.rig ?? '';
    const isBoss = (id: string) => !!slots[id]?.rig.tantrums;
    const tierOf = (actionId?: string): AbilityRarity =>
      tierRef.current ? TIERS[tierRef.current]! : ((actionId && ABILITY_RARITY[actionId]) || 'common');
    /** Worried face below 30% HP, plus a one-time "uh oh" line. */
    const checkLow = (id: string, hp: number) => {
      const f = useCombatStore.getState().fighters[id];
      const a = anims[id];
      if (!f || !a) return;
      const low = hp > 0 && hp / f.maxHp < 0.3;
      a.lowHp.value = low ? 1 : 0;
      if (!low) return;
      if (id === 'hero') say('hero', 'heroLow', 1, { once: 'heroLow', meek: true });
      else if (isBoss(id)) say(id, 'bossLow', 1, { once: 'bossLow' });
    };

    let engagedWith: string | null = null; // the enemy the hero is standing in front of
    const away = new Set<string>(); // enemies that ran over to the hero
    const sp = () => speedRef.current;
    const heroPos = () => ({ x: heroAnim.posX.value, y: heroAnim.posY.value });
    const frontOf = (id: string) => ({
      x: slots[id]!.x - slots[id]!.reach,
      y: slots[id]!.y,
    });

    /**
     * Where an enemy that isn't toe-to-toe with the hero runs to for its swing. Each one keeps
     * its own floor depth and queues up a little further back, so a group never piles into one spot.
     */
    const approachSpot = (id: string, hp: { x: number; y: number }) => {
      const s = slots[id]!;
      const rank = Math.max(0, layout.enemies.findIndex((en) => en.id === id));
      return { x: hp.x + s.reach + rank * 24 * layout.sceneScale, y: s.y };
    };
    const engage = (id: string, windupMs: number) => {
      if (engagedWith === id) return;
      engagedWith = id;
      const spot = frontOf(id);
      const dist = Math.hypot(spot.x - heroAnim.posX.value, spot.y - heroAnim.posY.value);
      walkTo(heroAnim, spot.x, spot.y, Math.min(windupMs * 0.6, 150 + dist * 1.6), sp());
    };
    camera.reset(cam);
    let pauseUntil = 0; // wall clock: crit hit-pause holds the battle clock

    /** Where a hit lands on someone: the front of their body, about chest height. */
    const impactPoint = (id: string) => {
      const s = slots[id]!;
      const a = anims[id]!;
      const scale = layout.sceneScale * s.size * s.rig.scale;
      const facing = id === 'hero' ? 1 : -1;
      return {
        x: a.posX.value + facing * 14 * scale,
        y: a.posY.value - s.rig.height * scale * 0.55,
        scale: layout.sceneScale * s.size,
      };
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
            const tier = e.actionId ? tierOf(e.actionId) : 'common';
            if (tier !== 'common') fx.aura(fxPool, a.posX.value, a.posY.value, layout.sceneScale, tier, dur, sp());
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
              {
                x: hp.x + 6 * layout.sceneScale,
                y: hp.y - 60 * layout.sceneScale,
              },
              dur - ARROW_FLIGHT_MS,
              sp(),
            );
            break;
          }
          // Melee enemy: swing in place if the hero is toe-to-toe, otherwise run over and back.
          if (engagedWith !== e.sourceId) {
            const hp = heroPos();
            away.add(e.sourceId);
            lungeAndReturn(a, approachSpot(e.sourceId, hp), slots[e.sourceId]!, dur, 260, sp());
          }
          playMeleeSwing(a, dur, sp(), (slots[e.sourceId]?.size ?? 1) > 1.3 ? 1.3 : 1);
          break;
        }
        case 'CHARGE': {
          const a = anims[e.sourceId];
          const s = slots[e.sourceId];
          if (!a || !s) break;
          if (s.rig.tantrums) {
            playTantrum(a, e.impactAt - e.timestamp, sp());
            // Lean the camera in on the drama.
            const hp = heroPos();
            camera.pushIn(cam, (hp.x + s.x) / 2, s.y - layout.sceneScale * 70, 1.07, 900, sp());
          } else playCharge(a, e.impactAt - e.timestamp, sp());
          break;
        }
        case 'ATTACK': {
          const src = anims[e.sourceId];
          const tgt = anims[e.targetId];
          if (e.kind === 'special' && src) {
            if (engagedWith !== e.sourceId && e.sourceId !== 'hero') {
              const hp = heroPos();
              lungeAndReturn(src, approachSpot(e.sourceId, hp), slots[e.sourceId]!, 160, 300, sp());
            }
            releaseCharge(src, sp());
          }
          const heavy = e.actionId === 'heavy_swing';
          const bash = e.actionId === 'shield_bash';
          const slam = e.kind === 'special' && !!slots[e.sourceId]?.rig.tantrums;
          if (tgt) {
            if (e.dodged) playDodge(tgt, sp());
            else if (e.blocked) playBlock(tgt, sp());
            else
              playHit(tgt, sp(), e.kind === 'special' ? 2.4 : heavy ? 2.1 : e.critical ? 1.7 : bash ? 1.3 : 1, e.critical || slam ? 80 : 0);
          }
          if (!e.dodged && tgt) {
            const at = impactPoint(e.targetId);
            const facing = e.sourceId === 'hero' ? 1 : -1;
            if (slam) {
              const s = slots[e.sourceId]!;
              fx.quake(fxPool, anims[e.sourceId]!.posX.value - 30 * layout.sceneScale, s.y, layout.sceneScale * 1.4, sp());
              fx.spark(fxPool, at.x, at.y, at.scale * 2, sp());
            } else if (heavy) fx.slash(fxPool, at.x, at.y, at.scale * 1.3, facing, sp());
            else if (bash) fx.burst(fxPool, at.x, at.y - 10 * at.scale, at.scale, sp());
            else if (e.kind === 'special') fx.burst(fxPool, at.x, at.y, at.scale * 1.3, sp());
            if (!slam && !bash) fx.spark(fxPool, at.x, at.y, at.scale * (e.blocked ? 0.6 : e.critical ? 1.6 : heavy ? 1.3 : 1), sp());
            const tier = e.sourceId === 'hero' && e.kind === 'ability' ? tierOf(e.actionId) : 'common';
            if (tier !== 'common') fx.rare(fxPool, at.x, at.y, layout.sceneScale, tier, sp());
            if (e.critical) fx.crit(fxPool, at.x, at.y, at.scale, sp());
            if (e.critical || slam) {
              // Hit-pause: hold the battle clock for a beat and punch the camera in.
              pauseUntil = performance.now() + (e.critical ? 150 : 90);
              camera.punch(cam, at.x, at.y, slam ? 0.08 : 0.07, sp());
            }
          }
          if (!e.dodged) bump(slam ? 16 : e.kind === 'special' ? 12 : e.critical ? 12 : heavy ? 6 : bash ? 5 : e.blocked ? 1.5 : 2.5);
          if (!e.dodged) checkLow(e.targetId, e.targetHp);
          // Reactions.
          if (e.dodged) {
            if (e.targetId === 'hero') say('hero', 'heroDodge', 0.35);
            else if (!isBoss(e.targetId)) say(e.targetId, 'enemyDodge', 0.35);
          } else if (e.critical && e.targetHp > 0) {
            if (e.sourceId === 'hero') {
              if (Math.random() < 0.55) say('hero', 'heroCrit', 0.8);
              else if (!isBoss(e.targetId)) say(e.targetId, rigOf(e.targetId) === 'goblin_intern' ? 'internOuch' : 'enemyOuch', 0.8);
            }
          }
          break;
        }
        case 'HEAL': {
          const a = anims[e.targetId];
          if (a) {
            playHeal(a, sp());
            const s = slots[e.targetId]!;
            fx.heal(fxPool, a.posX.value, a.posY.value - 20 * layout.sceneScale, layout.sceneScale * s.size, sp());
            const tier = e.targetId === 'hero' ? tierOf(e.actionId) : 'common';
            if (tier !== 'common') fx.rare(fxPool, a.posX.value, a.posY.value - 55 * layout.sceneScale, layout.sceneScale, tier, sp());
            checkLow(e.targetId, e.targetHp);
            if (e.targetId === 'hero') say('hero', 'heroHeal', 0.4);
          }
          break;
        }
        case 'INTERRUPTED': {
          const a = anims[e.sourceId];
          if (a) cancelAttack(a, sp());
          if (e.kind === 'special' && slots[e.sourceId]?.rig.tantrums) camera.relax(cam, sp());
          break;
        }
        case 'STUNNED':
        case 'STUN_END': {
          const a = anims[e.targetId];
          if (!a) break;
          setStunned(a, e.type === 'STUNNED', sp());
          // Kings take interruptions personally: the crown drops over his eyes.
          if (slots[e.targetId]?.rig.tantrums) {
            if (e.type === 'STUNNED') playCrownSlip(a, sp());
            else restoreCrown(a, sp());
          }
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
          if (slots[e.targetId]?.rig.tantrums) camera.relax(cam, sp());
          if (a) a.lowHp.value = 0;
          if (isBoss(e.targetId)) say(e.targetId, 'bossDeath', 1, { force: true, meek: true });
          else if (e.targetId !== 'hero') {
            const intern = rigOf(e.targetId) === 'goblin_intern';
            if (Math.random() < 0.6) say(e.targetId, intern ? 'internDeath' : 'enemyDeath', 1, { meek: true });
            else say('hero', 'heroKill', 0.6);
          }
          if (engagedWith === e.targetId) engagedWith = null;
          break;
        }
        case 'BATTLE_END': {
          const outcomeNow = e.outcome;
          setTimeout(() => {
            if (outcomeNow === 'victory') {
              playVictory(heroAnim);
              say('hero', 'heroWin', 1, { force: true });
            } else if (outcomeNow === 'defeat') {
              const alive = Object.keys(anims).filter((id) => id !== 'hero' && (useCombatStore.getState().fighters[id]?.hp ?? 0) > 0);
              for (const id of alive) playVictory(anims[id]!);
              if (alive[0]) say(alive[0], isBoss(alive[0]) ? 'bossWin' : 'enemyWin', 1, { force: true });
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
      if (wall >= pauseUntil && !useCombatStore.getState().paused) t += Math.min(100, wall - last) * speedRef.current;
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
  }, [runId, layout, slots, anims, arrows, heroAnim, battleTime, shake, fxPool, cam, applyEvent, setNow, finish, say]);

  // HUD overlays follow the same camera zoom as the Skia scene.
  const camStyle = useAnimatedStyle(() => {
    const z = cam.zoom.value;
    return {
      transform: [
        { translateX: (cam.fx.value - scene.w / 2) * (1 - z) },
        { translateY: (cam.fy.value - scene.h / 2) * (1 - z) },
        { scale: z },
      ],
    };
  });

  // ── Derived UI state ─────────────────────────────────────────────────────
  const heroState = fighters.hero!;
  const aliveEnemies = enemyIds.filter((id) => (fighters[id]?.hp ?? 0) > 0);
  const boss = enemyIds.length === 1 && (fighters[enemyIds[0]!]?.size ?? 1) > 1.3 ? fighters[enemyIds[0]!] : undefined;
  const chargingId = Object.keys(casts)[0];
  const anyCharging = !!chargingId;
  const fighting = !outcome;

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Header: back · title + room track · pause */}
      <View style={[styles.header, { flex: 12 }]}>
        <NineSlice name="header_bar" />
        <FramedButton label="‹" onPress={() => router.back()} size={compact ? 40 : 46} />
        <View style={styles.headerMid}>
          <Text style={[styles.dungeon, compact && { fontSize: 18 }]} numberOfLines={1}>
            The Questionable Caverns
          </Text>
          <RoomTrack
            rooms={SCENARIOS.map((r, i) => ({
              key: r.key,
              label: r.label,
              done: cleared.includes(r.key),
              current: r.key === scenario.key,
              boss: i === SCENARIOS.length - 1,
            }))}
            onPick={(key) => store.start({ scenarioKey: key })}
          />
        </View>
        <FramedButton label="Ⅱ" onPress={() => store.setPaused(true)} size={compact ? 40 : 46} />
      </View>

      {/* Combat scene */}
      <View style={{ flex: 52 }} onLayout={onSceneLayout}>
        {layout && (
          <>
            <SceneCanvas
              images={images}
              mine={mine}
              heroRig={heroRig}
              runId={runId}
              layout={layout}
              anims={anims}
              arrows={arrows}
              clock={clock}
              shakeTransform={shakeTransform}
              fxPool={fxPool}
              cam={cam}
              w={scene.w}
              h={scene.h}
            />

            {/* Under the overlays, so the winner's one-liner and late numbers stay readable. */}
            {outcome && (
              <OutcomeBanner
                key={runId}
                outcome={outcome}
                onReplay={() => store.start({ seed })}
                onNext={() => {
                  const i = SCENARIOS.findIndex((r) => r.key === scenario.key);
                  store.start({ scenarioKey: SCENARIOS[outcome === 'victory' ? (i + 1) % SCENARIOS.length : i]!.key });
                }}
                nextLabel={outcome === 'victory' ? 'Next room' : 'New fight'}
              />
            )}

            <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, camStyle]}>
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
                // Keep overhead bits below the boss bar when a big head reaches the top of the scene.
                const top = Math.max(headTop(s, layout.sceneScale, 0) - 14, BOSS_BAR_CLEARANCE - s.y);
                // Big characters shout from beside their head (towards the hero), not above it.
                const charH = -headTop(s, layout.sceneScale, 0);
                // Side bubbles grow down from the cleared overhead position.
                const bubbleAt = boss ? { left: -charH * 0.3, top: -charH * 0.04 } : { left: 0, top: -6 };
                const isTarget = targetId === s.id && aliveEnemies.length > 1 && f.hp > 0;
                return (
                  <Follow key={`hud-${s.id}`} anim={anims[s.id]!} dy={top} passThrough>
                    {s.rig.tantrums && f.hp > 0 && casts[s.id] && (
                      <View style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble
                          text={TANTRUM_LINES[Math.floor(casts[s.id]!.start / 1000) % TANTRUM_LINES.length]!}
                          tail={boss ? 'right' : 'down'}
                        />
                      </View>
                    )}
                    {bark?.who === s.id && !(s.rig.tantrums && (casts[s.id] || stunned[s.id])) && (
                      <View key={bark.id} style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble text={bark.text} tone={bark.tone} tail={boss ? 'right' : 'down'} />
                      </View>
                    )}
                    {s.rig.tantrums && f.hp > 0 && stunned[s.id] && (
                      <View style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble text="Who turned off the lights?!" tone="meek" tail={boss ? 'right' : 'down'} />
                      </View>
                    )}
                    {!boss && f.hp > 0 && (
                      <View style={{ position: 'absolute', left: -26 }}>
                        <HealthBar hp={f.hp} maxHp={f.maxHp} width={52} height={5} />
                      </View>
                    )}
                    {isTarget && <Text style={[styles.targetMarker, { top: -18 }]}>▼</Text>}
                    {stunned[s.id] && f.hp > 0 && <Text style={[styles.stunTag, !!boss && { top: 0 }]}>STUNNED</Text>}
                  </Follow>
                );
              })}

              {bark?.who === 'hero' && (
                <Follow anim={heroAnim} dy={Math.max(headTop(layout.hero, layout.sceneScale, 0) - 14, BOSS_BAR_CLEARANCE - layout.hero.y)} passThrough>
                  <View key={bark.id} style={{ position: 'absolute', left: 0, top: -6 }}>
                    <SpeechBubble text={bark.text} tone={bark.tone} />
                  </View>
                </Follow>
              )}

              {floaters.map((fl) => {
                const s = slots[fl.targetId];
                const a = anims[fl.targetId];
                if (!s || !a) return null;
                return (
                  <Follow
                    key={fl.id}
                    anim={a}
                    dy={Math.max(headTop(s, layout.sceneScale, 0) - 40, BOSS_BAR_CLEARANCE + (boss && s.rig.tantrums ? 48 : 10) - s.y)}
                    passThrough
                  >
                    <FloatingText id={fl.id} x={0} y={0} text={fl.text} kind={fl.kind} lane={fl.lane} onDone={store.removeFloater} />
                  </Follow>
                );
              })}
            </Animated.View>

            {boss && !outcome && (
              <View style={styles.bossBar} pointerEvents="none">
                <BossPanel
                  name={boss.name}
                  hp={boss.hp}
                  maxHp={boss.maxHp}
                  portrait={ENEMY_PORTRAITS[boss.rig] ?? ui.king_grubbert}
                  width={Math.min(scene.w - 20, 480)}
                />
              </View>
            )}

            {chargingId && casts[chargingId] && (
              <View style={styles.castDock} pointerEvents="none">
                <CastPanel
                  cast={casts[chargingId]!}
                  icon={slots[chargingId]?.rig.tantrums ? ui.special_royal_tantrum : ui.special_overconfident_wallop}
                  battleTime={battleTime}
                />
              </View>
            )}

          </>
        )}
      </View>

      {/* Player panel */}
      <View style={[styles.status, { flex: 10 }]}>
        <NineSlice name="panel_player" />
        <PlayerPanel
          name={hero.name}
          level={hero.level}
          hp={heroState.hp}
          maxHp={heroState.maxHp}
          portrait={paintedPortrait ?? (images ? <HeroPortrait rig={heroRig} images={images} /> : ui.hero)}
          effects={stunned.hero ? ['Stunned'] : []}
          barWidth={Math.max(110, Math.min(scene.w, 570) - 224)}
        />
      </View>

      {/* Abilities */}
      <View style={[styles.abilities, { flex: 13 }]}>
        {abilities.map((a) => (
          <LiveAbilityButton
            key={a.id}
            ability={a}
            battleTime={battleTime}
            icon={ABILITY_ICONS[a.id] ?? ABILITY_ICONS.heavy_swing!}
            urgent={a.id === 'shield_bash' && anyCharging && !auto}
            disabled={!fighting}
            onPress={() => store.castAbility(a.id)}
          />
        ))}
      </View>

      {/* Controls */}
      <View style={[styles.controls, { flex: 8 }]}>
        <NineSlice name="bar_bottom" />
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: auto }} style={styles.btn} onPress={() => store.setAuto(!auto)}>
          <NineSlice name={auto ? 'btn_toggle_on' : 'btn_plate'} />
          <Image source={auto ? ui.icon_check : ui.icon_check_off} style={styles.controlIcon} />
          <Text style={[styles.btnText, compact && styles.compact, auto && styles.btnOnText]}>Auto</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => store.setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}>
          <NineSlice name="btn_plate" />
          <Image source={ui.icon_speed} style={styles.controlIcon} />
          <Text style={[styles.btnText, compact && styles.compact]}>{speed}× Speed</Text>
        </Pressable>
        <Pressable
          style={styles.btn}
          onPress={() => {
            setLogOpen(true);
            store.setPaused(true);
          }}
        >
          <NineSlice name="btn_log" />
          <Image source={ui.icon_book} style={styles.controlIcon} />
          <Text style={[styles.btnText, compact && styles.compact, styles.btnOnText]}>Battle Log</Text>
        </Pressable>
      </View>

      {paused && !logOpen && (
        <PauseMenu
          onResume={() => store.setPaused(false)}
          onRestart={() => store.start({ seed })}
          onNew={() => store.start()}
          outfit={HERO_LOADOUTS[gear]!.name}
          onOutfit={() => setGear((g) => (g + 1) % HERO_LOADOUTS.length)}
          tier={TIERS[tierPreview]!}
          onTier={() => setTierPreview((t) => (t + 1) % TIERS.length)}
          onLeave={() => {
            store.setPaused(false);
            router.back();
          }}
        />
      )}
      {logOpen && (
        <BattleLog
          onClose={() => {
            setLogOpen(false);
            store.setPaused(false);
          }}
        />
      )}
    </View>
  );
}

type ShakeTransform = SharedValue<{ translateX: number }[] | ({ translateX: number } | { translateY: number })[]>;

/**
 * The Skia scene. Memoised: its props only change on a new battle or relayout, so the
 * canvas never re-renders because of HUD updates; all motion runs through shared values.
 */
const SceneCanvas = memo(function SceneCanvas({
  images,
  mine,
  heroRig,
  runId,
  layout,
  anims,
  arrows,
  clock,
  shakeTransform,
  fxPool,
  cam,
  w,
  h,
}: {
  images: Images | null;
  mine: SkImage | null;
  /** The hero dressed in the current loadout. */
  heroRig: PuppetRig;
  runId: number;
  layout: SceneLayout;
  anims: Record<string, PuppetAnim>;
  arrows: Record<string, ProjectileAnim>;
  clock: SharedValue<number>;
  shakeTransform: ShakeTransform;
  fxPool: FxPool;
  cam: Camera;
  w: number;
  h: number;
}) {
  const everyone = [layout.hero, ...layout.enemies];
  const camTransform = useDerivedValue(() => {
    const z = cam.zoom.value;
    return [{ translateX: cam.fx.value * (1 - z) }, { translateY: cam.fy.value * (1 - z) }, { scale: z }];
  });
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <ArtContext.Provider value={images}>
        <Group transform={camTransform}>
          <Group transform={shakeTransform as never}>
            <CaveBackground mine={mine} width={w} height={h} groundY={layout.groundY} clock={clock} />
            {everyone.map((s) => (
              <Shadow key={`sh-${s.id}`} anim={anims[s.id]!} scale={layout.sceneScale * s.size} facing={s.id === 'hero' ? 1 : -1} />
            ))}
            {/* Back-to-front by floor depth. */}
            {[...everyone]
              .sort((a, b) => a.y - b.y)
              .map((s) => (
                <Puppet
                  key={`${runId}-${s.id}`}
                  rig={images ? (s.id === 'hero' ? heroRig : s.rig) : (s.rig.fallback ?? s.rig)}
                  anim={anims[s.id]!}
                  clock={clock}
                  facing={s.id === 'hero' ? 1 : -1}
                  sceneScale={layout.sceneScale}
                  size={s.size}
                />
              ))}
            {layout.enemies.map((s) => (arrows[s.id] ? <Arrow key={`ar-${s.id}`} p={arrows[s.id]!} scale={layout.sceneScale} /> : null))}
            <EffectsLayer pool={fxPool} />
            <CaveForeground width={w} height={h} clock={clock} />
          </Group>
        </Group>
      </ArtContext.Provider>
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
  screen: { flex: 1, backgroundColor: '#07383c' },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: '#102d31',
    borderBottomWidth: 1,
    borderColor: '#b67d39',
  },
  back: { color: colors.text, fontSize: 34, lineHeight: 36, paddingRight: 4 },
  portrait: {
    width: 49,
    height: 49,
    overflow: 'hidden',
    borderRadius: 25,
    backgroundColor: '#cb803c',
    borderColor: colors.gold,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plaque: { width: '94%', maxWidth: 450, height: '51%', alignItems: 'center', justifyContent: 'center' },
  heroName: { color: colors.text, fontFamily: 'Bree', fontSize: 19 },
  gold: { color: colors.gold, fontFamily: 'Bree', fontSize: 17 },
  dim: { color: '#efdbb8', fontSize: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
    backgroundColor: '#0f3a3e',
    paddingBottom: 3,
  },
  headerMid: { flex: 1, alignItems: 'center', gap: 4 },
  castDock: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'stretch' },
  dungeon: {
    color: colors.text,
    fontSize: 22,
    fontFamily: 'Bree',
    textShadowColor: '#070407',
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 1,
  },
  chips: { flexDirection: 'row', gap: 6 },
  chip: {
    paddingHorizontal: 17,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#b67d39',
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: '#efdbb8', fontFamily: 'Bree', fontSize: 14 },
  chipTextOn: { color: '#2a1a08' },
  follow: { position: 'absolute', left: 0, top: 0 },
  targetMarker: {
    position: 'absolute',
    left: -7,
    color: colors.gold,
    fontSize: 14,
    fontWeight: '900',
  },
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
  bossBar: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  status: {
    justifyContent: 'center',
    backgroundColor: '#102d31',
  },
  statusTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  statusName: { color: colors.text, fontFamily: 'Bree', fontSize: 16 },
  effects: { flexDirection: 'row', gap: 6, minHeight: 24, alignItems: 'center' },
  effect: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: colors.panelLight,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  effectWarn: { backgroundColor: '#7a1f17', color: '#ffd2cc' },
  abilities: {
    width: '100%',
    maxWidth: 570,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  controls: {
    width: '100%',
    maxWidth: 570,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  btn: { flex: 1, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  controlIcon: { width: 22, height: 22 },
  btnOnText: { color: '#fff1d2', textShadowColor: '#120a10', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 1 },
  compact: { fontSize: 12 },
  btnText: { color: '#23151a', fontFamily: 'Bree', fontSize: 15 },
  btnPrimaryText: { color: '#2a1a08' },
});

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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
  Easing,
} from 'react-native-reanimated';
import { BUFF_STATUSES, specialsOf, type CombatantSpec, type CombatEvent, type StatusId } from '@slightly-heroic/combat';
import { ABILITY_RARITY, DUNGEON_BY_KEY, loadingLine, ENEMIES, ENEMY_INTROS, HERO_CLASSES, SCENARIOS, TEMPLATE_BY_ID, type AbilityRarity, type EnemyKey, type HeroClass } from '@slightly-heroic/game-data';
import { heroRig as savedHeroRig } from '../character/heroRig';
import { getBattle, useCombatStore, type Speed } from '../stores/combatStore';
import { useHero } from '../stores/heroStore';
import { secret } from '../api/storage';
import { ROAD_ART } from '../tavern/art';
import { AdventureEnd } from './AdventureEnd';
import { RoomResult } from '../dungeons/RoomResult';
import { useDungeons } from '../stores/dungeonStore';
import { DUNGEON_SCENES, FALLBACK_SCENE, type DungeonScene } from '../dungeons/ui';
import { useDevCharacter } from '../stores/devCharacterStore';
import { colors } from '../theme';
import {
  ARROW_FLIGHT_MS,
  cancelAttack,
  fireArrow,
  lungeAndReturn,
  playBlock,
  playBones,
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
  playCast,
  playMeleeSwing,
  playOffSwing,
  playSecondWind,
  playThrow,
  setStatusFx,
  playShieldBash,
  playVictory,
  releaseCharge,
  resetProjectile,
  resetPuppet,
  setStunned,
  usePuppetAnim,
  useProjectileAnim,
  walkTo,
  type ProjectileAnim,
  type ProjectileLook,
  type PuppetAnim,
} from './animations';
import { Chicken } from './Chicken';
import { CaveBackground, CaveForeground } from './CaveBackground';
import { AbilityButton, FloatingText, HealthBar, OutcomeBanner, SpeechBubble } from './CombatOverlay';
import { dungeonIcons } from '../dungeons/icons';
import { BattleLog, BossPanel, CastPanel, EnemyBar, EnemyIntroSheet, FramedButton, PauseMenu, PhaseBanner, PlayerPanel, RoomIntro, RoomTrack, STATUS_ICONS, TargetArrow } from './CombatHud';
import { camera, EffectsLayer, fx, useCamera, useFxPool, type Camera, type FxPool } from './Effects';
import { CLASS_KITS, classLoadout, dress, HERO_LOADOUTS } from './equipment';
import { EnemyFace } from '../dungeons/Figure';
import { enemyRig } from './humanoids';
import { HERO_RIG, type Barks, type PuppetRig } from './rigs';
import { headTop, layoutScene, type SceneLayout, type Slot } from './layout';
import { withoutPieces } from './undeadRigs';
import { BoneEffects } from './BoneEffects';
import { PileTimer } from './PileTimer';
import { Arrow } from './Projectile';
import { ArtContext, HeroPortrait, Puppet } from './Puppet';
import { ui } from './art/ui';
import { NineSlice } from './NineSlice';
import { usePartImages } from './art/manifest';
import { ABILITY_ICONS } from './art/abilityIcons';
import { useFonts } from 'expo-font';
import { BreeSerif_400Regular } from '@expo-google-fonts/bree-serif';

const CLASS_ORDER: HeroClass[] = ['warrior', 'rogue', 'wizard', 'ranger'];
/** Abilities that interrupt a charging special: highlighted while an enemy charges (manual play). */
const INTERRUPTS = new Set(['shield_bash', 'frost_nova', 'unreasonable_shove', 'arc_spark', 'small_meteor', 'pinning_shot', 'cheap_shot', 'medium_meteor']);
/** Summoning abilities: the hero tosses the chicken out. */
const SUMMONS = new Set(['distracting_chicken', 'second_chicken']);
/** Abilities that hit like a truck: big swing, big flinch. */
const HEAVY = new Set(['heavy_swing', 'unreasonable_shove', 'hidden_blade', 'cleave', 'nasty_gash', 'finish_the_job', 'back_pocket_knife', 'through_the_visor']);
/** Elemental impact puffs by ability. */
const ELEMENT: Record<string, 'fire' | 'frost' | 'dust'> = {
  fireball: 'fire',
  ignite_everything: 'fire',
  small_meteor: 'fire',
  fire_arrow: 'fire',
  oops_combustion: 'fire',
  medium_meteor: 'fire',
  frost_nova: 'frost',
  pointy_icicle: 'frost',
  dirty_trick: 'dust',
  pocket_sand: 'dust',
};
/** Status → the puppet channel that shows it. */
const STATUS_FX: Partial<Record<StatusId, 'burn' | 'chill' | 'blind' | 'ghost' | 'barrier'>> = {
  burn: 'burn',
  chill: 'chill',
  blind: 'blind',
  evasive: 'ghost',
  barrier: 'barrier',
};
const SPEEDS: Speed[] = [1, 2, 3];
/** Enemies this device has met in a real fight (the first-meeting card shows once each). */
const MET_KEY = 'sh.metEnemies';
/** Places for an enemy's adds on the field. */
const ADD_PLACES = 3;
/** The cast panel's icon per special (a boss's own first, then its kind). */
const SPECIAL_ICONS: Record<string, number> = {
  royal_tantrum: ui.special_royal_tantrum,
  royal_decree: ui.special_royal_decree,
  call_the_guards: ui.special_call_the_guards,
  boar_charge: ui.special_boar_charge,
  pocket_flurry: ui.special_pocket_flurry,
  pinning_bolt: ui.special_pinning_bolt,
  howl: ui.special_howl,
  unstoppable_charge: ui.special_unstoppable_charge,
  mud_wallow: ui.special_mud_wallow,
  preliminary_audit: ui.special_preliminary_audit,
  itemised_bill: ui.special_itemised_bill,
  audit: ui.special_audit,
  debt_collectors: ui.special_debt_collectors,
  writes_off_losses: ui.special_writes_off_losses,
  bone_arrow: ui.special_bone_arrow,
  grab: ui.special_grab,
  chilling_wail: ui.special_chilling_wail,
  tenants_wail: ui.special_chilling_wail,
  curse_of_unrest: ui.special_curse_of_unrest,
  rehire: ui.special_rehire,
  shovel_to_the_face: ui.special_shovel_to_the_face,
  fresh_recruits: ui.special_fresh_recruits,
  ceremonial_joust: ui.special_ceremonial_joust,
  grave_oath: ui.special_grave_oath,
};
const ENEMY_PORTRAITS: Record<string, number> = {
  goblin_miner: ui.goblin_miner, dynamite_intern: ui.dynamite_intern, royal_guard: ui.royal_guard,
  king_grubbert: ui.king_grubbert, goblin: ui.goblin, goblin_archer: ui.goblin_archer,
  goblin_brute: ui.goblin_brute, goblin_guard: ui.goblin_guard, goblin_intern: ui.goblin_intern,
  giant_rat: ui.giant_rat, sewer_rat: ui.sewer_rat,
  darkwood_wolf: ui.darkwood_wolf,
  wild_boar: ui.wild_boar,
  the_alpha: ui.the_alpha,
  razorback: ui.razorback,
  old_tusk: ui.old_tusk,
  bandit_cutpurse: ui.bandit_cutpurse,
  bandit_crossbowman: ui.bandit_crossbowman,
  bandit_lieutenant: ui.bandit_lieutenant,
  junior_tax_assessor: ui.junior_tax_assessor,
  debt_collector: ui.debt_collector,
  tax_collector: ui.tax_collector,
  skeleton_pensioner: ui.skeleton_pensioner,
  skeleton_archer: ui.skeleton_archer,
  shambling_zombie: ui.shambling_zombie,
  haunting_ghost: ui.haunting_ghost,
  necromancers_recruiter: ui.necromancers_recruiter,
  long_service_skeleton: ui.long_service_skeleton,
  wailing_tenant: ui.wailing_tenant,
  ravenous_temp: ui.ravenous_temp,
  mort: ui.mort,
  sir_restin: ui.sir_restin,
};
const HERO_PORTRAITS: Record<string, number> = {
  rogue_bandana: ui.hero_rogue, wizard_hat: ui.hero_wizard, ranger_hood: ui.hero_ranger,
  cooking_pot_helmet: ui.hero, goblin_supervisor_helmet: ui.hero_leather, grubbert_crown: ui.hero_royal,
};
/** Scene-space y below which overhead UI must stay (the boss bar lives above it). */
const BOSS_BAR_CLEARANCE = 96;

/**
 * Back to where the fight was started from. With no history (the page was reloaded, or opened
 * straight on /combat) there is nothing to go back to, so go to the dungeon or the tavern instead.
 */
function leaveCombat() {
  if (router.canGoBack()) return router.back();
  const s = useCombatStore.getState();
  const key = s.run?.dungeon?.dungeon ?? useDungeons.getState().dungeons?.run?.dungeon;
  router.replace(key ? `/dungeon/${key}` : s.run?.adventure ? '/building/tavern' : '/world');
}
const ROOM_KIND_TAG: Record<string, { label: string; color: string } | undefined> = {
  elite: { label: 'Elite', color: '#ff7a6a' },
  miniboss: { label: 'Checkpoint', color: '#d9a8ff' },
  boss: { label: 'Boss', color: '#ffd45c' },
};
/** One-liners, keyed by event. Enemy lines can be overridden per rig. */
const LINES = {
  heroCrit: ['Ha! Textbook.', 'Did you see that?!', 'I meant to do that.', 'Nailed it!'],
  heroDodge: ['Missed me!', 'Too slow!', 'Whoa, close one.'],
  heroLow: ['This is fine.', 'Just a flesh wound!', 'I had a plan for this...'],
  heroHeal: ['Second wind... or third?', 'Walk it off, walk it off.'],
  heroKill: ['Next!', 'Who\'s next?', 'Slightly heroic!'],
  heroWin: ['Slightly heroic!', 'Put that on my CV.', 'Easy. Mostly.'],
  heroChicken: ["Go get 'em, Clucky!", 'Release the chicken!', 'Chicken: deployed.'],
  heroFire: ['Fire solves most things.', 'Bit toasty, sorry!'],
  heroFrost: ['Chill out.', 'Ice to meet you!'],
  enemyChicken: ['Is that... a CHICKEN?!', 'Get the bird!', 'I hate birds!'],
  enemyBlind: ['My eyes!', 'Sand?! Who brings sand?!'],
  enemyOuch: ['Ow! My everything!', 'That\'s going in my report!', 'Not the face!'],
  enemyDodge: ['Nyeh nyeh!', 'Missed!', 'Ha! Blind as a mole.'],
  enemyDeath: ['Tell my manager...', 'I quit!', 'Worth it.', 'Ugh, Mondays.'],
  enemyWin: ['Promotion!', 'Who\'s the hero now?', 'Back to work, lads.'],
  enemyLow: ['Is that MY blood?', 'Right. Now I\'m annoyed.'],
  enemyRise: ['Not done yet!', 'Back again!'],
  enemySplit: ['Oh no.'],
} as const;
type LineKey = keyof typeof LINES;
/** Which of a rig's own lines stand in for a generic bark. */
const BARK_OF: Partial<Record<LineKey, keyof Barks>> = {
  enemyOuch: 'ouch', enemyDeath: 'death', enemyLow: 'low', enemyWin: 'win',
  enemyDodge: 'dodge', enemyBlind: 'blind', enemyChicken: 'chicken',
  enemyRise: 'rise', enemySplit: 'split',
};
const pick = (lines: readonly string[]) => lines[Math.floor(Math.random() * lines.length)]!;
const TIERS: AbilityRarity[] = ['common', 'rare', 'epic'];

type Images = ReturnType<typeof usePartImages>;
export function CombatPlayground() {
  const { dungeon, adventure } = useLocalSearchParams<{ dungeon?: string; adventure?: string }>();
  // Either the current room of a dungeon run or the Tavern adventure the hero has arrived at.
  const encounter = adventure ? 'adventure' : dungeon ? 'dungeon' : undefined;
  const startDungeon = useCombatStore((s) => s.startDungeon);
  const startAdventure = useCombatStore((s) => s.startAdventure);
  const starting = useCombatStore((s) => s.starting);
  const startError = useCombatStore((s) => s.startError);
  const runKey = useCombatStore((s) => (s.mode === 'encounter' ? s.run?.encounter.key : null));
  const hasHero = useHero((s) => !!s.hero);
  const heroStatus = useHero((s) => s.status);
  const loadHeroes = useHero((s) => s.load);
  useEffect(() => {
    if (encounter && heroStatus === 'idle') void loadHeroes();
  }, [encounter, heroStatus, loadHeroes]);
  // A real fight: ask the server for it once on arrival.
  const asked = useRef(false);
  useEffect(() => {
    if (encounter && hasHero && !asked.current) {
      asked.current = true;
      if (adventure) void startAdventure();
      else void startDungeon();
    }
  }, [encounter, adventure, hasHero, startDungeon, startAdventure]);
  // Leaving drops the fight (the server counts it as abandoned), so coming back always starts fresh.
  const leave = useCombatStore((s) => s.leave);
  useEffect(() => () => leave(), [leave]);
  const waiting = !!encounter && !startError && (heroStatus === 'idle' || heroStatus === 'loading' || (hasHero && (starting || !runKey)));
  const [failed, setFailed] = useState(false);
  const onError = (error: Error) => {
    console.warn('Combat art', error);
    setFailed(true);
  };
  const images = usePartImages(onError);
  // A Tavern adventure fights where it travelled to (the location's arrival scene); a dungeon, in its
  // own scene. The adventure is known once the fight has started, and the loading screen waits for it.
  const adventureTemplate = useCombatStore((s) => s.run?.adventure?.templateId);
  const location = adventureTemplate ? TEMPLATE_BY_ID[adventureTemplate]?.location : undefined;
  const practiceCrypt = useCombatStore((s) => ['crypt', 'recruitment', 'restin'].includes(s.scenario.key));
  const backdrop = dungeon ?? (practiceCrypt ? 'forgotten_crypt' : '');
  const look: DungeonScene | null = adventure ? null : (DUNGEON_SCENES[backdrop] ?? FALLBACK_SCENE);
  const scene = adventure ? (adventureTemplate ? (ROAD_ART[location ?? '']?.arrival ?? ROAD_ART.sewers!.arrival) : null) : look!.image;
  const mine = useImage(scene as Parameters<typeof useImage>[0], onError);
  const dungeonDef = DUNGEON_BY_KEY[backdrop];
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  if (encounter && startError) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }]}>
        <Text style={[styles.dim, { textAlign: 'center' }]}>{startError}</Text>
        <FramedButton label="‹" onPress={() => leaveCombat()} size={46} />
      </View>
    );
  }
  if (waiting || (!fonts && !fontError) || (!failed && (!mine || Object.values(images).some((image) => !image)))) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={styles.dim}>{adventure ? 'Getting into position…' : dungeonDef ? loadingLine(dungeonDef) : 'Getting ready…'}</Text>
      </View>
    );
  }
  return <Battle images={failed ? null : images} mine={mine} look={look ?? OUTDOORS} sceneTitle={dungeonDef?.name} />;
}

/** A Tavern adventure's outdoor arrival scene: no live layers. */
const OUTDOORS: Omit<DungeonScene, 'image'> = {};

function Battle({ images, mine, look, sceneTitle }: {
  images: Images | null;
  mine: SkImage | null;
  look: Omit<DungeonScene, 'image'>;
  sceneTitle?: string;
}) {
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
      outcome: s.outcome,
      paused: s.paused,
      cleared: s.cleared,
      statuses: s.statuses,
      heroClass: s.heroClass,
      summonIds: s.summonIds,
      addIds: s.addIds,
      phase: s.phase,
      mode: s.mode,
      run: s.run,
      startDungeon: s.startDungeon,
      startAdventure: s.startAdventure,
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
  const {
    runId,
    scenario,
    seed,
    speed,
    auto,
    fighters,
    enemyIds,
    targetId,
    abilities,
    casts,
    stunned,
    outcome,
    paused,
    cleared,
    heroClass,
    summonIds,
    addIds,
    phase,
    statuses,
    mode,
    run,
  } = store;
  const real = mode === 'encounter';
  /** First meeting: the enemies this fight introduces (shown before it gets going, paused). */
  const [meet, setMeet] = useState<EnemyKey[]>([]);
  useEffect(() => {
    if (!real) return;
    const keys = [...new Set((scenario.enemies as { key: EnemyKey }[]).map((e) => e.key))].filter((k) => ENEMY_INTROS[k]);
    let live = true;
    void secret.get(MET_KEY).then((raw) => {
      const met = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
      const fresh = keys.filter((k) => !met.has(k));
      if (!live || fresh.length === 0) return;
      useCombatStore.getState().setPaused(true);
      setMeet(fresh);
      void secret.set(MET_KEY, JSON.stringify([...met, ...fresh]));
    });
    return () => {
      live = false;
    };
    // A new fight (runId) brings new enemies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, real]);
  const doneMeeting = () => {
    setMeet([]);
    useCombatStore.getState().setPaused(false);
  };
  const savedHero = useHero((s) => s.hero);
  /** Encounter mode: the next fight from the server (a retry, or a dungeon's next room). */
  const again = () => {
    store.setPaused(false);
    if (run?.adventure) void store.startAdventure();
    else if (run?.dungeon) void store.startDungeon();
  };
  const adventureTitle = run?.adventure ? TEMPLATE_BY_ID[run.adventure.templateId]?.title : undefined;
  const dungeon = run?.dungeon ? DUNGEON_BY_KEY[run.dungeon.dungeon] : undefined;
  const rooms = run?.dungeon?.rooms ?? null;
  const dungeonResult = useCombatStore((s) => s.dungeonResult);
  const resultStatus = useCombatStore((s) => s.resultStatus);
  const switchClass = () => {
    store.setPaused(false);
    store.start({ heroClass: CLASS_ORDER[(CLASS_ORDER.indexOf(heroClass) + 1) % CLASS_ORDER.length] });
  };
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
  /** The scene's slots (set once the layout exists), for `say` to find a fighter's rig. */
  const slotsRef = useRef<Record<string, Slot>>({});
  /** An enemy's own lines for a generic bark, from its rig. */
  const ownLines = (who: string, key: LineKey): readonly string[] | undefined => {
    const own = slotsRef.current[who]?.rig.barks;
    const k = BARK_OF[key];
    return k && own?.[k]?.length ? own[k] : undefined;
  };
  const say = useCallback((who: string, key: LineKey, chance: number, opts: { force?: boolean; once?: string; meek?: boolean } = {}) => {
    const b = barkState.current;
    const now = performance.now();
    if (opts.once && b.once.has(opts.once)) return;
    if (!opts.force && (now < b.next || Math.random() > chance)) return;
    if (opts.once) b.once.add(opts.once);
    const id = ++b.id;
    b.until = now + 1700;
    b.next = now + 3800;
    setBark({ id, who, text: pick(ownLines(who, key) ?? LINES[key]), tone: opts.meek ? 'meek' : 'shout' });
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
  // The summoned chicken (one at a time) and the hero's own arrows and spells.
  const chickenAnim = usePuppetAnim();
  // An enemy's adds (King Grubbert's Royal Guards, Sir Restin's pieces): three places, filled as they're called.
  const g0 = usePuppetAnim();
  const g1 = usePuppetAnim();
  const g2 = usePuppetAnim();
  const addAnims = useMemo(() => [g0, g1, g2], [g0, g1, g2]);
  const h0 = useProjectileAnim();
  const h1 = useProjectileAnim();
  const h2 = useProjectileAnim();
  const h3 = useProjectileAnim();
  const heroShots = useMemo(() => [h0, h1, h2, h3], [h0, h1, h2, h3]);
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
  const loadout = useMemo(() => classLoadout(heroClass, gear), [heroClass, gear]);
  // Real fights show the hero as they look in town, in the gear they're wearing.
  // (Frozen per fight: runId, not the hero object, so rewards arriving don't redraw the scene.)
  const heroRig = useMemo(
    () =>
      real && savedHero
        ? savedHeroRig(savedHero.look, savedHero.equipped)
        : dress({ ...HERO_RIG, ranged: CLASS_KITS[heroClass].ranged }, 'hero', loadout),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [heroClass, loadout, real, runId],
  );
  // Custom faces and colours still need a portrait assembled from the rig.
  const appearance = heroRig.appearance;
  const paintedPortrait =
    !real && !heroRig.skin && !appearance?.tints &&
    appearance?.hair === 'characters/hero/hair' &&
    appearance.beard === 'characters/hero/beard' &&
    appearance.face === 'characters/hero/face'
      ? HERO_PORTRAITS[loadout.head ?? '']
      : undefined;

  const slots = useMemo(() => {
    const m: Record<string, Slot> = {};
    if (layout) {
      m.hero = layout.hero;
      for (const s of layout.enemies) m[s.id] = s;
    }
    return m;
  }, [layout]);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  /** Where the chicken stands: a third of the way from the hero to the enemy line. */
  const chickenSlot: Slot | null = useMemo(() => {
    if (!layout) return null;
    const front = Math.min(...layout.enemies.map((e) => e.x - e.reach));
    const sc = layout.sceneScale;
    return {
      id: 'chicken',
      rig: { ...HERO_RIG, height: 44, scale: 1.15 },
      size: 1,
      x: layout.hero.x + (front - layout.hero.x) * 0.38,
      y: layout.hero.y + 10 * sc,
      reach: 30 * sc,
    };
  }, [layout]);
  /** The rigs of the adds this fight's enemies can call (from their specials), one per place. */
  const addRigs = useMemo(() => {
    const out: string[] = [];
    for (const e of scenario.enemies as { key: EnemyKey }[]) {
      for (const sp of specialsOf(ENEMIES[e.key] as unknown as CombatantSpec)) {
        if (sp.summon) for (let i = 0; i < (sp.summon.count ?? 1); i++) out.push(sp.summon.rig ?? 'goblin');
      }
      // A split's pieces arrive as adds, in this order.
      for (const p of (ENEMIES[e.key] as unknown as CombatantSpec).splitPhase?.pieces ?? []) out.push(p.rig ?? 'goblin');
    }
    return out.slice(0, ADD_PLACES);
  }, [scenario]);
  /** Where adds stand: in front of the enemy line, staggered in depth. */
  const addSlots: Slot[] = useMemo(() => {
    if (!layout) return [];
    const first = layout.enemies[0];
    if (!first) return [];
    const sc = layout.sceneScale;
    const front = first.x - first.reach;
    return addRigs.map((rig, i) => {
      const r = enemyRig(rig);
      // Same height as a hero would see them in an ordinary fight, whatever the boss framing did to the scale.
      // Restin vacates his spot. Fan the three pieces out above and beside his ring.
      const piece = !!first.rig.pieces;
      const size = piece ? 1 : layout.framing === 'boss' ? 1.25 : 1;
      return {
        id: `add-${i}`,
        rig: r,
        size,
        x: piece
          ? layout.hero.x + (first.x - layout.hero.x) * ([0.39, 1.15, 0.7][i] ?? 1)
          : layout.hero.x + (front - layout.hero.x) * ([0.5, 0.82, 0.66][i] ?? 0.82),
        y: layout.groundY + ((piece ? [6, -70, -42] : [12, -8, -24])[i] ?? -8) * sc,
        reach: (50 + 28 * size) * sc,
      };
    });
  }, [layout, addRigs]);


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
    resetPuppet(chickenAnim, 0, 0);
    addAnims.forEach((a) => resetPuppet(a, 0, 0));
    heroShots.forEach(resetProjectile);
    /** Adds on the field, by fighter id: their place (anim and slot). */
    const adds = new Map<string, number>();
    const cls = useCombatStore.getState().heroClass;
    let summonId: string | null = null;
    /** Anim and slot for anyone, the chicken included. */
    const A = (id: string) => anims[id] ?? (id === summonId ? chickenAnim : adds.has(id) ? addAnims[adds.get(id)!] : undefined);
    const S = (id: string) => slots[id] ?? (id === summonId && chickenSlot ? chickenSlot : adds.has(id) ? addSlots[adds.get(id)!] : undefined);
    const faces = (id: string) => (id === 'hero' || id === summonId ? 1 : -1);
    const aliveEnemies = () => enemyIds.filter((id) => (useCombatStore.getState().fighters[id]?.hp ?? 0) > 0);
    let offhandNext = false; // the Rogue alternates daggers on basic attacks
    let twinInterval = 0; // Twin Strike: the off hand follows up on the first hit

    barkState.current.once.clear();
    barkState.current.next = 0;
    const isBoss = (id: string) => !!slots[id]?.rig.tantrums;
    const tierOf = (actionId?: string): AbilityRarity =>
      tierRef.current ? TIERS[tierRef.current]! : ((actionId && ABILITY_RARITY[actionId]) || 'common');
    /** Worried face below 30% HP, plus a one-time "uh oh" line. */
    const checkLow = (id: string, hp: number) => {
      const f = useCombatStore.getState().fighters[id];
      const a = A(id);
      if (!f || !a || f.summon) return;
      const low = hp > 0 && hp / f.maxHp < 0.3;
      a.lowHp.value = low ? 1 : 0;
      if (!low) return;
      if (id === 'hero') say('hero', 'heroLow', 1, { once: 'heroLow', meek: true });
      else if (isBoss(id)) say(id, 'enemyLow', 1, { once: 'bossLow' });
    };

    let engagedWith: string | null = null; // the enemy the hero is standing in front of
    const away = new Set<string>(); // enemies that ran over to the hero
    const sp = () => speedRef.current;
    const heroPos = () => ({ x: heroAnim.posX.value, y: heroAnim.posY.value });
    const posOf = (id: string) => {
      const a = A(id);
      return a ? { x: a.posX.value, y: a.posY.value } : heroPos();
    };
    const frontOf = (id: string) => {
      const s = S(id)!;
      // A detached piece's perch can be well above the battle floor.
      if (adds.has(id) && s.rig.flying) return { x: Math.max(layout.hero.x, s.x - s.reach), y: layout.groundY };
      return { x: s.x - s.reach, y: s.y };
    };

    /**
     * Where an enemy that isn't toe-to-toe with the hero runs to for its swing. Each one keeps
     * its own floor depth and queues up a little further back, so a group never piles into one spot.
     */
    const approachSpot = (id: string, hp: { x: number; y: number }) => {
      const s = S(id)!;
      // Flying pieces dive toward the hero, then return to their own perches.
      if (adds.has(id) && s.rig.flying) return { x: hp.x + s.reach * 0.8, y: hp.y - 12 * layout.sceneScale };
      // Adds queue behind the enemy line's own places, a body-width apart.
      if (adds.has(id)) return { x: hp.x + s.reach + adds.get(id)! * 85 * layout.sceneScale * s.size, y: s.y };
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
      const s = S(id) ?? layout.hero;
      const a = A(id) ?? heroAnim;
      const scale = layout.sceneScale * s.size * s.rig.scale;
      const facing = faces(id);
      return {
        x: a.posX.value + facing * 14 * scale,
        y: a.posY.value - (a.bones.value?.kind === 'pile' ? 22 : s.rig.height * 0.55) * scale,
        scale: layout.sceneScale * s.size,
      };
    };
    /** The hero's arrows and spells, from the bow or staff to the target. */
    let shot = 0;
    const shoot = (targetId: string, look: ProjectileLook, releaseInMs: number, flightMs: number) => {
      const p = heroShots[shot++ % (cls === 'wizard' ? 2 : heroShots.length)]!; // the wizard only mounts two
      const sc = layout.sceneScale;
      const at = impactPoint(targetId);
      fireArrow(p, { x: heroAnim.posX.value + 28 * sc, y: heroAnim.posY.value - 64 * sc }, at, releaseInMs, sp(), look, flightMs);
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
        case 'PHASE': {
          const a = A(e.sourceId);
          if (a && slots[e.sourceId]?.rig.phaseProp) {
            a.propToss.value = withTiming(1, { duration: 920 / sp() });
          }
          break;
        }
        case 'WINDUP': {
          const a = A(e.sourceId);
          if (!a) break;
          const dur = e.impactAt - e.timestamp;
          if (e.sourceId === 'hero') {
            const id = e.actionId;
            const tier = id ? tierOf(id) : 'common';
            if (tier !== 'common') fx.aura(fxPool, a.posX.value, a.posY.value, layout.sceneScale, tier, dur, sp());
            if (id === 'second_wind') {
              playSecondWind(a, dur, sp());
              break;
            }
            if (id === 'evasion') {
              playDodge(a, sp());
              break;
            }
            if (id === 'arcane_barrier' || id === 'read_the_manual') {
              playCast(a, dur, dur * 0.7, sp());
              break;
            }
            if (id && SUMMONS.has(id)) {
              playThrow(a, dur, sp());
              break;
            }
            if (id === 'battle_cry') {
              // A very loud shout from where the hero stands.
              playEyesWiden(a, dur, sp());
              break;
            }
            if (id === 'iron_skin') {
              playBlock(a, sp());
              break;
            }
            // Any other self-cast: stay put rather than running at yourself.
            if (e.targetId === 'hero') {
              playEyesWiden(a, dur, sp());
              break;
            }
            if (e.critical || (id && HEAVY.has(id)) || id === 'fireball' || id === 'small_meteor') playEyesWiden(a, dur, sp());
            if (cls === 'wizard') {
              // Frost Nova bursts on every enemy at once; bolts and fireballs fly.
              if (e.area) {
                playCast(a, dur, dur, sp(), true);
                break;
              }
              const fire = id === 'fireball';
              const flight = fire ? 380 : 300;
              playCast(a, dur, dur - flight, sp(), fire);
              shoot(e.targetId, fire ? 'fireball' : 'bolt', dur - flight, flight);
              break;
            }
            if (cls === 'ranger') {
              playBowDraw(a, dur, ARROW_FLIGHT_MS, sp());
              let victims = [e.targetId];
              if (e.area) victims = aliveEnemies();
              else if (id === 'piercing_shot') {
                const rest = aliveEnemies();
                const next = rest[rest.indexOf(e.targetId) + 1];
                if (next) victims.push(next);
              }
              for (const v of victims) shoot(v, 'arrow', dur - ARROW_FLIGHT_MS, ARROW_FLIGHT_MS);
              break;
            }
            engage(e.targetId, dur);
            if (cls === 'rogue') {
              if (id === 'dirty_trick' || id === 'pocket_sand') playThrow(a, dur, sp());
              else if (id || !offhandNext) playMeleeSwing(a, dur, sp(), id ? 1.2 : 0.85);
              else playOffSwing(a, dur, sp());
              if (!id) offhandNext = !offhandNext;
              twinInterval = (e.hits ?? 1) > 1 ? (e.hitIntervalMs ?? 160) : 0;
              break;
            }
            if (id === 'shield_bash') playShieldBash(a, dur, sp());
            else playMeleeSwing(a, dur, sp(), id && HEAVY.has(id) ? 1.6 : 1);
            break;
          }
          // The chicken: hop over and peck.
          if (e.sourceId === summonId && chickenSlot) {
            const tp = posOf(e.targetId);
            const reach = (S(e.targetId)?.reach ?? 40) * 0.55;
            lungeAndReturn(a, { x: tp.x - reach, y: tp.y + 4 * layout.sceneScale }, chickenSlot, dur, 160, sp());
            playMeleeSwing(a, dur, sp(), 1);
            break;
          }
          if (e.critical) playEyesWiden(a, dur, sp());
          if (useCombatStore.getState().fighters[e.sourceId]?.style === 'ranged') {
            const s = slots[e.sourceId]!;
            const scale = layout.sceneScale * s.size;
            const release = dur - ARROW_FLIGHT_MS;
            if (s.rig.throwsDynamite) playThrow(a, release, sp());
            else playBowDraw(a, dur, ARROW_FLIGHT_MS, sp());
            fireArrow(arrows[e.sourceId]!, { x: s.x - 22 * scale, y: s.y - 58 * scale }, impactPoint(e.targetId), release, sp(), s.rig.throwsDynamite ? 'dynamite' : 'arrow');
            break;
          }
          // Melee enemy: swing in place if the hero is toe-to-toe, otherwise run over and back.
          if (engagedWith !== e.sourceId || e.targetId !== 'hero' || (adds.has(e.sourceId) && S(e.sourceId)?.rig.flying)) {
            away.add(e.sourceId);
            lungeAndReturn(a, approachSpot(e.sourceId, posOf(e.targetId)), S(e.sourceId)!, dur, 260, sp());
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
          const src = A(e.sourceId);
          const tgt = A(e.targetId);
          if (e.kind === 'dot') {
            // Damage-over-time tick: a little puff, no shake.
            if (tgt) {
              const at = impactPoint(e.targetId);
              if (e.actionId === 'bleed') fx.spark(fxPool, at.x, at.y - 6 * at.scale, at.scale * 0.5, sp());
              else fx.element(fxPool, at.x, at.y - 10 * at.scale, at.scale * 0.45, e.actionId === 'poison' ? 'poof' : 'fire', sp());
            }
            checkLow(e.targetId, e.targetHp);
            break;
          }
          if (e.kind === 'special' && src) {
            if ((engagedWith !== e.sourceId || e.targetId !== 'hero') && e.sourceId !== 'hero') {
              lungeAndReturn(src, approachSpot(e.sourceId, posOf(e.targetId)), S(e.sourceId)!, 160, 300, sp());
            }
            releaseCharge(src, sp());
          }
          // Counters have no wind-up: a quick swing back where they stand.
          if (e.kind === 'counter' && src) playMeleeSwing(src, 140, sp(), 1);
          // Twin Strike: the off-hand dagger follows the first hit.
          if (e.sourceId === 'hero' && twinInterval && !e.hitIndex && src) {
            playOffSwing(src, twinInterval, sp());
            twinInterval = 0;
          }
          const heavy = !!e.actionId && HEAVY.has(e.actionId);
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
            const elem = (e.actionId ? ELEMENT[e.actionId] : undefined) ?? (e.sourceId === 'hero' && cls === 'wizard' ? 'arcane' : null);
            if (elem) fx.element(fxPool, at.x, at.y, at.scale * (elem === 'fire' ? 1.3 : elem === 'arcane' ? 0.7 : 1), elem, sp());
            if (e.absorbed) fx.element(fxPool, at.x, at.y, at.scale * 0.8, 'arcane', sp());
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
            else if (!isBoss(e.targetId) && e.targetId !== summonId) say(e.targetId, 'enemyDodge', 0.35);
          } else if (e.critical && e.targetHp > 0) {
            if (e.sourceId === 'hero') {
              if (Math.random() < 0.55) say('hero', 'heroCrit', 0.8);
              else if (!isBoss(e.targetId) && e.targetId !== summonId)
                say(e.targetId, 'enemyOuch', 0.8);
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
        case 'FIZZLED':
        case 'INTERRUPTED': {
          const a = anims[e.sourceId];
          if (a) cancelAttack(a, sp());
          if ((e.type === 'FIZZLED' || e.kind === 'special') && slots[e.sourceId]?.rig.tantrums) camera.relax(cam, sp());
          break;
        }
        case 'STUNNED':
        case 'STUN_END': {
          const a = A(e.targetId);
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
        case 'STATUS_APPLIED':
        case 'STATUS_ENDED': {
          const a = A(e.targetId);
          if (!a) break;
          const on = e.type === 'STATUS_APPLIED';
          const channel = STATUS_FX[e.status];
          if (channel) setStatusFx(a, channel, on, sp());
          const at = impactPoint(e.targetId);
          // Buffs have no puppet channel yet: a flash when they land (the HUD badge shows the rest).
          if (on && BUFF_STATUSES.includes(e.status)) {
            fx.burst(fxPool, at.x, at.y - 14 * at.scale, at.scale * (e.status === 'fortified' ? 1.2 : 1), sp());
            if (e.status !== 'fortified') fx.spark(fxPool, at.x, at.y - 24 * at.scale, at.scale * 1.3, sp());
          }
          if (on && e.status === 'barrier') fx.element(fxPool, at.x, at.y, at.scale * 1.3, 'arcane', sp());
          if (on && e.status === 'evasive') fx.element(fxPool, at.x, at.y, at.scale * 0.9, 'poof', sp());
          if (on && e.status === 'blind' && !isBoss(e.targetId)) say(e.targetId, 'enemyBlind', 0.5);
          if (on && e.status === 'burn') say('hero', 'heroFire', 0.25);
          if (on && e.status === 'chill') say('hero', 'heroFrost', 0.25);
          if (!on && e.type === 'STATUS_ENDED' && e.reason === 'broken') fx.element(fxPool, at.x, at.y, at.scale, 'arcane', sp());
          break;
        }
        case 'SUMMONED': {
          if (e.summon.team === 'enemy') {
            // Adds take the places in the order they arrive (the HUD counts the same way).
            const i = adds.size;
            if (i >= addSlots.length) break;
            adds.set(e.summon.id, i);
            const slot = addSlots[i]!;
            const a = addAnims[i]!;
            resetPuppet(a, slot.x + 40 * layout.sceneScale, slot.y);
            walkTo(a, slot.x, slot.y, 260, sp());
            fx.element(fxPool, slot.x, slot.y - 22 * layout.sceneScale, layout.sceneScale * 1.6, 'poof', sp());
            break;
          }
          if (!chickenSlot) break;
          summonId = e.summon.id;
          resetPuppet(chickenAnim, chickenSlot.x, chickenSlot.y);
          const sc = layout.sceneScale;
          fx.element(fxPool, chickenSlot.x, chickenSlot.y - 22 * sc, sc * 1.3, 'poof', sp());
          chickenAnim.hop.value = withSequence(withTiming(34, { duration: 160 / sp() }), withTiming(0, { duration: 220 / sp() }));
          if (Math.random() < 0.5) say('hero', 'heroChicken', 0.8);
          else {
            const first = aliveEnemies().find((id) => !isBoss(id));
            if (first) say(first, 'enemyChicken', 0.8);
          }
          break;
        }
        case 'DESPAWNED': {
          if (adds.has(e.targetId)) {
            const a = addAnims[adds.get(e.targetId)!]!;
            fx.element(fxPool, a.posX.value, a.posY.value - 22 * layout.sceneScale, layout.sceneScale * 1.3, 'poof', sp());
            // Off the field: the place hides its puppet at x = 0.
            resetPuppet(a, 0, 0);
            if (engagedWith === e.targetId) engagedWith = null;
            break;
          }
          if (e.targetId !== summonId) break;
          const sc = layout.sceneScale;
          fx.element(fxPool, chickenAnim.posX.value, chickenAnim.posY.value - 22 * sc, sc * 1.1, 'poof', sp());
          chickenAnim.dead.value = 1;
          break;
        }
        case 'DEATH': {
          const a = A(e.targetId);
          if (e.targetId === summonId) {
            const sc = layout.sceneScale;
            fx.element(fxPool, chickenAnim.posX.value, chickenAnim.posY.value - 22 * sc, sc * 1.3, 'poof', sp());
            chickenAnim.dead.value = withTiming(1, { duration: 200 / sp() });
            break;
          }
          if (a) {
            if (a.bones.value?.kind === 'pile') playBones(a, { kind: 'break' }, sp());
            else if (adds.has(e.targetId) && S(e.targetId)?.rig.flying) {
              // Destroyed parts must disappear even though only surviving pieces get DESPAWNED.
              a.dead.value = withTiming(1, { duration: 300 / sp() });
            } else playDeath(a, sp());
            for (const k of Object.values(STATUS_FX)) setStatusFx(a, k, false, sp());
          }
          if (slots[e.targetId]?.rig.tantrums) camera.relax(cam, sp());
          if (a) a.lowHp.value = 0;
          if (isBoss(e.targetId)) say(e.targetId, 'enemyDeath', 1, { force: true, meek: true });
          else if (e.targetId !== 'hero') {
            if (Math.random() < 0.6) say(e.targetId, 'enemyDeath', 1, { meek: true });
            else say('hero', 'heroKill', 0.6);
          }
          if (engagedWith === e.targetId) engagedWith = null;
          break;
        }
        case 'DOWNED': {
          // The hero's cheat-death passive shares this event but has no bone heap.
          const a = A(e.targetId);
          if (a) {
            playDeath(a, sp());
            if (S(e.targetId)?.rig.pileTint) {
              playBones(a, { kind: 'pile', from: e.timestamp, until: e.until }, sp());
              a.dead.value = withTiming(1, { duration: 330 / sp() });
            }
            for (const k of Object.values(STATUS_FX)) setStatusFx(a, k, false, sp());
            a.lowHp.value = 0;
          }
          if (engagedWith === e.targetId) engagedWith = null;
          break;
        }
        case 'REASSEMBLED': {
          say(e.targetId, 'enemyRise', e.targetId === 'hero' ? 0 : 0.9, { force: isBoss(e.targetId) });
          const a = A(e.targetId);
          if (a) {
            if (S(e.targetId)?.rig.pileTint) playBones(a, { kind: 'rise' }, sp());
            else {
              const at = impactPoint(e.targetId);
              fx.element(fxPool, at.x, at.y, at.scale * 1.2, 'poof', sp());
            }
            a.dead.value = withSequence(withTiming(0.5, { duration: 220 / sp() }), withTiming(0, { duration: 280 / sp(), easing: Easing.out(Easing.back(2)) }));
            a.eyes.value = 0;
          }
          break;
        }
        case 'SPLIT': {
          say(e.targetId, 'enemySplit', 1, { force: true });
          const a = A(e.targetId);
          if (a) {
            playDeath(a, sp());
            playBones(a, { kind: 'split', from: e.timestamp, until: e.until }, sp());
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
              if (alive[0]) say(alive[0], 'enemyWin', 1, { force: true });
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
    // enemyIds only changes together with runId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, layout, slots, anims, arrows, heroAnim, chickenAnim, chickenSlot, addAnims, addSlots, heroShots, battleTime, shake, fxPool, cam, applyEvent, setNow, finish, say]);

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
  // A pile stays targetable at zero HP. During a split only the loose pieces can be hit.
  const targets = [...enemyIds, ...addIds].filter((id) => {
    const f = fighters[id];
    return f && !f.gone && !f.split && (f.hp > 0 || (f.downed?.durability ?? 0) > 0);
  });
  // A lone big enemy, or whoever holds a dungeon's boss room, gets the named bar at the top.
  const bossRoom = rooms?.[run?.dungeon?.room ?? -1]?.kind === 'boss';
  const boss = enemyIds.length === 1 && (bossRoom || (fighters[enemyIds[0]!]?.size ?? 1) > 1.3) ? fighters[enemyIds[0]!] : undefined;
  const chargingId = Object.keys(casts)[0];
  // Pass only the active prop to the memoised scene so HUD ticks don't redraw it.
  const propOwner = layout?.enemies.find((s) => s.rig.specialProps && casts[s.id]);
  const castProp = propOwner?.rig.specialProps?.[casts[propOwner.id]!.id];
  // Back from a split without the pieces that were destroyed (Sir Restin): only changes when that does.
  const missingKey = layout?.enemies.map((s) => `${s.id}:${(fighters[s.id]?.missing ?? []).join(',')}`).join('|') ?? '';
  const rigOverrides = useMemo(() => {
    const out: Record<string, PuppetRig> = {};
    for (const s of layout?.enemies ?? []) {
      const missing = useCombatStore.getState().fighters[s.id]?.missing;
      if (missing?.length && s.rig.pieces) out[s.id] = withoutPieces(s.rig, missing);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey, layout]);
  const anyCharging = !!chargingId;
  const fighting = !outcome;

  /**
   * While someone has a speech bubble up, their numbers rise beside it instead of through it:
   * the hero's to the right, enemies' to the left, a boss's (bubble beside the head) a little right.
   */
  const talkers = [
    ...(bark ? [bark.who] : []),
    ...enemyIds.filter((id) => slots[id]?.rig.tantrums && (fighters[id]?.hp ?? 0) > 0 && (casts[id] || stunned[id])),
  ].join(',');

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Header: back · title + room track · pause */}
      <View style={[styles.header, { flex: 12 }]}>
        <NineSlice name="header_bar" />
        <FramedButton label="‹" onPress={() => leaveCombat()} size={compact ? 40 : 46} />
        <View style={styles.headerMid}>
          <Text style={[styles.dungeon, compact && { fontSize: 18 }]} numberOfLines={1}>
            {adventureTitle ?? dungeon?.name ?? sceneTitle ?? 'The Questionable Caverns'}
          </Text>
          {adventureTitle || rooms ? null : (
            <RoomTrack
              compact={scene.w < 640}
              width={Math.max(150, scene.w - (compact ? 116 : 128))}
              rooms={SCENARIOS.map((r, i) => ({
                key: r.key,
                label: r.label,
                done: cleared.includes(r.key),
                current: r.key === scenario.key,
                boss: i === SCENARIOS.length - 1,
              }))}
              onPick={(key) => store.start({ scenarioKey: key })}
            />
          )}
        </View>
        <FramedButton label="Ⅱ" onPress={() => store.setPaused(true)} size={compact ? 40 : 46} />
      </View>
      {/* A dungeon's rooms get their own strip, clear of the back button. */}
      {rooms && !adventureTitle && (
        <View style={styles.trackStrip}>
          <RoomTrack
            large={!compact}
            compact={rooms.length > 6}
            width={scene.w}
            rooms={rooms.map((r, i) => ({ key: r.id, label: r.name, done: i < run!.dungeon!.room, current: i === run!.dungeon!.room, boss: r.kind === 'boss' }))}
            onPick={() => undefined}
          />
        </View>
      )}

      {/* Combat scene */}
      <View style={{ flex: 52 }} onLayout={onSceneLayout}>
        {layout && (
          <>
            <SceneCanvas
              battleTime={battleTime}
              images={images}
              mine={mine}
              look={look}
              heroRig={heroRig}
              propOwner={propOwner}
              castProp={castProp}
              rigOverrides={rigOverrides}
              runId={runId}
              layout={layout}
              anims={anims}
              arrows={arrows}
              heroShots={heroShots}
              addSlots={addSlots}
              addAnims={addAnims}
              chickenAnim={chickenAnim}
              heroClass={heroClass}
              fancyFx={tierPreview > 0 || abilities.some((a) => (ABILITY_RARITY[a.id] ?? 'common') !== 'common')}
              clock={clock}
              shakeTransform={shakeTransform}
              fxPool={fxPool}
              cam={cam}
              w={scene.w}
              h={scene.h}
            />

            {/* Under the overlays, so the winner's one-liner and late numbers stay readable. */}
            {outcome && !real && (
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
              {/* Match the tap area to the current silhouette, including a pile on the floor. */}
              {layout.enemies.map((s) => {
                if (!targets.includes(s.id)) return null;
                const f = fighters[s.id]!;
                const scale = layout.sceneScale * s.size;
                const width = (f.downed ? 90 : 68) * scale;
                const height = f.downed ? 72 * scale : -headTop(s, layout.sceneScale, 0);
                return (
                  <Follow key={`tap-${s.id}`} anim={anims[s.id]!} dy={0}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={f.downed ? `Target ${f.name} bone pile` : `Target ${f.name}`}
                      accessibilityState={{ selected: targetId === s.id }}
                      onPress={() => store.setTarget(s.id)}
                      disabled={!fighting}
                      style={{ position: 'absolute', left: -width / 2, top: -height, width, height }}
                    />
                  </Follow>
                );
              })}

              {/* Overhead: enemy HP bars, target marker, cast bars */}
              {layout.enemies.map((s) => {
                const f = fighters[s.id]!;
                // Keep overhead bits below the boss bar when a big head reaches the top of the scene.
                const overhead = f.split
                  ? -32 * layout.sceneScale * s.size - 7
                  : f.downed ? -76 * layout.sceneScale * s.size - 22
                  : headTop(s, layout.sceneScale, 0) - 14;
                const top = Math.max(overhead, BOSS_BAR_CLEARANCE - s.y);
                // Big characters shout from beside their head (towards the hero), not above it.
                const charH = -headTop(s, layout.sceneScale, 0);
                // Side bubbles grow down from the cleared overhead position.
                const bubbleAt = boss ? { left: -charH * 0.3, top: -charH * 0.04 } : { left: 0, top: -6 };
                const isTarget = targetId === s.id && targets.length > 1 && targets.includes(s.id);
                return (
                  <Follow key={`hud-${s.id}`} anim={anims[s.id]!} dy={top} passThrough>
                    {!!s.rig.barks?.charging && f.hp > 0 && casts[s.id] && (
                      <View style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble
                          text={s.rig.barks.charging[Math.floor(casts[s.id]!.start / 1000) % s.rig.barks.charging.length]!}
                          tail={boss ? 'right' : 'down'}
                        />
                      </View>
                    )}
                    {bark?.who === s.id && !((s.rig.barks?.charging && casts[s.id]) || (s.rig.barks?.stunned && stunned[s.id])) && (
                      <View key={bark.id} style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble text={bark.text} tone={bark.tone} tail={boss ? 'right' : 'down'} />
                      </View>
                    )}
                    {!!s.rig.barks?.stunned && f.hp > 0 && stunned[s.id] && (
                      <View style={{ position: 'absolute', ...bubbleAt }}>
                        <SpeechBubble text={s.rig.barks.stunned[0]!} tone="meek" tail={boss ? 'right' : 'down'} />
                      </View>
                    )}
                    {!boss && f.hp > 0 && (
                      <View style={{ position: 'absolute', left: f.rank === 'miniboss' ? -45 : f.rank ? -40 : -32 }}>
                        <EnemyBar hp={f.hp} maxHp={f.maxHp} rank={f.rank} badge={f.rank === 'elite' ? dungeonIcons.badge_elite : undefined} />
                      </View>
                    )}
                    {f.hp > 0 && Object.keys(statuses[s.id] ?? {}).length > 0 && (
                      <View style={[styles.enemyStatus, !!boss && { top: 22 }]}>
                        {Object.keys(statuses[s.id]!).map((k) => (
                          <Image key={k} source={STATUS_ICONS[k]} style={styles.enemyStatusIcon} />
                        ))}
                      </View>
                    )}
                    {isTarget && <TargetArrow top={f.rank ? -40 : -28} />}
                    {stunned[s.id] && f.hp > 0 && <Text style={[styles.stunTag, !!boss && { top: 0 }]}>STUNNED</Text>}
                    {(f.downed || f.split) && <PileTimer id={s.id} width={f.split ? 110 : 94} />}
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

              {/* The chicken's health */}
              {summonIds.map((id) => {
                const f = fighters[id];
                if (!f || f.gone || f.hp <= 0 || !chickenSlot) return null;
                return (
                  <Follow key={`hud-${id}`} anim={chickenAnim} dy={headTop(chickenSlot, layout.sceneScale, 0) - 10} passThrough>
                    <View style={{ position: 'absolute', left: -20 }}>
                      <HealthBar hp={f.hp} maxHp={f.maxHp} width={40} height={4} />
                    </View>
                  </Follow>
                );
              })}

              {/* Adds: tap to focus, health bars, target marker. */}
              {addIds.slice(0, addSlots.length).map((id, i) => {
                const f = fighters[id];
                const s = addSlots[i]!;
                if (!f || f.gone || f.hp <= 0) return null;
                const isTarget = targetId === id && targets.length > 1;
                return (
                  <Follow key={`add-${id}`} anim={addAnims[i]!} dy={headTop(s, layout.sceneScale, 0) - 14}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Target ${f.name}`}
                      accessibilityState={{ selected: targetId === id }}
                      onPress={() => store.setTarget(id)}
                      disabled={!fighting}
                      style={{ position: 'absolute', left: -34 * layout.sceneScale * s.size, top: 14, width: 68 * layout.sceneScale * s.size, height: -headTop(s, layout.sceneScale, 0) }}
                    />
                    <View style={{ position: 'absolute', left: -32 }} pointerEvents="none">
                      <EnemyBar hp={f.hp} maxHp={f.maxHp} />
                    </View>
                    {isTarget && <TargetArrow top={-28} />}
                  </Follow>
                );
              })}

              <FloaterLayer
                layout={layout}
                slots={slots}
                chickenSlot={chickenSlot}
                addSlots={addSlots}
                addAnims={addAnims}
                anims={anims}
                chickenAnim={chickenAnim}
                bossFight={!!boss}
                talkers={talkers}
              />
            </Animated.View>

            {/* "Room 3 of 10 · Security Desk" as the fight opens. */}
            {run?.dungeon && rooms && (
              <RoomIntro
                key={`intro-${runId}`}
                of={`Room ${run.dungeon.room + 1} of ${rooms.length}`}
                name={rooms[run.dungeon.room]?.name ?? ''}
                kind={ROOM_KIND_TAG[rooms[run.dungeon.room]?.kind ?? 'fight']}
              />
            )}

            {phase && !outcome && <PhaseBanner key={`phase-${runId}-${phase.id}`} text={phase.text} />}

            {boss && !outcome && (
              <View style={[styles.bossBar, !!dungeon && { top: 20 }]} pointerEvents="none">
                <BossPanel
                  name={boss.name}
                  hp={boss.hp}
                  maxHp={boss.maxHp}
                  portrait={ENEMY_PORTRAITS[boss.rig] ?? <EnemyFace rig={boss.rig} size={66} art={images} />}
                  width={Math.min(scene.w - 20, 480)}
                  title={dungeon ? 'Dungeon boss' : undefined}
                />
              </View>
            )}

            {/* Dev: switch class instantly (restarts the room). */}
            {!real && (
              <Pressable accessibilityLabel="Switch class" onPress={switchClass} style={styles.classChip}>
                <Text style={styles.classChipText}>{HERO_CLASSES[heroClass].label} ▸</Text>
              </Pressable>
            )}

            {chargingId && casts[chargingId] && (
              <View style={styles.castDock} pointerEvents="none">
                <CastPanel
                  cast={casts[chargingId]!}
                  icon={SPECIAL_ICONS[casts[chargingId]!.id] ?? (slots[chargingId]?.rig.tantrums ? ui.special_royal_tantrum : ui.special_overconfident_wallop)}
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
          name={real && savedHero ? savedHero.name : hero.name}
          level={real && savedHero ? savedHero.level : hero.level}
          hp={heroState.hp}
          maxHp={heroState.maxHp}
          portrait={paintedPortrait ?? (images ? <HeroPortrait rig={heroRig} images={images} /> : ui.hero)}
          effects={[...(stunned.hero ? ['stunned'] : []), ...Object.keys(statuses.hero ?? {})]}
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
            urgent={INTERRUPTS.has(a.id) && anyCharging && !auto}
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

      {meet.length > 0 && !outcome && (
        <EnemyIntroSheet
          enemies={meet.map((k) => ({
            key: k,
            name: ENEMIES[k].name.split(' the ')[0]!,
            portrait: ENEMY_PORTRAITS[ENEMIES[k].rig] ?? <EnemyFace rig={ENEMIES[k].rig} size={52} art={images} />,
            ...ENEMY_INTROS[k],
          }))}
          onDone={doneMeeting}
        />
      )}
      {paused && !logOpen && meet.length === 0 && (
        <PauseMenu
          onResume={() => store.setPaused(false)}
          onRestart={real ? () => again() : () => store.start({ seed })}
          onNew={real ? undefined : () => store.start()}
          dev={
            real
              ? undefined
              : {
                  outfit: HERO_LOADOUTS[gear]!.name,
                  onOutfit: () => setGear((g) => (g + 1) % HERO_LOADOUTS.length),
                  tier: TIERS[tierPreview]!,
                  onTier: () => setTierPreview((t) => (t + 1) % TIERS.length),
                  heroClass: HERO_CLASSES[heroClass].label,
                  onClass: switchClass,
                }
          }
          onLeave={() => {
            store.setPaused(false);
            leaveCombat();
          }}
        />
      )}
      {real && outcome && run?.adventure && <AdventureEnd key={runId} outcome={outcome} />}
      {real && outcome && run?.dungeon && (
        <RoomResult
          key={runId}
          result={dungeonResult}
          sending={resultStatus === 'sending' || resultStatus === 'idle'}
          failed={resultStatus === 'error'}
          onRetrySend={() => void useCombatStore.getState().submitResult()}
          title={scenario.label}
          dungeon={dungeon?.key}
          boss={boss ? { key: (scenario.enemies[0] as { key: string }).key, name: boss.name } : undefined}
          nextIsEvent={dungeonResult?.dungeons.run?.rooms[dungeonResult.dungeons.run.room]?.kind === 'event'}
          onFight={again}
          onDungeon={() => {
            useDungeons.getState().dismissResult();
            leaveCombat();
          }}
          onGear={() => router.replace('/hero')}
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
  battleTime,
  images,
  mine,
  look,
  heroRig,
  propOwner,
  castProp,
  rigOverrides,
  runId,
  layout,
  anims,
  arrows,
  heroShots,
  addSlots,
  addAnims,
  chickenAnim,
  heroClass,
  fancyFx,
  clock,
  shakeTransform,
  fxPool,
  cam,
  w,
  h,
}: {
  images: Images | null;
  mine: SkImage | null;
  battleTime: SharedValue<number>;
  /** The scene's live layers (lantern glow, dripping rock, fireflies). */
  look: Omit<DungeonScene, 'image'>;
  /** The hero dressed in the current loadout. */
  heroRig: PuppetRig;
  propOwner?: Slot;
  castProp?: PuppetRig['mainHand'];
  /** Rigs that changed in the fight (Sir Restin without his destroyed pieces). */
  rigOverrides: Record<string, PuppetRig>;
  runId: number;
  layout: SceneLayout;
  anims: Record<string, PuppetAnim>;
  arrows: Record<string, ProjectileAnim>;
  heroShots: ProjectileAnim[];
  /** An enemy's adds: their places, hidden until called. */
  addSlots: Slot[];
  addAnims: PuppetAnim[];
  chickenAnim: PuppetAnim;
  heroClass: HeroClass;
  /** Dev rare/epic preview on: mount those effects. */
  fancyFx: boolean;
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
            <CaveBackground mine={mine} lanterns={!!look.lanterns} fireflies={!!look.fireflies} dust={!!look.dust} width={w} height={h} groundY={layout.groundY} clock={clock} />
            {everyone.map((s) =>
              s.rig.flying ? null : <Shadow key={`sh-${s.id}`} anim={anims[s.id]!} scale={layout.sceneScale * s.size} facing={s.id === 'hero' ? 1 : -1} />,
            )}
            {/* Back-to-front by floor depth. */}
            {[...everyone]
              .sort((a, b) => a.y - b.y)
              .map((s) => {
                const puppet = (
                  <Puppet
                    key={`${runId}-${s.id}`}
                    rig={
                      !images ? (s.rig.fallback ?? s.rig)
                        : s.id === 'hero' ? heroRig
                        : s === propOwner && castProp ? { ...(rigOverrides[s.id] ?? s.rig), mainHand: castProp }
                        : (rigOverrides[s.id] ?? s.rig)
                    }
                    anim={anims[s.id]!}
                    clock={clock}
                    facing={s.id === 'hero' ? 1 : -1}
                    sceneScale={layout.sceneScale}
                    size={s.size}
                    statusFx={
                      s.id === 'hero' ? { barrier: heroClass === 'wizard' } : { burn: heroClass === 'wizard', blind: heroClass === 'rogue' }
                    }
                  />
                );
                if (!s.rig.pileTint) return puppet;
                return (
                  <BoneEffects
                    key={`${runId}-bones-${s.id}`}
                    anim={anims[s.id]!}
                    scale={layout.sceneScale * s.size}
                    tint={s.rig.pileTint}
                    battleTime={battleTime}
                    boss={!!s.rig.pieces}
                  >
                    {puppet}
                  </BoneEffects>
                );
              })}
            {addSlots.map((s, i) => (
              <AddPuppet key={`${runId}-${s.id}`} slot={s} anim={addAnims[i]!} clock={clock} sceneScale={layout.sceneScale} images={!!images} />
            ))}
            {heroClass === 'ranger' && <Chicken anim={chickenAnim} clock={clock} sceneScale={layout.sceneScale} />}
            {layout.enemies.map((s) =>
              arrows[s.id] && s.rig.ranged ? <Arrow key={`ar-${s.id}`} p={arrows[s.id]!} scale={layout.sceneScale} looks={s.rig.throwsDynamite ? ['dynamite'] : ['arrow']} /> : null,
            )}
            {heroClass === 'ranger' && heroShots.map((p, i) => <Arrow key={`hs-${i}`} p={p} scale={layout.sceneScale} />)}
            {heroClass === 'wizard' &&
              heroShots.slice(0, 2).map((p, i) => <Arrow key={`hs-${i}`} p={p} scale={layout.sceneScale} looks={['bolt', 'fireball']} />)}
            <EffectsLayer
              pool={fxPool}
              use={{ elements: heroClass !== 'warrior', slashes: heroClass === 'warrior', quakes: !!layout.enemies.some((e) => e.rig.tantrums), rare: fancyFx }}
            />
            {look.cave && <CaveForeground width={w} height={h} clock={clock} />}
          </Group>
        </Group>
      </ArtContext.Provider>
    </Canvas>
  );
});

/** An enemy's add in its place: hidden while the place is empty (x = 0), like the chicken. */
function AddPuppet({ slot, anim, clock, sceneScale, images }: { slot: Slot; anim: PuppetAnim; clock: SharedValue<number>; sceneScale: number; images: boolean }) {
  const flying = !!slot.rig.flying;
  const opacity = useDerivedValue(() => anim.posX.value === 0 ? 0 : flying ? 1 - anim.dead.value : 1);
  return (
    <Group opacity={opacity}>
      {!slot.rig.flying && <Shadow anim={anim} scale={sceneScale * slot.size} facing={-1} />}
      <Puppet rig={images ? slot.rig : (slot.rig.fallback ?? slot.rig)} anim={anim} clock={clock} facing={-1} sceneScale={sceneScale} size={slot.size} />
    </Group>
  );
}

/**
 * Damage numbers. Subscribes to the floaters itself, so a number appearing or fading out
 * re-renders only this layer, not the whole battle screen.
 */
const FloaterLayer = memo(function FloaterLayer({
  layout,
  slots,
  chickenSlot,
  addSlots,
  addAnims,
  anims,
  chickenAnim,
  bossFight,
  talkers,
}: {
  layout: SceneLayout;
  slots: Record<string, Slot>;
  chickenSlot: Slot | null;
  addSlots: Slot[];
  addAnims: PuppetAnim[];
  anims: Record<string, PuppetAnim>;
  chickenAnim: PuppetAnim;
  bossFight: boolean;
  /** Comma-joined ids of everyone with a speech bubble up. */
  talkers: string;
}) {
  const floaters = useCombatStore((s) => s.floaters);
  const summonIds = useCombatStore((s) => s.summonIds);
  const addIds = useCombatStore((s) => s.addIds);
  const removeFloater = useCombatStore((s) => s.removeFloater);
  const talking = talkers.split(',');
  /** While someone talks, their numbers rise beside the bubble instead of through it. */
  const dodge = (id: string, s: Slot) => {
    if (!talking.includes(id)) return 0;
    if (bossFight && s.rig.tantrums) return 85;
    return id === 'hero' ? 92 : -92;
  };
  return (
    <>
      {floaters.map((fl) => {
        const summon = summonIds.includes(fl.targetId);
        const add = addIds.indexOf(fl.targetId);
        const s = slots[fl.targetId] ?? (summon ? chickenSlot : add >= 0 ? addSlots[add] : null);
        const a = anims[fl.targetId] ?? (summon ? chickenAnim : add >= 0 ? addAnims[add] : null);
        if (!s || !a) return null;
        return (
          <Follow
            key={fl.id}
            anim={a}
            dy={Math.max(headTop(s, layout.sceneScale, 0) - 40, BOSS_BAR_CLEARANCE + (bossFight && s.rig.tantrums ? 48 : 10) - s.y)}
            passThrough
          >
            <FloatingText id={fl.id} x={dodge(fl.targetId, s)} y={0} text={fl.text} kind={fl.kind} lane={fl.lane} onDone={removeFloater} />
          </Follow>
        );
      })}
    </>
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
  const opacity = useDerivedValue(() => {
    const state = anim.bones.value;
    return !state || state.kind === 'rise' ? 1 : 0;
  });
  return <Oval opacity={opacity} x={ox} y={y} width={w} height={10 * scale} color="rgba(0,0,0,0.35)" />;
}

const styles = StyleSheet.create({
  enemyStatus: { position: 'absolute', top: 7, left: -40, width: 80, flexDirection: 'row', justifyContent: 'center', gap: 2 },
  enemyStatusIcon: { width: 15, height: 15 },
  classChip: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(23,15,20,0.72)',
    borderWidth: 1,
    borderColor: '#c99a4a',
  },
  classChipText: { color: '#f3e2b0', fontFamily: 'Bree', fontSize: 13, lineHeight: 16 },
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
  trackStrip: { alignItems: 'center', justifyContent: 'center', paddingVertical: 5, backgroundColor: '#0b2a2d', borderBottomWidth: 2, borderBottomColor: '#06181a' },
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

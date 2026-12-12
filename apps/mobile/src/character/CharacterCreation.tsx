import { BreeSerif_400Regular, useFonts } from '@expo-google-fonts/bree-serif';
import { HERO_CLASSES } from '@slightly-heroic/game-data';
import { BlurMask, Canvas, Group, Oval, useClock } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  playBowDraw,
  playCast,
  playDodge,
  playHeal,
  playMeleeSwing,
  playOffSwing,
  playSecondWind,
  playShieldBash,
  playThrow,
  resetPuppet,
  setStatusFx,
  usePuppetAnim,
  walkTo,
  type PuppetAnim,
} from '../combat/animations';
import { ABILITY_ICONS } from '../combat/art/abilityIcons';
import { usePartImages } from '../combat/art/manifest';
import { LoadingScreen } from '../ui/LoadingScreen';
import { ui } from '../combat/art/ui';
import type { HeroClassKey } from '../combat/equipment';
import { NineSlice, NineSliceSwap } from '../combat/NineSlice';
import { ArtContext, Bust, Puppet } from '../combat/Puppet';
import type { PuppetRig } from '../combat/rigs';
import { api, ApiError, OfflineError } from '../api/client';
import { useHero } from '../stores/heroStore';
import { colors } from '../theme';
import {
  ABILITY_TEXT,
  byRole,
  ACCESSORY_LABEL,
  BEARD_LABEL,
  BROW_LABEL,
  CLASS_INFO,
  CLASSES,
  clerkLine,
  CLERK_LINES,
  DEFAULT_DRAFT,
  HAIR_COLOUR_SWATCH,
  HAIRSTYLE_LABEL,
  lookChoices,
  nameProblem,
  toLook,
  NAME_MAX,
  RACE_LABEL,
  randomDraft,
  randomName,
  RATINGS,
  resolved,
  STARTER_TITLE,
  switchHead,
  type ClerkLine,
  type Draft,
  type LookMemory,
  type RatingKey,
} from './creation';
import {
  ACCESSORIES,
  BEARDS,
  BROWS,
  dressedHero,
  GOBLIN_FACES,
  HAIR_COLOURS,
  HAIRSTYLE_KEYS,
  RACES,
  SKIN_TONES,
  type AccessoryKey,
  type BeardKey,
  type Gender,
  type HairColourKey,
  type RaceKey,
} from './races';

/**
 * Character creation: registering at Blunderhelm's Adventurers' Guild.
 * Header · stage (square, clerk, live hero on the platform) · tabs (Hero, Class, Looks) · name and Begin.
 * Race and look cards show live busts of the hero, so every option previews itself. See docs/character-creation.md.
 */

const guild = {
  square: require('../../assets/art/guild/square.webp'),
  platform: require('../../assets/art/guild/platform.png'),
  banner: ui.banner,
  // Every clerk layer shares the full 260 × 300 pt canvas.
  clerk: {
    body: require('../../assets/art/guild/clerk_body.png'),
    head: require('../../assets/art/guild/clerk_head.png'),
    desk: require('../../assets/art/guild/clerk_desk.png'),
    eyes: {
      open: require('../../assets/art/guild/clerk_eyes_open.png'),
      blink: require('../../assets/art/guild/clerk_eyes_blink.png'),
      roll: require('../../assets/art/guild/clerk_eyes_roll.png'),
      down: ui.clerk_eyes_down,
      up: ui.clerk_eyes_up,
    },
    mouth: {
      closed: require('../../assets/art/guild/clerk_mouth_closed.png'),
      talk: require('../../assets/art/guild/clerk_mouth_talk.png'),
    },
  },
};
type ClerkFrame = 'idle' | 'blink' | 'talk' | 'unimpressed';
type ClerkEyes = keyof typeof guild.clerk.eyes;
const CLERK_EYES: Record<ClerkFrame, ClerkEyes> = { idle: 'open', blink: 'blink', talk: 'open', unimpressed: 'roll' };
type Images = ReturnType<typeof usePartImages> | null;

const C = {
  ink: '#2b1d14',
  inkSoft: '#5a4630',
  muted: '#7a6248',
  parchment: '#f3e4c2',
  teal: '#1f5a55',
  tealDark: '#123b38',
  cream: '#fff4dc',
  gold: '#f2c14e',
  wood: '#5a3a22',
  stamp: '#b3261e',
};

const RATING_ICON: Record<RatingKey, number> = {
  damage: ui.icon_damage,
  durability: ui.icon_durability,
  control: ui.icon_control,
};

const CLASS_CREST: Record<HeroClassKey, number> = {
  warrior: ui.class_warrior,
  rogue: ui.class_rogue,
  ranger: ui.class_ranger,
  wizard: ui.class_wizard,
};

type Tab = 'hero' | 'class' | 'looks';
type LooksTab = 'face' | 'hair' | 'beard' | 'extras';

export function CharacterCreation() {
  const [failed, setFailed] = useState(false);
  const images = usePartImages((e) => {
    console.warn('Character art', e);
    setFailed(true);
  });
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  if ((!fonts && !fontError) || (!failed && Object.values(images).some((i) => !i))) {
    return (
      <LoadingScreen line="The clerk is finding a pen…" />
    );
  }
  return <Registration images={failed ? null : images} />;
}

function Registration({ images }: { images: Images }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const createHero = useHero((s) => s.create);
  const { width: W, height: H } = useWindowDimensions();
  const [classInfo, setClassInfo] = useState(false);

  const [draft, setDraftRaw] = useState<Draft>(DEFAULT_DRAFT);
  const history = useRef<Draft[]>([]);
  const [lookMemory, setLookMemory] = useState<LookMemory>({});
  const [tab, setTab] = useState<Tab>('hero');
  const [looksTab, setLooksTab] = useState<LooksTab>('hair');
  const [zoom, setZoom] = useState(false);
  const [ability, setAbility] = useState<string | null>(null);
  const [name, setName] = useState(() => randomName(DEFAULT_DRAFT.race, DEFAULT_DRAFT.gender));
  const [nameTouched, setNameTouched] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  /** Live availability from the server: a free name to offer when it's taken. */
  const [nameSuggestion, setNameSuggestion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [approval, setApproval] = useState<'stamp' | 'farewell' | null>(null);
  const approving = approval !== null;
  const stampPhase = useSharedValue(-1);

  // While typing, fold the tabs away so the name field and Begin stay above the keyboard.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Ask the Guild whether the name is free, shortly after the player stops typing.
  useEffect(() => {
    if (nameProblem(name)) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await api.checkName(name, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setNameError(res.available ? null : (res.message ?? 'That name is not available.'));
        setNameSuggestion(res.available ? null : (res.suggestion ?? null));
      } catch {
        // Offline or aborted: Begin adventure checks again and says so.
      }
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [name]);

  // ── Clerk ──────────────────────────────────────────────────────────────
  // The clerk owns his own timers and state, so his blinking and talking never re-render the screen.
  const clerkRef = useRef<ClerkHandle>(null);
  const speak = useCallback((lines: ClerkLine[]) => clerkRef.current?.speak(lines), []);

  // ── Draft changes (with undo) ────────────────────────────────────────────
  // A fresh random name follows race and gender until the player types their own.
  const setDraft = useCallback(
    (next: Draft, comment?: ClerkLine[]) => {
      clerkRef.current?.poke();
      history.current = [...history.current.slice(-29), draft];
      setDraftRaw(next);
      if (!nameTouched && (next.race !== draft.race || next.gender !== draft.gender)) setName((n) => randomName(next.race, next.gender, n));
      if (next.cls !== draft.cls) setAbility(null);
      if (comment) speak(comment);
    },
    [draft, nameTouched, speak],
  );
  /** Race or gender: remember this head's look, and bring back the new one's if it was styled before. */
  const changeHead = (race: RaceKey, gender: Gender, comment?: ClerkLine[]) => {
    const { draft: next, memory } = switchHead(draft, race, gender, lookMemory);
    setLookMemory(memory);
    setDraft(next, comment);
  };
  const undo = () => {
    const prev = history.current.pop();
    if (prev) setDraftRaw(prev);
  };

  // Close-ups (the Looks tab) take off the helmet and put the weapons down, so hair and face are visible.
  // The helmet starts hidden there but the helmet button still brings it back; the saved choice is untouched.
  const closeUp = tab === 'looks';
  const [closeUpHelmet, setCloseUpHelmet] = useState(false);
  const helmetShown = closeUp ? closeUpHelmet : draft.showHelmet;
  const selectTab = (key: Tab) => {
    if (key === 'looks' && tab !== 'looks') setCloseUpHelmet(false);
    setTab(key);
  };
  const rig = useMemo(
    () => dressedHero(draft.race, draft.gender, draft.body, draft.cls, 'starter', helmetShown, lookChoices(draft), !closeUp),
    [draft, closeUp, helmetShown],
  );

  // ── Stage layout (measured) ──────────────────────────────────────────────
  const [stage, setStage] = useState({ w: W, h: 0 });
  const onStage = (e: LayoutChangeEvent) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const S = stage.h;
  const SW = stage.w;
  const squareH = (SW * 2796) / 1290;
  const pw = SW * 0.62;
  const ph = (pw * 260) / 900;
  const platLeft = SW * 0.56 - pw * 0.6;
  const platTop = S - ph * 0.92;
  const footX = platLeft + pw * 0.6;
  const footY = platTop + ph * (30 / 260);
  // Keep the raised stamp below the header even on a short stage.
  const ck = approval === 'stamp' ? Math.min((SW * 0.34) / 260, Math.max(0, S - insets.top - 52) / 319) : (SW * 0.34) / 260;
  const clerkW = 260 * ck;
  const clerkH = 300 * ck;
  const clerkTop = S - 19 * ck - clerkH;
  const bannerK = Math.min(1, SW / 390) * 0.8;
  // The hero is the centrepiece: about two thirds of the stage, clearly bigger than the clerk.
  const sceneScale = (S * 0.68) / 125;

  // ── Hero animation ───────────────────────────────────────────────────────
  const clock = useClock();
  const anim = usePuppetAnim();
  useEffect(() => {
    if (S > 0) resetPuppet(anim, footX, footY);
  }, [anim, footX, footY, S]);
  const firstClass = useRef(true);
  useEffect(() => {
    if (firstClass.current) {
      firstClass.current = false;
      return;
    }
    const t = setTimeout(() => demo(anim, draft.cls), 120);
    return () => clearTimeout(t);
  }, [anim, draft.cls]);

  // The Looks tab (or the zoom button) moves the camera to the face, leaving room for long hair.
  const zoomed = zoom || closeUp;
  const z = useSharedValue(0);
  useEffect(() => {
    z.value = withTiming(zoomed ? 1 : 0, { duration: 420, easing: Easing.inOut(Easing.cubic) });
  }, [zoomed, z]);
  const headX = footX + 4 * sceneScale * rig.scale;
  const headY = footY - 92 * sceneScale * rig.scale;
  const camera = useDerivedValue(() => {
    const k = z.value;
    const tx = headX + (SW * 0.64 - headX) * k;
    const ty = headY + (S * 0.47 - headY) * k;
    const sc = 1 + 0.9 * k;
    return [{ translateX: tx }, { translateY: ty }, { scale: sc }, { translateX: -headX }, { translateY: -headY }];
  });
  // Contact shadow: follows the feet (walking off at the end) and shrinks while hopping.
  const shadowOuter = useDerivedValue(() => anim.posX.value - (30 - anim.hop.value * 0.6) * sceneScale);
  const shadowInner = useDerivedValue(() => anim.posX.value - (17 - anim.hop.value * 0.4) * sceneScale);
  const shadowOuterW = useDerivedValue(() => (60 - anim.hop.value * 1.2) * sceneScale);
  const shadowInnerW = useDerivedValue(() => (34 - anim.hop.value * 0.8) * sceneScale);

  // The bubble sits left of the hero; zoomed in, it moves up into the corner, clear of the face.
  const heroHalf = 34 * sceneScale * rig.scale;
  const bubbleAt = zoomed
    ? { left: 6, top: insets.top + 62 }
    : { left: Math.max(6, Math.min(SW * 0.14, footX - heroHalf - 154)), top: Math.max(insets.top + 64, clerkTop - 52) };

  // ── Actions ──────────────────────────────────────────────────────────────
  const shuffle = () => {
    setDraft(randomDraft(draft), CLERK_LINES.randomise);
    cheer(anim);
  };
  const pokeHero = () => {
    gesture(anim);
    if (Math.random() < 0.35) speak(CLERK_LINES.poke);
  };
  const previewAbility = (id: string) => {
    setAbility(id);
    clerkRef.current?.poke();
    playAbility(anim, id);
    if (Math.random() < 0.25) speak(CLERK_LINES.ability);
  };
  const begin = async () => {
    if (saving || approving) return;
    const trimmed = name.trim();
    const problem = nameProblem(trimmed);
    if (problem) {
      setNameError(problem);
      speak(CLERK_LINES.badName);
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    try {
      await createHero({ name: trimmed, look: toLook(draft) });
    } catch (err) {
      // Refused or offline: every choice stays as it is, only the name line explains.
      setSaving(false);
      if (err instanceof ApiError && err.body.code === 'taken') {
        const suggestion = err.body.suggestion;
        setNameError(suggestion ? `${trimmed} is taken. The clerk pencilled in ${suggestion} instead.` : `${trimmed} is taken. Try another name.`);
        if (suggestion) setName(suggestion);
        setNameSuggestion(null);
        speak(CLERK_LINES.nameTaken);
      } else if (err instanceof ApiError && err.body.code === 'not_allowed') {
        setNameError(err.message);
        speak(CLERK_LINES.badName);
      } else if (err instanceof ApiError && err.body.code === 'no_slots') {
        setNameError('You already have a hero registered. More hero slots are coming later.');
      } else if (err instanceof ApiError && err.status === 429) {
        setNameError('The clerk asks you to slow down. Try again in a minute.');
      } else if (err instanceof OfflineError) {
        setNameError("Can't reach the Guild right now. Check the server is running and try again.");
      } else {
        setNameError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      }
      return;
    }
    setSaving(false);
    setNameError(null);
    setApproval('stamp');
    setTab('hero');
    setZoom(false);
    // Stamp, a cheer, then the hero strolls off the platform into the game.
    setTimeout(() => cheer(anim), 900);
    setTimeout(() => {
      setApproval('farewell');
      speak(CLERK_LINES.begin);
      walkTo(anim, SW + 90, footY, 1500, 1);
    }, 1600);
    setTimeout(() => router.replace('/town'), 3200);
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Card previews, built from the current draft with one choice swapped.
  const preview = useCallback(
    (d: Partial<Draft>, helmet = draft.showHelmet) => {
      const n = { ...draft, ...d };
      return dressedHero(n.race, n.gender, n.body, n.cls, 'starter', helmet, { ...lookChoices(n) });
    },
    [draft],
  );
  const setLook = useCallback(
    (d: Partial<Draft>) => setDraft({ ...draft, ...d }, Math.random() < 0.2 ? CLERK_LINES.appearance : undefined),
    [draft, setDraft],
  );
  const r = useMemo(() => resolved(draft), [draft]);
  // Built only when the draft changes, so the live portraits are not redrawn on every tap.
  const raceRigs = useMemo(
    () =>
      RACES.map((race) => {
        if (race === draft.race) return dressedHero(race, draft.gender, draft.body, draft.cls, 'starter', draft.showHelmet, lookChoices(draft));
        const other = switchHead(draft, race, draft.gender, lookMemory).draft;
        return dressedHero(race, draft.gender, draft.body, draft.cls, 'starter', draft.showHelmet, lookChoices(other));
      }),
    [draft, lookMemory],
  );
  // Each tab's latest height; the panel matches the tallest. Re-measured every layout, so it also shrinks
  // (a first pass at a narrow width used to leave a lot of empty, scrollable space).
  const [tabHeights, setTabHeights] = useState<Record<Tab, number>>({ hero: 0, class: 0, looks: 0 });
  const panelH = Math.max(tabHeights.hero, tabHeights.class, tabHeights.looks);
  const measureTab = (key: Tab) => (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    setTabHeights((p) => (p[key] === h ? p : { ...p, [key]: h }));
  };
  // Hidden tabs stay mounted (instant switching) but can't be touched or read out.
  const tabBody = (key: Tab) => ({
    style: [styles.tabBody, tab !== key && styles.tabHidden],
    pointerEvents: tab === key ? ('auto' as const) : ('none' as const),
    accessibilityElementsHidden: tab !== key,
    importantForAccessibility: tab === key ? ('auto' as const) : ('no-hide-descendants' as const),
    onLayout: measureTab(key),
  });
  const cardSize = Math.min(78, (W - 20 - 24 - 3 * 8) / 4);
  const plaque = `${RACE_LABEL[draft.race].name} ${CLASS_INFO[draft.cls].name}`;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
      {/* ── Stage (header floats over it) ── */}
      <View style={[styles.stage, { minHeight: Math.max(250, H * 0.45) }]} onLayout={onStage}>
        <Image source={guild.square} style={{ position: 'absolute', left: 0, top: -S * 0.12, width: SW, height: squareH }} resizeMode="cover" />
        {/* A warm haze knocks the busy square back so the hero's gear reads against it. */}
        <View pointerEvents="none" style={styles.haze} />
        {S > 0 && (
          <>
            <Image
              source={guild.banner}
              style={{ position: 'absolute', left: SW * 0.05, top: insets.top + 58, width: 120 * bannerK, height: 150 * bannerK }}
            />
            <Clerk
              ref={clerkRef}
              box={{ left: approval === 'stamp' ? 0 : -SW * 0.03, top: clerkTop, width: clerkW, height: clerkH }}
              bubble={approval === 'stamp' ? null : bubbleAt}
              stamp={stampPhase}
            >
              <Image source={guild.platform} style={{ position: 'absolute', left: platLeft, top: platTop, width: pw, height: ph }} />
              <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                <ArtContext.Provider value={images}>
                  <Group transform={camera}>
                    <Oval x={shadowOuter} y={footY - 4.5 * sceneScale} width={shadowOuterW} height={9 * sceneScale} color="#00000030">
                      <BlurMask blur={3 * sceneScale} style="normal" />
                    </Oval>
                    <Oval x={shadowInner} y={footY - 2.5 * sceneScale} width={shadowInnerW} height={5 * sceneScale} color="#00000059">
                      <BlurMask blur={1.2 * sceneScale} style="normal" />
                    </Oval>
                    <Puppet rig={rig} anim={anim} clock={clock} facing={1} sceneScale={sceneScale} />
                  </Group>
                </ArtContext.Provider>
              </Canvas>
              {!zoomed && !approving && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Poke your hero"
                  onPress={pokeHero}
                  style={{ position: 'absolute', left: footX - 36 * sceneScale, top: footY - 122 * sceneScale, width: 72 * sceneScale, height: 124 * sceneScale }}
                />
              )}
              {/* The current pick, on a plaque nailed to the platform. Tap it for the class details.
                  Last child so it sits above the Skia canvas, which swallows clicks on web. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${plaque}. Class details`}
                onPress={() => setClassInfo(true)}
                disabled={zoomed || approving}
                style={[styles.plaque, { left: footX - 88, top: platTop + ph * 0.2, opacity: zoomed ? 0 : 1 }]}
              >
                <NineSlice name="cc_label" />
                <Text style={styles.plaqueText} numberOfLines={1}>
                  {plaque}
                </Text>
                <View style={styles.infoDot}>
                  <Text style={styles.infoDotText}>i</Text>
                </View>
              </Pressable>
            </Clerk>
            <View style={[styles.sideTools, { top: insets.top + 70 }, approving && styles.gone]}>
              <IconButton
                icon={helmetShown ? ui.icon_helmet : ui.icon_helmet_off}
                hint="Show helmet"
                on={!helmetShown}
                onPress={() =>
                  closeUp
                    ? setCloseUpHelmet(!closeUpHelmet)
                    : setDraft({ ...draft, showHelmet: !draft.showHelmet }, draft.showHelmet ? CLERK_LINES.helmetOff : undefined)
                }
              />
              <IconButton icon={ui.icon_zoom} hint="Zoom to face" on={zoomed} onPress={() => setZoom(!zoom)} />
            </View>
            {approval === 'stamp' && <ApprovedStamp name={name.trim()} top={insets.top + 65} width={SW} height={S} stamp={stampPhase} />}
          </>
        )}
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <IconButton icon={ui.icon_back} hint="Back" onPress={back} />
          <View style={styles.titleBanner}>
            <NineSlice name="cc_title" />
            <Text style={styles.title} numberOfLines={1}>
              Create your hero
            </Text>
          </View>
        </View>
      </View>

      {/* ── Sheet ── */}
      <View style={styles.sheet} pointerEvents={approving ? 'none' : 'auto'}>
        <View style={[styles.tabs, keyboard && styles.gone]}>
          {(
            [
              ['hero', 'Hero'],
              ['class', 'Class'],
              ['looks', 'Looks'],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              onPress={() => selectTab(key)}
              style={[styles.tab, tab === key && styles.tabOn]}
            >
              <NineSliceSwap off="cc_tab" on="cc_tab_on" active={tab === key} />
              <Text style={[styles.tabText, tab === key && styles.tabTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Middle: scrolls only when the device is too short for the tallest tab. */}
        <ScrollView style={[styles.panelScroll, keyboard && styles.gone]} contentContainerStyle={styles.panel} bounces={false} showsVerticalScrollIndicator={false}>
          {/* All tabs stay mounted and stacked; the panel keeps the tallest one's height so nothing jumps. */}
          <View style={{ height: panelH }}>
            <View {...tabBody('hero')}>
              <View style={styles.panelBody}>
                <View style={styles.cardRow}>
                  {RACES.map((race, i) => (
                    <Choice
                      key={race}
                      size={cardSize}
                      on={draft.race === race}
                      label={RACE_LABEL[race].name}
                      rig={raceRigs[i]!}
                      images={images}
                      onPress={() => race !== draft.race && changeHead(race, draft.gender, CLERK_LINES.race[race])}
                    />
                  ))}
                </View>
                <Text style={styles.blurb}>{RACE_LABEL[draft.race].blurb}</Text>
                <LabeledRow label="Gender">
                  <Toggle on={draft.gender === 'male'} icon={ui.icon_male} label="Male" onPress={() => draft.gender !== 'male' && changeHead(draft.race, 'male')} />
                  <Toggle on={draft.gender === 'female'} icon={ui.icon_female} label="Female" onPress={() => draft.gender !== 'female' && changeHead(draft.race, 'female')} />
                </LabeledRow>
                <LabeledRow label="Build">
                  <Toggle on={draft.body === 'slim'} icon={ui.icon_slim} label="Slim" onPress={() => draft.body !== 'slim' && setDraft({ ...draft, body: 'slim' }, Math.random() < 0.5 ? CLERK_LINES.build.slim : undefined)} />
                  <Toggle on={draft.body === 'broad'} icon={ui.icon_broad} label="Broad" onPress={() => draft.body !== 'broad' && setDraft({ ...draft, body: 'broad' }, Math.random() < 0.5 ? CLERK_LINES.build.broad : undefined)} />
                </LabeledRow>
                <Text style={styles.cosmetic}>Race, gender and build are just for looks. Every class suits everyone.</Text>
              </View>
            </View>

            <View {...tabBody('class')}>
              <View style={styles.panelBody}>
                <View style={styles.cardRow}>
                  {CLASSES.map((cls) => (
                    <CrestChoice
                      key={cls}
                      size={cardSize * 0.84}
                      on={draft.cls === cls}
                      label={CLASS_INFO[cls].name}
                      crest={CLASS_CREST[cls]}
                      onPress={() => cls !== draft.cls && setDraft({ ...draft, cls }, CLERK_LINES.cls[cls])}
                    />
                  ))}
                </View>
                <ClassDetails cls={draft.cls} ability={ability} onAbility={previewAbility} />
              </View>
            </View>

            <View {...tabBody('looks')}>
              <View style={styles.panelBody}>
                <View style={styles.subTabs}>
                  {(
                    [
                      ['face', 'Face', ui.icon_face],
                      ['hair', 'Hair', ui.icon_hair],
                      ['beard', 'Beard', ui.icon_beard],
                      ['extras', 'Extras', ui.icon_extras],
                    ] as const
                  ).map(([key, label, icon]) => (
                    <Pressable
                      key={key}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: looksTab === key }}
                      onPress={() => setLooksTab(key)}
                      style={styles.subTab}
                    >
                      <NineSliceSwap off="cc_subtab" on="cc_subtab_on" active={looksTab === key} />
                      <Image source={icon} style={styles.icon18} />
                      <Text style={[styles.subTabText, looksTab === key && styles.subTabTextOn]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                <LooksOptions tab={looksTab} draft={draft} resolvedLook={r} cardSize={cardSize} images={images} preview={preview} set={setLook} />
                <View style={styles.looksActions}>
                  <IconButton icon={ui.icon_undo} hint="Undo" onPress={undo} />
                  <Pressable accessibilityRole="button" onPress={shuffle} style={styles.shuffle}>
                    <NineSlice name="cc_try_attack" />
                    <Image source={ui.icon_shuffle} style={styles.icon22} />
                    <Text style={styles.plateText}>Shuffle looks</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* ── Name and Begin ── */}
        <View style={[styles.footer, { paddingBottom: keyboard ? 8 : Math.max(insets.bottom, 10) }]}>
          <View style={styles.nameRow}>
            <View style={styles.nameField}>
              <NineSlice name="cc_nameplate" />
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  setNameTouched(true);
                  setNameError(t.trim().length >= 3 ? nameProblem(t) : null);
                  setNameSuggestion(null);
                }}
                onEndEditing={() => nameTouched && speak(CLERK_LINES.name)}
                maxLength={NAME_MAX}
                autoCorrect={false}
                autoCapitalize="words"
                returnKeyType="done"
                placeholder="Hero name"
                placeholderTextColor="#9a8460"
                accessibilityLabel="Hero name"
                style={styles.nameInput}
              />
            </View>
            <IconButton
              icon={ui.icon_dice}
              hint="Random name"
              onPress={() => {
                setName(randomName(draft.race, draft.gender, name));
                setNameTouched(false);
                setNameError(null);
                setNameSuggestion(null);
              }}
            />
          </View>
          {/* The title is revealed on the registration form, after the stamp. */}
          {nameError && (
            <Text style={styles.error}>
              {nameError}
              {nameSuggestion && (
                <Text
                  style={styles.suggestion}
                  onPress={() => {
                    setName(nameSuggestion);
                    setNameSuggestion(null);
                    setNameError(null);
                  }}
                >
                  {`  Use ${nameSuggestion}?`}
                </Text>
              )}
            </Text>
          )}
          <Pressable accessibilityRole="button" onPress={begin} style={styles.begin}>
            {({ pressed }) => (
              <>
                <NineSliceSwap off="cc_begin" on="cc_begin_down" active={pressed} />
                <Text style={[styles.beginText, pressed && { marginTop: 3 }]}>{saving ? 'Filing the paperwork…' : 'Begin adventure'}</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
      {classInfo && <ClassInfoPopup cls={draft.cls} onClose={() => setClassInfo(false)} />}
    </KeyboardAvoidingView>
  );
}

// ─── Looks ─────────────────────────────────────────────────────────────────

const LooksOptions = memo(function LooksOptions({
  tab,
  draft,
  resolvedLook: r,
  cardSize,
  images,
  preview,
  set,
}: {
  tab: LooksTab;
  draft: Draft;
  resolvedLook: ReturnType<typeof resolved>;
  cardSize: number;
  images: Images;
  preview: (d: Partial<Draft>, helmet?: boolean) => PuppetRig;
  set: (d: Partial<Draft>) => void;
}) {
  const male = draft.gender === 'male';
  const size = cardSize * 0.92;
  const { options, colours, note } = useMemo(() => {
    let options: { key: string; label: string; on: boolean; rig: PuppetRig; pick: () => void }[] = [];
    let colours: { key: string; color: string; on: boolean; pick: () => void }[] = [];
    let note: string | null = null;

    if (tab === 'face') {
      colours = SKIN_TONES[draft.race].map((t, i) => ({ key: `s${i}`, color: skinSwatch(t), on: draft.skinTone === i, pick: () => set({ skinTone: i }) }));
      if (r.hasBrows) {
        options = BROWS.map((b) => ({ key: b, label: BROW_LABEL[b], on: r.brow === b, rig: preview({ brow: b }, false), pick: () => set({ brow: b }) }));
      } else if (draft.race === 'goblin') {
        options = GOBLIN_FACES.map((_, i) => ({
          key: `f${i}`,
          label: ['Grin', 'One tooth', 'Scarred'][i] ?? 'Face',
          on: draft.goblinFace === i,
          rig: preview({ goblinFace: i }, false),
          pick: () => set({ goblinFace: i }),
        }));
      } else note = 'More noses, eyes and brows arrive with the next art pass.';
    } else if (tab === 'hair') {
      options = HAIRSTYLE_KEYS.map((h) => ({ key: h, label: HAIRSTYLE_LABEL[h], on: r.hair === h, rig: preview({ hair: h }, false), pick: () => set({ hair: h }) }));
      colours = hairColours(r.hairColour, set);
    } else if (tab === 'beard') {
      if (male) {
        const beards: (BeardKey | null)[] = [null, ...(Object.keys(BEARDS) as BeardKey[])];
        options = beards.map((b) => ({
          key: b ?? 'none',
          label: b ? BEARD_LABEL[b] : 'Clean-shaven',
          on: r.beard === b,
          rig: preview({ beard: b }, false),
          pick: () => set({ beard: b }),
        }));
        colours = hairColours(r.hairColour, set);
      } else note = 'No beard. The dwarves are petitioning the Guild about this.';
    } else {
      const extras: (AccessoryKey | null)[] = [null, ...ACCESSORIES];
      options = extras.map((a) => ({
        key: a ?? 'none',
        label: a ? ACCESSORY_LABEL[a] : 'None',
        on: r.accessory === a,
        rig: preview({ accessory: a }, false),
        pick: () => set({ accessory: a }),
      }));
    }
    return { options, colours, note };
  }, [tab, draft, r, male, preview, set]);

  const current = options.findIndex((o) => o.on);
  // Every sub-tab has the same rows (caption, portraits, colours) at fixed heights, so switching never jumps.
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.optionCaption} numberOfLines={1}>
        {note ? ' ' : current >= 0 ? `${options[current]!.label}  ·  ${current + 1}/${options.length}` : `${options.length} options`}
      </Text>
      {note ? (
        <View style={{ height: size, justifyContent: 'center' }}>
          <Text style={styles.note}>{note}</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ height: size, flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          {options.map((o) => (
            <Choice key={o.key} size={size} on={o.on} label={o.label} hideLabel rig={o.rig} images={images} onPress={o.pick} />
          ))}
        </ScrollView>
      )}
      <View style={styles.swatchSlot}>
        {colours.length > 0 && (
          <View style={styles.swatchRow}>
            <NineSlice name="cc_swatch_tray" />
            {colours.map((c) => (
              <Swatch key={c.key} color={c.color} on={c.on} onPress={c.pick} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
});

function hairColours(current: HairColourKey, set: (d: Partial<Draft>) => void) {
  return (Object.keys(HAIR_COLOURS) as HairColourKey[]).map((c) => ({
    key: c,
    color: HAIR_COLOUR_SWATCH[c],
    on: current === c,
    pick: () => set({ hairColour: c }),
  }));
}

// ─── Class ─────────────────────────────────────────────────────────────────

function ClassDetails({ cls, ability, onAbility }: { cls: HeroClassKey; ability: string | null; onAbility: (id: string) => void }) {
  const info = CLASS_INFO[cls];
  const abilities = byRole<{ id: string; name: string }>(HERO_CLASSES[cls].abilities ?? []);
  const picked = abilities.find((a) => a.id === ability);
  // Fixed-size cards keep the square skill art square; shrink only when three won't fit.
  const { width: winW } = useWindowDimensions();
  const cardW = Math.min(96, (winW - 28 - 24) / 3);
  const cardSize = { width: cardW, height: cardW + 22 };
  return (
    <View style={styles.classBody}>
      <Text style={styles.pitch}>{info.pitch}</Text>
      <View style={styles.divider}>
        <View style={styles.rule} />
        <Text style={styles.dividerText} numberOfLines={2}>
          {picked ? ABILITY_TEXT[picked.id] : 'Tap a skill to preview'}
        </Text>
        <View style={styles.rule} />
      </View>
      <View style={styles.abilities}>
        {abilities.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${a.name}. ${ABILITY_TEXT[a.id] ?? ''}`}
            accessibilityState={{ selected: a.id === ability }}
            onPress={() => onAbility(a.id)}
            style={[styles.ability, cardSize, a.id === ability && styles.abilityOn]}
          >
            <View style={styles.abilityWell}>
              <Image source={ABILITY_ICONS[a.id] ?? ABILITY_ICONS.heavy_swing!} style={styles.abilityIcon} resizeMode="cover" />
            </View>
            <NineSlice name="card_frame" />
            <Text style={styles.abilityName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {a.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** The plaque's ⓘ: ratings and what each starting skill does. Tap anywhere to close. */
function ClassInfoPopup({ cls, onClose }: { cls: HeroClassKey; onClose: () => void }) {
  const info = CLASS_INFO[cls];
  const abilities = byRole<{ id: string; name: string }>(HERO_CLASSES[cls].abilities ?? []);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close class details" onPress={onClose} style={styles.scrim}>
      <View style={styles.popup}>
        <NineSlice name="cc_class_card" />
        <Text style={styles.className}>{info.name}</Text>
        <Text style={styles.pitch}>{info.pitch}</Text>
        <View style={styles.ratings}>
          {RATINGS.map(({ key, label }) => (
            <View key={key} style={styles.rating} accessible accessibilityLabel={`${label} ${info.ratings[key]} of 3`}>
              <View style={styles.ratingHead}>
                <Image source={RATING_ICON[key]} style={styles.ratingIcon} />
                <Text style={styles.ratingLabel}>{label}</Text>
              </View>
              <View style={styles.meter}>
                {[1, 2, 3].map((n) => (
                  <View key={n} style={[styles.meterSeg, n <= info.ratings[key] && styles.meterOn]} />
                ))}
              </View>
            </View>
          ))}
        </View>
        {abilities.map((a) => (
          <View key={a.id} style={styles.popupSkill}>
            <Image source={ABILITY_ICONS[a.id] ?? ABILITY_ICONS.heavy_swing!} style={styles.popupSkillIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.popupSkillName}>{a.name}</Text>
              <Text style={styles.popupSkillText}>{ABILITY_TEXT[a.id]}</Text>
            </View>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

// ─── Hero motion ───────────────────────────────────────────────────────────

function demo(a: PuppetAnim, cls: HeroClassKey) {
  if (cls === 'ranger') playBowDraw(a, 700, 280, 1);
  else if (cls === 'wizard') playCast(a, 650, 450, 1, true);
  else playMeleeSwing(a, 520, 1, 1.2);
}

/** A taste of each starting ability, using the same moves as combat (no enemies, no projectiles). */
function playAbility(a: PuppetAnim, id: string) {
  switch (id) {
    case 'heavy_swing':
      return playMeleeSwing(a, 520, 1, 1.4);
    case 'shield_bash':
      return playShieldBash(a, 320, 1);
    case 'second_wind':
      playSecondWind(a, 450, 1);
      return setTimeout(() => playHeal(a, 1), 450);
    case 'twin_strike':
      playMeleeSwing(a, 280, 1, 1);
      return setTimeout(() => playOffSwing(a, 200, 1), 300);
    case 'dirty_trick':
    case 'distracting_chicken':
      return playThrow(a, 380, 1);
    case 'evasion':
      setStatusFx(a, 'ghost', true, 1);
      playDodge(a, 1);
      return setTimeout(() => setStatusFx(a, 'ghost', false, 1), 1200);
    case 'fireball':
      return playCast(a, 700, 380, 1, true);
    case 'frost_nova':
      return playCast(a, 450, 450, 1, true);
    case 'arcane_barrier':
      playCast(a, 300, 210, 1);
      setStatusFx(a, 'barrier', true, 1);
      return setTimeout(() => setStatusFx(a, 'barrier', false, 1), 1600);
    case 'piercing_shot':
      return playBowDraw(a, 650, 280, 1);
    case 'arrow_volley':
      playBowDraw(a, 500, 280, 1);
      return setTimeout(() => playBowDraw(a, 450, 280, 1), 700);
    default:
      return playMeleeSwing(a, 520, 1, 1);
  }
}

function cheer(a: PuppetAnim) {
  a.cheer.value = withSequence(withTiming(1, { duration: 220 }), withDelay(500, withTiming(0, { duration: 260 })));
  a.hop.value = withSequence(withTiming(14, { duration: 160 }), withTiming(0, { duration: 170 }));
}

/** Tapping the hero: a small, random bit of showing off. */
function gesture(a: PuppetAnim) {
  const roll = Math.random();
  if (roll < 0.3) cheer(a);
  else if (roll < 0.55) playSecondWind(a, 380, 1);
  else if (roll < 0.8) {
    a.hop.value = withSequence(withTiming(9, { duration: 120 }), withTiming(0, { duration: 140 }), withTiming(6, { duration: 100 }), withTiming(0, { duration: 120 }));
  } else {
    a.lean.value = withSequence(withTiming(0.35, { duration: 160 }), withTiming(-0.2, { duration: 180 }), withTiming(0, { duration: 200 }));
  }
}

// ─── Small parts ───────────────────────────────────────────────────────────

/** Selected cards glow, so the pick reads at a glance. */
function Glow({ on }: { on: boolean }) {
  // A soft gold shadow hugging the card. (The stretched glow image spilled across the whole panel on web.)
  return <View pointerEvents="none" style={[styles.glow, { opacity: on ? 1 : 0 }]} />;
}

const Choice = memo(function Choice({
  size,
  on,
  label,
  rig,
  images,
  onPress,
  hideLabel,
}: {
  size: number;
  on: boolean;
  label: string;
  rig: PuppetRig;
  images: Images;
  onPress: () => void;
  /** Look options show their name in a caption above the row instead. */
  hideLabel?: boolean;
}) {
  const inset = Math.round(size * 0.09);
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={{ width: size, alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        <Glow on={on} />
        {/* Live portrait over dark teal inside the opening; the frame goes on top. */}
        <View style={[styles.portraitWell, { left: inset, top: inset, right: inset, bottom: inset }]}>
          <Bust rig={rig} size={size - inset * 2} images={images} />
        </View>
        <NineSliceSwap off="cc_portrait" on="cc_portrait_on" active={on} />
      </View>
      {!hideLabel && (
        <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {label}
        </Text>
      )}
    </Pressable>
  );
});

const CrestChoice = memo(function CrestChoice({
  size,
  on,
  label,
  crest,
  onPress,
}: {
  size: number;
  on: boolean;
  label: string;
  crest: number;
  onPress: () => void;
}) {
  const inset = Math.round(size * 0.09);
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={{ width: size + 8, alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        <Glow on={on} />
        <View style={[styles.portraitWell, { left: inset, top: inset, right: inset, bottom: inset }]}>
          <Image source={crest} fadeDuration={0} style={{ width: size - inset * 2 - 4, height: size - inset * 2 - 4 }} />
        </View>
        <NineSliceSwap off="cc_portrait" on="cc_portrait_on" active={on} />
      </View>
      <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </Pressable>
  );
});

/** A plain caption, not a control: the toggles next to it are what you press. */
function LabeledRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.labeledRow}>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

function Toggle({ on, label, icon, onPress }: { on: boolean; label: string; icon: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={styles.toggle}>
      <NineSliceSwap off="cc_toggle" on="cc_toggle_on" active={on} />
      <Image source={icon} style={styles.icon18} />
      <Text style={[styles.toggleText, on && styles.toggleTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Swatch({ color, on, onPress }: { color: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} hitSlop={7} style={styles.swatch}>
      <View style={[styles.swatchDot, { backgroundColor: color }]} />
      <Image source={ui.cc_swatch_ring} resizeMode="contain" fadeDuration={0} style={[styles.swatchRing, { opacity: on ? 0 : 1 }]} />
      <Image source={ui.cc_swatch_ring_on} resizeMode="contain" fadeDuration={0} style={[styles.swatchRing, { opacity: on ? 1 : 0 }]} />
      {on && <Image source={ui.icon_tick} resizeMode="contain" style={styles.swatchTick} />}
    </Pressable>
  );
}

function IconButton({ icon, hint, onPress, on }: { icon: number; hint: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={hint} onPress={onPress} hitSlop={6} style={styles.iconBtn}>
      {({ pressed }) => (
        <>
          <NineSliceSwap off="cc_icon_btn" on="cc_icon_btn_on" active={pressed || !!on} />
          <Image source={icon} style={[styles.icon26, pressed && { marginTop: 2 }]} />
        </>
      )}
    </Pressable>
  );
}

/** The send-off: the registration form slaps down and gets stamped. */
function ApprovedStamp({ name, top, width, height, stamp }: {
  name: string;
  top: number;
  width: number;
  height: number;
  stamp: SharedValue<number>;
}) {
  const form = useSharedValue(0);
  useEffect(() => {
    form.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.back(1.4)) });
    // Both layers hit at phase 1 (690 ms). Only the arm returns after the impression lands.
    stamp.set(
      withSequence(
        withTiming(0, { duration: 0 }),
        withDelay(520, withTiming(1, { duration: 170, easing: Easing.in(Easing.quad) })),
        withDelay(240, withTiming(2, { duration: 260 })),
      ),
    );
  }, [form, stamp]);
  const formStyle = useAnimatedStyle(() => ({
    opacity: form.value,
    transform: [{ translateY: (1 - form.value) * -40 }, { rotate: `${-3 + (1 - form.value) * 6}deg` }, { scale: 0.96 + form.value * 0.04 }],
  }));
  const stampStyle = useAnimatedStyle(() => {
    const impact = Math.max(0, Math.min(1, stamp.value));
    return { opacity: impact, transform: [{ rotate: '-11deg' }, { scale: 2.4 - impact * 1.4 }] };
  });
  const w = Math.min(260, width * 0.66, Math.max(0, height - top - 8) * (260 / 160));
  const k = w / 260;
  return (
    <Animated.View pointerEvents="none" style={[styles.form, { top, width: w, height: 160 * k, left: Math.min(width - w - 10, width * 0.38) }, formStyle]}>
      <Image source={ui.cc_form} fadeDuration={0} style={styles.layer} />
      <Text style={[styles.formHead, { top: 10 * k, fontSize: 12 * k, lineHeight: 16 * k }]} numberOfLines={1} adjustsFontSizeToFit>
        Adventurers&apos; Guild · Registration
      </Text>
      <Text style={[styles.formName, { top: 31 * k, fontSize: 25 * k, lineHeight: 30 * k }]} numberOfLines={1} adjustsFontSizeToFit>
        {name}
      </Text>
      <Text style={[styles.formTitle, { top: 56 * k, fontSize: 13 * k, lineHeight: 16 * k }]} numberOfLines={1} adjustsFontSizeToFit>
        {STARTER_TITLE}
      </Text>
      <Animated.Image
        source={ui.cc_stamp_approved}
        accessibilityLabel="Approved. Against our better judgment."
        fadeDuration={0}
        style={[{ position: 'absolute', top: 73 * k, right: 15 * k, width: 160 * k, height: 70 * k }, stampStyle]}
      />
    </Animated.View>
  );
}

// ─── Clerk ─────────────────────────────────────────────────────────────────

/** speak: say one of these lines. poke: the player did something, so hold off on idle chatter. */
type ClerkHandle = { speak: (lines: ClerkLine[]) => void; poke: () => void };
type Box = { left: number; top: number; width: number; height: number };
/** Little idle business between lines: scribbling (head down, eyes lowered) or glaring up at the queue. */
type ClerkBusiness = 'write' | 'impatient' | null;

/** Layered clerk plus his speech bubble. `children` (the platform and hero) are drawn between them. */
function Clerk({ ref, box, bubble, stamp, children }: {
  ref: Ref<ClerkHandle>;
  box: Box;
  bubble: { left: number; top: number } | null;
  stamp: SharedValue<number>;
  children: ReactNode;
}) {
  const [frame, setFrame] = useState<ClerkFrame>('idle');
  const [business, setBusiness] = useState<ClerkBusiness>(null);
  const [line, setLine] = useState<(ClerkLine & { id: number }) | null>(null);
  const lastText = useRef<string | undefined>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastAction = useRef(0);
  const talking = useRef(false);

  const speak = useCallback((lines: ClerkLine[]) => {
    const l = clerkLine(lines, lastText.current);
    lastText.current = l.text;
    // One array, mutated in place, so the unmount cleanup always sees the live timers.
    timers.current.splice(0).forEach(clearTimeout);
    const talkMs = 700 + l.text.length * 35;
    talking.current = true;
    setBusiness(null);
    setLine({ ...l, id: Date.now() });
    setFrame('talk');
    timers.current.push(
      setTimeout(() => setFrame(l.mood === 'unimpressed' ? 'unimpressed' : 'idle'), talkMs),
      setTimeout(() => setFrame('idle'), talkMs + 1400),
      setTimeout(() => {
        talking.current = false;
        setLine(null);
      }, talkMs + 2000),
    );
  }, []);
  useImperativeHandle(ref, () => ({ speak, poke: () => (lastAction.current = Date.now()) }), [speak]);

  useEffect(() => {
    lastAction.current = Date.now();
    const hello = setTimeout(() => speak(CLERK_LINES.welcome.slice(0, 1)), 500);
    const blink = setInterval(() => setFrame((f) => (f === 'idle' ? 'blink' : f)), 3900);
    const idle = setInterval(() => {
      if (Date.now() - lastAction.current > 25000) {
        lastAction.current = Date.now();
        speak(Math.random() < 0.3 ? CLERK_LINES.experience : CLERK_LINES.idle);
      } else if (!talking.current && Math.random() < 0.45) {
        setBusiness(Math.random() < 0.65 ? 'write' : 'impatient');
      }
    }, 3300);
    const pending = timers.current;
    return () => {
      clearTimeout(hello);
      clearInterval(blink);
      clearInterval(idle);
      pending.forEach(clearTimeout);
    };
  }, [speak]);
  useEffect(() => {
    if (frame !== 'blink') return;
    const t = setTimeout(() => setFrame((f) => (f === 'blink' ? 'idle' : f)), 140);
    return () => clearTimeout(t);
  }, [frame]);

  const nod = useSharedValue(0);
  const tilt = useSharedValue(0);
  useEffect(() => {
    if (line) nod.value = withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 260 }));
  }, [line, nod]);
  useEffect(() => {
    if (!business) {
      tilt.value = withTiming(0, { duration: 220 });
      return;
    }
    if (business === 'write') {
      // Head down, scribbling: a small jitter while the quill moves.
      tilt.value = withSequence(
        withTiming(6, { duration: 260 }),
        withRepeat(withSequence(withTiming(7.2, { duration: 110 }), withTiming(5.6, { duration: 130 })), 6, true),
        withTiming(0, { duration: 260 }),
      );
    } else {
      tilt.value = withSequence(withTiming(-5, { duration: 220 }), withDelay(900, withTiming(0, { duration: 260 })));
    }
    const t = setTimeout(() => setBusiness(null), business === 'write' ? 2200 : 1400);
    return () => clearTimeout(t);
  }, [business, tilt]);
  const headStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${nod.value * 5 + tilt.value}deg` }] }));

  const eyes: ClerkEyes = frame !== 'idle' ? CLERK_EYES[frame] : business === 'write' ? 'down' : business === 'impatient' ? 'up' : 'open';
  return (
    <>
      <View pointerEvents="none" style={[{ position: 'absolute' }, box]}>
        <Image source={guild.clerk.body} style={styles.layer} />
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${(116 / 260) * 100}% ${(143 / 300) * 100}%` }, headStyle]}>
          <Image source={guild.clerk.head} style={styles.layer} />
          {(Object.keys(guild.clerk.eyes) as ClerkEyes[]).map((e) => (
            <Image key={e} source={guild.clerk.eyes[e]} fadeDuration={0} style={[styles.layer, { opacity: eyes === e ? 1 : 0 }]} />
          ))}
          <ClerkMouth talking={frame === 'talk'} />
        </Animated.View>
        <ClerkArm writing={business === 'write'} stamp={stamp} height={box.height} />
        <Image source={guild.clerk.desk} style={styles.layer} />
      </View>
      {children}
      {line && bubble && <ClerkBubble key={line.id} text={line.text} left={bubble.left} top={bubble.top} />}
    </>
  );
}

/** Keep all poses mounted so a fast pen stroke never waits on an image load. */
function ClerkArm({ writing, stamp, height }: { writing: boolean; stamp: SharedValue<number>; height: number }) {
  const stroke = useSharedValue(0);
  useEffect(() => {
    stroke.value = writing ? withRepeat(withTiming(1, { duration: 145, easing: Easing.linear }), -1, true) : 0;
  }, [writing, stroke]);
  const pen = useAnimatedStyle(() => ({ opacity: stamp.value < 0 || stamp.value >= 2 ? 1 : 0 }));
  const a = useAnimatedStyle(() => ({ opacity: stroke.value < 0.5 ? 1 : 0 }));
  const b = useAnimatedStyle(() => ({ opacity: stroke.value >= 0.5 ? 1 : 0 }));
  const raised = useAnimatedStyle(() => {
    const hit = Math.max(0, 1 - Math.abs(stamp.value - 1));
    return {
      opacity: stamp.value >= 0 && stamp.value < 2 ? 1 : 0,
      transform: [{ translateX: hit * height * 0.08 }, { translateY: hit * height * 0.095 }],
    };
  });
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, pen]}>
        <Image source={ui.clerk_arm_idle} fadeDuration={0} style={[styles.layer, { opacity: writing ? 0 : 1 }]} />
        <View style={[StyleSheet.absoluteFill, { opacity: writing ? 1 : 0 }]}>
          <Animated.Image source={ui.clerk_arm_write_a} fadeDuration={0} style={[styles.layer, a]} />
          <Animated.Image source={ui.clerk_arm_write_b} fadeDuration={0} style={[styles.layer, b]} />
        </View>
      </Animated.View>
      <Animated.Image source={ui.clerk_stamp_arm} fadeDuration={0} style={[styles.layer, raised]} />
    </>
  );
}

/** Flaps on the UI thread: no React renders while he talks. */
function ClerkMouth({ talking }: { talking: boolean }) {
  const open = useSharedValue(0);
  useEffect(() => {
    open.value = talking
      ? withRepeat(withSequence(withTiming(1, { duration: 0 }), withDelay(150, withTiming(0, { duration: 0 })), withDelay(150, withTiming(0, { duration: 0 }))), -1)
      : 0;
  }, [talking, open]);
  const talkStyle = useAnimatedStyle(() => ({ opacity: open.value }));
  const closedStyle = useAnimatedStyle(() => ({ opacity: 1 - open.value }));
  return (
    <>
      <Animated.Image source={guild.clerk.mouth.closed} fadeDuration={0} style={[styles.layer, closedStyle]} />
      <Animated.Image source={guild.clerk.mouth.talk} fadeDuration={0} style={[styles.layer, talkStyle]} />
    </>
  );
}

function ClerkBubble({ text, left, top }: { text: string; left: number; top: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1.08, { duration: 150 }), withTiming(1, { duration: 110 }));
  }, [p]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 2), transform: [{ scale: p.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.bubbleWrap, { left, top }, style]}>
      <View style={styles.bubble}>
        <NineSlice name="bubble" />
        <Text style={styles.bubbleText}>{text}</Text>
      </View>
      <Image source={ui.bubble_tail_down} style={styles.bubbleTail} />
    </Animated.View>
  );
}

function skinSwatch([r, g, b]: [number, number, number]) {
  const c = (v: number, k: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(255, r)}, ${c(189, g)}, ${c(133, b)})`;
}

const BREE = 'Bree';

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: C.wood },
  center: { alignItems: 'center', justifyContent: 'center' },
  loading: { color: colors.textDim, fontSize: 15 },
  layer: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  gone: { display: 'none' },
  icon16: { width: 16, height: 16 },
  icon18: { width: 18, height: 18 },
  icon22: { width: 22, height: 22 },
  icon26: { width: 26, height: 26 },

  stage: { flexGrow: 1, flexShrink: 0, overflow: 'hidden', backgroundColor: '#7aa7c7' },
  haze: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(250, 236, 208, 0.24)' },
  header: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  titleBanner: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  // Bree carries extra space above the glyphs; a tight line box plus a small lift centres it on the board.
  title: {
    fontFamily: BREE,
    fontSize: 24,
    lineHeight: 28,
    includeFontPadding: false,
    textAlignVertical: 'center',
    marginTop: -3,
    color: C.cream,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  sideTools: { position: 'absolute', right: 10, gap: 10 },
  tryAttack: { position: 'absolute', bottom: 10, width: 160, height: 40, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  plateText: { fontFamily: BREE, fontSize: 18, color: C.cream },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  plaque: { position: 'absolute', width: 176, height: 32, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  infoDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  infoDotText: { fontFamily: BREE, fontSize: 13, lineHeight: 15, includeFontPadding: false, color: C.ink },
  scrim: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20, 12, 8, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  popup: { width: '100%', maxWidth: 380, paddingHorizontal: 18, paddingVertical: 16, gap: 8 },
  popupSkill: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  popupSkillIcon: { width: 40, height: 40, borderRadius: 6 },
  popupSkillName: { fontFamily: BREE, fontSize: 15, color: C.ink },
  popupSkillText: { fontSize: 13, lineHeight: 16, color: C.inkSoft },
  plaqueText: { fontFamily: BREE, fontSize: 15, lineHeight: 18, includeFontPadding: false, color: C.ink },

  bubbleWrap: { position: 'absolute', width: 150, alignItems: 'center' },
  bubble: { paddingHorizontal: 14, paddingVertical: 9, minHeight: 40, justifyContent: 'center' },
  bubbleText: { color: C.ink, fontFamily: BREE, fontSize: 14, lineHeight: 17, textAlign: 'center' },
  bubbleTail: { width: 25, height: 21, marginTop: -7, marginLeft: -40 },

  form: { position: 'absolute' },
  formHead: { position: 'absolute', left: '18%', right: '9%', textAlign: 'center', fontFamily: BREE, color: C.muted },
  formName: { position: 'absolute', left: '8%', right: '8%', textAlign: 'center', fontFamily: BREE, color: C.ink },
  formTitle: { position: 'absolute', left: '8%', right: '8%', textAlign: 'center', fontFamily: BREE, color: C.inkSoft, fontStyle: 'italic' },

  sheet: { flexShrink: 1, minHeight: 0, backgroundColor: '#3b2414' },
  tabs: { flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingTop: 6, zIndex: 2 },
  tab: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  // The selected tab overlaps the panel rim so they read as one piece.
  tabOn: { marginBottom: -6, height: 48 },
  tabText: { fontFamily: BREE, fontSize: 20, color: C.cream },
  tabTextOn: { color: C.ink },

  // No inner border: the parchment runs edge to edge to give the hero more room.
  panelScroll: { flexGrow: 0, flexShrink: 1, backgroundColor: C.parchment },
  panel: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  panelBody: { gap: 8 },
  tabBody: { position: 'absolute', left: 0, right: 0, top: 0 },
  tabHidden: { opacity: 0 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between' },
  portraitWell: { position: 'absolute', backgroundColor: '#1d4a47', borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', left: 2, top: 2, right: 2, bottom: 2, borderRadius: 8, boxShadow: '0px 0px 10px 3px #ffc93c' },
  choiceLabel: { fontFamily: BREE, fontSize: 16, color: C.inkSoft, marginTop: 2 },
  choiceLabelOn: { color: C.ink },
  blurb: { textAlign: 'center', fontSize: 17, fontFamily: BREE, color: C.ink },
  cosmetic: { textAlign: 'center', fontSize: 12, color: C.muted, fontStyle: 'italic' },

  labeledRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { width: 62, fontFamily: BREE, fontSize: 15, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  toggle: { flex: 1, height: 40, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontFamily: BREE, fontSize: 17, color: C.cream },
  toggleTextOn: { color: C.ink },

  classBody: { gap: 8 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  rule: { flex: 1, height: 2, backgroundColor: C.inkSoft, opacity: 0.5 },
  dividerText: { flexShrink: 1, maxWidth: '70%', fontFamily: BREE, fontSize: 14, lineHeight: 17, color: C.ink, fontStyle: 'italic', textAlign: 'center' },
  className: { fontFamily: BREE, fontSize: 22, lineHeight: 25, color: C.ink, textAlign: 'center' },
  pitch: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, textAlign: 'center', fontStyle: 'italic' },
  ratings: { flexDirection: 'row', gap: 8 },
  rating: { flex: 1, alignItems: 'center', gap: 3 },
  ratingHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingIcon: { width: 18, height: 18 },
  ratingLabel: { fontFamily: BREE, fontSize: 13, color: C.ink },
  meter: { flexDirection: 'row', gap: 3 },
  meterSeg: { width: 20, height: 7, borderRadius: 2, backgroundColor: '#d9c49a', borderWidth: 1, borderColor: '#a98a5c' },
  meterOn: { backgroundColor: C.gold, borderColor: '#9a6414' },
  abilities: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  ability: { width: 96, height: 118, borderRadius: 10 },
  abilityOn: { boxShadow: '0px 0px 6px 2px #ffbc32' },
  abilityWell: { position: 'absolute', left: 4, right: 4, top: 4, bottom: 26, borderRadius: 7, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  abilityIcon: { width: '100%', height: '100%' },
  abilityName: { position: 'absolute', bottom: 2, left: 4, right: 4, height: 24, lineHeight: 24, fontFamily: BREE, fontSize: 15, color: '#21151a', textAlign: 'center' },
  abilityText: { fontSize: 13, lineHeight: 16, minHeight: 32, color: C.ink, textAlign: 'center' },
  abilityHint: { color: C.muted, fontStyle: 'italic' },

  subTabs: { flexDirection: 'row', gap: 6 },
  subTab: { flex: 1, height: 32, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  subTabText: { fontFamily: BREE, fontSize: 14, color: C.cream },
  subTabTextOn: { color: C.ink },
  optionCaption: { fontFamily: BREE, fontSize: 15, lineHeight: 18, color: C.ink, textAlign: 'center' },
  // Room for two rows of colours (12 hair colours), reserved on every sub-tab.
  swatchSlot: { height: 92, justifyContent: 'center' },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  swatch: { width: 32, height: 32 },
  swatchDot: { position: 'absolute', left: 4, top: 4, right: 4, bottom: 4, borderRadius: 12 },
  // Explicit sizes: the ring PNGs are 102 px (@3x) and would otherwise draw at their natural size.
  swatchRing: { position: 'absolute', left: 0, top: 0, width: 32, height: 32 },
  swatchTick: { position: 'absolute', left: 8, top: 8, width: 16, height: 16 },
  looksActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  shuffle: { height: 44, width: 200, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  note: { color: C.muted, fontSize: 13, fontStyle: 'italic', textAlign: 'center' },

  footer: { backgroundColor: C.parchment, paddingHorizontal: 12, paddingTop: 8, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameField: { flex: 1, height: 46, justifyContent: 'center' },
  // The plate is absolutely positioned; on web that paints over unpositioned inputs, so lift the field above it.
  nameInput: { position: 'relative', zIndex: 1, height: 46, fontFamily: BREE, fontSize: 24, color: C.ink, textAlign: 'center', paddingVertical: 0, paddingHorizontal: 16 },
  titleUnder: { textAlign: 'center', fontSize: 16, fontFamily: BREE, color: C.inkSoft, fontStyle: 'italic', marginRight: 52 },
  suggestion: { color: C.teal, textDecorationLine: 'underline' },
  error: { textAlign: 'center', color: C.stamp, fontSize: 13, fontWeight: '700' },
  begin: { height: 54, alignItems: 'center', justifyContent: 'center' },
  beginText: { fontFamily: BREE, fontSize: 26, color: C.ink },
});

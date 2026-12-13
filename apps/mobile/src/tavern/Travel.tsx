import { BlurMask, Canvas, Group, Oval, useClock } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedReaction, withDelay, withTiming, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { adventureFoeFamily, arrivalLine, FIGHT_CHOICE, sceneHasWeapon, ENEMIES, FOE_QUIPS, LOCATIONS, TEMPLATE_BY_ID, TRAVEL_LINES, travelLine } from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, HeroDto } from '@slightly-heroic/shared';
import { resetPuppet, usePuppetAnim, type PuppetAnim } from '../combat/animations';
import { NineSlice } from '../combat/NineSlice';
import { compactBalance } from '../game/hudValues';
import { ArtContext, Bust, Puppet } from '../combat/Puppet';
import { RIGS } from '../combat/rigs';
import { heroRig } from '../character/heroRig';
import { useSharedPartImages } from '../game/partImages';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useFrame } from '../intro/scene';
import { CRITTERS, ROAD_ART, TAVERN_UI, type CritterKey } from './art';
import { clock } from './cards';
import { FoeList, LoadoutStrip } from './Encounter';
import { SceneOutcome, ScenePanel, talking } from './Scene';

/** Road art is 1180 design pixels tall; strips are 2580 wide and tile seamlessly. */
const ART_H = 1180;
const STRIP_W = 2580;
const GROUND_H = 260;
/** Where feet touch the road, in design pixels from the top. */
const FEET_Y = 1010;
/** Walking pace, design px per second (the near layer and ground move at this rate). */
const PACE = 150;
/** The legs scissor with sin(posX / 9): keep the wrapped distance a whole number of strides. */
const STRIDE_WRAP = 18 * Math.PI * 40;
const LINE_MS = 12_000;
const CRITTER_EVERY: [number, number] = [20_000, 30_000];

/** The adventure's location (falls back to the sewers if a template is missing). */
export function roadOf(active: ActiveAdventureDto) {
  const key = TEMPLATE_BY_ID[active.templateId]?.location ?? 'sewers';
  return { key, name: LOCATIONS[key]?.name ?? key, art: ROAD_ART[key] ?? ROAD_ART.sewers! };
}

/**
 * Travel lines for this trip: a new one every 12 s, none repeated until all were seen. A line that
 * names a critter brings that critter onto the road.
 */
export function useTravelLines(active: ActiveAdventureDto | null, hero: HeroDto | null, now: number) {
  const order = useMemo(() => {
    if (!active) return [];
    // Shuffle per trip, seeded by the adventure id, so reopening the view doesn't reset the story.
    let seed = [...active.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const idx = TRAVEL_LINES.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j]!, idx[i]!];
    }
    return idx;
  }, [active]);
  if (!active || !hero || order.length === 0) return { text: null, critter: null, n: 0 };
  const n = Math.max(0, Math.floor((now - Date.parse(active.departedAt)) / LINE_MS));
  const raw = TRAVEL_LINES[order[n % order.length]!]!;
  const critter = (raw.match(/\b(duck|goat|snail|pigeon)\b/i)?.[1]?.toLowerCase() as CritterKey | undefined) ?? null;
  return { text: travelLine(raw, { name: hero.name, gender: hero.look.gender }), critter, n };
}

/** The scene: parallax road, the hero walking in place, the odd critter. */
export function TravelScene({
  w,
  h,
  hero,
  active,
  walking,
  critterCue,
}: {
  w: number;
  h: number;
  hero: HeroDto | null;
  active: ActiveAdventureDto;
  walking: boolean;
  /** A critter the current travel line names, with a key that changes per line. */
  critterCue: { key: CritterKey; id: number } | null;
}) {
  const art = roadOf(active).art;
  const s = h / ART_H;
  const tileW = STRIP_W * s;
  const dist = useSharedValue(0);
  const moving = useSharedValue(walking ? 1 : 0);
  useEffect(() => {
    moving.value = walking ? 1 : 0;
  }, [walking, moving]);
  useFrameCallback((f) => {
    if (!moving.value) return;
    dist.value += ((f.timeSincePreviousFrame ?? 16) / 1000) * PACE * s;
  });
  const feetY = FEET_Y * s;

  return (
    <View style={[styles.scene, { width: w, height: h }]}>
      <Image source={art.sky} style={{ position: 'absolute', left: 0, top: 0, width: Math.max(w, (1290 * s)), height: h }} resizeMode="cover" />
      <Strip source={art.far} dist={dist} factor={0.15} tileW={tileW} top={0} height={h} />
      <Strip source={art.mid} dist={dist} factor={0.4} tileW={tileW} top={0} height={h} />
      <Strip source={art.near} dist={dist} factor={1} tileW={tileW} top={0} height={h} />
      <Strip source={art.ground} dist={dist} factor={1} tileW={tileW} top={h - GROUND_H * s} height={GROUND_H * s} />
      <Critters w={w} h={h} s={s} dist={dist} feetY={feetY} cue={critterCue} running={walking} />
      <WalkingHero hero={hero} x={w * 0.36} y={feetY} scale={(h * 0.4) / 125} dist={dist} walking={walking} />
      {/* Exploring: nobody is waiting yet. The foes walk in only if it comes to a fight. */}
      {!walking && !(active.kind === 'exploration' && talking(active)) && (
        <ArrivalFoes templateId={active.templateId} w={w} feetY={feetY} scale={(h * 0.4) / 125} />
      )}
    </View>
  );
}

function Strip({ source, dist, factor, tileW, top, height }: { source: ImageSourcePropType; dist: SharedValue<number>; factor: number; tileW: number; top: number; height: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -((dist.value * factor) % tileW) }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top, height, width: tileW * 2, flexDirection: 'row' }, style]}>
      <Image source={source} style={{ width: tileW, height }} resizeMode="stretch" />
      <Image source={source} style={{ width: tileW, height }} resizeMode="stretch" />
    </Animated.View>
  );
}

/**
 * The hero walks for real (posX grows, so the legs scissor) while the group slides back by the
 * same amount: on screen they stay put and the road moves under their feet.
 */
function WalkingHero({ hero, x, y, scale, dist, walking }: { hero: HeroDto | null; x: number; y: number; scale: number; dist: SharedValue<number>; walking: boolean }) {
  const { images, ready } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const anim = usePuppetAnim();
  const clk = useClock();
  useEffect(() => {
    resetPuppet(anim, x, y);
  }, [anim, x, y, hero?.id]);
  useEffect(() => {
    setWalking(anim, walking);
  }, [anim, walking]);
  const walked = useDerivedValue(() => dist.value % STRIDE_WRAP);
  useAnimatedReaction(
    () => walked.value,
    (v) => stepTo(anim, x + v),
  );
  const back = useDerivedValue(() => [{ translateX: -walked.value }]);
  if (!hero || !rig || !ready) return null;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <ArtContext.Provider value={images}>
        <Oval x={x - 24 * scale} y={y - 4 * scale} width={48 * scale} height={8 * scale} color="#00000055">
          <BlurMask blur={2.5 * scale} style="normal" />
        </Oval>
        <Group transform={back}>
          <Puppet rig={rig} anim={anim} clock={clk} facing={1} sceneScale={scale} />
        </Group>
      </ArtContext.Provider>
    </Canvas>
  );
}

/** Spots for up to three foes, right of the hero, as fractions of the width (and a step up for the back row). */
const FOE_SPOTS: [number, number][] = [
  [0.68, 0],
  [0.84, -0.035],
  [0.95, 0.01],
];

/** On arrival the foes walk in from the right and square up to the hero. */
function ArrivalFoes({ templateId, w, feetY, scale }: { templateId: string; w: number; feetY: number; scale: number }) {
  const { images, ready } = useSharedPartImages();
  const clk = useClock();
  const foes = (TEMPLATE_BY_ID[templateId]?.enemies ?? []).slice(0, FOE_SPOTS.length);
  if (!ready || foes.length === 0) return null;
  // Where each foe's head is, for the odd quip.
  const heads = foes.map((key, i) => {
    const spot = FOE_SPOTS[i]!;
    const rig = RIGS[ENEMIES[key].rig] ?? RIGS.goblin!;
    const size = (ENEMIES[key] as { size?: number }).size ?? 1;
    return { x: w * spot[0], y: feetY + feetY * spot[1] - rig.height * rig.scale * size * scale };
  });
  return (
    <>
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <ArtContext.Provider value={images}>
        {foes
          .map((key, i) => ({ key, i, spot: FOE_SPOTS[i]! }))
          // Back row first, so the front one is drawn over it.
          .sort((a, b) => a.spot[1] - b.spot[1])
          .map(({ key, i, spot }) => (
            <Foe key={`${key}_${i}`} rigKey={ENEMIES[key].rig} size={(ENEMIES[key] as { size?: number }).size ?? 1} x={w * spot[0]} y={feetY + feetY * spot[1]} from={w + 80 + i * 50} delay={250 + i * 300} scale={scale} clock={clk} />
          ))}
      </ArtContext.Provider>
    </Canvas>
    <FoeQuips templateId={templateId} heads={heads} w={w} />
    </>
  );
}

/** How often foes say anything on arrival: rarely, so it stays funny. */
const QUIP_CHANCE = 0.35;
const QUIP_START_MS = 2600;
const QUIP_MS = 2600;

/** Now and then the foes trade a line over the hero's head: one exchange per arrival, if any. */
function FoeQuips({ templateId, heads, w }: { templateId: string; heads: { x: number; y: number }[]; w: number }) {
  const [exchange] = useState(() => {
    if (Math.random() >= QUIP_CHANCE) return null;
    const quips = FOE_QUIPS[adventureFoeFamily(templateId)];
    return quips[Math.floor(Math.random() * quips.length)]!;
  });
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (!exchange) return;
    const timers = [
      setTimeout(() => setStep(0), QUIP_START_MS),
      setTimeout(() => setStep(1), QUIP_START_MS + QUIP_MS),
      setTimeout(() => setStep(2), QUIP_START_MS + QUIP_MS * 2),
    ];
    return () => timers.forEach(clearTimeout);
  }, [exchange]);
  if (!exchange || step < 0 || step > 1 || heads.length === 0) return null;
  const speaker = heads[Math.min(step, heads.length - 1)]!;
  const width = 150;
  const left = Math.max(6, Math.min(w - width - 6, speaker.x - width * 0.7));
  return (
    <Animated.View key={step} entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} pointerEvents="none" style={[styles.quip, { left, top: Math.max(4, speaker.y - 44), width }]}>
      <Text style={styles.quipText}>{exchange[step]}</Text>
    </Animated.View>
  );
}

function Foe({ rigKey, size, x, y, from, delay, scale, clock: clk }: { rigKey: string; size: number; x: number; y: number; from: number; delay: number; scale: number; clock: SharedValue<number> }) {
  const anim = usePuppetAnim();
  useEffect(() => {
    walkIn(anim, from, x, y, delay);
  }, [anim, from, x, y, delay]);
  return <Puppet rig={RIGS[rigKey] ?? RIGS.goblin!} anim={anim} clock={clk} facing={-1} sceneScale={scale} size={size} />;
}

function walkIn(a: PuppetAnim, from: number, to: number, y: number, delay: number) {
  resetPuppet(a, from, y);
  a.moving.value = 1;
  a.posX.value = withDelay(
    delay,
    withTiming(to, { duration: 1300, easing: Easing.out(Easing.quad) }, (done) => {
      if (done) a.moving.value = 0;
    }),
  );
}

function setWalking(a: PuppetAnim, on: boolean) {
  a.moving.value = on ? 1 : 0;
}

function stepTo(a: PuppetAnim, x: number) {
  'worklet';
  a.posX.value = x;
}

type Visit = { id: number; key: CritterKey; born: number };
const CRITTER_KEYS = Object.keys(CRITTERS) as CritterKey[];

/** One critter at a time: the one a line names, or a random one every 20–30 s. */
function Critters({ w, h, s, dist, feetY, cue, running }: { w: number; h: number; s: number; dist: SharedValue<number>; feetY: number; cue: { key: CritterKey; id: number } | null; running: boolean }) {
  const [visit, setVisit] = useState<Visit | null>(null);
  const size = h * 0.2;

  // A named critter takes the stage; it's replaced only by the next named one.
  useEffect(() => {
    if (!cue || !running) return;
    const t = setTimeout(() => setVisit({ id: cue.id * 1000 + 1, key: cue.key, born: dist.value }), 0);
    return () => clearTimeout(t);
  }, [cue, running, dist]);
  useEffect(() => {
    if (!running || visit) return;
    const wait = CRITTER_EVERY[0] + Math.random() * (CRITTER_EVERY[1] - CRITTER_EVERY[0]);
    const t = setTimeout(() => setVisit({ id: Date.now(), key: CRITTER_KEYS[Math.floor(Math.random() * CRITTER_KEYS.length)]!, born: dist.value }), wait);
    return () => clearTimeout(t);
  }, [running, visit, dist]);
  if (!visit) return null;
  return <Critter key={visit.id} visit={visit} w={w} s={s} size={size} dist={dist} feetY={feetY} onGone={() => setVisit(null)} />;
}

function Critter({ visit, w, s, size, dist, feetY, onGone }: { visit: Visit; w: number; s: number; size: number; dist: SharedValue<number>; feetY: number; onGone: () => void }) {
  const c = CRITTERS[visit.key];
  // Screen speed relative to the road: the road moves left at PACE; the critter adds its own pace.
  // Below zero it overtakes the hero (yes, the snail).
  const factor = 1 + c.speed / PACE;
  const overtakes = factor < 0;
  const start = overtakes ? -size : w;
  const frame = useFrame(c.frames.length, c.frameMs);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: start - (dist.value - visit.born) * factor }, { scaleX: overtakes ? -1 : 1 }] }));
  // Gone once it has crossed the screen (or after a while if it barely moves).
  useEffect(() => {
    const px = w + size * 2;
    const ms = Math.min(45_000, (px / (Math.max(0.15, Math.abs(factor)) * PACE * s)) * 1000);
    const t = setTimeout(onGone, ms);
    return () => clearTimeout(t);
  }, [w, size, factor, s, onGone]);
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: feetY - size * 0.92, width: size, height: size }, style]}
    >
      {c.frames.map((f, i) => (
        <Image key={i} source={f} style={[StyleSheet.absoluteFill, { width: size, height: size, opacity: i === frame ? 1 : 0 }]} resizeMode="contain" />
      ))}
    </Animated.View>
  );
}

/** The panel while travelling: where, how far along, how long, what's happening; on arrival, who's waiting. */
export function TravelPanel({
  active,
  now,
  hero,
  line,
  busy,
  onChoose,
  onClose,
}: {
  active: ActiveAdventureDto;
  now: number;
  hero: HeroDto | null;
  line: string | null;
  busy: boolean;
  /** A scene's choice. */
  onChoose: (choiceId: string) => void;
  onClose: () => void;
}) {
  const road = roadOf(active);
  const t = TEMPLATE_BY_ID[active.templateId];
  const from = Date.parse(active.departedAt);
  const to = Date.parse(active.arrivesAt);
  const arrived = active.arrived || now >= to;
  const progress = arrived ? 1 : Math.min(1, Math.max(0, (now - from) / Math.max(1, to - from)));

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          {!arrived && <Text style={styles.kicker}>On the road to</Text>}
          <Text style={styles.place} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {road.name}
          </Text>
          <Text style={styles.quest} numberOfLines={1}>
            {t?.title}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      {arrived && talking(active) ? (
        <ScenePanel active={active} hero={hero} busy={busy} onChoose={onChoose} />
      ) : arrived ? (
        <>
          {active.defeats === 0 && active.scene?.log.length ? (
            // How the scene ended: it came to this.
            <SceneOutcome templateId={active.templateId} entry={active.scene.log[active.scene.log.length - 1]!} hero={hero} gold={active.rewards.gold} />
          ) : (
          <Text style={styles.line}>
            {active.defeats === 0
              ? hero
                ? arrivalLine(active.id, active.templateId, { name: hero.name, gender: hero.look.gender })
                : null
              : active.retriesLeft > 0
                ? 'They are still here. Round two is on the house.'
                : 'Last try. Lose again and you keep 30%.'}
          </Text>
          )}
          <FoeList templateId={active.templateId} tier={active.tier} specialization={active.specialization} level={active.level} foeLevels={active.foeLevels} />
          {hero && <LoadoutStrip hero={hero} />}
        </>
      ) : (
        <>
          <Route progress={progress} hero={hero} destination={road.art.icon} />
          <View style={styles.timer}>
            <NineSlice name="cc_label" />
            <Text style={styles.timerLabel}>Arriving in</Text>
            <Text style={styles.countdown}>{clock(to - now)}</Text>
          </View>
          {line && (
            <Animated.View key={line} entering={FadeIn.duration(300)} style={styles.lineBox}>
              <Text style={styles.line}>{line}</Text>
            </Animated.View>
          )}
        </>
      )}
    </View>
  );
}

/** Under the travel panel, always in view: Back to Town on the road; Fight (and Retreat) on arrival. */
export function TravelActions({
  active,
  now,
  busy,
  onFight,
  onChoose,
  onRetreat,
}: {
  active: ActiveAdventureDto;
  now: number;
  busy: boolean;
  onFight: () => void;
  /** A scene's choice (drawing your weapon). */
  onChoose: (choiceId: string) => void;
  onRetreat: () => void;
}) {
  const arrived = active.arrived || now >= Date.parse(active.arrivesAt);
  const keep = { xp: Math.floor(active.rewards.xp * 0.3), gold: Math.floor(active.rewards.gold * 0.3) };
  if (!arrived) {
    return (
      <View style={{ gap: 4 }}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/town')} style={({ pressed }) => [styles.town, pressed && { transform: [{ translateY: 2 }] }]}>
          <NineSlice name="cc_subtab_on" />
          <Text style={styles.townText}>Back to Town</Text>
        </Pressable>
        <Text style={styles.note}>The trip goes on without you watching.</Text>
      </View>
    );
  }
  if (talking(active)) {
    // A scene: the choices in the panel are the main event. Down here, the ways out of it, kept quiet so
    // nobody skips the talking by reflex: walking away, and (where someone's there) a dark-red weapon.
    const weapon = sceneHasWeapon(active.templateId);
    return (
      <View style={[styles.actions, { justifyContent: 'space-between' }]}>
        {weapon && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Draw your weapon: stop talking and fight"
            disabled={busy}
            onPress={() => onChoose(FIGHT_CHOICE)}
            style={({ pressed }) => [styles.weapon, pressed && { transform: [{ translateY: 1 }], backgroundColor: '#5e1912' }]}
          >
            <Text style={styles.weaponText}>⚔ Draw your weapon</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" disabled={busy} onPress={onRetreat} style={[styles.retreat, !weapon && { flex: 1 }]}>
          <Text style={styles.retreatText}>{weapon ? 'Walk away' : 'Turn back'}</Text>
          <Text style={styles.keep}>
            keep {compactBalance(keep.xp)} XP, {compactBalance(keep.gold)} gold
          </Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onFight} style={({ pressed }) => [styles.fight, pressed && { transform: [{ translateY: 2 }] }]}>
        <NineSlice name="cc_begin" />
        <Text style={styles.fightText}>⚔ {active.defeats > 0 ? 'Try again' : 'Fight!'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onRetreat} style={styles.retreat}>
        <Text style={styles.retreatText}>Retreat</Text>
        <Text style={styles.keep}>
          keep {compactBalance(keep.xp)} XP, {compactBalance(keep.gold)} gold
        </Text>
      </Pressable>
    </View>
  );
}

/** Tavern, footprints, destination; the walked part glows and the pin with the hero's head moves along. */
function Route({ progress, hero, destination }: { progress: number; hero: HeroDto | null; destination: ImageSourcePropType }) {
  const [width, setWidth] = useState(0);
  const { images } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const ICON = 58;
  const PIN = 42;
  const FACE = PIN * 0.72;
  const track = Math.max(0, width - ICON * 2);
  const prints = Math.max(0, Math.floor(track / 26));
  return (
    <View style={styles.route} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Image source={TAVERN_UI.tavernIcon} style={{ width: ICON, height: ICON }} />
      <View style={styles.prints}>
        <View style={styles.trail} />
        <View style={[styles.trail, styles.walked, { width: `${progress * 100}%` }]} />
        {Array.from({ length: prints }, (_, i) => (
          <Image
            key={i}
            source={TAVERN_UI.footprints}
            style={{ width: 20, height: 9, opacity: (i + 0.5) / prints <= progress ? 1 : 0.28, transform: [{ rotate: i % 2 ? '6deg' : '-6deg' }] }}
            resizeMode="contain"
          />
        ))}
      </View>
      <Image source={destination} style={{ width: ICON, height: ICON }} />
      {width > 0 && (
        <View pointerEvents="none" style={[styles.pin, { left: ICON + progress * track - PIN / 2, width: PIN, height: (PIN * 180) / 160 }]}>
          {rig && (
            // The ring's hole is centred 80 px down the 160 × 180 art.
            <View style={[styles.pinFace, { width: FACE, height: FACE, borderRadius: FACE, left: (PIN - FACE) / 2, top: PIN / 2 - FACE / 2 }]}>
              <Bust rig={rig} size={FACE} images={images} />
            </View>
          )}
          <Image source={TAVERN_UI.pin} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="contain" />
        </View>
      )}
    </View>
  );
}


const styles = StyleSheet.create({
  scene: { overflow: 'hidden', backgroundColor: '#6f8fb0' },
  panel: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  quip: { position: 'absolute', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, backgroundColor: C.cream, borderWidth: 2, borderColor: '#3b2716' },
  quipText: { fontFamily: BREE, fontSize: 12, color: C.ink, textAlign: 'center' },
  kicker: { fontFamily: BREE, fontSize: 11, color: C.muted, textTransform: 'uppercase', letterSpacing: 1 },
  place: { fontFamily: BREE, fontSize: 20, color: C.ink },
  quest: { fontFamily: BREE, fontSize: 13, color: C.inkSoft, fontStyle: 'italic' },
  close: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: BREE, fontSize: 20, color: C.inkSoft },
  route: { flexDirection: 'row', alignItems: 'center', height: 76, paddingTop: 16 },
  prints: { flex: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', height: 16 },
  trail: { position: 'absolute', left: 0, right: 0, top: 3, height: 10, borderRadius: 5, backgroundColor: '#5a3a2222' },
  walked: { right: undefined, backgroundColor: '#f2c14e99', borderWidth: 1, borderColor: '#c8902a88' },
  pin: { position: 'absolute', top: -2 },
  pinFace: { position: 'absolute', overflow: 'hidden', backgroundColor: '#e8d6b0' },
  timer: { alignSelf: 'center', minWidth: 170, paddingHorizontal: 30, paddingVertical: 8, alignItems: 'center' },
  timerLabel: { fontFamily: BREE, fontSize: 11, color: C.inkSoft, textTransform: 'uppercase', letterSpacing: 1 },
  countdown: { fontFamily: BREE, fontSize: 30, color: C.ink, lineHeight: 34 },
  lineBox: { padding: 10, borderRadius: 10, backgroundColor: '#5a3a2214' },
  line: { fontFamily: BREE, fontSize: 14.5, color: C.ink, textAlign: 'center', fontStyle: 'italic' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fight: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' },
  fightText: { fontFamily: BREE, fontSize: 21, color: C.onGold, ...onGoldShadow },
  retreat: { alignItems: 'center', paddingHorizontal: 6 },
  weapon: { height: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 10, borderWidth: 2, borderColor: '#45110b', backgroundColor: '#7a2219' },
  weaponText: { fontFamily: BREE, fontSize: 14, color: '#ffe6cc' },
  retreatText: { fontFamily: BREE, fontSize: 15, color: C.ink, textDecorationLine: 'underline' },
  keep: { fontFamily: BREE, fontSize: 11, color: C.muted },
  town: { height: 48, alignItems: 'center', justifyContent: 'center' },
  townText: { fontFamily: BREE, fontSize: 16, color: C.onGold, ...onGoldShadow },
  note: { fontFamily: BREE, fontSize: 12, color: C.muted, textAlign: 'center' },
});

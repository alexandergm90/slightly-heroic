import { BlurMask, Canvas, Group, LinearGradient, Oval, Path, Rect, RoundedRect, vec } from '@shopify/react-native-skia';
import type { HeroDto } from '@slightly-heroic/shared';
import { useRouter } from 'expo-router';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Image, Platform, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withDecay, withTiming, type SharedValue } from 'react-native-reanimated';
import { playBowDraw, playCast, playMeleeSwing, resetPuppet, usePuppetAnim, walkTo, type PuppetAnim } from '../combat/animations';
import { CHAT } from '../game/insets';
import { useSharedPartImages, type PartImages } from '../game/partImages';
import { Slice9 } from '../game/Slice9';
import { ArtContext, Puppet } from '../combat/Puppet';
import { heroRig } from '../character/heroRig';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { useToast } from '../game/toast';
import { useTownCamera } from './camera';
import { useTownImages } from './art';
import { TownScene } from './TownScene';
import { CharacterInk, ContactShadow } from './CharacterInk';
import { TOWN_CHARACTER_SCALE } from './scene';
import { BUILDINGS, HERO_SPOTS, HOME, WORLD, type Building } from './world';

const QUEST_MARKER = require('../../assets/art/town/layered/quest_marker.png');

/** Keep the same relative scale between the puppet and the painted villagers. */
const HERO_SCALE = 1.25 * TOWN_CHARACTER_SCALE;
const POINTER = 'M -26 -28 L -10 -28 L 0 -18 L 10 -28 L 26 -28 L 0 0 Z';
// Keep the square clear. The fountain quip and future buildings still respond to taps.
const LABELLED_BUILDINGS = BUILDINGS.filter((b) => b.open && b.id !== 'fountain');
/** Not built yet: their plates only appear once you zoom in, so the opening view stays clean. */
const CLOSED_BUILDINGS = BUILDINGS.filter((b) => !b.open && b.id !== 'fountain');
const TAP_SLOP = 8;

type Pt = { x: number; y: number };

/**
 * The town: one continuous map you drag and pinch (mouse wheel or trackpad pinch on web), with
 * labels that keep their size at every zoom. Tapping a building opens it. The camera position is
 * remembered for the session; the Town tab recentres it.
 *
 * It stays mounted behind the other in-game pages (see the (game) layout), so coming back is
 * instant. While another page covers it (`active` false) its clock stops, so nothing redraws.
 */
export const TownMap = memo(function TownMap({ topInset, bottomInset, active = true }: { topInset: number; bottomInset: number; active?: boolean }) {
  const router = useRouter();
  const toast = useToast((s) => s.show);
  const art = useTownImages();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const k = useSharedValue(1);
  const [pressed, setPressed] = useState<string | null>(null);
  const recenterTick = useTownCamera((s) => s.recenterTick);
  const ref = useRef<ComponentRef<typeof View>>(null);

  const limits = useMemo(() => {
    const min = Math.max(size.w / WORLD.w, size.h / WORLD.h);
    return { min, max: Math.max(min * 2.6, 1.05), home: min * 1.45 };
  }, [size]);

  // Place the camera: the saved spot for this session, or the central square.
  const placed = useRef(false);
  const place = (animated: boolean) => {
    if (!size.w) return;
    const saved = useTownCamera.getState().saved;
    const zoom = clamp(saved?.zoom ?? limits.home, limits.min, limits.max);
    const cx = saved?.x ?? HOME.x;
    const cy = saved?.y ?? HOME.y;
    const nx = clamp(size.w / 2 - cx * zoom, size.w - WORLD.w * zoom, 0);
    // Centre between the HUD and the tab bar, not the raw screen.
    const midY = topInset + (size.h - topInset - bottomInset) / 2;
    const ny = clamp(midY - cy * zoom, size.h - WORLD.h * zoom, 0);
    cancelAnimation(tx);
    cancelAnimation(ty);
    if (animated) {
      const cfg = { duration: 420 };
      tx.set(withTiming(nx, cfg));
      ty.set(withTiming(ny, cfg));
      k.set(withTiming(zoom, cfg));
    } else {
      tx.set(nx);
      ty.set(ny);
      k.set(zoom);
    }
  };
  useEffect(() => {
    if (!size.w) return;
    place(placed.current);
    placed.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, recenterTick]);

  // Remember where the player left the camera.
  const remember = () => {
    if (!size.w) return;
    const midY = topInset + (size.h - topInset - bottomInset) / 2;
    useTownCamera.getState().save((size.w / 2 - tx.value) / k.value, (midY - ty.value) / k.value, k.value);
  };
  const rememberRef = useRef(remember);
  useLayoutEffect(() => {
    rememberRef.current = remember;
  });
  useEffect(() => () => rememberRef.current(), []);

  /** Zoom to `next`, keeping the world point under screen point (px, py) still. */
  const zoomAt = (px: number, py: number, next: number, from = { tx: tx.value, ty: ty.value, k: k.value }) => {
    const z = clamp(next, limits.min, limits.max);
    const wx = (px - from.tx) / from.k;
    const wy = (py - from.ty) / from.k;
    k.set(z);
    tx.set(clamp(px - wx * z, size.w - WORLD.w * z, 0));
    ty.set(clamp(py - wy * z, size.h - WORLD.h * z, 0));
  };

  const hero = useHero((s) => s.hero);
  const heroAnim = usePuppetAnim();
  const heroAt = useRef<Pt>(HERO_SPOTS[0]!);

  const onTap = (x: number, y: number) => {
    const wx = (x - tx.value) / k.value;
    const wy = (y - ty.value) / k.value;
    const dy = heroAnim.posY.value - wy;
    if (hero && Math.abs(wx - heroAnim.posX.value) < 39 * HERO_SCALE && dy > -12 && dy < 120 * HERO_SCALE) {
      flourish(heroAnim, hero.look.cls);
      return;
    }
    const b = hitTest(wx, wy);
    if (!b) return;
    setPressed(b.id);
    setTimeout(() => setPressed(null), 220);
    if (b.id === 'fountain') {
      toast(b.quip);
      return;
    }
    remember();
    setTimeout(() => {
      if (b.id === 'gate') router.replace('/world');
      // The Tipsy Hen is its own screen: walking in means the tavern itself, not a page about it.
      else if (b.id === 'tavern') router.replace('/quests');
      else router.push({ pathname: '/building/[id]', params: { id: b.id } });
    }, 140);
  };

  // Drag, pinch and tap, via the View's responder props. Touch counts can change mid-gesture, so
  // each change starts a new baseline. Release velocity is tracked here for the glide.
  const g = useRef({
    touches: 0,
    start: { tx: 0, ty: 0, k: 1 },
    p0: { x: 0, y: 0 },
    d0: 1,
    moved: false,
    multi: false,
    t0: 0,
    last: { x: 0, y: 0 },
    lastT: 0,
    vx: 0,
    vy: 0,
  });
  const begin = (e: GestureResponderEvent) => {
    const pts = points(e);
    const s = g.current;
    s.touches = pts.length;
    s.start = { tx: tx.value, ty: ty.value, k: k.value };
    s.p0 = mid(pts);
    s.last = s.p0;
    s.d0 = Math.max(1, dist(pts));
    if (pts.length > 1) s.multi = true;
  };
  const onGrant = (e: GestureResponderEvent) => {
    cancelAnimation(tx);
    cancelAnimation(ty);
    const now = Date.now();
    Object.assign(g.current, { moved: false, multi: false, t0: now, lastT: now, vx: 0, vy: 0 });
    begin(e);
  };
  const onMove = (e: GestureResponderEvent) => {
    const pts = points(e);
    const s = g.current;
    if (pts.length !== s.touches) begin(e);
    const p = mid(pts);
    const now = Date.now();
    const dt = now - s.lastT;
    if (dt > 0 && pts.length === s.touches) {
      s.vx = 0.8 * ((p.x - s.last.x) / dt) + 0.2 * s.vx;
      s.vy = 0.8 * ((p.y - s.last.y) / dt) + 0.2 * s.vy;
    }
    s.lastT = now;
    s.last = p;
    if (Math.abs(p.x - s.p0.x) + Math.abs(p.y - s.p0.y) > TAP_SLOP) s.moved = true;
    if (pts.length > 1) {
      const scale = dist(pts) / s.d0;
      // Pinch around the fingers' midpoint, and let the midpoint drag the map too.
      const wx = (s.p0.x - s.start.tx) / s.start.k;
      const wy = (s.p0.y - s.start.ty) / s.start.k;
      const z = clamp(s.start.k * scale, limits.min, limits.max);
      k.set(z);
      tx.set(clamp(p.x - wx * z, size.w - WORLD.w * z, 0));
      ty.set(clamp(p.y - wy * z, size.h - WORLD.h * z, 0));
    } else {
      tx.set(clamp(s.start.tx + p.x - s.p0.x, size.w - WORLD.w * k.value, 0));
      ty.set(clamp(s.start.ty + p.y - s.p0.y, size.h - WORLD.h * k.value, 0));
    }
  };
  const onEnd = () => {
    const s = g.current;
    const now = Date.now();
    if (!s.moved && !s.multi && now - s.t0 < 450) onTap(s.p0.x, s.p0.y);
    else if (!s.multi) {
      // Glide to a stop (no glide if the finger rested before lifting).
      const still = now - s.lastT > 80;
      const vx = still ? 0 : s.vx;
      const vy = still ? 0 : s.vy;
      const z = k.value;
      tx.set(withDecay({ velocity: vx * 1000, deceleration: 0.994, clamp: [size.w - WORLD.w * z, 0] }));
      ty.set(withDecay({ velocity: vy * 1000, deceleration: 0.994, clamp: [size.h - WORLD.h * z, 0] }));
    }
    setTimeout(() => rememberRef.current(), 700);
  };

  // Web: mouse wheel and trackpad pinch (which arrives as a wheel event with ctrlKey) zoom at the cursor.
  const zoomRef = useRef(zoomAt);
  useLayoutEffect(() => {
    zoomRef.current = zoomAt;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = ref.current as unknown as WebElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (ev: WebWheel) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      const speed = ev.ctrlKey ? 0.012 : 0.0018;
      zoomRef.current(ev.clientX - r.left, ev.clientY - r.top, k.value * Math.exp(-ev.deltaY * speed));
      rememberRef.current();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [k]);

  const clock = usePausableClock(active);
  const [heroZ, setHeroZ] = useState(HERO_SPOTS[0]!.y);
  // Read here, not inside HeroActor: React context doesn't reach into the Skia canvas's tree.
  const parts = useSharedPartImages();
  const actors = useMemo(
    () =>
      hero && parts.ready
        ? [{ z: heroZ, node: <HeroActor hero={hero} images={parts.images} anim={heroAnim} clock={clock} heroAt={heroAt} onDepth={setHeroZ} active={active} /> }]
        : [],
    [hero, parts, heroZ, heroAnim, clock, active],
  );

  const camera = useDerivedValue(() => [{ translateX: tx.value }, { translateY: ty.value }, { scale: k.value }]);

  return (
    <View
      ref={ref}
      style={styles.root}
      onLayout={({ nativeEvent: { layout } }) => setSize({ w: layout.width, h: layout.height })}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={camera}>
          {art && <TownScene images={art} clock={clock} actors={actors} />}
          {pressed && <PressGlow b={BUILDINGS.find((b) => b.id === pressed)!} />}
        </Group>
        <Sunlight w={size.w} h={size.h} />
      </Canvas>
      {size.w > 0 &&
        LABELLED_BUILDINGS.map((b) => (
          <Label key={b.id} b={b} tx={tx} ty={ty} k={k} sw={size.w} top={topInset} bottom={size.h - bottomInset} pressed={pressed === b.id} quest={b.id === 'tavern'} />
        ))}
      {size.w > 0 &&
        CLOSED_BUILDINGS.map((b) => <Label key={b.id} b={b} tx={tx} ty={ty} k={k} sw={size.w} top={topInset} bottom={size.h - bottomInset} pressed={false} showAbove={limits.home * 1.25} />)}
      {!art && <Text style={styles.loading}>Unrolling the map…</Text>}
    </View>
  );
});

/**
 * Milliseconds of town time, like Skia's useClock, but it only advances while `active`: a paused
 * town has no changing values, so its canvas stops redrawing. Animations resume where they stopped.
 */
function usePausableClock(active: boolean) {
  const clock = useSharedValue(0);
  const frames = useFrameCallback((f) => {
    clock.value += f.timeSincePreviousFrame ?? 0;
  }, active);
  useEffect(() => {
    frames.setActive(active);
  }, [frames, active]);
  return clock;
}

/** Screen-space light: warm sun from the upper left, a cool falloff towards the lower right. */
function Sunlight({ w, h }: { w: number; h: number }) {
  if (!w) return null;
  return (
    <>
      <Rect x={0} y={0} width={w} height={h} blendMode="softLight">
        <LinearGradient start={vec(0, 0)} end={vec(w, h)} colors={['#ffd79a99', '#ffd79a00', '#00000000', '#1a2448aa']} positions={[0, 0.45, 0.6, 1]} />
      </Rect>
      <Rect x={0} y={0} width={w} height={h} blendMode="multiply">
        <LinearGradient start={vec(w * 0.3, h * 0.2)} end={vec(w, h)} colors={['#ffffff00', '#2a3156' + '40']} />
      </Rect>
    </>
  );
}

function hitTest(wx: number, wy: number): Building | undefined {
  // Smallest first, so the fountain wins over the square around it.
  return [...BUILDINGS]
    .sort((a, b) => a.hit.w * a.hit.h - b.hit.w * b.hit.h)
    .find((b) => wx >= b.hit.x && wx <= b.hit.x + b.hit.w && wy >= b.hit.y && wy <= b.hit.y + b.hit.h);
}

/** A building's name plate. Constant on-screen size, so it reads at every zoom. */
const Label = memo(function Label({
  b,
  tx,
  ty,
  k,
  sw,
  top,
  bottom,
  pressed,
  quest,
  showAbove,
}: {
  b: Building;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  k: SharedValue<number>;
  sw: number;
  /** Screen y of the HUD's bottom edge and of the tab bar's top edge: plates stay between them. */
  top: number;
  bottom: number;
  pressed: boolean;
  quest?: boolean;
  /** Only show once zoomed in past this scale (closed buildings). */
  showAbove?: number;
}) {
  // Rough plate size from its text, to keep it whole on screen and clear of the chat button.
  const plateHalfW = Math.max(76, 28 + b.name.length * 7.4) / 2;
  const plateH = showAbove === undefined ? 30 : 42;
  const style = useAnimatedStyle(() => {
    let x = b.label.x * k.value + tx.value;
    let y = b.label.y * k.value + ty.value;
    // While the building is partly on screen, keep its plate over the building where possible, but
    // the screen edge wins: a sliver of building at the edge still gets a whole, readable plate.
    const left = b.hit.x * k.value + tx.value;
    const right = (b.hit.x + b.hit.w) * k.value + tx.value;
    const above = b.hit.y * k.value + ty.value;
    const below = (b.hit.y + b.hit.h) * k.value + ty.value;
    if (right > 0 && left < sw) x = Math.min(Math.max(Math.min(Math.max(x, left), right), EDGE), sw - EDGE);
    // Same up and down: never under the HUD or the tab bar.
    if (below > top && above < bottom) y = Math.min(Math.max(Math.min(Math.max(y, above), below), top + plateH + 6), bottom - 4);
    // Slide right, out from behind the floating chat button.
    const chatTop = bottom - CHAT.gap - CHAT.size - 6;
    const chatRight = CHAT.left + CHAT.size + 6;
    const overChat = x + plateHalfW > CHAT.left - 6 && x - plateHalfW < chatRight;
    if (overChat && y > chatTop && y - plateH < bottom - CHAT.gap + 6) x = chatRight + plateHalfW;
    const opacity = showAbove === undefined ? 1 : Math.min(1, Math.max(0, (k.value - showAbove) / (showAbove * 0.12)));
    return {
      opacity,
      transform: [{ translateX: x - LABEL_W / 2 }, { translateY: y - LABEL_H }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.labelBox, style]}>
      {quest && <Image source={QUEST_MARKER} style={styles.quest} resizeMode="contain" />}
      <View style={[styles.plate, pressed && { transform: [{ scale: 1.12 }] }]}>
        <Slice9 art="label_plate" />
        <Text numberOfLines={1} style={styles.plateText}>
          {b.name}
        </Text>
        {showAbove !== undefined && <Text style={styles.soon}>Coming soon</Text>}
      </View>
    </Animated.View>
  );
});

function PressGlow({ b }: { b: Building }) {
  return (
    <Group opacity={0.3} blendMode="screen">
      <RoundedRect x={b.hit.x} y={b.hit.y} width={b.hit.w} height={b.hit.h} r={60} color="#ffe9a8">
        <BlurMask blur={30} style="normal" />
      </RoundedRect>
    </Group>
  );
}

/** The player's hero, strolling between a few spots by the fountain. Reports its depth as it moves. */
function HeroActor({
  hero,
  images,
  anim,
  clock,
  heroAt,
  onDepth,
  active,
}: {
  hero: HeroDto;
  images: PartImages | null;
  anim: PuppetAnim;
  clock: SharedValue<number>;
  heroAt: RefObject<Pt>;
  onDepth: (z: number) => void;
  active: boolean;
}) {
  const rig = useMemo(() => heroRig(hero.look, hero.equipped), [hero]);
  const [facing, setFacing] = useState<1 | -1>(1);

  useEffect(() => {
    const p = heroAt.current;
    resetPuppet(anim, p.x, p.y);
  }, [anim, heroAt, hero.id]);
  // Every so often, stroll to another spot by the fountain (not while another page covers the town).
  useEffect(() => {
    if (!active) return;
    let i = 0;
    const t = setInterval(() => {
      i = (i + 1 + Math.floor(Math.random() * (HERO_SPOTS.length - 1))) % HERO_SPOTS.length;
      const to = HERO_SPOTS[i]!;
      const from = heroAt.current;
      setFacing(to.x >= from.x ? 1 : -1);
      walkTo(anim, to.x, to.y, Math.hypot(to.x - from.x, to.y - from.y) * 22, 1);
      heroAt.current = to;
      onDepth(Math.max(to.y, from.y));
    }, 9000);
    return () => clearInterval(t);
  }, [anim, heroAt, onDepth, active]);

  const ring = useDerivedValue(() => [{ translateX: anim.posX.value }, { translateY: anim.posY.value }]);
  // Leave room for headgear and follow the hero up during a flourish.
  const clearance = 132 * HERO_SCALE * rig.scale;
  const pointer = useDerivedValue(() => [
    { translateX: anim.posX.value },
    { translateY: anim.posY.value - clearance - anim.hop.value * HERO_SCALE },
  ]);
  // Bound the ink filter to the puppet and its full equipment swing at every zoom.
  const inkBounds = useDerivedValue(() => ({
    x: anim.posX.value - 300, y: anim.posY.value - 360, width: 600, height: 480,
  }));
  return (
    <ArtContext.Provider value={images}>
      <Group transform={ring}>
        <ContactShadow x={0} y={0} width={105} />
        <Oval x={-65} y={-18} width={130} height={36} style="stroke" strokeWidth={12} color="#ffbc16aa">
          <BlurMask blur={6} style="normal" />
        </Oval>
        <Oval x={-65} y={-18} width={130} height={36} style="stroke" strokeWidth={11} color="#301c12" />
        <Oval x={-65} y={-18} width={130} height={36} style="stroke" strokeWidth={6.5}>
          <LinearGradient start={vec(0, -18)} end={vec(0, 18)} colors={['#ffb314', '#fff799', '#ffda16']} />
        </Oval>
      </Group>
      <Group clip={inkBounds}>
        <CharacterInk>
          <Puppet rig={rig} anim={anim} clock={clock} facing={facing} sceneScale={HERO_SCALE} />
        </CharacterInk>
      </Group>
      <Group transform={pointer}>
        <Path path={POINTER} color="#20150f" style="stroke" strokeWidth={5} strokeJoin="round" />
        <Path path={POINTER}>
          <LinearGradient start={vec(0, -28)} end={vec(0, 0)} colors={['#fff691', '#ffda16', '#f89705']} />
        </Path>
      </Group>
    </ArtContext.Provider>
  );
}

function flourish(a: PuppetAnim, cls: HeroDto['look']['cls']) {
  if (cls === 'ranger') playBowDraw(a, 700, 280, 1);
  else if (cls === 'wizard') playCast(a, 650, 450, 1, true);
  else playMeleeSwing(a, 520, 1, 1.2);
}

function points(e: GestureResponderEvent): Pt[] {
  const t = e.nativeEvent.touches;
  if (t && t.length > 0) return Array.from(t, (p) => ({ x: p.locationX, y: p.locationY }));
  return [{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
}
const mid = (p: Pt[]) => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length });
const dist = (p: Pt[]) => (p.length > 1 ? Math.hypot(p[0]!.x - p[1]!.x, p[0]!.y - p[1]!.y) : 1);
function clamp(v: number, lo: number, hi: number) {
  'worklet';
  return lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
}

interface WebWheel {
  preventDefault(): void;
  clientX: number;
  clientY: number;
  deltaY: number;
  ctrlKey: boolean;
}
interface WebElement {
  addEventListener(type: 'wheel', fn: (e: WebWheel) => void, opts: { passive: boolean }): void;
  removeEventListener(type: 'wheel', fn: (e: WebWheel) => void): void;
  getBoundingClientRect(): { left: number; top: number };
}

const LABEL_W = 220;
const LABEL_H = 64;
/** How close to the screen edge a plate may sit (half a plate plus a margin). */
const EDGE = 82;

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: '#3d6b2c', overflow: 'hidden' },
  loading: { position: 'absolute', top: '48%', left: 0, right: 0, textAlign: 'center', fontFamily: BREE, fontSize: 18, color: C.cream },
  labelBox: { position: 'absolute', left: 0, top: 0, width: LABEL_W, height: LABEL_H, alignItems: 'center', justifyContent: 'flex-end' },
  plate: { minWidth: 76, paddingHorizontal: 14, paddingVertical: 5, alignItems: 'center' },
  plateText: {
    fontFamily: BREE,
    fontSize: 13,
    color: C.cream,
    textShadowColor: '#0b2624',
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 1 },
  },
  quest: { width: 30, height: 30, marginBottom: 2 },
  soon: { fontFamily: BREE, fontSize: 10, color: C.cream, opacity: 0.75, marginTop: -1 },
});

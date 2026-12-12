import { BreeSerif_400Regular, useFonts } from '@expo-google-fonts/bree-serif';
import { BlurMask, Canvas, Group, Oval, useClock } from '@shopify/react-native-skia';
import type { DepartedHeroDto, HeroDto } from '@slightly-heroic/shared';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError } from '../api/client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playBowDraw, playCast, playMeleeSwing, resetPuppet, usePuppetAnim, type PuppetAnim } from '../combat/animations';
import { usePartImages } from '../combat/art/manifest';
import { ui } from '../combat/art/ui';
import { fillImage, NineSlice, NineSliceSwap } from '../combat/NineSlice';
import { ArtContext, Bust, Puppet } from '../combat/Puppet';
import { CLASS_INFO, RACE_LABEL } from '../character/creation';
import { heroRig } from '../character/heroRig';
import { BREE, C } from '../intro/palette';
import { FlipBook, PhoneFrame, useFrame, type Scene } from '../intro/scene';
import { SignInSheet } from '../intro/SignInSheet';
import { useHero } from '../stores/heroStore';
import { LoadingScreen } from '../ui/LoadingScreen';

const art = {
  bg: require('../../assets/art/tavern/tavern_bg.jpg'),
  stage: require('../../assets/art/tavern/tavern_stage.png'),
  barkeep: [require('../../assets/art/tavern/tavern_barkeep.png'), require('../../assets/art/tavern/tavern_barkeep_b.png')],
  cat: [require('../../assets/art/tavern/tavern_cat.png'), require('../../assets/art/tavern/tavern_cat_b.png')],
  fire: [
    require('../../assets/art/tavern/tavern_fire_a.png'),
    require('../../assets/art/tavern/tavern_fire_b.png'),
    require('../../assets/art/tavern/tavern_fire_c.png'),
  ],
  card: require('../../assets/ui/card_hero.png'),
  cardOn: require('../../assets/ui/card_hero_on.png'),
  portrait: require('../../assets/ui/portrait_frame.png'),
  plus: require('../../assets/ui/icon_plus.png'),
  account: require('../../assets/ui/icon_account.png'),
};
/** Design pixels (1290 × 2796): the stage's top surface, where the hero stands, and the roster's top. */
/** The stage is drawn at 72% so the cat and the fireplace stay in view. */
const STAGE = { w: 900 * 0.72, h: 300 * 0.72, bottom: 1300 };
const FOOT = { x: 645, y: STAGE.bottom - STAGE.h * 0.58 };
const ROSTER_TOP = 1330;

/**
 * "Choose your hero" in the tavern: a big animated preview of the selected hero on a stage, the
 * roster below (portraits from the real rig), Create new hero while slots are free, Enter town.
 */
export function HeroSelect() {
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  const [failed, setFailed] = useState(false);
  const images = usePartImages((e) => {
    console.warn('Character art', e);
    setFailed(true);
  });
  // Wait for the hero art too, so heroes don't pop in half-drawn.
  if ((!fonts && !fontError) || (!failed && Object.values(images).some((i) => !i))) return <LoadingScreen line="Waking the barkeep…" />;
  return (
    <View style={styles.screen}>
      <PhoneFrame background={art.bg}>{(sc) => <Tavern sc={sc} images={images} />}</PhoneFrame>
    </View>
  );
}

/** The sleeping barkeep, the cat and the fire: slow flip-book loops. */
function Decor({ sc }: { sc: Scene }) {
  const breath = useFrame(2, 1700);
  const flame = useFrame(3, 140);
  return (
    <>
      <FlipBook frames={art.barkeep} index={breath} style={sc.at(-60, 905, 720 * 0.62, 480 * 0.62)} />
      <FlipBook frames={art.fire} index={flame} style={sc.at(1033, 1045, 320 * 0.62, 288 * 0.62)} />
    </>
  );
}

/** Drawn after the stage so the stage never covers it. */
function Cat({ sc }: { sc: Scene }) {
  const tail = useFrame(2, 2300);
  return <FlipBook frames={art.cat} index={tail} style={sc.at(1010, 1400, 540 * 0.55, 540 * 0.55)} />;
}

function Tavern({ sc, images }: { sc: Scene; images: ReturnType<typeof usePartImages> }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [account, setAccount] = useState(false);
  const heroes = useHero((s) => s.heroes);
  const selected = useHero((s) => s.hero);
  const select = useHero((s) => s.select);
  const load = useHero((s) => s.load);
  const status = useHero((s) => s.status);
  const slots = useHero((s) => s.slots);
  const departed = useHero((s) => s.departed);
  const play = useHero((s) => s.play);
  const restore = useHero((s) => s.restore);
  const [menuFor, setMenuFor] = useState<HeroDto | null>(null);
  const [deleting, setDeleting] = useState<HeroDto | null>(null);
  useEffect(() => {
    if (status === 'idle') void load();
  }, [load, status]);

  // Departed heroes still hold their slot until they're purged.
  const free = Math.max(0, slots - heroes.length - departed.length);
  const enter = () => {
    if (!selected) return;
    play(selected.id).catch((e) => console.warn('Recording last played failed', e));
    router.replace('/town');
  };

  return (
    <>
      <Decor sc={sc} />
      <Stage hero={selected} images={images} sc={sc} />
      <Cat sc={sc} />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <IconButton icon={ui.icon_back} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={styles.titlePlate}>
          <NineSlice name="cc_title" />
          <Text style={styles.title}>Choose your hero</Text>
        </View>
        <IconButton icon={art.account} label="Account" onPress={() => setAccount(true)} />
      </View>

      <View style={[styles.rosterWrap, { top: Math.min(sc.y(ROSTER_TOP), sc.h * 0.62), paddingBottom: insets.bottom + 12 }]}>
        <ScrollView contentContainerStyle={styles.roster}>
          {heroes.map((h) => (
            <HeroCard key={h.id} hero={h} images={images} active={h.id === selected?.id} onPress={() => select(h.id)} onMenu={() => setMenuFor(h)} />
          ))}
          {free > 0 ? (
            <CreateCard onPress={() => router.push('/create-hero')} />
          ) : (
            status === 'ready' && <Text style={styles.dim}>All {slots} hero slots are taken. More slots are coming to the shop.</Text>
          )}
          {departed.length > 0 && <Text style={styles.section}>Recently departed</Text>}
          {departed.map((h) => (
            <DepartedCard key={h.id} hero={h} onRestore={() => restore(h.id).catch((e) => console.warn('Restore failed', e))} />
          ))}
          {status === 'loading' && heroes.length === 0 && <Text style={styles.dim}>Checking the guest book…</Text>}
          {status === 'offline' && <Text style={styles.dim}>Can't reach the Guild. Your heroes will appear once it's back.</Text>}
        </ScrollView>
        <Pressable accessibilityRole="button" disabled={!selected} onPress={enter} style={[styles.enter, !selected && { opacity: 0.5 }]}>
          {({ pressed }) => (
            <>
              <NineSliceSwap off="cc_begin" on="cc_begin_down" active={pressed} />
              <Text style={[styles.enterText, pressed && { marginTop: 3 }]}>Enter town</Text>
            </>
          )}
        </Pressable>
      </View>
      {menuFor && (
        <HeroMenu
          hero={menuFor}
          onClose={() => setMenuFor(null)}
          onDelete={() => {
            setDeleting(menuFor);
            setMenuFor(null);
          }}
        />
      )}
      {deleting && <DeleteDialog hero={deleting} onClose={() => setDeleting(null)} />}
      {account && <SignInSheet onClose={() => setAccount(false)} />}
    </>
  );
}

/** Secondary menu for a hero card: management lives here, out of the way. */
function HeroMenu({ hero, onClose, onDelete }: { hero: HeroDto; onClose: () => void; onDelete: () => void }) {
  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.dialog} onPress={() => {}}>
        <NineSlice name="sheet_parchment" />
        <Text style={styles.dialogTitle}>{hero.name}</Text>
        <MenuItem label="Rename (coming soon)" disabled />
        <MenuItem label="Delete hero…" danger onPress={onDelete} />
        <MenuItem label="Cancel" onPress={onClose} />
      </Pressable>
    </Pressable>
  );
}

function MenuItem({ label, onPress, danger, disabled }: { label: string; onPress?: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: '#e8d3a8' }]}>
      <Text style={[styles.menuText, danger && { color: '#b3261e' }, disabled && { opacity: 0.45 }]}>{label}</Text>
    </Pressable>
  );
}

/** Type the hero's name to confirm. The hero can be restored for 7 days. */
function DeleteDialog({ hero, onClose }: { hero: HeroDto; onClose: () => void }) {
  const remove = useHero((s) => s.remove);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const matches = typed.trim().toLowerCase() === hero.name.toLowerCase();
  const confirm = async () => {
    setBusy(true);
    try {
      await remove(hero.id, typed);
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Can't reach the Guild. Try again in a moment.");
      setBusy(false);
    }
  };
  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.dialog} onPress={() => {}}>
        <NineSlice name="sheet_parchment" />
        <Text style={styles.dialogTitle}>Delete {hero.name}?</Text>
        <Text style={styles.dialogBody}>
          {hero.name} will leave the tavern. You can bring them back from Recently departed for 7 days; after that they're gone for good.
        </Text>
        <TextInput
          value={typed}
          onChangeText={(t) => {
            setTyped(t);
            setError(null);
          }}
          placeholder={`Type ${hero.name} to confirm`}
          placeholderTextColor="#a08a6a"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {error && <Text style={styles.error}>{error}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!matches || busy}
          onPress={confirm}
          style={[styles.danger, (!matches || busy) && { opacity: 0.45 }]}
        >
          <Text style={styles.dangerText}>{busy ? 'Saying goodbye…' : 'Delete hero'}</Text>
        </Pressable>
        <MenuItem label="Keep them" onPress={onClose} />
      </Pressable>
    </Pressable>
  );
}

function DepartedCard({ hero, onRestore }: { hero: DepartedHeroDto; onRestore: () => void }) {
  const days = Math.max(1, Math.ceil((new Date(hero.purgeAt).getTime() - Date.now()) / 86_400_000));
  return (
    <View style={[styles.card, styles.departed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardName} numberOfLines={1}>{hero.name}</Text>
        <Text style={styles.cardSub}>Leaves for good in {days} day{days === 1 ? '' : 's'}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onRestore} style={styles.restore}>
        <Text style={styles.restoreText}>Restore</Text>
      </Pressable>
    </View>
  );
}

function Stage({ hero, images, sc }: { hero: HeroDto | null; images: ReturnType<typeof usePartImages>; sc: Scene }) {
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const clock = useClock();
  const anim = usePuppetAnim();
  const footX = sc.ox + FOOT.x * sc.s;
  const footY = sc.y(FOOT.y);
  // The hero stands about 780 design pixels tall (a puppet is ~125 units).
  const sceneScale = (700 * sc.s) / 125;
  useEffect(() => {
    resetPuppet(anim, footX, footY);
  }, [anim, footX, footY, hero?.id]);
  // Each newly selected hero shows off once.
  useEffect(() => {
    if (!hero) return;
    const t = setTimeout(() => flourish(anim, hero.look.cls), 350);
    return () => clearTimeout(t);
  }, [anim, hero]);

  return (
    <>
      <Image source={art.stage} style={sc.at(FOOT.x - STAGE.w / 2, STAGE.bottom, STAGE.w, STAGE.h)} />
      {rig && (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <ArtContext.Provider value={images}>
            <Oval x={footX - 22 * sceneScale} y={footY - 4 * sceneScale} width={44 * sceneScale} height={8 * sceneScale} color="#00000040">
              <BlurMask blur={2.5 * sceneScale} style="normal" />
            </Oval>
            <Group>
              <Puppet rig={rig} anim={anim} clock={clock} facing={1} sceneScale={sceneScale} />
            </Group>
          </ArtContext.Provider>
        </Canvas>
      )}
      {hero && (
        <Pressable
          accessibilityLabel={`Poke ${hero.name}`}
          style={{ position: 'absolute', left: footX - 60 * sceneScale, width: 120 * sceneScale, top: footY - 130 * sceneScale, height: 130 * sceneScale }}
          onPress={() => flourish(anim, hero.look.cls)}
        />
      )}
      {!hero && <Text style={[styles.emptyStage, { top: footY - 120 * sc.s * 3 }]}>The stage is empty. Register a hero!</Text>}
    </>
  );
}

function HeroCard({
  hero,
  images,
  active,
  onPress,
  onMenu,
}: {
  hero: HeroDto;
  images: ReturnType<typeof usePartImages>;
  active: boolean;
  onPress: () => void;
  onMenu: () => void;
}) {
  const rig = useMemo(() => heroRig(hero.look, hero.equipped), [hero]);
  // The ⋯ button sits beside the select area, not inside it: on web a Pressable button renders as
  // <button>, and a <button> inside a <button> is invalid HTML.
  return (
    <View style={[styles.card, styles.cardRow]}>
      <Image source={active ? art.cardOn : art.card} style={styles.cardBg} resizeMode="stretch" />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={onPress}
        onLongPress={onMenu}
        style={styles.cardMain}
      >
        <View style={styles.portrait}>
          <View style={styles.portraitInner}>
            <Bust rig={rig} size={52} images={images} />
          </View>
          <Image source={art.portrait} style={styles.portraitRing} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardName, active && { color: C.cream }]} numberOfLines={1}>{hero.name}</Text>
          <Text style={[styles.cardSub, active && { color: '#cfe3dc' }]} numberOfLines={1}>
            {RACE_LABEL[hero.look.race].name} {CLASS_INFO[hero.look.cls].name}
          </Text>
        </View>
        <Text style={[styles.cardLevel, active && { color: C.cream }]}>Lv {hero.level}</Text>
        {active && <Image source={ui.icon_check} style={styles.check} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Manage ${hero.name}`} hitSlop={8} onPress={onMenu} style={styles.more}>
        <Text style={[styles.moreText, active && { color: C.cream }]}>⋯</Text>
      </Pressable>
    </View>
  );
}

function CreateCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.card}>
      <Image source={art.card} style={styles.cardBg} resizeMode="stretch" />
      <Image source={art.plus} style={styles.plusIcon} />
      <Text style={styles.cardName}>Create new hero</Text>
    </Pressable>
  );
}

function IconButton({ icon, label, onPress }: { icon: number; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconBtn}>
      {/* fillImage, not absoluteFill: on web an Image without width/height falls back to its 138px source size. */}
      <Image source={ui.btn_square} style={fillImage} />
      <Image source={icon} style={{ width: 24, height: 24 }} resizeMode="contain" />
    </Pressable>
  );
}

function flourish(a: PuppetAnim, cls: HeroDto['look']['cls']) {
  if (cls === 'ranger') playBowDraw(a, 700, 280, 1);
  else if (cls === 'wizard') playCast(a, 650, 450, 1, true);
  else playMeleeSwing(a, 520, 1, 1.2);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#3a2416' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, gap: 8 },
  titlePlate: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: BREE, fontSize: 22, color: C.cream },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  emptyStage: { position: 'absolute', left: 0, right: 0, fontFamily: BREE, fontSize: 17, color: C.cream, textAlign: 'center', textShadowColor: C.ink, textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } },
  rosterWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.parchment, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderTopWidth: 3, borderColor: C.wood, paddingTop: 12, paddingHorizontal: 14, gap: 10 },
  roster: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingLeft: 10, paddingRight: 12, minHeight: 74 },
  cardBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  cardRow: { gap: 4 },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  portrait: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  portraitInner: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#e8d3a8', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  portraitRing: { position: 'absolute', top: 0, left: 0, width: 58, height: 58 },
  plusIcon: { width: 54, height: 54 },
  cardName: { fontFamily: BREE, fontSize: 20, color: C.ink },
  cardSub: { fontFamily: BREE, fontSize: 14, color: C.muted },
  cardLevel: { fontFamily: BREE, fontSize: 17, color: C.ink },
  check: { width: 22, height: 22 },
  enter: { height: 58, alignItems: 'center', justifyContent: 'center' },
  enterText: { fontFamily: BREE, fontSize: 26, color: C.ink },
  dim: { fontFamily: BREE, fontSize: 14, color: C.muted, textAlign: 'center' },
  section: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, marginTop: 6 },
  departed: { opacity: 0.85, borderStyle: 'dashed' },
  restore: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: C.teal },
  restoreText: { fontFamily: BREE, fontSize: 15, color: C.cream },
  more: { paddingHorizontal: 6, paddingVertical: 2 },
  moreText: { fontSize: 22, color: C.inkSoft, fontWeight: '700' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,12,6,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 380, padding: 26, gap: 10 },
  dialogTitle: { fontFamily: BREE, fontSize: 23, color: C.ink, textAlign: 'center' },
  dialogBody: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, textAlign: 'center' },
  menuItem: { paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  menuText: { fontFamily: BREE, fontSize: 18, color: C.teal },
  // position: 'relative' matters on web: RN-web's <input> is static, so the absolutely positioned
  // parchment NineSlice would paint over it and hide the field.
  input: { position: 'relative', fontFamily: BREE, fontSize: 17, color: C.ink, backgroundColor: '#fffaf0', borderWidth: 2, borderColor: '#c9b089', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  error: { fontFamily: BREE, fontSize: 14, color: '#b3261e', textAlign: 'center' },
  danger: { backgroundColor: '#b3261e', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  dangerText: { fontFamily: BREE, fontSize: 18, color: C.cream },
});

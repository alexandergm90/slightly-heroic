import { router, useLocalSearchParams } from 'expo-router';
import { BlurMask, Canvas, LinearGradient, Oval, Rect, useClock, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ITEMS, SLOT_LABEL, type EquipSlot, type HeroClass } from '@slightly-heroic/game-data';
import type { OwnedItemDto } from '@slightly-heroic/shared';
import { playBowDraw, playCast, playMeleeSwing, resetPuppet, usePuppetAnim } from '../../combat/animations';
import { NineSlice } from '../../combat/NineSlice';
import { ArtContext, Puppet } from '../../combat/Puppet';
import { CLASS_INFO, RACE_LABEL } from '../../character/creation';
import { heroRig } from '../../character/heroRig';
import { useGameInsets, useGameWidth } from '../../game/insets';
import { useSharedPartImages } from '../../game/partImages';
import { HERO_ROOM, STAT_ICON } from '../../gear/art';
import { Bag, bagCell, type BagFilter } from '../../gear/Bag';
import { buildOf, statsOf } from '../../gear/format';
import { ItemIcon } from '../../gear/ItemIcon';
import { RoomLights, Sparkles } from '../../gear/HeroFx';
import { ItemSheet } from '../../gear/ItemSheet';
import { AbilitiesPanel } from '../../gear/AbilitiesPanel';
import { StatsPanel } from '../../gear/StatsPanel';
import { BREE, C, onGoldShadow } from '../../intro/palette';
import { useHero } from '../../stores/heroStore';
import { useTavern } from '../../stores/tavernStore';

const LEFT: EquipSlot[] = ['head', 'chest', 'hands', 'feet'];
const RIGHT: EquipSlot[] = ['mainHand', 'offHand', 'ring', 'amulet'];
type Tab = 'bag' | 'stats' | 'abilities';

const SIDE = 10; // page margin
const PANEL_PAD = 16; // parchment inset
const TITLE_H = 50;
const QUICK_H = 44;
const TABS_H = 44;
const BANNER_H = 164;
const EASE = { duration: 280, easing: Easing.out(Easing.cubic) };

const QUIPS = [
  'Careful. I bruise like a peach.',
  "That's my good side.",
  'Are we fighting? Please say no.',
  'This helmet is load-bearing.',
  'Yes, the moustache is real.',
  'I was told there would be snacks.',
  'Stop poking the hero.',
  'Heroic stance. Practising.',
];

/**
 * The hero in their room: title and class over the live puppet, the eight gear slots either side,
 * the four numbers that matter, then Bag / Stats / Abilities on the parchment. Stats and Abilities
 * expand the parchment and shrink the hero to a banner; Bag brings the hero back. Swipe the tabs
 * up or down, or press the arrow, to do the same by hand.
 */
export default function HeroPage() {
  const hero = useHero((s) => s.hero);
  const items = useHero((s) => (s.itemsFor === s.hero?.id ? s.items : null));
  const loadInventory = useHero((s) => s.loadInventory);
  const markSeen = useHero((s) => s.markSeen);
  const setAbilities = useHero((s) => s.setAbilities);
  const setPassive = useHero((s) => s.setPassive);
  const busy = useHero((s) => s.busy);
  const { images, ready } = useSharedPartImages();
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const anim = usePuppetAnim();
  const clock = useClock();
  const { height } = useWindowDimensions();
  const gameW = useGameWidth();
  const insets = useGameInsets();
  const [w, setW] = useState(gameW);
  const [tab, setTab] = useState<Tab>('bag');
  // Other screens can open a tab (the Tipsy Hen's "change abilities / gear" buttons).
  const { tab: wanted, from } = useLocalSearchParams<{ tab?: string; from?: string }>();
  // Sent here from an adventure's arrival screen: offer the way back while it's still on.
  const onAdventure = useTavern((s) => !!s.tavern?.active && s.heroId === hero?.id);
  const backToAdventure = from === 'adventure' && onAdventure;
  const [lastWanted, setLastWanted] = useState<string | undefined>(undefined);
  if (wanted !== lastWanted) {
    setLastWanted(wanted);
    if (wanted === 'bag' || wanted === 'stats' || wanted === 'abilities') setTab(wanted);
  }
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<BagFilter>('all');
  const [open, setOpen] = useState<OwnedItemDto | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Give the bag two full rows, the stage whatever is left (within reason).
  const innerW = w - SIDE * 2 - PANEL_PAD * 2;
  const cell = bagCell(innerW);
  const panelMin = PANEL_PAD * 2 + TABS_H + 10 + 36 + 10 + cell * 2 + 8 + 6;
  const avail = height - insets.top - insets.bottom;
  const stageH = Math.round(Math.max(236, Math.min(380, avail - QUICK_H - 16 - panelMin)));
  const gap = 8;
  const slot = Math.min(68, Math.floor((stageH - TITLE_H - 10 - gap * 3) / 4));
  const fullScale = (stageH - TITLE_H - 12) / 150;
  const fullGround = stageH - 8;
  // Expanded: a waist-up portrait, cropped by the stat bar.
  const bannerScale = BANNER_H / 88;
  const bannerGround = BANNER_H + 44 * bannerScale;
  const sceneScale = expanded ? bannerScale : fullScale;

  // 0 = hero on stage, 1 = parchment expanded.
  const e = useSharedValue(0);
  useEffect(() => {
    e.value = withTiming(expanded ? 1 : 0, EASE);
  }, [e, expanded]);
  const roomH = HERO_ROOM.aspect * w;
  const stageStyle = useAnimatedStyle(() => ({
    height: interpolate(e.value, [0, 1], [stageH, BANNER_H]),
  }));
  const roomStyle = useAnimatedStyle(() => ({
    top: interpolate(e.value, [0, 1], [insets.top + fullGround - HERO_ROOM.floorY * roomH, insets.top - 0.14 * roomH]),
  }));

  useEffect(() => {
    loadInventory(true).then(
      () => setLoadError(false),
      () => setLoadError(true),
    );
  }, [loadInventory, hero?.id]);
  useEffect(() => {
    if (expanded) resetPuppet(anim, w * 0.27, bannerGround);
    else resetPuppet(anim, w / 2, fullGround);
  }, [anim, w, expanded, fullGround, bannerGround, hero?.id]);
  // A little golden sparkle whenever the outfit changes (rig objects are cached per outfit).
  const [sparkle, setSparkle] = useState(0);
  const [lastRig, setLastRig] = useState(rig);
  if (lastRig !== rig) {
    if (lastRig && rig) setSparkle((n) => n + 1);
    setLastRig(rig);
  }

  const stats = useMemo(() => (hero ? statsOf(hero) : null), [hero]);
  const build = useMemo(() => (hero ? buildOf(hero) : null), [hero]);
  const loadout = useMemo(() => (stats?.spec.abilities ?? []).map((a) => a.id), [stats]);
  const wornBySlot = useMemo(() => {
    const m: Partial<Record<EquipSlot, OwnedItemDto>> = {};
    for (const i of items ?? []) if (i.equippedSlot) m[i.equippedSlot as EquipSlot] = i;
    return m;
  }, [items]);
  const newCount = items?.filter((i) => i.isNew && !i.equippedSlot).length ?? 0;

  const pickTab = (t: Tab) => {
    setTab(t);
    setExpanded(t !== 'bag');
  };
  // Swipe the tab strip: up expands the parchment, down gives the stage back.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24) setExpanded(true);
          else if (g.dy > 24) setExpanded(false);
        },
      }),
    [],
  );

  // Now and then the hero has something to say about being poked.
  const [quip, setQuip] = useState<string | null>(null);
  const quipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(quipTimer.current ?? undefined), []);
  const poke = () => {
    if (!hero) return;
    if (!quip && Math.random() < 0.45) {
      setQuip(QUIPS[Math.floor(Math.random() * QUIPS.length)]!);
      clearTimeout(quipTimer.current ?? undefined);
      quipTimer.current = setTimeout(() => setQuip(null), 2200);
    }
    if (hero.look.cls === 'ranger') playBowDraw(anim, 700, 280, 1);
    else if (hero.look.cls === 'wizard') playCast(anim, 650, 450, 1, true);
    else playMeleeSwing(anim, 520, 1, 1.2);
  };
  const openItem = (i: OwnedItemDto) => {
    setOpen(i);
    if (i.isNew) void markSeen([i.id]);
  };
  // A slot narrows the bag to what fits it; a filled slot also opens what's in it.
  const openSlot = (s: EquipSlot) => {
    setTab('bag');
    setExpanded(false);
    setFilter(s);
    const worn = wornBySlot[s];
    if (worn) openItem(worn);
  };

  const slotColumn = (slots: EquipSlot[]) => (
    <View style={{ gap }}>
      {slots.map((s) => {
        const id = hero?.equipped?.[s];
        const item = id ? ITEMS[id] : undefined;
        return (
          <ItemIcon
            key={s}
            item={item}
            slot={s}
            size={slot}
            onPress={() => openSlot(s)}
            label={item ? `${SLOT_LABEL[s]}: ${item.name}` : `${SLOT_LABEL[s]}: empty`}
          />
        );
      })}
    </View>
  );

  const titleBlock = (compact: boolean) =>
    hero && (
      <>
        <Text style={[styles.title, compact && { fontSize: 25 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {hero.title}
        </Text>
        <View style={styles.classRow}>
          <View style={styles.classRule} />
          <Text style={[styles.cls, compact && { fontSize: 15.5 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {RACE_LABEL[hero.look.race].name} {CLASS_INFO[hero.look.cls].name}
          </Text>
          <View style={styles.classRule} />
        </View>
      </>
    );

  return (
    <View style={styles.root} onLayout={(ev) => setW(ev.nativeEvent.layout.width)}>
      {/* The hero's room, with its lantern and candle flickering. */}
      <Animated.View style={[{ position: 'absolute', left: 0, width: w, height: roomH }, roomStyle]} pointerEvents="none">
        <Image source={HERO_ROOM.source} style={{ width: w, height: roomH }} resizeMode="cover" />
        <RoomLights w={w} h={roomH} />
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#140b0866' }]} pointerEvents="none" />

      <View style={[styles.body, { paddingTop: insets.top, paddingBottom: insets.bottom + 6 }]}>
        {hero && (
          <Animated.View style={[styles.stage, stageStyle]}>
            <Pressable accessibilityLabel={`Poke ${hero.name}`} onPress={poke} style={StyleSheet.absoluteFill}>
              {rig && ready && w > 0 && (
                <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                  <ArtContext.Provider value={images}>
                    {expanded && (
                      <Rect x={w * 0.36} y={0} width={w * 0.64} height={BANNER_H}>
                        <LinearGradient start={vec(w * 0.36, 0)} end={vec(w * 0.62, 0)} colors={['#0d080600', '#0d0806aa']} />
                      </Rect>
                    )}
                    {expanded && (
                      <Rect x={0} y={BANNER_H - 34} width={w} height={34}>
                        <LinearGradient start={vec(0, BANNER_H - 34)} end={vec(0, BANNER_H)} colors={['#140b0800', '#140b08e6']} />
                      </Rect>
                    )}
                    {!expanded && (
                      <Oval
                        x={w / 2 - 28 * sceneScale}
                        y={fullGround - 5 * sceneScale}
                        width={56 * sceneScale}
                        height={10 * sceneScale}
                        color="#00000066"
                      >
                        <BlurMask blur={3} style="normal" />
                      </Oval>
                    )}
                    <Puppet rig={rig} anim={anim} clock={clock} facing={1} sceneScale={sceneScale} />
                  </ArtContext.Provider>
                </Canvas>
              )}
              {sparkle > 0 && <Sparkles key={sparkle} x={expanded ? w * 0.27 : w / 2} y={expanded ? BANNER_H * 0.45 : fullGround * 0.55} />}
            </Pressable>
            {quip && !expanded && (
              <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(200)} style={[styles.bubbleWrap, { top: TITLE_H + 14, left: w / 2 + 16, maxWidth: w / 2 - slot - SIDE - 30 }]} pointerEvents="none">
                <View style={styles.bubble}>
                  <Text style={styles.bubbleText}>{quip}</Text>
                </View>
                <View style={styles.bubbleTail} />
              </Animated.View>
            )}
            {expanded ? (
              <Animated.View entering={FadeIn.duration(260)} style={styles.bannerTitle} pointerEvents="none">
                {titleBlock(true)}
              </Animated.View>
            ) : (
              <Animated.View entering={FadeIn.duration(220)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                <View style={styles.fullTitle} pointerEvents="none">
                  {titleBlock(false)}
                </View>
                <View style={styles.slots} pointerEvents="box-none">
                  {slotColumn(LEFT)}
                  {slotColumn(RIGHT)}
                </View>
              </Animated.View>
            )}
          </Animated.View>
        )}

        {stats && (
          <View style={styles.quick}>
            <Quick icon={STAT_ICON.hp} label="Health" value={`${stats.combat.maxHp}`} />
            <Quick icon={STAT_ICON.dmg} label="Damage" value={`${stats.combat.damageMin}–${stats.combat.damageMax}`} />
            <Quick icon={STAT_ICON.def} label="Defense" value={`${stats.combat.armor}`} />
            <Quick icon={STAT_ICON.crit} label="Critical chance" value={`${Math.round(stats.combat.critChance * 100)}%`} />
          </View>
        )}

        <View style={styles.panel}>
          <NineSlice name="sheet_parchment" />
          {/* Calm the parchment texture down so the content reads first. */}
          <View style={styles.parchmentWash} pointerEvents="none" />
          <View style={styles.tabs} {...swipe.panHandlers}>
            {(
              [
                ['bag', 'Bag'],
                ['stats', 'Stats'],
                ['abilities', 'Abilities'],
              ] as [Tab, string][]
            ).map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === key }}
                onPress={() => pickTab(key)}
                style={styles.tab}
              >
                <NineSlice name={tab === key ? 'cc_tab_on' : 'cc_tab'} />
                <Text style={[styles.tabText, tab === key && styles.tabOn]} numberOfLines={1}>
                  {label}
                </Text>
                {key === 'bag' && newCount > 0 && (
                  <View style={styles.newBadge} accessibilityLabel={`${newCount} new`}>
                    <Text style={styles.newBadgeText}>{newCount}</Text>
                  </View>
                )}
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={expanded ? 'Show the hero' : 'Expand the panel'}
              onPress={() => setExpanded(!expanded)}
              style={styles.toggle}
            >
              <NineSlice name="cc_tab" />
              <View style={[styles.chevron, expanded ? styles.chevronDown : styles.chevronUp]} />
            </Pressable>
          </View>
          <ScrollView key={tab} style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {tab === 'bag' &&
              (items && hero ? (
                <Bag hero={hero} items={items} width={innerW} filter={filter} onFilter={setFilter} onPick={openItem} />
              ) : (
                <Text style={styles.wait}>{loadError ? "Can't reach the Guild to open your bag." : 'Opening your bag…'}</Text>
              ))}
            {tab === 'stats' && stats && hero && <StatsPanel stats={stats} cls={hero.look.cls as HeroClass} />}
            {tab === 'abilities' && build && (
              <AbilitiesPanel build={build} loadout={loadout} busy={busy} onChange={setAbilities} onPassive={setPassive} />
            )}
          </ScrollView>
        </View>
      </View>
      {backToAdventure && !open && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            router.setParams({ from: undefined });
            router.navigate('/quests');
          }}
          style={({ pressed }) => [styles.backToAdventure, { bottom: insets.bottom + 12 }, pressed && { transform: [{ translateY: 2 }] }]}
        >
          <NineSlice name="cc_begin" />
          <Text style={styles.backToAdventureText}>⚔ Back to the adventure</Text>
        </Pressable>
      )}
      {open && hero && <ItemSheet owned={open} hero={hero} onClose={() => setOpen(null)} insets={insets} />}
    </View>
  );
}

function Quick({ icon, label, value }: { icon: ImageSourcePropType; label: string; value: string }) {
  return (
    <View style={styles.quickItem} accessible accessibilityLabel={`${label} ${value}`}>
      <Image source={icon} style={styles.quickIcon} />
      <Text style={styles.quickValue}>{value}</Text>
    </View>
  );
}

const shadow = {
  textShadowColor: '#120c0a',
  textShadowRadius: 3,
  textShadowOffset: { width: 0, height: 1 },
};

const styles = StyleSheet.create({
  backToAdventure: { position: 'absolute', alignSelf: 'center', height: 52, paddingHorizontal: 30, alignItems: 'center', justifyContent: 'center' },
  backToAdventureText: { fontFamily: BREE, fontSize: 17, color: C.onGold, ...onGoldShadow },
  root: { flex: 1, backgroundColor: '#1a0f0a', overflow: 'hidden' },
  body: { flex: 1, gap: 8 },
  stage: { overflow: 'hidden' },
  fullTitle: {
    height: TITLE_H,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  bannerTitle: { position: 'absolute', left: '40%', right: SIDE, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: BREE, fontSize: 23, color: C.gold, ...shadow },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  classRule: {
    height: 1.5,
    flexShrink: 1,
    width: 36,
    backgroundColor: '#d9a44199',
  },
  cls: { fontFamily: BREE, fontSize: 15, color: C.cream, ...shadow },
  slots: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIDE + 8,
    paddingBottom: 6,
  },
  quick: {
    height: QUICK_H,
    marginHorizontal: SIDE + 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#8a6430',
    backgroundColor: '#1d130ee6',
  },
  quickItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quickIcon: { width: 26, height: 26 },
  quickValue: { fontFamily: BREE, fontSize: 18, color: C.cream, ...shadow },
  panel: {
    flex: 1,
    marginHorizontal: SIDE,
    paddingHorizontal: PANEL_PAD,
    paddingTop: PANEL_PAD - 4,
    paddingBottom: PANEL_PAD - 6,
  },
  parchmentWash: { position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 6, backgroundColor: '#f6ead0', opacity: 0.4 },
  tabs: { flexDirection: 'row', gap: 6, height: TABS_H, marginBottom: 8 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tabText: { fontFamily: BREE, fontSize: 16, color: C.cream, ...shadow },
  tabOn: { color: C.ink, textShadowRadius: 0 },
  bubbleWrap: { position: 'absolute', alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#fff4dc',
    borderWidth: 2,
    borderColor: '#3b2716',
  },
  bubbleTail: {
    width: 12,
    height: 12,
    marginTop: -7,
    marginLeft: 14,
    backgroundColor: '#fff4dc',
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#3b2716',
    transform: [{ rotate: '45deg' }],
  },
  bubbleText: { fontFamily: BREE, fontSize: 14, color: C.ink, textAlign: 'center' },
  newBadge: {
    position: 'absolute',
    right: 2,
    top: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e0562f',
    borderWidth: 1.5,
    borderColor: '#170f14',
  },
  newBadgeText: { fontFamily: BREE, fontSize: 11.5, color: C.cream },
  toggle: { width: TABS_H, alignItems: 'center', justifyContent: 'center' },
  chevron: {
    width: 11,
    height: 11,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: C.cream,
  },
  chevronUp: { transform: [{ rotate: '-135deg' }], marginTop: 6 },
  chevronDown: { transform: [{ rotate: '45deg' }], marginTop: -6 },
  content: { paddingBottom: 10, paddingTop: 2 },
  wait: {
    fontFamily: BREE,
    fontSize: 14,
    color: C.inkSoft,
    textAlign: 'center',
    paddingVertical: 18,
  },
});

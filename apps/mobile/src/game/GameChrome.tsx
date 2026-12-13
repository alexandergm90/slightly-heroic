import type { HeroDto } from '@slightly-heroic/shared';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { ui } from '../combat/art/ui';
import { NineSlice } from '../combat/NineSlice';
import { Bust } from '../combat/Puppet';
import { CLASS_INFO, RACE_LABEL } from '../character/creation';
import { heroRig } from '../character/heroRig';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { useTownCamera } from '../town/camera';
import { CHAT, HUD_H, NAV_H, useGameInsets, useGameWidth } from './insets';
import { compactBalance, levelProgress } from './hudValues';
import { Slice9 } from './Slice9';
import { useToast } from './toast';
import { QuestsBadge, useQuestsStatus, useTavernSync } from '../tavern/QuestsBadge';
import { useArrivalNoticeTaps } from '../tavern/notify';
import { useSharedPartImages, type PartImages } from './partImages';

/** The HUD's XP fill. Grows smoothly after a fight; on a level-up it fills, empties and fills again. */
function XpFill({ progress, level }: { progress: number; level: number }) {
  const p = useSharedValue(progress);
  const lastLevel = useRef(level);
  useEffect(() => {
    const ease = { duration: 700, easing: Easing.out(Easing.cubic) };
    if (level > lastLevel.current) p.value = withSequence(withTiming(1, { duration: 450 }), withTiming(0, { duration: 0 }), withTiming(progress, ease));
    else p.value = withTiming(progress, ease);
    lastLevel.current = level;
  }, [p, progress, level]);
  const style = useAnimatedStyle(() => ({ width: `${p.value * 100}%`, opacity: p.value > 0.001 ? 1 : 0 }));
  return (
    <Animated.View style={[{ height: '100%' }, style]}>
      <Slice9 art="hud_xp_fill" />
    </Animated.View>
  );
}

export const hudArt = {
  gold: require('../../assets/art/town/layered/icon_gold.png'),
  gem: require('../../assets/art/town/layered/icon_gem.png'),
  inbox: require('../../assets/art/town/layered/icon_inbox.png'),
  unread: require('../../assets/art/town/layered/icon_unread.png'),
  chat: require('../../assets/art/town/layered/icon_chat.png'),
  hero: require('../../assets/art/town/layered/nav_hero.png'),
  quests: require('../../assets/art/town/layered/nav_quests.png'),
  town: require('../../assets/art/town/layered/nav_town.png'),
  world: require('../../assets/art/town/layered/nav_world.png'),
  more: require('../../assets/art/town/layered/nav_more.png'),
  portrait: require('../../assets/art/town/layered/portrait_hud.png'),
};

const TABS: { key: string; label: string; href: Href; icon: number }[] = [
  { key: 'hero', label: 'Hero', href: '/hero', icon: hudArt.hero },
  { key: 'quests', label: 'Quests', href: '/quests', icon: hudArt.quests },
  { key: 'town', label: 'Town', href: '/town', icon: hudArt.town },
  { key: 'world', label: 'World', href: '/world', icon: hudArt.world },
  { key: 'more', label: 'More', href: '/more', icon: hudArt.more },
];

/** The HUD, tab bar, chat button and toasts drawn over every in-game page. */
export function GameChrome() {
  const [switching, setSwitching] = useState(false);
  const { images, ready } = useSharedPartImages();
  useTavernSync();
  useArrivalNoticeTaps();
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <TopHud images={ready ? images : null} onSwitch={() => setSwitching(true)} />
      <ChatButton />
      <Toast />
      <BottomNav />
      {switching && <HeroSwitcher images={ready ? images : null} onClose={() => setSwitching(false)} />}
    </View>
  );
}

type Images = PartImages | null;

function TopHud({ images, onSwitch }: { images: Images; onSwitch: () => void }) {
  const { safeTop } = useGameInsets();
  const width = useGameWidth();
  const router = useRouter();
  const path = usePathname();
  const hero = useHero((s) => s.hero);
  const unread = useHero((s) => s.account?.unreadMailCount ?? 0);
  const status = useHero((s) => s.status);
  const toast = useToast((s) => s.show);
  const rig = useMemo(() => (hero ? heroRig(hero.look, hero.equipped) : null), [hero]);
  const gold = hero?.gold ?? 0;
  const gems = hero?.gems ?? 0;
  // Reserve space for two five-character balances so gaining gold never shifts the HUD.
  const stacked = width < 418;
  const progress = levelProgress(hero?.xp, hero?.xpForNextLevel);
  const name = hero?.name ?? (status === 'offline' ? 'Offline' : 'No hero');
  const level = hero?.level ?? 1;
  const xpStatus = hero?.xpForNextLevel ? `${hero.xp ?? 0} of ${hero.xpForNextLevel} XP` : `${hero?.xp ?? 0} XP`;
  const mailStatus = unread === 1 ? '1 unread letter' : `${unread} unread letters`;
  const openProfile = () => {
    if (!hero) onSwitch();
    else if (path !== '/hero') router.replace('/hero');
  };
  return (
    <View style={[styles.hud, { paddingTop: safeTop, height: safeTop + HUD_H }]}>
      <Slice9 art="hud_top" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hero ? 'Open hero profile' : 'Choose hero'}
        onPress={openProfile}
        style={styles.portrait}
      >
        <View style={styles.portraitInner}>
          {rig ? <Bust rig={rig} size={56} images={images} /> : <Image source={hudArt.hero} style={styles.portraitIcon} resizeMode="contain" />}
        </View>
        <Image source={hudArt.portrait} style={styles.portraitRing} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch hero"
        aria-valuetext={`${name}, level ${level}, ${xpStatus}`}
        onPress={onSwitch}
        style={styles.nameBlock}
      >
        <View style={styles.nameRow}>
          <Text style={[styles.name, width < 340 && styles.smallName]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {name}
          </Text>
          <View style={styles.switchArrow} />
        </View>
        <View style={styles.levelRow}>
          <Text style={styles.level} numberOfLines={1}>Lv {level}</Text>
          <View style={styles.xp}>
            <Slice9 art="hud_xp_frame" />
            <View style={styles.xpRim} />
            <View style={styles.xpTrack}>
              <XpFill progress={progress} level={level} />
            </View>
            {hero?.xpForNextLevel ? (
              <Text style={styles.xpText} numberOfLines={1}>
                {hero.xp ?? 0} / {hero.xpForNextLevel}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
      <View style={stacked ? styles.walletStack : styles.wallet}>
        <Pill label="Gold" icon={hudArt.gold} value={gold} stacked={stacked} />
        <Pill label="Gems" icon={hudArt.gem} value={gems} stacked={stacked} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Inbox"
        aria-valuetext={mailStatus}
        onPress={() => toast(unread > 0 ? mailStatus : 'No letters yet. Not even from your mum.')}
        style={styles.inbox}
      >
        <Image source={hudArt.inbox} style={styles.inboxIcon} resizeMode="contain" />
        {unread > 0 && <Image source={hudArt.unread} style={styles.unreadSeal} resizeMode="contain" />}
      </Pressable>
    </View>
  );
}

function Pill({ label, icon, value, stacked }: { label: string; icon: number; value: number; stacked: boolean }) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value.toLocaleString()}`} style={[styles.pill, stacked && styles.shortPill]}>
      <Slice9 art="hud_pill" />
      <Image source={icon} style={[styles.pillIcon, stacked && styles.shortIcon]} resizeMode="contain" />
      <Text style={styles.pillText} numberOfLines={1}>{compactBalance(value)}</Text>
    </View>
  );
}

function BottomNav() {
  const { safeBottom } = useGameInsets();
  const router = useRouter();
  const path = usePathname();
  const recenter = useTownCamera((s) => s.recenter);
  const active = TABS.find((t) => path === t.href)?.key ?? (path.startsWith('/building') ? 'town' : null);
  const quest = useQuestsStatus();
  const questNote = quest.kind === 'arrived' ? ', your hero has arrived' : quest.kind === 'travelling' ? ', adventure under way' : '';
  return (
    <View style={[styles.nav, { height: NAV_H + safeBottom, paddingBottom: safeBottom }]}>
      <Slice9 art="nav_bar" />
      {TABS.map((t) => {
        const on = active === t.key;
        const big = t.key === 'town';
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            aria-selected={on}
            accessibilityLabel={t.key === 'quests' ? t.label + questNote : t.label}
            onPress={() => {
              if (t.key === 'town' && path === '/town') recenter();
              else if (!on || path.startsWith('/building')) router.replace(t.href);
            }}
            style={({ pressed }) => [styles.tab, big && styles.tabBig, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            {on && (
              <View style={[styles.tabOn, big && styles.tabOnBig]}>
                <Slice9 art="nav_slot_on" />
              </View>
            )}
            <View style={[styles.tabIcon, big && styles.tabIconBig]}>
              <Image accessible={false} source={t.icon} style={[styles.iconLayer, styles.iconShadow]} resizeMode="contain" />
              <Image accessible={false} source={t.icon} style={styles.iconLayer} resizeMode="contain" />
              {t.key === 'quests' && <QuestsBadge status={quest} />}
            </View>
            <Text style={[styles.tabLabel, on && { color: C.gold }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ChatButton() {
  const { bottom } = useGameInsets();
  const toast = useToast((s) => s.show);
  const path = usePathname();
  if (path !== '/town') return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Chat"
      onPress={() => toast('Town chat opens soon. The town crier is practising.')}
      style={({ pressed }) => [styles.chat, { bottom: bottom + CHAT.gap }, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      <Image source={hudArt.chat} style={styles.chatIcon} resizeMode="contain" />
    </Pressable>
  );
}

function Toast() {
  const { bottom } = useGameInsets();
  const message = useToast((s) => s.message);
  const id = useToast((s) => s.id);
  if (!message) return null;
  return (
    <Animated.View key={id} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(220)} pointerEvents="none" style={[styles.toast, { bottom: bottom + 70 }]}>
      <NineSlice name="cc_label" />
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  );
}

/** Quick switch from town: the other heroes, and the tavern for everything else. */
function HeroSwitcher({ images, onClose }: { images: Images; onClose: () => void }) {
  const router = useRouter();
  const heroes = useHero((s) => s.heroes);
  const current = useHero((s) => s.hero);
  const play = useHero((s) => s.play);
  const select = useHero((s) => s.select);
  const toast = useToast((s) => s.show);
  const pick = (h: HeroDto) => {
    onClose();
    if (h.id === current?.id) return;
    select(h.id);
    play(h.id).catch((e) => console.warn('Recording last played failed', e));
    toast(`${h.name} takes over. The others go back to napping.`);
  };
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <NineSlice name="sheet_parchment" />
        <Text style={styles.sheetTitle}>Switch hero</Text>
        <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
          {heroes.map((h) => (
            <SwitchRow key={h.id} hero={h} images={images} active={h.id === current?.id} onPress={() => pick(h)} />
          ))}
          {heroes.length === 0 && <Text style={styles.sheetDim}>No heroes yet. The tavern has a register.</Text>}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onClose();
            router.push('/heroes');
          }}
          style={({ pressed }) => [styles.sheetBtn, pressed && { transform: [{ translateY: 2 }] }]}
        >
          <NineSlice name="cc_begin" />
          <Text style={styles.sheetBtnText}>Visit the tavern</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function SwitchRow({ hero, images, active, onPress }: { hero: HeroDto; images: Images; active: boolean; onPress: () => void }) {
  const rig = useMemo(() => heroRig(hero.look, hero.equipped), [hero]);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.row}>
      <NineSlice name={active ? 'card_hero_on' : 'card_hero'} />
      <View style={styles.rowPortrait}>
        <View style={styles.rowPortraitInner}>
          <Bust rig={rig} size={44} images={images} />
        </View>
        <Image source={hudArt.portrait} style={styles.portraitRing} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowName, active && { color: C.cream }]} numberOfLines={1}>
          {hero.name}
        </Text>
        <Text style={[styles.rowSub, active && { color: '#cfe3dc' }]} numberOfLines={1}>
          {RACE_LABEL[hero.look.race].name} {CLASS_INFO[hero.look.cls].name} · Lv {hero.level}
        </Text>
      </View>
      {active && <Image source={ui.icon_check} style={styles.check} resizeMode="contain" />}
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  hud: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 5 },
  portrait: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  portraitInner: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#2c6f69', alignItems: 'center', justifyContent: 'center' },
  portraitIcon: { width: 34, height: 34 },
  portraitRing: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  nameBlock: { flex: 1, minWidth: 0, gap: 3, minHeight: 52, justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flexShrink: 1, fontFamily: BREE, fontSize: 20, color: C.cream, ...shadow },
  smallName: { fontSize: 18 },
  switchArrow: { borderLeftWidth: 4, borderRightWidth: 4, borderTopWidth: 5, borderColor: 'transparent', borderTopColor: C.gold, marginTop: 4 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: 3 },
  level: { fontFamily: BREE, fontSize: 16, color: C.cream, ...shadow },
  xp: { flex: 1, maxWidth: 180, height: 18 },
  xpRim: { position: 'absolute', left: 1, right: 1, top: 1, bottom: 1, borderWidth: 1.5, borderRadius: 7, borderColor: '#e5a331', borderTopColor: '#ffe394', borderBottomColor: '#b57223' },
  xpText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: BREE, fontSize: 11.5, lineHeight: 18, color: C.cream, ...shadow },
  xpTrack: { position: 'absolute', left: 3.5, right: 3.5, top: 3.5, bottom: 3.5, borderRadius: 6, overflow: 'hidden' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  walletStack: { gap: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', width: 86, height: 37, paddingLeft: 4, paddingRight: 6 },
  shortPill: { width: 83, height: 32 },
  pillIcon: { width: 29, height: 29 },
  shortIcon: { width: 26, height: 26 },
  pillText: { flex: 1, textAlign: 'center', fontFamily: BREE, fontSize: 15, color: C.cream, ...shadow },
  inbox: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  inboxIcon: { width: 38, height: 38 },
  unreadSeal: { position: 'absolute', width: 17, height: 17, top: 15, left: 13.5 },
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 6 },
  tab: { flex: 1, height: NAV_H, alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  tabBig: { marginTop: -14, height: NAV_H + 14 },
  tabOn: { position: 'absolute', top: 6, bottom: 4, left: 2, right: 2 },
  tabOnBig: { top: 4 },
  tabIcon: { width: 43, height: 43 },
  tabIconBig: { width: 56, height: 56 },
  iconLayer: { position: 'absolute', width: '100%', height: '100%' },
  iconShadow: { tintColor: '#180e08', opacity: 0.85, transform: [{ translateY: 2 }, { scale: 1.08 }] },
  tabLabel: { fontFamily: BREE, fontSize: 15, color: C.cream, marginTop: 1, ...shadow },
  chat: { position: 'absolute', left: CHAT.left, width: CHAT.size, height: CHAT.size },
  chatIcon: { width: CHAT.size, height: CHAT.size },
  toast: { position: 'absolute', left: 24, right: 24, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
  toastText: { fontFamily: BREE, fontSize: 14, color: C.ink, textAlign: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000080', alignItems: 'center', justifyContent: 'center', padding: 18 },
  sheet: { width: '100%', maxWidth: 380, padding: 22, paddingTop: 20, gap: 12 },
  sheetTitle: { fontFamily: BREE, fontSize: 22, color: C.ink, textAlign: 'center' },
  sheetDim: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, textAlign: 'center' },
  sheetBtn: { height: 52, alignItems: 'center', justifyContent: 'center' },
  sheetBtnText: { fontFamily: BREE, fontSize: 18, color: C.onGold, ...onGoldShadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8, minHeight: 62 },
  rowPortrait: { width: 48, height: 48 },
  rowPortraitInner: { position: 'absolute', left: 4, top: 4, width: 40, height: 40, borderRadius: 20, overflow: 'hidden', backgroundColor: '#2c6f69', alignItems: 'center', justifyContent: 'center' },
  rowName: { fontFamily: BREE, fontSize: 17, color: C.ink },
  rowSub: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
  check: { width: 24, height: 24 },
});

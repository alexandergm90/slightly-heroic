import { useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown } from 'react-native-reanimated';
import { equipProblem, ITEMS, RARITY_INFO, SLOT_LABEL, type HeroClass } from '@slightly-heroic/game-data';
import type { HeroDto, OwnedItemDto } from '@slightly-heroic/shared';
import { ApiError } from '../api/client';
import { NineSlice } from '../combat/NineSlice';
import { BREE, C } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { CLOSE_BUTTON, GOLD_ICON } from './art';
import { bonusLines, buildOf, changesFor, CLASS_LABEL } from './format';
import { ItemIcon } from './ItemIcon';

const UP = '#2f7d1f';
const DOWN = '#b0301f';

/**
 * Tap an item anywhere (bag, slot, rewards): what it is, what it does, and what changes if you wear
 * it, stat by stat. Equip / Unequip / Sell / Close. Selling asks twice for anything rare or better.
 */
export function ItemSheet({
  owned,
  hero,
  onClose,
  insets,
  readOnly,
  extra,
}: {
  owned: OwnedItemDto;
  /** A look at an item, not one in the bag (the dungeon collection): no Equip or Sell. */
  readOnly?: boolean;
  /** Shown under the item's details (where it drops, how often you've found it). */
  extra?: ReactNode;
  hero: HeroDto;
  onClose: () => void;
  /** Space to keep clear at the top and bottom (the town HUD and tab bar). */
  insets?: { top: number; bottom: number };
}) {
  const item = ITEMS[owned.itemId];
  const equip = useHero((s) => s.equip);
  const unequip = useHero((s) => s.unequip);
  const sell = useHero((s) => s.sell);
  const busy = useHero((s) => s.busy);
  // The live copy: equipping elsewhere (or selling) changes it under us.
  const live = useHero((s) => s.items?.find((i) => i.id === owned.id));
  const current = live ?? owned;
  const [confirmSell, setConfirmSell] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const build = useMemo(() => buildOf(hero), [hero]);
  const worn = current.equippedSlot !== null;
  const problem = item ? equipProblem(item.id, item.slot, { level: hero.level, cls: hero.look.cls as HeroClass }) : 'unknown_item';
  const replacing = item ? build.equipped[item.slot] : undefined;
  const changes = useMemo(() => (item ? changesFor(build, item.id, worn) : []), [build, item, worn]);

  if (!item) return null;

  const valuable = RARITY_INFO[item.rarity].rank >= 2 || item.tag === 'boss';
  const run = async (f: () => Promise<void>, after?: () => void) => {
    setError(null);
    try {
      await f();
      after?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the Guild right now.");
    }
  };
  const onSell = () => {
    if (valuable && !confirmSell) return setConfirmSell(true);
    void run(() => sell(current.id), onClose);
  };
  const rarity = RARITY_INFO[item.rarity];
  const needs = [
    `Level ${item.level}`,
    item.classes ? item.classes.map((c) => CLASS_LABEL[c]).join(' / ') : null,
  ].filter(Boolean);

  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      exiting={FadeOut.duration(120)}
      style={[styles.dim, { paddingTop: insets?.top ?? 0, paddingBottom: insets?.bottom ?? 0 }]}
    >
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View entering={SlideInDown.springify().damping(18).mass(0.7)} style={styles.sheet}>
        <NineSlice name="sheet_parchment" />
        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <View style={styles.head}>
            <ItemIcon item={item} size={92} equipped={worn} />
            <View style={{ flex: 1, gap: 1, paddingRight: 30 }}>
              <Text style={[styles.name, { color: shade(rarity.color) }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                {item.name}
              </Text>
              <Text style={styles.sub}>
                <Text style={{ color: shade(rarity.color) }}>{rarity.label}</Text> · {SLOT_LABEL[item.slot]}
                {item.tag === 'boss' ? ' · Boss drop' : ''}
              </Text>
              <Text style={[styles.sub, problem && problem !== 'wrong_slot' && { color: DOWN }]}>{needs.join(' · ')}</Text>
            </View>
          </View>

          <Text style={styles.desc}>{item.description}</Text>
          {item.flavor ? <Text style={styles.flavor}>{item.flavor}</Text> : null}

          <View style={styles.bonuses}>
            {bonusLines(item).map((b) => (
              <View key={b.text} style={styles.chip}>
                <Text style={[styles.chipText, b.bad && { color: DOWN }]}>{b.text}</Text>
              </View>
            ))}
          </View>

          {item.passive && (
            <View style={styles.passive}>
              <Text style={styles.passiveName}>★ {item.passive.name}</Text>
              <Text style={styles.passiveText}>{item.passive.text}</Text>
            </View>
          )}

          <View style={styles.compare}>
            <Text style={styles.compareTitle}>
              {worn
                ? 'If you take it off'
                : replacing
                  ? `Instead of ${ITEMS[replacing]?.name ?? 'your current item'}`
                  : `${SLOT_LABEL[item.slot]} is empty`}
            </Text>
            {changes.length === 0 ? (
              <Text style={styles.same}>No difference. Purely a fashion choice.</Text>
            ) : (
              changes.map((c) => (
                <View key={c.label} style={styles.changeRow} accessible accessibilityLabel={`${c.label} ${c.from} to ${c.to}`}>
                  <Text style={styles.changeLabel}>{c.label}</Text>
                  <Text style={styles.changeFrom}>{c.from}</Text>
                  <Text style={styles.arrow}>→</Text>
                  <Text style={[styles.changeTo, { color: c.dir > 0 ? UP : DOWN }]}>{c.to}</Text>
                </View>
              ))
            )}
          </View>
          {extra}
          {error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        {!readOnly && <View style={styles.actions}>
          {!worn && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmSell ? `Confirm: sell for ${item.sellValue} gold` : `Sell for ${item.sellValue} gold`}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onSell}
              style={({ pressed }) => [styles.btn, styles.sellBtn, busy && { opacity: 0.5 }, pressed && styles.pressed]}
            >
              <NineSlice name="btn_menu" />
              <Text style={[styles.btnText, confirmSell && { color: DOWN }]} numberOfLines={1}>
                {confirmSell ? 'Sure?' : 'Sell'}
              </Text>
              <Image source={GOLD_ICON} style={styles.coin} />
              <Text style={[styles.btnText, confirmSell && { color: DOWN }]}>{item.sellValue}</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy || (!worn && !!problem) }}
            disabled={busy || (!worn && !!problem)}
            onPress={() => void run(() => (worn ? unequip(item.slot) : equip(current.id)), onClose)}
            style={({ pressed }) => [styles.btn, styles.mainBtn, (busy || (!worn && !!problem)) && { opacity: 0.55 }, pressed && styles.pressed]}
          >
            <NineSlice name="btn_menu_primary" />
            <Text style={styles.mainText} numberOfLines={1}>
              {worn ? 'Unequip' : problem === 'level' ? `Needs Lv ${item.level}` : problem === 'class' ? 'Wrong class' : 'Equip'}
            </Text>
          </Pressable>
        </View>}

        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={styles.close}>
          <Image source={CLOSE_BUTTON} style={{ width: 36, height: 36 }} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/** Rarity colours are tuned for dark backgrounds; darken them for text on parchment. */
function shade(hex: string): string {
  if (hex === RARITY_INFO.common.color) return C.ink;
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.62).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#07040ad0', justifyContent: 'flex-end', alignItems: 'center', zIndex: 60 },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '88%', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  content: { gap: 10, paddingBottom: 6 },
  head: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  name: { fontFamily: BREE, fontSize: 23, lineHeight: 27 },
  sub: { fontFamily: BREE, fontSize: 15, color: C.inkSoft },
  desc: { fontFamily: BREE, fontSize: 15.5, color: C.ink, fontStyle: 'italic', lineHeight: 21 },
  flavor: { fontFamily: BREE, fontSize: 13.5, color: C.muted, fontStyle: 'italic' },
  bonuses: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: '#f6e7c4', borderWidth: 2, borderColor: '#b98a45' },
  chipText: { fontFamily: BREE, fontSize: 14.5, color: C.ink },
  passive: { padding: 10, borderRadius: 10, backgroundColor: '#3b2716', borderWidth: 2, borderColor: '#d9a441' },
  passiveName: { fontFamily: BREE, fontSize: 14.5, color: C.gold },
  passiveText: { fontFamily: BREE, fontSize: 13, color: C.cream, marginTop: 2 },
  compare: { gap: 2, paddingTop: 8, borderTopWidth: 1.5, borderColor: '#c9ad7a' },
  compareTitle: { fontFamily: BREE, fontSize: 16, color: C.ink, marginBottom: 2 },
  same: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, fontStyle: 'italic' },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, borderBottomWidth: 1, borderColor: '#e0cb9c' },
  changeLabel: { flex: 1, fontFamily: BREE, fontSize: 15.5, color: C.ink },
  changeFrom: { fontFamily: BREE, fontSize: 15, color: C.inkSoft },
  arrow: { fontFamily: BREE, fontSize: 15, color: C.ink, width: 18, textAlign: 'center' },
  changeTo: { fontFamily: BREE, fontSize: 18, minWidth: 54, textAlign: 'right' },
  error: { fontFamily: BREE, fontSize: 13.5, color: DOWN },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 10 },
  btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, gap: 6 },
  sellBtn: { flex: 1 },
  mainBtn: { flex: 1.25 },
  pressed: { transform: [{ translateY: 2 }] },
  btnText: { fontFamily: BREE, fontSize: 18, color: C.ink },
  coin: { width: 22, height: 22 },
  mainText: { fontFamily: BREE, fontSize: 21, color: C.ink },
  close: { position: 'absolute', right: 12, top: 12, width: 36, height: 36 },
});

import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  EQUIP_SLOTS,
  equipProblem,
  ITEMS,
  RARITY_INFO,
  SLOT_CATEGORY,
  SLOT_LABEL,
  type EquipSlot,
  type HeroClass,
  type ItemCategory,
} from '@slightly-heroic/game-data';
import type { HeroDto, OwnedItemDto } from '@slightly-heroic/shared';
import { BREE, C } from '../intro/palette';
import { EMPTY_BAG } from './art';
import { CLASS_LABEL } from './format';
import { ItemIcon } from './ItemIcon';

/** What the bag shows: everything, one kind of gear, or what fits one slot (tap a slot to get this). */
export type BagFilter = 'all' | ItemCategory | EquipSlot;
const CATEGORY_LABEL: Record<'all' | ItemCategory, string> = { all: 'All gear', weapons: 'Weapons', armour: 'Armour', jewellery: 'Jewellery' };
// Slots aren't in the menu: tap a slot on the hero to narrow the bag to it.
const MENU: BagFilter[] = ['all', 'weapons', 'armour', 'jewellery'];
const isSlot = (f: BagFilter): f is EquipSlot => (EQUIP_SLOTS as readonly string[]).includes(f);
export const filterLabel = (f: BagFilter) => (isSlot(f) ? SLOT_LABEL[f] : CATEGORY_LABEL[f]);

type Sort = 'rarity' | 'level';
export const BAG_COLUMNS = 5;
export const BAG_GAP = 8;
/** Grid cell size for a bag `width` wide. */
export const bagCell = (width: number) => Math.floor((width - BAG_GAP * (BAG_COLUMNS - 1)) / BAG_COLUMNS);

/**
 * The bag: unequipped items in a five-wide grid (worn gear lives in the slots), one dropdown to
 * narrow it by kind or slot, and a rarity/level sort. Empty frames pad it out to two full rows.
 */
export function Bag({
  hero,
  items,
  width,
  filter,
  onFilter,
  onPick,
}: {
  hero: HeroDto;
  items: OwnedItemDto[];
  width: number;
  filter: BagFilter;
  onFilter: (f: BagFilter) => void;
  onPick: (i: OwnedItemDto) => void;
}) {
  const [sort, setSort] = useState<Sort>('rarity');
  const [menu, setMenu] = useState(false);
  const cls = hero.look.cls as HeroClass;

  const shown = useMemo(() => {
    const fits = (slot: EquipSlot) => (filter === 'all' ? true : isSlot(filter) ? slot === filter : SLOT_CATEGORY[slot] === filter);
    const list = items.filter((i) => !i.equippedSlot && ITEMS[i.itemId] && fits(ITEMS[i.itemId]!.slot));
    const rank = (i: OwnedItemDto) => RARITY_INFO[ITEMS[i.itemId]!.rarity].rank;
    const lvl = (i: OwnedItemDto) => ITEMS[i.itemId]!.level;
    const name = (a: OwnedItemDto, b: OwnedItemDto) => ITEMS[a.itemId]!.name.localeCompare(ITEMS[b.itemId]!.name);
    return list.sort((a, b) =>
      sort === 'rarity' ? rank(b) - rank(a) || lvl(b) - lvl(a) || name(a, b) : lvl(b) - lvl(a) || rank(b) - rank(a) || name(a, b),
    );
  }, [items, filter, sort]);

  const size = bagCell(width);
  // Nothing spare at all: no point showing filters, sorting and a grid of empty frames.
  const spare = items.some((i) => !i.equippedSlot && ITEMS[i.itemId]);
  if (!spare)
    return (
      <View style={styles.emptyBag}>
        <Image source={EMPTY_BAG} style={{ width: Math.min(width * 0.5, 170), height: Math.min(width * 0.5, 170) * 0.75 }} resizeMode="contain" />
        <Text style={styles.emptyTitle}>Nothing spare in the bag.</Text>
        <Text style={styles.emptySub}>Go hit some goblins.</Text>
      </View>
    );
  const padTo = Math.max(BAG_COLUMNS * 2, Math.ceil(shown.length / BAG_COLUMNS) * BAG_COLUMNS);
  const blanks = padTo - shown.length;

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Showing ${filterLabel(filter)}. Change filter`}
          accessibilityState={{ expanded: menu }}
          onPress={() => setMenu(!menu)}
          style={[styles.pill, filter !== 'all' && styles.pillActive]}
        >
          <Text style={styles.pillText}>{filterLabel(filter)}</Text>
          <Text style={styles.caret}>{menu ? '▲' : '▼'}</Text>
        </Pressable>
        {filter !== 'all' && (
          <Pressable accessibilityRole="button" accessibilityLabel="Show all gear" onPress={() => onFilter('all')} hitSlop={8} style={styles.clear}>
            <Text style={styles.clearText}>✕</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sorted by ${sort}. Sort by ${sort === 'rarity' ? 'level' : 'rarity'}`}
          onPress={() => setSort(sort === 'rarity' ? 'level' : 'rarity')}
          style={styles.pill}
        >
          <Text style={styles.pillText}>{sort === 'rarity' ? 'Rarity' : 'Level'}</Text>
          <Text style={styles.caret}>⇅</Text>
        </Pressable>
      </View>

      {/* Tall enough for the open menu, which floats over the grid. */}
      <View style={menu ? { minHeight: MENU.length * 40 + 24 } : undefined}>
        {shown.length === 0 && (
          <Text style={styles.empty}>
            {`No spare ${filterLabel(filter).toLowerCase()} gear.`}
          </Text>
        )}
        <View style={[styles.grid, { gap: BAG_GAP }]}>
          {shown.map((i) => {
            const def = ITEMS[i.itemId]!;
            const p = equipProblem(def.id, def.slot, { level: hero.level, cls });
            const lock = p === 'level' ? `Lv ${def.level}` : p === 'class' ? CLASS_LABEL[def.classes![0]!] : undefined;
            return <ItemIcon key={i.id} item={def} size={size} isNew={i.isNew} lock={lock} onPress={() => onPick(i)} />;
          })}
          {Array.from({ length: blanks }, (_, k) => (
            <ItemIcon key={`blank${k}`} size={size} />
          ))}
        </View>

        {menu && (
          <View style={styles.menu}>
            {MENU.map((f) => (
              <Pressable
                key={f}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: filter === f }}
                onPress={() => {
                  onFilter(f);
                  setMenu(false);
                }}
                style={({ pressed }) => [styles.menuItem, (pressed || filter === f) && styles.menuOn]}
              >
                <Text style={styles.menuText}>{filterLabel(f)}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#f6e7c4',
    borderWidth: 2,
    borderColor: '#b98a45',
  },
  pillActive: { backgroundColor: '#fbe6a6', borderColor: '#d99a1c' },
  pillText: { fontFamily: BREE, fontSize: 16, color: C.ink },
  caret: { fontSize: 12, color: C.ink },
  clear: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e3cc9c' },
  clearText: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  empty: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, fontStyle: 'italic', textAlign: 'center', paddingBottom: 8 },
  emptyBag: { alignItems: 'center', paddingTop: 0, gap: 0 },
  emptyTitle: { fontFamily: BREE, fontSize: 20, color: C.ink, marginTop: 4 },
  emptySub: { fontFamily: BREE, fontSize: 16, color: C.inkSoft, fontStyle: 'italic' },
  menu: {
    position: 'absolute',
    left: 0,
    top: -4,
    minWidth: 170,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#fbf1da',
    borderWidth: 2,
    borderColor: '#b98a45',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 8,
    zIndex: 5,
  },
  menuItem: { paddingHorizontal: 14, paddingVertical: 7 },
  menuOn: { backgroundColor: '#f1dcaa' },
  menuText: { fontFamily: BREE, fontSize: 16, color: C.ink },
});

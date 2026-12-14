import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { RARITY_INFO, type EquipSlot, type ItemDef } from '@slightly-heroic/game-data';
import { ui } from '../combat/art/ui';
import { fillImage } from '../combat/NineSlice';
import { BREE } from '../intro/palette';
import { ICON_DIAGONAL, itemIcon, RARITY_FRAME, SLOT_GLYPH } from './art';

export interface ItemIconProps {
  /** The item, or nothing for an empty slot. */
  item?: ItemDef;
  /** Empty slots show this slot's glyph. */
  slot?: EquipSlot;
  size: number;
  equipped?: boolean;
  isNew?: boolean;
  /** Can't be worn yet: shows why ("Lv 6", or the class) and dims the art. */
  lock?: string;
  onPress?: () => void;
  label?: string;
}

/** An item in its rarity frame, with equipped / new / locked markers. Used by the slots, the bag and rewards. */
export const ItemIcon = memo(function ItemIcon({ item, slot, size, equipped, isNew, lock, onPress, label }: ItemIconProps) {
  const art = item ? itemIcon(item) : undefined;
  // The icon PNGs carry their own padding, so the art can use the whole frame.
  const pad = size * 0.01;
  const tilt = item ? ICON_DIAGONAL[item.icon] : undefined;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label ?? item?.name ?? (slot ? `Empty ${slot} slot` : undefined)}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}
    >
      {/* A solid well under the frame, so empty slots don't look see-through (or disabled). */}
      <View style={[styles.well, { borderRadius: size * 0.16 }]} />
      <Image source={RARITY_FRAME[item?.rarity ?? 'common']} style={fillImage} />
      {item && art ? (
        <Image
          source={art}
          resizeMode="contain"
          style={{
            position: 'absolute',
            left: pad,
            top: pad,
            width: size - pad * 2,
            height: size - pad * 2,
            opacity: lock ? 0.45 : 1,
            transform: tilt ? [{ rotate: `${tilt.rotate}deg` }, { scale: tilt.scale }] : undefined,
          }}
        />
      ) : item ? (
        // No art yet: the slot's outline, so a new item still reads as a helmet or a ring.
        <Image source={SLOT_GLYPH[item.slot]} resizeMode="contain" style={{ position: 'absolute', left: size * 0.2, top: size * 0.2, width: size * 0.6, height: size * 0.6, opacity: lock ? 0.45 : 0.95 }} />
      ) : slot ? (
        <Image source={SLOT_GLYPH[slot]} resizeMode="contain" style={{ position: 'absolute', left: size * 0.22, top: size * 0.22, width: size * 0.56, height: size * 0.56, opacity: 0.85 }} />
      ) : null}
      {equipped && (
        <View style={[styles.badge, styles.equipped]}>
          <Image source={ui.icon_check} style={{ width: 14, height: 14 }} />
        </View>
      )}
      {isNew && !equipped && (
        <View style={styles.newTag}>
          <Text style={styles.newText}>NEW</Text>
        </View>
      )}
      {lock && (
        <View style={styles.lock}>
          <Text style={styles.lockText} numberOfLines={1}>
            {lock}
          </Text>
        </View>
      )}
      {item && item.rarity !== 'common' && !lock && (
        <View style={[styles.pip, { backgroundColor: RARITY_INFO[item.rarity].color }]} />
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.93 }] },
  well: { position: 'absolute', left: '7%', top: '7%', right: '7%', bottom: '7%', backgroundColor: '#1b2a2a' },
  fallback: { position: 'absolute', width: '100%', textAlign: 'center', fontFamily: BREE, color: '#fff4dc' },
  badge: { position: 'absolute', right: -3, bottom: -3, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  equipped: { backgroundColor: '#2f6b1f', borderWidth: 2, borderColor: '#170f14' },
  newTag: {
    position: 'absolute',
    left: -4,
    top: -5,
    paddingHorizontal: 4,
    borderRadius: 6,
    backgroundColor: '#e0562f',
    borderWidth: 1.5,
    borderColor: '#170f14',
  },
  newText: { fontFamily: BREE, fontSize: 9.5, color: '#fff4dc' },
  lock: {
    position: 'absolute',
    left: 4,
    right: 4,
    bottom: 3,
    borderRadius: 5,
    backgroundColor: '#5c1f17e6',
    alignItems: 'center',
  },
  lockText: { fontFamily: BREE, fontSize: 10, color: '#ffd9c9' },
  pip: { position: 'absolute', right: 6, top: 6, width: 6, height: 6, borderRadius: 3, borderWidth: 1, borderColor: '#170f14' },
});

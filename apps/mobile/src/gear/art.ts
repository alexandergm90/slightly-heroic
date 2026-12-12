import type { ImageSourcePropType } from 'react-native';
import { type Attribute, type EquipSlot, type ItemDef, type Rarity } from '@slightly-heroic/game-data';
import { parts, type PartId } from '../combat/art/manifest';

/** Rarity frames and empty-slot glyphs (scripts/export-gear.mjs). */
export const RARITY_FRAME: Record<Rarity, ImageSourcePropType> = {
  common: require('../../assets/ui/gear/frame_common.png'),
  uncommon: require('../../assets/ui/gear/frame_uncommon.png'),
  rare: require('../../assets/ui/gear/frame_rare.png'),
  epic: require('../../assets/ui/gear/frame_epic.png'),
  legendary: require('../../assets/ui/gear/frame_legendary.png'),
};

export const SLOT_GLYPH: Record<EquipSlot, ImageSourcePropType> = {
  head: require('../../assets/ui/gear/slot_head.png'),
  chest: require('../../assets/ui/gear/slot_chest.png'),
  hands: require('../../assets/ui/gear/slot_hands.png'),
  feet: require('../../assets/ui/gear/slot_feet.png'),
  mainHand: require('../../assets/ui/gear/slot_mainHand.png'),
  offHand: require('../../assets/ui/gear/slot_offHand.png'),
  ring: require('../../assets/ui/gear/slot_ring.png'),
  amulet: require('../../assets/ui/gear/slot_amulet.png'),
};

const ICONS: Record<string, ImageSourcePropType> = {
  a_plank: require('../../assets/art/items/icons/a_plank.png'),
  amulet_of_mild_inconvenience: require('../../assets/art/items/icons/amulet_of_mild_inconvenience.png'),
  apprentice_robe: require('../../assets/art/items/icons/apprentice_robe.png'),
  band_of_mild_competence: require('../../assets/art/items/icons/band_of_mild_competence.png'),
  bent_bow: require('../../assets/art/items/icons/bent_bow.png'),
  bucket_of_courage: require('../../assets/art/items/icons/bucket_of_courage.png'),
  chicken_shield: require('../../assets/art/items/icons/chicken_shield.png'),
  copper_ring_probably: require('../../assets/art/items/icons/copper_ring_probably.png'),
  crooked_staff: require('../../assets/art/items/icons/crooked_staff.png'),
  dog_eared_spellbook: require('../../assets/art/items/icons/dog_eared_spellbook.png'),
  gloves_of_firm_handshakes: require('../../assets/art/items/icons/gloves_of_firm_handshakes.png'),
  goblin_club: require('../../assets/art/items/icons/goblin_club.png'),
  goblin_supervisor_helmet: require('../../assets/art/items/icons/goblin_supervisor_helmet.png'),
  grubbert_crown: require('../../assets/art/items/icons/grubbert_crown.png'),
  grubberts_poultry_whistle: require('../../assets/art/items/icons/grubberts_poultry_whistle.png'),
  hunters_bow: require('../../assets/art/items/icons/hunters_bow.png'),
  kitchen_knife: require('../../assets/art/items/icons/kitchen_knife.png'),
  kitchen_knife_small: require('../../assets/art/items/icons/kitchen_knife_small.png'),
  lucky_rat_tooth: require('../../assets/art/items/icons/lucky_rat_tooth.png'),
  management_stick: require('../../assets/art/items/icons/management_stick.png'),
  oven_mitts_of_warding: require('../../assets/art/items/icons/oven_mitts_of_warding.png'),
  patched_leather_jerkin: require('../../assets/art/items/icons/patched_leather_jerkin.png'),
  pendant_of_unearned_confidence: require('../../assets/art/items/icons/pendant_of_unearned_confidence.png'),
  pot_lid_shield: require('../../assets/art/items/icons/pot_lid_shield.png'),
  questionable_leather_boots: require('../../assets/art/items/icons/questionable_leather_boots.png'),
  quiver_of_mostly_arrows: require('../../assets/art/items/icons/quiver_of_mostly_arrows.png'),
  ranger_hood: require('../../assets/art/items/icons/ranger_hood.png'),
  ring_of_poor_decisions: require('../../assets/art/items/icons/ring_of_poor_decisions.png'),
  robe_hem: require('../../assets/art/items/icons/robe_hem.png'),
  rogue_bandana: require('../../assets/art/items/icons/rogue_bandana.png'),
  royal_letter_opener: require('../../assets/art/items/icons/royal_letter_opener.png'),
  rusty_dagger: require('../../assets/art/items/icons/rusty_dagger.png'),
  rusty_work_sword: require('../../assets/art/items/icons/rusty_work_sword.png'),
  saucepan_helmet: require('../../assets/art/items/icons/saucepan_helmet.png'),
  sceptre_of_delegation: require('../../assets/art/items/icons/sceptre_of_delegation.png'),
  scoundrel_leathers: require('../../assets/art/items/icons/scoundrel_leathers.png'),
  signet_of_middle_management: require('../../assets/art/items/icons/signet_of_middle_management.png'),
  slightly_dented_helmet: require('../../assets/art/items/icons/slightly_dented_helmet.png'),
  soft_boots: require('../../assets/art/items/icons/soft_boots.png'),
  spare_rusty_dagger: require('../../assets/art/items/icons/spare_rusty_dagger.png'),
  staff_of_occasional_sparks: require('../../assets/art/items/icons/staff_of_occasional_sparks.png'),
  starter_boots: require('../../assets/art/items/icons/starter_boots.png'),
  starter_tunic: require('../../assets/art/items/icons/starter_tunic.png'),
  suspiciously_clean_gloves: require('../../assets/art/items/icons/suspiciously_clean_gloves.png'),
  suspiciously_green_hood: require('../../assets/art/items/icons/suspiciously_green_hood.png'),
  tin_can_cuirass: require('../../assets/art/items/icons/tin_can_cuirass.png'),
  tin_greaves: require('../../assets/art/items/icons/tin_greaves.png'),
  trail_breeches: require('../../assets/art/items/icons/trail_breeches.png'),
  wizard_hat: require('../../assets/art/items/icons/wizard_hat.png'),
  woodland_jerkin: require('../../assets/art/items/icons/woodland_jerkin.png'),
  worn_goblin_bow: require('../../assets/art/items/icons/worn_goblin_bow.png'),
};

/** Keep the puppet part as a fallback for future items without an inventory illustration. */
export function itemIcon(item: ItemDef): ImageSourcePropType | undefined {
  const own = ICONS[item.icon];
  if (own) return own;
  if (!item.visual) return undefined;
  const id = (item.slot === 'chest' ? `items/${item.visual}/torso` : item.slot === 'feet' ? `items/${item.visual}/legFront` : `items/${item.visual}`) as PartId;
  return parts[id]?.image;
}

/**
 * Long, thin icons drawn flat or upright waste most of a square slot. Turn them onto the diagonal
 * and let them grow into the space that frees up. Measured from the icon art's alpha bounds:
 * weapons more than ~1.8× longer than wide.
 */
export const ICON_DIAGONAL: Record<string, { rotate: number; scale: number }> = {
  kitchen_knife: { rotate: -45, scale: 1.18 },
  rusty_work_sword: { rotate: -45, scale: 1.18 },
  rusty_dagger: { rotate: -45, scale: 1.15 },
  spare_rusty_dagger: { rotate: -45, scale: 1.08 },
  kitchen_knife_small: { rotate: -45, scale: 1.05 },
  bent_bow: { rotate: 40, scale: 1.05 },
  hunters_bow: { rotate: 40, scale: 1.05 },
  worn_goblin_bow: { rotate: 40, scale: 1.02 },
};

export const GOLD_ICON: ImageSourcePropType = require('../../assets/art/town/layered/icon_gold.png');

/** Combat stat and attribute icons for the Hero screen (scripts/export-hero-icons.mjs). */
export const STAT_ICON = {
  hp: require('../../assets/ui/hero/stat_hp.png'),
  dmg: require('../../assets/ui/hero/stat_damage.png'),
  def: require('../../assets/ui/hero/stat_defense.png'),
  dr: require('../../assets/ui/hero/stat_reduction.png'),
  speed: require('../../assets/ui/hero/stat_interval.png'),
  crit: require('../../assets/ui/hero/stat_crit.png'),
  critx: require('../../assets/ui/hero/stat_crit.png'),
  dodge: require('../../assets/ui/hero/stat_dodge.png'),
  block: require('../../assets/ui/hero/stat_block.png'),
  cd: require('../../assets/ui/hero/stat_cooldown.png'),
  gold: GOLD_ICON,
  xp: require('../../assets/ui/hero/stat_xp.png'),
} satisfies Record<string, ImageSourcePropType>;
export type StatKey = keyof typeof STAT_ICON;

export const ATTRIBUTE_ICON: Record<Attribute, ImageSourcePropType> = {
  str: require('../../assets/ui/hero/attr_str.png'),
  dex: require('../../assets/ui/hero/attr_dex.png'),
  int: require('../../assets/ui/hero/attr_int.png'),
  vit: require('../../assets/ui/hero/attr_vit.png'),
  luk: require('../../assets/ui/hero/attr_luk.png'),
};

/**
 * The hero's room behind the Hero screen. `floorY` is where the rug's centre sits (the hero stands
 * there). Future unlockable rooms follow the same layout (docs/hero-screen-art-prompt.md).
 */
export const HERO_ROOM = { source: require('../../assets/art/hero_rooms/room_default.jpg'), aspect: 2796 / 1290, floorY: 0.443 };
/** Brass frame laid over ability icons, and the panel close button. */
export const ABILITY_FRAME: ImageSourcePropType = require('../../assets/ui/hero/ability_frame.png');
/** Upside-down bag with a moth escaping: the Bag tab with nothing spare in it. */
export const EMPTY_BAG: ImageSourcePropType = require('../../assets/ui/hero/empty_bag.png');
export const CLOSE_BUTTON: ImageSourcePropType = require('../../assets/ui/hero/btn_close.png');
/** The tavern cat, napping at the bottom of short tabs. */
export const NAPPING_CAT: ImageSourcePropType = require('../../assets/art/tavern/tavern_cat.png');

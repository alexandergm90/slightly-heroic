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
  bandits_bandana: require('../../assets/art/items/icons/bandits_bandana.png'),
  moth_eaten_wolf_pelt: require('../../assets/art/items/icons/moth_eaten_wolf_pelt.png'),
  muddy_hunting_boots: require('../../assets/art/items/icons/muddy_hunting_boots.png'),
  foragers_hatchet: require('../../assets/art/items/icons/foragers_hatchet.png'),
  boar_tusk_buckler: require('../../assets/art/items/icons/boar_tusk_buckler.png'),
  cutpurses_gloves: require('../../assets/art/items/icons/cutpurses_gloves.png'),
  spare_dagger_not_yours: require('../../assets/art/items/icons/spare_dagger_not_yours.png'),
  ring_of_questionable_ownership: require('../../assets/art/items/icons/ring_of_questionable_ownership.png'),
  leather_brigandine: require('../../assets/art/items/icons/leather_brigandine.png'),
  mushroom_cap_hood: require('../../assets/art/items/icons/mushroom_cap_hood.png'),
  woodcutters_axe: require('../../assets/art/items/icons/woodcutters_axe.png'),
  bandits_shiv: require('../../assets/art/items/icons/bandits_shiv.png'),
  staff_of_overgrowth: require('../../assets/art/items/icons/staff_of_overgrowth.png'),
  crossbow_of_making_a_point: require('../../assets/art/items/icons/crossbow_of_making_a_point.png'),
  alphas_fang_necklace: require('../../assets/art/items/icons/alphas_fang_necklace.png'),
  old_tusks_tusk: require('../../assets/art/items/icons/old_tusks_tusk.png'),
  razorback_greaves: require('../../assets/art/items/icons/razorback_greaves.png'),
  // The Forgotten Crypt
  shroud_hood: require('../../assets/art/items/icons/shroud_hood.png'),
  pensioners_slippers: require('../../assets/art/items/icons/pensioners_slippers.png'),
  gravediggers_spade: require('../../assets/art/items/icons/gravediggers_spade.png'),
  rusty_scalpel: require('../../assets/art/items/icons/rusty_scalpel.png'),
  candelabra_of_mourning: require('../../assets/art/items/icons/candelabra_of_mourning.png'),
  funeral_bow: require('../../assets/art/items/icons/funeral_bow.png'),
  bone_club_of_seniority: require('../../assets/art/items/icons/bone_club_of_seniority.png'),
  coffin_nail_dagger: require('../../assets/art/items/icons/coffin_nail_dagger.png'),
  staff_of_final_notice: require('../../assets/art/items/icons/staff_of_final_notice.png'),
  ribcage_longbow: require('../../assets/art/items/icons/ribcage_longbow.png'),
  coffin_lid: require('../../assets/art/items/icons/coffin_lid.png'),
  zombie_hide_jerkin: require('../../assets/art/items/icons/zombie_hide_jerkin.png'),
  mourners_gloves: require('../../assets/art/items/icons/mourners_gloves.png'),
  ring_of_eternal_rest: require('../../assets/art/items/icons/ring_of_eternal_rest.png'),
  epitaph_amulet: require('../../assets/art/items/icons/epitaph_amulet.png'),
  grave_dirt_boots: require('../../assets/art/items/icons/grave_dirt_boots.png'),
  shovel_of_the_night_shift: require('../../assets/art/items/icons/shovel_of_the_night_shift.png'),
  recruiters_letter_opener: require('../../assets/art/items/icons/recruiters_letter_opener.png'),
  wand_of_necromantic_paperwork: require('../../assets/art/items/icons/wand_of_necromantic_paperwork.png'),
  long_service_bow: require('../../assets/art/items/icons/long_service_bow.png'),
  undertakers_frock_coat: require('../../assets/art/items/icons/undertakers_frock_coat.png'),
  veil_of_the_wailing_tenant: require('../../assets/art/items/icons/veil_of_the_wailing_tenant.png'),
  ravenous_fang_ring: require('../../assets/art/items/icons/ravenous_fang_ring.png'),
  pouch_of_grave_salt: require('../../assets/art/items/icons/pouch_of_grave_salt.png'),
  morts_muddy_gauntlets: require('../../assets/art/items/icons/morts_muddy_gauntlets.png'),
  pensioners_pocket_watch: require('../../assets/art/items/icons/pensioners_pocket_watch.png'),
  spurs_of_the_final_joust: require('../../assets/art/items/icons/spurs_of_the_final_joust.png'),
  sir_restins_visor: require('../../assets/art/items/icons/sir_restins_visor.png'),
  breastplate_of_past_glory: require('../../assets/art/items/icons/breastplate_of_past_glory.png'),
  the_clerical_error: require('../../assets/art/items/icons/the_clerical_error.png'),
  staff_of_eminent_domain: require('../../assets/art/items/icons/staff_of_eminent_domain.png'),
  poachers_longbow: require('../../assets/art/items/icons/poachers_longbow.png'),
  dagger_of_plausible_deniability: require('../../assets/art/items/icons/dagger_of_plausible_deniability.png'),
  druids_moss_robe: require('../../assets/art/items/icons/druids_moss_robe.png'),
  tome_of_forest_law: require('../../assets/art/items/icons/tome_of_forest_law.png'),
  quiver_of_borrowed_arrows: require('../../assets/art/items/icons/quiver_of_borrowed_arrows.png'),
  gauntlets_of_firm_repossession: require('../../assets/art/items/icons/gauntlets_of_firm_repossession.png'),
  helm_of_the_unpaid_hedge_knight: require('../../assets/art/items/icons/helm_of_the_unpaid_hedge_knight.png'),
  ink_stained_gloves: require('../../assets/art/items/icons/ink_stained_gloves.png'),
  pendant_of_compound_interest: require('../../assets/art/items/icons/pendant_of_compound_interest.png'),
  collectors_feathered_hat: require('../../assets/art/items/icons/collectors_feathered_hat.png'),
  coat_of_many_pockets: require('../../assets/art/items/icons/coat_of_many_pockets.png'),
  ring_of_absolute_exemption: require('../../assets/art/items/icons/ring_of_absolute_exemption.png'),
  shovel_of_reasonable_force: require('../../assets/art/items/icons/shovel_of_reasonable_force.png'),
  lockpick_mostly_a_knife: require('../../assets/art/items/icons/lockpick_mostly_a_knife.png'),
  candle_on_a_stick: require('../../assets/art/items/icons/candle_on_a_stick.png'),
  rat_gut_shortbow: require('../../assets/art/items/icons/rat_gut_shortbow.png'),
  backup_backup_dagger: require('../../assets/art/items/icons/backup_backup_dagger.png'),
  blast_proof_mittens: require('../../assets/art/items/icons/blast_proof_mittens.png'),
  candle_hard_hat: require('../../assets/art/items/icons/candle_hard_hat.png'),
  cracked_mining_helmet: require('../../assets/art/items/icons/cracked_mining_helmet.png'),
  divining_rod: require('../../assets/art/items/icons/divining_rod.png'),
  dusty_work_boots: require('../../assets/art/items/icons/dusty_work_boots.png'),
  dynamite_tipped_longbow: require('../../assets/art/items/icons/dynamite_tipped_longbow.png'),
  foremans_clipboard: require('../../assets/art/items/icons/foremans_clipboard.png'),
  foremans_gloves: require('../../assets/art/items/icons/foremans_gloves.png'),
  fuse_snipper: require('../../assets/art/items/icons/fuse_snipper.png'),
  grubberts_ermine_cloak: require('../../assets/art/items/icons/grubberts_ermine_cloak.png'),
  grubberts_golden_tooth: require('../../assets/art/items/icons/grubberts_golden_tooth.png'),
  grubberts_lunchbox: require('../../assets/art/items/icons/grubberts_lunchbox.png'),
  hi_vis_vest: require('../../assets/art/items/icons/hi_vis_vest.png'),
  lamp_helmet_of_foresight: require('../../assets/art/items/icons/lamp_helmet_of_foresight.png'),
  lantern_of_mild_illumination: require('../../assets/art/items/icons/lantern_of_mild_illumination.png'),
  mine_cart_lid: require('../../assets/art/items/icons/mine_cart_lid.png'),
  night_shift_signet: require('../../assets/art/items/icons/night_shift_signet.png'),
  pickaxe_of_mild_industry: require('../../assets/art/items/icons/pickaxe_of_mild_industry.png'),
  quiver_of_mostly_dynamite: require('../../assets/art/items/icons/quiver_of_mostly_dynamite.png'),
  rat_hide_boots: require('../../assets/art/items/icons/rat_hide_boots.png'),
  rat_monarchs_toothpick: require('../../assets/art/items/icons/rat_monarchs_toothpick.png'),
  reinforced_overalls: require('../../assets/art/items/icons/reinforced_overalls.png'),
  ring_of_cheese_rind: require('../../assets/art/items/icons/ring_of_cheese_rind.png'),
  rusty_shortsword: require('../../assets/art/items/icons/rusty_shortsword.png'),
  sling_of_questionable_aim: require('../../assets/art/items/icons/sling_of_questionable_aim.png'),
  steel_toe_boots: require('../../assets/art/items/icons/steel_toe_boots.png'),
  union_approved_pickaxe: require('../../assets/art/items/icons/union_approved_pickaxe.png'),
  union_pin: require('../../assets/art/items/icons/union_pin.png'),
  unlit_dynamite_wand: require('../../assets/art/items/icons/unlit_dynamite_wand.png'),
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

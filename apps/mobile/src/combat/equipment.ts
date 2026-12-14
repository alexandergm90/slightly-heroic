import type { WornArtId } from '@slightly-heroic/game-data';
import type { PartId } from './art/manifest';
import type { PuppetRig, Shape } from './rigs';

/**
 * Equipment layering.
 *
 * A character is a base body (body parts + face) plus equipped items. Items come in two shapes:
 *  - held / worn objects (weapon, shield, helmet, cape): one image in that slot;
 *  - armour that wraps the body (chest, legs): one overlay image per body part it covers,
 *    drawn over that part in the part's own space, so it moves with the limb.
 *
 * Draw order per body part: base art → item overlays (chest/legs) → held item → grip (fist).
 * A chest item hides the base outfit layer (ties, lanyards).
 *
 * Purely cosmetic: stats live in game-data, not here.
 */

export type Body = 'hero' | 'goblin';
export type EquipSlot = 'head' | 'chest' | 'legs' | 'mainHand' | 'offHand' | 'back';
export type BodyPart = 'torso' | 'armFront' | 'armBack' | 'legFront' | 'legBack';

export interface ItemArt {
  id: string;
  name: string;
  slot: EquipSlot;
  /** Which body the art was drawn on. Held items and headgear are shifted to fit other bodies. */
  drawnFor: Body;
  /** The object itself (head, mainHand, offHand, back slots). */
  art?: PartId;
  /** Armour overlays, per body part (chest, legs slots). Only valid on `drawnFor` bodies. */
  overlays?: Partial<Record<BodyPart, PartId>>;
  /** Omit fully concealed skin/underclothes from drawing. Sleeves still need the bare arm. */
  coversBase?: BodyPart[];
}

/**
 * Attachment points per body, in rig units: where the fists and the top of the head are.
 * Moving an item between bodies = the difference between their attachment points.
 */
const ANCHORS: Record<Body, { mainHand: number; offHand: number; head: number; back: number }> = {
  hero: { mainHand: -49, offHand: -49, head: -113, back: -40 },
  goblin: { mainHand: -41, offHand: -41, head: -108, back: -30 },
};

// game-data's WORN_ART names exactly these drawings (items point at them by id): the
// `satisfies` below fails the typecheck when the two lists drift apart.
export const ITEMS: Record<string, ItemArt> = {
  // Sir Placeholder's starter kit
  starter_tunic: {
    id: 'starter_tunic',
    name: 'Quilted Starter Tunic',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/starter_tunic/torso',
      armFront: 'items/starter_tunic/armFront',
      armBack: 'items/starter_tunic/armBack',
    },
  },
  starter_boots: {
    id: 'starter_boots',
    name: 'Work Trousers and Boots',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: { legFront: 'items/starter_boots/legFront', legBack: 'items/starter_boots/legBack' },
  },
  cooking_pot_helmet: { id: 'cooking_pot_helmet', name: 'Cooking Pot', slot: 'head', drawnFor: 'hero', art: 'items/cooking_pot_helmet' },
  rusty_work_sword: { id: 'rusty_work_sword', name: 'Rusty Work Sword', slot: 'mainHand', drawnFor: 'hero', art: 'items/rusty_work_sword' },
  plank_shield: { id: 'plank_shield', name: 'A Plank', slot: 'offHand', drawnFor: 'hero', art: 'items/plank_shield' },

  // Questionable Caverns loot (drawn for the hero body)
  goblin_supervisor_helmet: {
    id: 'goblin_supervisor_helmet',
    name: "Goblin Supervisor's Helmet",
    slot: 'head',
    drawnFor: 'hero',
    art: 'items/goblin_supervisor_helmet',
  },
  patched_leather_jerkin: {
    id: 'patched_leather_jerkin',
    name: 'Patched Leather Jerkin',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/patched_leather_jerkin/torso',
      armFront: 'items/patched_leather_jerkin/armFront',
      armBack: 'items/patched_leather_jerkin/armBack',
    },
  },
  patched_leather_trousers: {
    id: 'patched_leather_trousers',
    name: 'Patched Leather Trousers',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: { legFront: 'items/patched_leather_trousers/legFront', legBack: 'items/patched_leather_trousers/legBack' },
  },
  tin_can_cuirass: {
    id: 'tin_can_cuirass',
    name: 'Tin Can Cuirass',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/tin_can_cuirass/torso',
      armFront: 'items/tin_can_cuirass/armFront',
      armBack: 'items/tin_can_cuirass/armBack',
    },
  },
  tin_greaves: {
    id: 'tin_greaves',
    name: 'Tin Greaves',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: { legFront: 'items/tin_greaves/legFront', legBack: 'items/tin_greaves/legBack' },
  },

  // Class starter kits
  saucepan_helmet: { id: 'saucepan_helmet', name: 'Saucepan', slot: 'head', drawnFor: 'hero', art: 'items/saucepan_helmet' },
  chicken_shield: { id: 'chicken_shield', name: 'Chicken Shield', slot: 'offHand', drawnFor: 'hero', art: 'items/chicken_shield' },
  kitchen_knife: { id: 'kitchen_knife', name: 'Kitchen Knife', slot: 'mainHand', drawnFor: 'hero', art: 'items/kitchen_knife' },
  kitchen_knife_small: {
    id: 'kitchen_knife_small',
    name: 'Smaller Kitchen Knife',
    slot: 'offHand',
    drawnFor: 'hero',
    art: 'items/kitchen_knife_small',
  },
  bent_bow: { id: 'bent_bow', name: 'Bent Bow', slot: 'mainHand', drawnFor: 'hero', art: 'items/bent_bow' },
  apprentice_robe: {
    id: 'apprentice_robe',
    name: 'Apprentice Robe',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/apprentice_robe/torso',
      armFront: 'items/apprentice_robe/armFront',
      armBack: 'items/apprentice_robe/armBack',
    },
  },
  robe_hem: {
    id: 'robe_hem',
    name: 'Robe Hem',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/robe_hem/legFront',
      legBack: 'items/robe_hem/legBack',
    },
  },
  scoundrel_leathers: {
    id: 'scoundrel_leathers',
    name: 'Scoundrel Leathers',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/scoundrel_leathers/torso',
      armFront: 'items/scoundrel_leathers/armFront',
      armBack: 'items/scoundrel_leathers/armBack',
    },
  },
  soft_boots: {
    id: 'soft_boots',
    name: 'Soft Boots',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/soft_boots/legFront',
      legBack: 'items/soft_boots/legBack',
    },
  },
  woodland_jerkin: {
    id: 'woodland_jerkin',
    name: 'Woodland Jerkin',
    slot: 'chest',
    drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/woodland_jerkin/torso',
      armFront: 'items/woodland_jerkin/armFront',
      armBack: 'items/woodland_jerkin/armBack',
    },
  },
  trail_breeches: {
    id: 'trail_breeches',
    name: 'Trail Breeches',
    slot: 'legs',
    drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/trail_breeches/legFront',
      legBack: 'items/trail_breeches/legBack',
    },
  },
  rusty_dagger: { id: 'rusty_dagger', name: 'Rusty Dagger', slot: 'mainHand', drawnFor: 'hero', art: 'items/rusty_dagger' },
  rusty_dagger_off: {
    id: 'rusty_dagger_off',
    name: 'Spare Rusty Dagger',
    slot: 'offHand',
    drawnFor: 'hero',
    art: 'items/rusty_dagger_off',
  },
  crooked_staff: { id: 'crooked_staff', name: 'Crooked Staff', slot: 'mainHand', drawnFor: 'hero', art: 'items/crooked_staff' },
  wizard_hat: { id: 'wizard_hat', name: 'Slightly Pointy Hat', slot: 'head', drawnFor: 'hero', art: 'items/wizard_hat' },
  rogue_bandana: { id: 'rogue_bandana', name: 'Knotted Bandana', slot: 'head', drawnFor: 'hero', art: 'items/rogue_bandana' },
  ranger_hood: { id: 'ranger_hood', name: 'Ranger Hood', slot: 'head', drawnFor: 'hero', art: 'items/ranger_hood' },
  hunters_bow: { id: 'hunters_bow', name: "Hunter's Bow", slot: 'mainHand', drawnFor: 'hero', art: 'items/hunters_bow' },

  // Mine gear and class off-hands
  rusty_shortsword: { id: 'rusty_shortsword', name: 'Rusty Shortsword', slot: 'mainHand', drawnFor: 'hero', art: 'items/rusty_shortsword' },
  pickaxe_of_mild_industry: { id: 'pickaxe_of_mild_industry', name: 'Pickaxe of Mild Industry', slot: 'mainHand', drawnFor: 'hero', art: 'items/pickaxe_of_mild_industry' },
  union_approved_pickaxe: { id: 'union_approved_pickaxe', name: 'Union-Approved Pickaxe', slot: 'mainHand', drawnFor: 'hero', art: 'items/union_approved_pickaxe' },
  fuse_snipper: { id: 'fuse_snipper', name: 'Fuse Snipper', slot: 'mainHand', drawnFor: 'hero', art: 'items/fuse_snipper' },
  rat_monarchs_toothpick: { id: 'rat_monarchs_toothpick', name: "Rat Monarch's Toothpick", slot: 'mainHand', drawnFor: 'hero', art: 'items/rat_monarchs_toothpick' },
  sling_of_questionable_aim: { id: 'sling_of_questionable_aim', name: 'Sling of Questionable Aim', slot: 'mainHand', drawnFor: 'hero', art: 'items/sling_of_questionable_aim' },
  dynamite_tipped_longbow: { id: 'dynamite_tipped_longbow', name: 'Dynamite-Tipped Longbow', slot: 'mainHand', drawnFor: 'hero', art: 'items/dynamite_tipped_longbow' },
  unlit_dynamite_wand: { id: 'unlit_dynamite_wand', name: 'Unlit Dynamite (as a Wand)', slot: 'mainHand', drawnFor: 'hero', art: 'items/unlit_dynamite_wand' },
  divining_rod: { id: 'divining_rod', name: 'Divining Rod (Points at Gold)', slot: 'mainHand', drawnFor: 'hero', art: 'items/divining_rod' },
  backup_backup_dagger: { id: 'backup_backup_dagger', name: 'Backup Backup Dagger', slot: 'offHand', drawnFor: 'hero', art: 'items/backup_backup_dagger' },
  mine_cart_lid: { id: 'mine_cart_lid', name: 'Mine Cart Lid', slot: 'offHand', drawnFor: 'hero', art: 'items/mine_cart_lid' },
  dog_eared_spellbook: { id: 'dog_eared_spellbook', name: 'Dog-Eared Spellbook', slot: 'offHand', drawnFor: 'hero', art: 'items/dog_eared_spellbook' },
  lantern_of_mild_illumination: { id: 'lantern_of_mild_illumination', name: 'Lantern of Mild Illumination', slot: 'offHand', drawnFor: 'hero', art: 'items/lantern_of_mild_illumination' },
  foremans_clipboard: { id: 'foremans_clipboard', name: "Foreman's Clipboard", slot: 'offHand', drawnFor: 'hero', art: 'items/foremans_clipboard' },
  quiver_of_mostly_arrows: { id: 'quiver_of_mostly_arrows', name: 'Quiver of Mostly Arrows', slot: 'back', drawnFor: 'hero', art: 'items/quiver_of_mostly_arrows' },
  quiver_of_mostly_dynamite: { id: 'quiver_of_mostly_dynamite', name: 'Quiver of Mostly Dynamite', slot: 'back', drawnFor: 'hero', art: 'items/quiver_of_mostly_dynamite' },
  grubberts_lunchbox: { id: 'grubberts_lunchbox', name: "Grubbert's Lunchbox", slot: 'back', drawnFor: 'hero', art: 'items/grubberts_lunchbox' },
  cracked_mining_helmet: { id: 'cracked_mining_helmet', name: 'Cracked Mining Helmet', slot: 'head', drawnFor: 'hero', art: 'items/cracked_mining_helmet' },
  candle_hard_hat: { id: 'candle_hard_hat', name: 'Candle Hard Hat', slot: 'head', drawnFor: 'hero', art: 'items/candle_hard_hat' },
  lamp_helmet_of_foresight: { id: 'lamp_helmet_of_foresight', name: 'Lamp Helmet of Foresight', slot: 'head', drawnFor: 'hero', art: 'items/lamp_helmet_of_foresight' },
  reinforced_overalls: {
    id: 'reinforced_overalls', name: 'Reinforced Overalls', slot: 'chest', drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/reinforced_overalls/torso',
      armFront: 'items/reinforced_overalls/armFront',
      armBack: 'items/reinforced_overalls/armBack',
    },
  },
  hi_vis_vest: {
    id: 'hi_vis_vest', name: 'Hi-Vis Vest of Safety', slot: 'chest', drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/hi_vis_vest/torso',
      armFront: 'items/hi_vis_vest/armFront',
      armBack: 'items/hi_vis_vest/armBack',
    },
  },
  grubberts_ermine_cloak: {
    id: 'grubberts_ermine_cloak', name: "Grubbert's Ermine Cloak", slot: 'chest', drawnFor: 'hero',
    coversBase: ['torso'],
    overlays: {
      torso: 'items/grubberts_ermine_cloak/torso',
      armFront: 'items/grubberts_ermine_cloak/armFront',
      armBack: 'items/grubberts_ermine_cloak/armBack',
    },
  },
  dusty_work_boots: {
    id: 'dusty_work_boots', name: 'Dusty Work Boots', slot: 'legs', drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/dusty_work_boots/legFront',
      legBack: 'items/dusty_work_boots/legBack',
    },
  },
  rat_hide_boots: {
    id: 'rat_hide_boots', name: 'Rat-Hide Boots', slot: 'legs', drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/rat_hide_boots/legFront',
      legBack: 'items/rat_hide_boots/legBack',
    },
  },
  steel_toe_boots: {
    id: 'steel_toe_boots', name: 'Steel-Toe Boots', slot: 'legs', drawnFor: 'hero',
    coversBase: ['legFront', 'legBack'],
    overlays: {
      legFront: 'items/steel_toe_boots/legFront',
      legBack: 'items/steel_toe_boots/legBack',
    },
  },

  // Goblin equipment
  worn_bow: { id: 'worn_bow', name: 'Worn Bow', slot: 'mainHand', drawnFor: 'goblin', art: 'items/worn_bow' },
  green_hood: { id: 'green_hood', name: 'Green Hood', slot: 'head', drawnFor: 'goblin', art: 'items/green_hood' },

  bucket_helmet: { id: 'bucket_helmet', name: 'Bucket', slot: 'head', drawnFor: 'goblin', art: 'items/bucket_helmet' },
  goblin_club: { id: 'goblin_club', name: 'Goblin Club', slot: 'mainHand', drawnFor: 'goblin', art: 'items/goblin_club' },
  pot_lid_shield: { id: 'pot_lid_shield', name: 'Pot Lid', slot: 'offHand', drawnFor: 'goblin', art: 'items/pot_lid_shield' },
  management_stick: {
    id: 'management_stick',
    name: 'The Management Stick',
    slot: 'mainHand',
    drawnFor: 'goblin',
    art: 'items/management_stick',
  },
  grubbert_crown: { id: 'grubbert_crown', name: "Grubbert's Royal Crown", slot: 'head', drawnFor: 'goblin', art: 'items/grubbert_crown' },
} satisfies Record<WornArtId, ItemArt>;

/** Item id per slot. Omitted = keep the rig's default; `null` = nothing in that slot. */
export type Loadout = Partial<Record<EquipSlot, string | null>>;

/** Dress a rig in a loadout. Returns a new rig; the base is untouched. */
export function dress(rig: PuppetRig, body: Body, loadout: Loadout): PuppetRig {
  const out: PuppetRig = { ...rig };

  for (const [slot, id] of Object.entries(loadout) as [EquipSlot, string | null | undefined][]) {
    if (id === undefined) continue;
    const item = id === null ? undefined : ITEMS[id];
    if (id !== null && !item) throw new Error(`Unknown item ${id}`);
    if (item && item.slot !== slot) throw new Error(`${item.id} goes in ${item.slot}, not ${slot}`);

    if (slot === 'chest' || slot === 'legs') {
      if (item && item.drawnFor !== body) throw new Error(`${item.id} has no art for the ${body} body yet`);
      const limbs: BodyPart[] = slot === 'chest' ? ['torso', 'armFront', 'armBack'] : ['legFront', 'legBack'];
      for (const limb of limbs) {
        const part = item?.overlays?.[limb];
        const coversBase = item?.coversBase?.includes(limb) ?? false;
        out[limb] = { ...rig[limb], armour: part ? { part, coversBase } : undefined };
      }
      if (slot === 'chest' && item) out.outfit = undefined;
      continue;
    }

    const shapes: Shape[] | undefined = item?.art
      ? [{ kind: 'image', part: item.art, dy: ANCHORS[body][slot] - ANCHORS[item.drawnFor][slot] }]
      : undefined;
    if (slot === 'head') out.headgear = shapes;
    else if (slot === 'mainHand') out.mainHand = shapes;
    else if (slot === 'offHand') out.offHand = shapes;
    else out.cape = shapes;
  }

  return out;
}

export type HeroClassKey = 'warrior' | 'rogue' | 'wizard' | 'ranger';

/**
 * What each class carries no matter which outfit it wears, plus what its starter outfit looks like:
 * its own hat and chest/legs, so each class has a distinct silhouette.
 */
export interface ClassKit {
  weapons: Loadout;
  hat: string | null;
  ranged: boolean;
  starter?: Pick<Loadout, 'chest' | 'legs'>;
}
export const CLASS_KITS: Record<HeroClassKey, ClassKit> = {
  warrior: { weapons: { mainHand: 'rusty_work_sword', offHand: 'chicken_shield' }, hat: 'saucepan_helmet', ranged: false },
  rogue: {
    weapons: { mainHand: 'kitchen_knife', offHand: 'kitchen_knife_small' },
    hat: 'rogue_bandana',
    ranged: false,
    starter: { chest: 'scoundrel_leathers', legs: 'soft_boots' },
  },
  wizard: {
    weapons: { mainHand: 'crooked_staff', offHand: null },
    hat: 'wizard_hat',
    ranged: true,
    starter: { chest: 'apprentice_robe', legs: 'robe_hem' },
  },
  ranger: {
    weapons: { mainHand: 'bent_bow', offHand: null },
    hat: 'ranger_hood',
    ranged: true,
    starter: { chest: 'woodland_jerkin', legs: 'trail_breeches' },
  },
};

/** Test outfits for the playground's outfit button: armour and headgear only, so they fit every class. */
export const HERO_LOADOUTS: { name: string; loadout: Loadout }[] = [
  { name: 'Starter', loadout: { chest: 'starter_tunic', legs: 'starter_boots' } },
  {
    name: 'Leather',
    loadout: { head: 'goblin_supervisor_helmet', chest: 'patched_leather_jerkin', legs: 'patched_leather_trousers' },
  },
  { name: 'Royal loot', loadout: { head: 'grubbert_crown', chest: 'tin_can_cuirass', legs: 'tin_greaves' } },
];

/** The full loadout for a class wearing an outfit. The starter outfit is the class's own clothes and hat. */
export function classLoadout(cls: HeroClassKey, outfit: number): Loadout {
  const kit = CLASS_KITS[cls];
  const o = HERO_LOADOUTS[outfit]!.loadout;
  return { head: kit.hat, ...o, ...(outfit === 0 ? kit.starter : undefined), ...kit.weapons };
}

/**
 * Gameplay slot → the layer that shows it. Feet items use the legs layer (trousers and boots are
 * one drawing). Hands, ring and amulet have no layer yet: add one here when gloves get art.
 */
export const VISUAL_LAYER = {
  head: 'head',
  chest: 'chest',
  feet: 'legs',
  mainHand: 'mainHand',
  offHand: 'offHand',
  hands: null,
  ring: null,
  amulet: null,
} as const satisfies Record<string, EquipSlot | null>;

/**
 * What a hero looks like wearing their equipment. `visual` maps an item definition id to its
 * cosmetic item (game-data ITEMS[id].visual). Empty slots show the bare body.
 */
export function wornLoadout(
  equipped: Partial<Record<keyof typeof VISUAL_LAYER, string>>,
  visual: (itemId: string) => string | undefined,
  showHelmet = true,
): Loadout {
  const out: Loadout = { head: null, chest: null, legs: null, mainHand: null, offHand: null, back: null };
  for (const [slot, layer] of Object.entries(VISUAL_LAYER) as [keyof typeof VISUAL_LAYER, EquipSlot | null][]) {
    const id = equipped[slot];
    const look = id ? visual(id) : undefined;
    if (!layer || !look) continue;
    // Quivers and the lunchbox occupy the off-hand slot but follow the torso.
    const target = ITEMS[look]?.slot;
    if (target === layer || (slot === 'offHand' && target === 'back')) out[target] = look;
  }
  if (!showHelmet) out.head = null;
  return out;
}

import type { PartId } from './art/manifest';
import type { Part, PuppetRig, Shape } from './rigs';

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
}

/**
 * Attachment points per body, in rig units: where the fists and the top of the head are.
 * Moving an item between bodies = the difference between their attachment points.
 */
const ANCHORS: Record<Body, { mainHand: number; offHand: number; head: number; back: number }> = {
  hero: { mainHand: -49, offHand: -49, head: -113, back: -40 },
  goblin: { mainHand: -41, offHand: -41, head: -108, back: -30 },
};

export const ITEMS: Record<string, ItemArt> = {
  // Sir Placeholder's starter kit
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
    overlays: { legFront: 'items/patched_leather_trousers/legFront', legBack: 'items/patched_leather_trousers/legBack' },
  },
  tin_can_cuirass: {
    id: 'tin_can_cuirass',
    name: 'Tin Can Cuirass',
    slot: 'chest',
    drawnFor: 'hero',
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
    overlays: { legFront: 'items/tin_greaves/legFront', legBack: 'items/tin_greaves/legBack' },
  },

  // Drawn for goblins; the hero can wear them too (boss loot!)
  pot_lid_shield: { id: 'pot_lid_shield', name: 'Pot Lid', slot: 'offHand', drawnFor: 'goblin', art: 'items/pot_lid_shield' },
  management_stick: { id: 'management_stick', name: 'The Management Stick', slot: 'mainHand', drawnFor: 'goblin', art: 'items/management_stick' },
  grubbert_crown: { id: 'grubbert_crown', name: "Grubbert's Royal Crown", slot: 'head', drawnFor: 'goblin', art: 'items/grubbert_crown' },
};

/** Item id per slot. Omitted = keep the rig's default; `null` = nothing in that slot. */
export type Loadout = Partial<Record<EquipSlot, string | null>>;

const overlayOf = (part: Part, extra: Shape[]): Part => (extra.length ? { ...part, shapes: [...part.shapes, ...extra] } : part);

/** Dress a rig in a loadout. Returns a new rig; the base is untouched. */
export function dress(rig: PuppetRig, body: Body, loadout: Loadout): PuppetRig {
  const out: PuppetRig = { ...rig };
  const overlays: Record<BodyPart, Shape[]> = { torso: [], armFront: [], armBack: [], legFront: [], legBack: [] };

  for (const [slot, id] of Object.entries(loadout) as [EquipSlot, string | null | undefined][]) {
    if (id === undefined) continue;
    const item = id === null ? undefined : ITEMS[id];
    if (id !== null && !item) throw new Error(`Unknown item ${id}`);
    if (item && item.slot !== slot) throw new Error(`${item.id} goes in ${item.slot}, not ${slot}`);

    if (slot === 'chest' || slot === 'legs') {
      if (item && item.drawnFor !== body) throw new Error(`${item.id} has no art for the ${body} body yet`);
      for (const [part, art] of Object.entries(item?.overlays ?? {}) as [BodyPart, PartId][]) {
        overlays[part].push({ kind: 'image', part: art });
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

  out.torso = overlayOf(rig.torso, overlays.torso);
  out.armFront = overlayOf(rig.armFront, overlays.armFront);
  out.armBack = overlayOf(rig.armBack, overlays.armBack);
  out.legFront = overlayOf(rig.legFront, overlays.legFront);
  out.legBack = overlayOf(rig.legBack, overlays.legBack);
  return out;
}

/** Test outfits for the playground's gear button. */
export const HERO_LOADOUTS: { name: string; loadout: Loadout }[] = [
  { name: 'Starter', loadout: {} },
  {
    name: 'Leather',
    loadout: {
      head: 'goblin_supervisor_helmet',
      chest: 'patched_leather_jerkin',
      legs: 'patched_leather_trousers',
      offHand: 'pot_lid_shield',
    },
  },
  {
    name: 'Royal loot',
    loadout: {
      head: 'grubbert_crown',
      chest: 'tin_can_cuirass',
      legs: 'tin_greaves',
      mainHand: 'management_stick',
    },
  },
];

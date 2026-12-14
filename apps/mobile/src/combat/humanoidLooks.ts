import type { BodyType, Gender, LookChoices, RaceKey } from '../character/races';
import type { Loadout } from './equipment';
import type { Barks, Build } from './rigs';

/**
 * Humanoid enemies on the hero body (docs/darkwood-spec.md §8.3): a race, a face and an outfit from
 * the hero's own art, so they animate exactly like heroes and wear the same gear. Until their own
 * outfits are painted (§10) they're dressed from the existing wardrobe.
 */
export interface HumanoidDef {
  race: RaceKey;
  gender: Gender;
  body: BodyType;
  look?: LookChoices;
  loadout: Loadout;
  ranged?: boolean;
  build?: Partial<Build>;
  /** How far in front of it a melee hero stands, in puppet units (wide figures need more). */
  reach?: number;
  barks?: Barks;
}

export const HUMANOIDS: Record<string, HumanoidDef> = {
  bandit_cutpurse: {
    race: 'human',
    gender: 'male',
    body: 'slim',
    look: { hair: 'short_mop', hairColour: 'black', beard: 'moustache', brow: 'kinked', skinTone: 1 },
    loadout: { head: 'rogue_bandana', chest: 'scoundrel_leathers', legs: 'soft_boots', mainHand: 'rusty_dagger', offHand: 'rusty_dagger_off' },
    barks: { ouch: ['Oi! I was robbing you!', 'That was my good arm!'], death: ['Tell my fence... I owe him.'], win: ['Thanks for the donation!'] },
  },
  bandit_crossbowman: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'short_curls', hairColour: 'chestnut', beard: 'braided', brow: 'bristling' },
    loadout: { head: 'ranger_hood', chest: 'woodland_jerkin', legs: 'trail_breeches', mainHand: 'hunters_bow', offHand: null },
    ranged: true,
    barks: { ouch: ['I was aiming!', 'Not the trigger finger!'], death: ['Should have stayed up the tree.'] },
  },
  bandit_lieutenant: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'wild_ponytail', hairColour: 'auburn', beard: 'moustache', brow: 'arched', skinTone: 2 },
    loadout: { head: 'goblin_supervisor_helmet', chest: 'patched_leather_jerkin', legs: 'patched_leather_trousers', mainHand: 'rat_monarchs_toothpick', offHand: 'backup_backup_dagger' },
    barks: { ouch: ['Watch the moustache!'], low: ['This is coming out of your wages!'], death: ['I was... up for promotion...'], win: ['Like taking candy from a hero.'] },
  },
  junior_tax_assessor: {
    race: 'human',
    gender: 'male',
    body: 'slim',
    look: { hair: 'blunt_bob', hairColour: 'honey', beard: null, brow: 'aloof' },
    loadout: { head: null, chest: 'hi_vis_vest', legs: 'dusty_work_boots', mainHand: null, offHand: 'foremans_clipboard' },
    barks: { ouch: ["That's assault on a public servant!", "I'm only a trainee!"], death: ['I never got... my lanyard...'], win: ['Assessment complete!'] },
  },
  debt_collector: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'bald', beard: null, brow: 'blunt', skinTone: 1 },
    loadout: { head: 'cooking_pot_helmet', chest: 'tin_can_cuirass', legs: 'tin_greaves', mainHand: 'rusty_work_sword', offHand: 'plank_shield' },
    barks: { ouch: ['I hate this job.', 'Not even paid overtime.'], death: ['Finally. A break.'], win: ['Sigh. Next.'] },
  },
  tax_collector: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'short_curls', hairColour: 'silver', beard: 'moustache', brow: 'arched' },
    // A round man: wide, short in the leg. Stays inside the ±20% the painted outlines allow.
    build: { torsoWidth: 1.2, legLength: 0.88, legWidth: 1.12 },
    reach: 150,
    loadout: { head: null, chest: 'grubberts_ermine_cloak', legs: 'steel_toe_boots', mainHand: 'divining_rod', offHand: 'foremans_clipboard' },
    barks: {
      low: ['This will be reflected in your bill!', 'I am filing a complaint!'],
      death: ['Put it... on my tab...'],
      win: ['Paid in full.'],
      charging: ['Line item one…', 'Sign here. And here.', 'Plus processing!', 'This is all itemised.'],
      stunned: ['That is NOT deductible!'],
    },
  },
};

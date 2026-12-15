import type { BodyType, Gender, LookChoices, RaceKey } from '../character/races';
import type { PartId } from './art/manifest';
import type { Loadout } from './equipment';
import type { Barks, Build } from './rigs';

/**
 * Humanoid enemies on the hero body (docs/darkwood-spec.md §8.3): a race, a face and an outfit from
 * the hero's own art, so they animate exactly like heroes and wear the same gear.
 */
export interface HumanoidDef {
  race: RaceKey;
  gender: Gender;
  body: BodyType;
  look?: LookChoices;
  loadout: Loadout;
  faceOverlay?: PartId;
  /** Include tall costume pieces when the boss camera frames the scene. */
  height?: number;
  specialProps?: Record<string, string>;
  ranged?: boolean;
  build?: Partial<Build>;
  /** How far in front of it a melee hero stands, in puppet units (wide figures need more). */
  reach?: number;
  barks?: Barks;
}

export const HUMANOIDS: Record<string, HumanoidDef> = {
  // The Crypt's room-4 cameo: black robes, a clipboard, an excellent opportunity for you.
  necromancers_recruiter: {
    race: 'human',
    gender: 'male',
    body: 'slim',
    look: { hair: 'blunt_bob', hairColour: 'black', beard: null, brow: 'arched', skinTone: 0 },
    faceOverlay: 'characters/accessories/recruiter_smile',
    loadout: { head: null, chest: 'recruiter_robes', legs: 'robe_hem', mainHand: null, offHand: 'recruiter_clipboard' },
    barks: {
      ouch: ['That is not in your job description!', 'HR will hear about this!'],
      death: ['I was... about to offer you a role...'],
      win: ["We'll keep your CV on file."],
      charging: ["Now, about your career after death...", 'Sign here. Any limb will do.'],
      stunned: ['Rude. Unprofessional.'],
    },
  },
  bandit_cutpurse: {
    race: 'human',
    gender: 'male',
    body: 'slim',
    look: { hair: 'short_mop', hairColour: 'black', beard: 'moustache', brow: 'kinked', skinTone: 1 },
    loadout: { head: 'bandits_bandana', chest: 'moth_eaten_wolf_pelt', legs: 'soft_boots', mainHand: 'bandits_shiv', offHand: 'spare_dagger_not_yours' },
    barks: { ouch: ['Oi! I was robbing you!', 'That was my good arm!'], death: ['Tell my fence... I owe him.'], win: ['Thanks for the donation!'] },
  },
  bandit_crossbowman: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'short_curls', hairColour: 'chestnut', beard: 'braided', brow: 'bristling' },
    loadout: { head: 'mushroom_cap_hood', chest: 'leather_brigandine', legs: 'trail_breeches', mainHand: 'crossbow_of_making_a_point', offHand: null },
    ranged: true,
    barks: { ouch: ['I was aiming!', 'Not the trigger finger!'], death: ['Should have stayed up the tree.'] },
  },
  bandit_lieutenant: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'wild_ponytail', hairColour: 'auburn', beard: 'moustache', brow: 'arched', skinTone: 2 },
    loadout: { head: 'lieutenant_cap', chest: 'leather_brigandine', legs: 'patched_leather_trousers', mainHand: 'dagger_of_plausible_deniability', offHand: 'spare_dagger_not_yours' },
    barks: { ouch: ['Watch the moustache!'], low: ['This is coming out of your wages!'], death: ['I was... up for promotion...'], win: ['Like taking candy from a hero.'] },
  },
  junior_tax_assessor: {
    race: 'human',
    gender: 'male',
    body: 'slim',
    look: { hair: 'blunt_bob', hairColour: 'honey', beard: null, brow: 'aloof' },
    loadout: { head: 'assessor_visor', chest: 'assessor_outfit', legs: 'dusty_work_boots', mainHand: null, offHand: 'foremans_clipboard' },
    barks: { ouch: ["That's assault on a public servant!", "I'm only a trainee!"], death: ['I never got... my lanyard...'], win: ['Assessment complete!'] },
  },
  debt_collector: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'bald', beard: null, brow: 'blunt', skinTone: 1 },
    loadout: { head: 'debt_collector_cap', chest: 'debt_collector_uniform', legs: 'tin_greaves', mainHand: 'rusty_work_sword', offHand: 'plank_shield' },
    barks: { ouch: ['I hate this job.', 'Not even paid overtime.'], death: ['Finally. A break.'], win: ['Sigh. Next.'] },
  },
  tax_collector: {
    race: 'human',
    gender: 'male',
    body: 'broad',
    look: { hair: 'short_curls', hairColour: 'chestnut', beard: null, brow: 'arched' },
    // A round man: wide, short in the leg. Stays inside the ±20% the painted outlines allow.
    build: { torsoWidth: 1.2, legLength: 0.88, legWidth: 1.12 },
    reach: 150,
    height: 151,
    faceOverlay: 'characters/accessories/tax_collector_face',
    specialProps: {
      itemised_bill: 'collector_scroll',
      audit: 'collector_magnifier',
      debt_collectors: 'collector_whistle',
      writes_off_losses: 'collector_eraser',
    },
    loadout: { head: 'collectors_feathered_hat', chest: 'tax_collector_doublet', legs: 'tax_collector_hose', mainHand: 'collector_scroll', offHand: null },
    barks: {
      low: ['This will be reflected in your bill!', 'I am filing a complaint!'],
      death: ['Put it... on my tab...'],
      win: ['Paid in full.'],
      charging: ['Line item one…', 'Sign here. And here.', 'Plus processing!', 'This is all itemised.'],
      stunned: ['That is NOT deductible!'],
    },
  },
};

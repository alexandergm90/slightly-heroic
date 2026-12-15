import type { EnemyKey } from './combatants.js';

/**
 * The card shown the first time a hero meets an enemy in a fight (docs/dungeon-spec.md §5): who they
 * are, in one line, and the one thing worth knowing about fighting them.
 */
export interface EnemyIntro {
  line: string;
  tip: string;
}

export const ENEMY_INTROS: Record<EnemyKey, EnemyIntro> = {
  goblin: {
    line: 'Small, green and certain this is going well.',
    tip: 'Winds up an Overconfident Wallop. A stun during the wind-up cancels it.',
  },
  goblin_brute: {
    line: 'Guards the door. Has never once been told what is behind it.',
    tip: 'Blocks some hits. Big hits still get through.',
  },
  goblin_archer: {
    line: 'Shoots from the back, complains from the back.',
    tip: 'Hard to hit and fights from range. Worth taking out first.',
  },
  goblin_intern: {
    line: 'Unpaid. Unarmed, mostly. Unbothered.',
    tip: 'Weak on its own. Clear it out of the way and save your cooldowns.',
  },
  goblin_miner: {
    line: 'Works the night shift. Swings like it.',
    tip: 'Winds up an Overtime Swing. Stun it during the wind-up, or be ready to heal.',
  },
  dynamite_intern: {
    line: 'Was told to "light it up". Took it literally.',
    tip: 'Throws a Short Fuse that sets you on fire. Stun it while it lights one.',
  },
  darkwood_wolf: {
    line: 'Two wolves, one path, and you.',
    tip: 'Kill them fast. Area attacks love a pack, and their critical bites make you bleed.',
  },
  bandit_cutpurse: {
    line: 'Light fingers, lighter morals.',
    tip: 'Hard to hit. Every swing counts. Stun or block the Pocket Flurry.',
  },
  bandit_crossbowman: {
    line: 'Up a tree, with a crossbow, and opinions.',
    tip: 'Kill the crossbow first. Its Pinning Bolt slows your attacks.',
  },
  the_alpha: {
    line: 'Top of the pecking order. Pecks hard.',
    tip: 'At half health he howls for his pups. Area attacks, or burst him and they leave with him.',
  },
  bandit_lieutenant: {
    line: 'Middle management, bandit edition.',
    tip: 'Every dodge makes him hit harder. Area attacks never miss him, or wait out the buff.',
  },
  razorback: {
    line: 'All bristles, no manners.',
    tip: 'Hits on him hurt you too. Damage over time, armour and lifesteal get round it.',
  },
  old_tusk: {
    line: 'One tusk. One grudge. Both enormous.',
    tip: 'Stun the Mud Wallow and it is gone for good. Below 30% he speeds up: burst him first.',
  },
  junior_tax_assessor: {
    line: 'First day in the field. Has a lanyard.',
    tip: 'His Preliminary Audit strips your buffs. Cast them after it lands.',
  },
  tax_collector: {
    line: "He doesn't fight. He invoices.",
    tip: 'Save something for when he is almost dead. Audit strips your buffs: use them just after it.',
  },
  wild_boar: {
    line: "Somebody else found the truffles first. It hasn't forgiven anyone.",
    tip: 'Winds up a Charge that stuns you. Stun it, dodge it, or brace for it.',
  },
  skeleton_pensioner: {
    line: 'Six hundred years of service, and a carriage clock he will never get.',
    tip: 'It gets back up. Finish the job: hit the pile, or keep it burning.',
  },
  skeleton_archer: {
    line: 'On a zero-hours contract. Shoots like it.',
    tip: 'Kill the archer first. Then kill it again.',
  },
  shambling_zombie: {
    line: 'A temp from the agency. Shambles in, never leaves.',
    tip: 'Hit it hard, or it heals. Fire helps. Stun the Grab.',
  },
  haunting_ghost: {
    line: 'Haunts the corridor. Also the break room. Also you.',
    tip: "Your sword goes through it. Your spells don't.",
  },
  long_service_skeleton: {
    line: 'Two hundred years at the same desk. Another year of service!',
    tip: 'Gets back up twice, prouder each time. Fire, or break the pile.',
  },
  wailing_tenant: {
    line: 'Has haunted this room since the lease began.',
    tip: 'Her Wail curses you. Kill her, and the curse goes with her.',
  },
  ravenous_temp: {
    line: 'Came for the buffet. You are the buffet.',
    tip: 'Heals off every hit he lands. Block or dodge him: no hit, no snack.',
  },
  necromancers_recruiter: {
    line: 'Placing the deceased in rewarding roles since 1347.',
    tip: 'Stun his Rehire, or his staff come back. His curse ends with him.',
  },
  mort: {
    line: "He'll dig you a hole. He's very good at it.",
    tip: 'Deal with the recruits, or he keeps healing.',
  },
  sir_restin: {
    line: 'Six hundred years dead. Still on duty.',
    tip: 'He gets back up. Save something for that.',
  },
  giant_rat: {
    line: 'Bigger than a rat should be. Hungrier, too.',
    tip: 'Winds up a Cheese Frenzy. A stun during the wind-up cancels it.',
  },
  sewer_rat: {
    line: 'Comes in packs. Leaves in a hurry.',
    tip: 'Quick and slippery: area attacks hit the whole pack.',
  },
  king_grubbert: {
    line: 'King of the Mine, by a show of hands. His own hands.',
    tip: 'Stun his Royal Tantrum. At 60% he calls the guards; below 30% he throws his crown and gets faster.',
  },
};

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
  wild_boar: {
    line: "Somebody else found the truffles first. It hasn't forgiven anyone.",
    tip: 'Winds up a Charge that stuns you. Stun it, dodge it, or brace for it.',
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

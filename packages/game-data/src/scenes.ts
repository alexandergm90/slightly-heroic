import { createRng, seedFromString } from '@slightly-heroic/combat';
import type { Attribute, Attributes } from './items.js';

/**
 * Scenes: what happens on arrival when an adventure isn't (only) a fight. A scene is a short chain
 * of moments; each offers choices, some with a stat check, some with a gold price. A choice leads to
 * the next moment, a peaceful ending (a share of the pay), or a fight (harder or easier than usual).
 * Drawing your weapon is always an option. The server rolls the checks; clients show the odds.
 *
 * Negotiation is the first kind built on this. Exploration and longer story quests can reuse it.
 */

export type AdventureKind = 'combat' | 'negotiation';

export const ADVENTURE_KIND_INFO: Record<AdventureKind, { label: string; icon: string; blurb: string }> = {
  combat: { label: 'Combat', icon: '⚔', blurb: 'Someone needs hitting.' },
  negotiation: { label: 'Negotiation', icon: '💬', blurb: 'Talk first. Hit later, if it comes to that.' },
};

export type CheckDifficulty = 'easy' | 'normal' | 'hard';

export interface SceneCheck {
  stat: Attribute;
  difficulty: CheckDifficulty;
}

export type SceneEnd =
  /** It's settled without a fight: XP, gold and the gear chance times `pay`. */
  | { kind: 'peace'; pay: number }
  /** It comes to blows. `foeLevels` are added to the usual enemy level (negative: they're off guard). */
  | { kind: 'fight'; foeLevels: number };

export interface SceneResult {
  text: string;
  /** The next moment, or… */
  next?: string;
  /** …how it ends. */
  end?: SceneEnd;
}

export interface SceneChoice {
  id: string;
  label: string;
  check?: SceneCheck;
  /** A price, as a share of the adventure's gold reward (paid up front, from the hero's purse). */
  price?: number;
  /** Without a check, this is what happens. */
  success: SceneResult;
  /** Only with a check. */
  failure?: SceneResult;
}

export interface SceneMoment {
  id: string;
  /** Whose words `text` is: the foe (their portrait), or the narrator. */
  speaker: 'foe' | 'narrator';
  text: string;
  choices: SceneChoice[];
}

export interface SceneScript {
  start: string;
  moments: Record<string, SceneMoment>;
}

/** Drawing your weapon: on offer in every moment, an ordinary fight. */
export const FIGHT_CHOICE = 'fight';
const FIGHT_RESULT: SceneResult = { text: 'Enough talking.', end: { kind: 'fight', foeLevels: 0 } };

// ─── Odds ──────────────────────────────────────────────────────────────────

/** What an unremarkable hero of this level has in a stat (between a class's best and worst). */
export function referenceStat(level: number): number {
  return 4.5 + 1.1 * (Math.max(1, level) - 1);
}

const DIFFICULTY_SCALE: Record<CheckDifficulty, number> = { easy: 0.75, normal: 1, hard: 1.3 };
export const CHECK_ODDS = { slope: 0.5, min: 0.05, max: 0.95 };

/**
 * The chance a check succeeds, 0.05..0.95, in steps of 5%. Relative to the hero's level, so a check
 * never becomes a sure thing: a class's best stat makes it likely, its worst stat a long shot.
 */
export function checkChance(check: SceneCheck, attributes: Attributes, level: number): number {
  const target = referenceStat(level) * DIFFICULTY_SCALE[check.difficulty];
  const raw = 0.5 + CHECK_ODDS.slope * (attributes[check.stat] / target - 1);
  return Math.round(Math.min(CHECK_ODDS.max, Math.max(CHECK_ODDS.min, raw)) * 20) / 20;
}

export function choicePrice(choice: SceneChoice, adventureGold: number): number {
  return choice.price ? Math.max(1, Math.round(adventureGold * choice.price)) : 0;
}

// ─── Playing a scene ───────────────────────────────────────────────────────

export function sceneMoment(templateId: string, momentId: string | null | undefined): SceneMoment | null {
  const script = SCENES[templateId];
  if (!script) return null;
  return script.moments[momentId ?? script.start] ?? null;
}

/** A moment's choices, the weapon included. */
export function momentChoices(moment: SceneMoment): SceneChoice[] {
  return [...moment.choices, { id: FIGHT_CHOICE, label: 'Draw your weapon', success: FIGHT_RESULT }];
}

export function findChoice(moment: SceneMoment, choiceId: string): SceneChoice | null {
  return momentChoices(moment).find((c) => c.id === choiceId) ?? null;
}

/**
 * Roll a choice. Deterministic per adventure, moment and choice: asking again gives the same answer.
 * `success` is null for a choice without a check.
 */
export function rollChoice(
  adventureId: string,
  moment: SceneMoment,
  choice: SceneChoice,
  attributes: Attributes,
  level: number,
): { success: boolean | null; chance: number; result: SceneResult } {
  if (!choice.check) return { success: null, chance: 1, result: choice.success };
  const chance = checkChance(choice.check, attributes, level);
  const success = createRng(seedFromString(`${adventureId}:${moment.id}:${choice.id}`)).next() < chance;
  return { success, chance, result: success ? choice.success : (choice.failure ?? choice.success) };
}

/** What a logged choice led to, for showing it again later. */
export function loggedResult(templateId: string, momentId: string, choiceId: string, success: boolean | null): SceneResult | null {
  const moment = sceneMoment(templateId, momentId);
  const choice = moment && findChoice(moment, choiceId);
  if (!choice) return null;
  return success === false ? (choice.failure ?? choice.success) : choice.success;
}

// ─── The scripts ───────────────────────────────────────────────────────────

const peace = (pay: number): SceneEnd => ({ kind: 'peace', pay });
const fight = (foeLevels: number): SceneEnd => ({ kind: 'fight', foeLevels });

/** Per adventure template id. Every moment leaves a way through for every class (a price, or the weapon). */
export const SCENES: Record<string, SceneScript> = {
  completely_legal_toll: {
    start: 'demand',
    moments: {
      demand: {
        id: 'demand',
        speaker: 'foe',
        text: '"Crossing tax. Ten gold. Completely legal. Look at my hat."',
        choices: [
          {
            id: 'permit',
            label: 'Ask to see his permit',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'He rummages in his hat and, to your surprise, produces a permit.', next: 'permit' },
            failure: { text: 'You ask for his permit. He points at his hat again, more firmly. Then at his club.', end: fight(1) },
          },
          {
            id: 'loom',
            label: 'Loom over him',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: 'You loom. He shrinks. The hat stays very still. He agrees the bridge is free, and leaves with the hat.', end: peace(1) },
            failure: { text: 'You loom. He looms back, from a much smaller height, and somehow wins.', end: fight(2) },
          },
          {
            id: 'hat',
            label: 'Compliment the hat',
            check: { stat: 'luk', difficulty: 'easy' },
            success: { text: 'His eyes go wide.', next: 'hat' },
            failure: { text: "You say it's a lovely hat. He says it's a helmet. Things get tense.", end: fight(1) },
          },
          {
            id: 'pay',
            label: 'Pay the toll',
            price: 0.5,
            success: { text: 'You pay. He gives you a receipt. It says "RECIPT". Fennimore will want that for the file.', end: peace(1) },
          },
        ],
      },
      permit: {
        id: 'permit',
        speaker: 'narrator',
        text: 'The permit is written in crayon and signed "The King (real)".',
        choices: [
          {
            id: 'spelling',
            label: 'Point out the spelling',
            check: { stat: 'int', difficulty: 'hard' },
            success: { text: 'You point out that "King" has no Q in it. He is devastated. He resigns on the spot and asks if you are hiring.', end: peace(1.2) },
            failure: { text: 'He says spelling is a tool of the oppressor, and charges.', end: fight(0) },
          },
          {
            id: 'snatch',
            label: 'Snatch it for Fennimore',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'Without his permit he is just a goblin standing on a bridge. He wanders off to think about that.', end: peace(1) },
            failure: { text: 'You grab for the permit. He bites you. It is a very official bite.', end: fight(1) },
          },
          {
            id: 'accept',
            label: 'Accept it. Looks legit.',
            success: { text: 'You nod and walk off. Fennimore is so disappointed in you that he only pays half.', end: peace(0.5) },
          },
        ],
      },
      hat: {
        id: 'hat',
        speaker: 'foe',
        text: '"You can see it\'s a good hat?" Nobody has ever said that to him before.',
        choices: [
          {
            id: 'where',
            label: 'Ask where he got it',
            check: { stat: 'int', difficulty: 'easy' },
            success: { text: 'It was his grandmother\'s. You talk hats for a while. He scraps the toll for "hat people", and then for everyone, out of joy.', end: peace(1.15) },
            failure: { text: 'You ask where he got it. He assumes you want to steal it.', end: fight(0) },
          },
          {
            id: 'swap',
            label: 'Offer to swap hats',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'You swap. He loves your hat. You do not love his, which smells of bridge. The toll is over.', end: peace(1) },
            failure: { text: 'The swap goes badly. He is still trying to get your hat on when the fighting starts, which helps.', end: fight(-1) },
          },
        ],
      },
    },
  },

  cheese_hostage: {
    start: 'demands',
    moments: {
      demands: {
        id: 'demands',
        speaker: 'narrator',
        text: 'A very large rat sits on the cheese. It has written its demands on the wall. The demands are "MOR CHEES".',
        choices: [
          {
            id: 'stare',
            label: 'Out-stare it',
            check: { stat: 'vit', difficulty: 'normal' },
            success: { text: 'You stare. It stares. Neither of you blinks.', next: 'stare' },
            failure: { text: 'You blink first. The rat takes this as a declaration of war.', end: fight(1) },
          },
          {
            id: 'sneak',
            label: 'Roll the cheese away while it gloats',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'While the rat explains its demands for the third time, you roll the cheese quietly away. It is still explaining.', end: peace(1.1) },
            failure: { text: 'You get as far as touching the cheese. Every rat in the sewer sees you do it.', end: fight(2) },
          },
          {
            id: 'reason',
            label: 'Reason with it',
            check: { stat: 'int', difficulty: 'hard' },
            success: { text: 'The rat stops chewing. It seems to be listening.', next: 'deal' },
            failure: { text: 'You explain supply and demand. The rat falls asleep. By the time it wakes up it has, somehow, eaten a third of the cheese. You bring back the rest.', end: peace(0.6) },
          },
          {
            id: 'swap',
            label: 'Offer a smaller cheese',
            price: 0.4,
            success: { text: 'It looks at the small cheese. It looks at the big cheese. It takes the small one and squeaks something like "pleasure doing business".', end: peace(1) },
          },
        ],
      },
      stare: {
        id: 'stare',
        speaker: 'narrator',
        text: "The stare goes on for some time. A rat at the back starts to cry. The big rat's whiskers tremble.",
        choices: [
          {
            id: 'hold',
            label: 'Hold it',
            check: { stat: 'vit', difficulty: 'hard' },
            success: { text: 'The rat breaks. It slides off the cheese and nudges it toward you, without making eye contact.', end: peace(1.2) },
            failure: { text: 'You sneeze. The spell is broken, and so, briefly, is the peace.', end: fight(0) },
          },
          {
            id: 'wink',
            label: 'Wink',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'You wink. The rat has no idea what that means and decides to leave, just in case.', end: peace(1) },
            failure: { text: 'You wink. To a rat, it turns out, that is very rude.', end: fight(1) },
          },
        ],
      },
      deal: {
        id: 'deal',
        speaker: 'narrator',
        text: 'The rat holds up three claws.',
        choices: [
          {
            id: 'crumbs',
            label: 'Offer three crumbs',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'Three crumbs it is. The rat counts them twice, then hands over the cheese. You have no idea what just happened.', end: peace(1.1) },
            failure: { text: 'It wanted three cheeses. You have insulted its family.', end: fight(0) },
          },
          {
            id: 'contract',
            label: 'Offer a weekly rind from Bertram',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'The rat signs the contract with its foot. Bertram will be furious, and then, later, very relieved.', end: peace(1.15) },
            failure: { text: 'It agrees, but takes a deposit. The deposit is most of the cheese.', end: peace(0.6) },
          },
        ],
      },
    },
  },

  squatters_rights: {
    start: 'door',
    moments: {
      door: {
        id: 'door',
        speaker: 'foe',
        text: 'A goblin in a dressing gown opens the barn door. "Oh. It\'s you. We live here now. We have a doormat."',
        choices: [
          {
            id: 'deed',
            label: 'Show them the deed',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'They study the deed. One of them holds it upside down.', next: 'deed' },
            failure: { text: "The deed turns out to be Hilda's shopping list. They are offended by the amount of turnips.", end: fight(1) },
          },
          {
            id: 'carry',
            label: 'Carry them out, one under each arm',
            check: { stat: 'str', difficulty: 'hard' },
            success: { text: 'You carry them, gently, to the edge of the field. They are quite light. They seem to enjoy it.', end: peace(1.15) },
            failure: { text: 'You pick up one goblin. The other goes for your ankles.', end: fight(2) },
          },
          {
            id: 'haunted',
            label: "Tell them the barn's haunted",
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'You say the barn is haunted. The cow picks that exact moment to moo. They leave so fast they forget the doormat.', end: peace(1) },
            failure: { text: 'You say the barn is haunted. They say so are they. Somehow that leads to a fight.', end: fight(0) },
          },
          {
            id: 'pay',
            label: 'Pay them to leave',
            price: 0.5,
            success: { text: "They take the money and go, which is a better deal than Hilda would have offered. Don't tell her.", end: peace(1) },
          },
        ],
      },
      deed: {
        id: 'deed',
        speaker: 'foe',
        text: '"Says here," he says, "the barn belongs to whoever has the best doormat."',
        choices: [
          {
            id: 'doormat',
            label: 'Produce a better doormat',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: "You slip Hilda's porch mat under their feet. It is woven, and has a duck on it. They concede at once.", end: peace(1.1) },
            failure: { text: 'You reach for the doormat. They think you are stealing theirs.', end: fight(0) },
          },
          {
            id: 'read',
            label: 'Read it to them properly',
            check: { stat: 'int', difficulty: 'easy' },
            success: { text: 'You read it out properly. They sulk, pack a very small bag, and go.', end: peace(1) },
            failure: { text: "You argue about letters. By the time it's settled they have eaten half of Hilda's turnips.", end: peace(0.5) },
          },
        ],
      },
    },
  },

  ghost_wants_rent: {
    start: 'boo',
    moments: {
      boo: {
        id: 'boo',
        speaker: 'foe',
        text: 'A bedsheet with two eye holes floats toward you on goblin feet. "Woooo. Rent is due. Woooo. Twelve gold."',
        choices: [
          {
            id: 'sheet',
            label: 'Pull off the sheet',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'Underneath is a goblin, looking embarrassed.', next: 'unmasked' },
            failure: { text: 'You grab the sheet. There is a second goblin under it. He has a bow.', end: fight(1) },
          },
          {
            id: 'afterlife',
            label: 'Ask it about the afterlife',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'The ghost was not expecting that question.', next: 'afterlife' },
            failure: { text: 'He was not ready for that question. He panics and attacks.', end: fight(0) },
          },
          {
            id: 'roar',
            label: 'Roar at it',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: 'You roar. The sheet drops and runs off without its goblin. Then the goblin runs after it.', end: peace(1) },
            failure: { text: 'You roar. He roars back, through the sheet, which spoils it a bit for everyone.', end: fight(1) },
          },
          {
            id: 'pay',
            label: 'Pay the rent',
            price: 0.5,
            success: { text: 'You pay. He writes you a receipt that says "BOO". Marigold is not refunding that.', end: peace(1) },
          },
        ],
      },
      unmasked: {
        id: 'unmasked',
        speaker: 'foe',
        text: '"Fine. I\'m not a ghost. But I still live here, and the rent is a real thing I made up."',
        choices: [
          {
            id: 'career',
            label: 'Offer him a proper haunting job',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'You suggest a career haunting the Mildly Haunted Woods properly. He loves it. He is already practising.', end: peace(1.15) },
            failure: { text: 'He takes the job offer as an insult to his current career.', end: fight(0) },
          },
          {
            id: 'escort',
            label: 'Walk him to the door',
            check: { stat: 'str', difficulty: 'easy' },
            success: { text: 'He goes quietly, apart from the occasional "woo".', end: peace(1) },
            failure: { text: 'He goes limp. Then he goes for your knees.', end: fight(1) },
          },
        ],
      },
      afterlife: {
        id: 'afterlife',
        speaker: 'foe',
        text: '"The afterlife," says the ghost slowly, "is… very nice. There are a lot of… sheets."',
        choices: [
          {
            id: 'ghost_too',
            label: 'Gasp: "I\'m a ghost too!"',
            check: { stat: 'luk', difficulty: 'hard' },
            success: { text: 'You stare at each other. He apologises for haunting your patch and leaves. Marigold claps.', end: peace(1.2) },
            failure: { text: 'He pokes you. You are, unfortunately, very solid.', end: fight(1) },
          },
          {
            id: 'questions',
            label: 'Ask follow-up questions',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'Under questioning the story falls apart. He confesses, folds the sheet neatly, and leaves.', end: peace(1) },
            failure: { text: 'The conversation goes on for an hour. You leave with half the rent money. You are not sure how.', end: peace(0.6) },
          },
        ],
      },
    },
  },

  lemonade_war: {
    start: 'stand',
    moments: {
      stand: {
        id: 'stand',
        speaker: 'foe',
        text: '"Lemonade, one copper! It\'s mostly lemon! Partly pond!"',
        choices: [
          {
            id: 'sign',
            label: 'Knock his sign over, by accident',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'Oops. The sign is in the canal. Without a sign he is just a goblin holding a jug. He goes home.', end: peace(1) },
            failure: { text: 'You knock the sign at him instead of over. He does not believe it was an accident.', end: fight(1) },
          },
          {
            id: 'taste',
            label: 'Taste it, then review it',
            check: { stat: 'vit', difficulty: 'hard' },
            success: { text: 'You drink a whole cup and keep it down.', next: 'review' },
            failure: { text: 'You drink a cup. You are unwell for some time. Pip pays you half, for bravery.', end: peace(0.5) },
          },
          {
            id: 'hire',
            label: "Offer him a job at Pip's stand",
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'He puts the jug down.', next: 'merger' },
            failure: { text: 'Pip overhears and screams "NO MERGERS". The goblin takes it personally.', end: fight(0) },
          },
          {
            id: 'buy',
            label: 'Buy the whole stand',
            price: 0.4,
            success: { text: 'You buy him out. Pip now owns two stands. Gunther calls it "investing".', end: peace(1) },
          },
        ],
      },
      review: {
        id: 'review',
        speaker: 'narrator',
        text: 'It is the worst thing you have ever drunk. The goblin watches you, hopeful.',
        choices: [
          {
            id: 'truth',
            label: 'Tell him the truth, gently',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'He listens. He cries a little. He decides to sell pond water, honestly labelled. He is much happier.', end: peace(1.1) },
            failure: { text: 'Gently was not gentle enough.', end: fight(0) },
          },
          {
            id: 'needs_pond',
            label: 'Straight face: "Needs more pond."',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'He looks at you with total respect and sets off to find a better pond. He may never come back.', end: peace(1.15) },
            failure: { text: 'He gives you a refund and a cup for the road. You spend the next hour quite ill.', end: peace(0.6) },
          },
        ],
      },
      merger: {
        id: 'merger',
        speaker: 'foe',
        text: '"A job," says the goblin. "With a hat?"',
        choices: [
          {
            id: 'hat',
            label: 'Promise him a hat',
            check: { stat: 'luk', difficulty: 'easy' },
            success: { text: 'Pip, after some negotiation, provides a paper hat. He loves it. The stands merge.', end: peace(1.1) },
            failure: { text: 'There is no hat. There was never a hat. He knew it.', end: fight(0) },
          },
          {
            id: 'wage',
            label: 'Haggle his wage down',
            check: { stat: 'int', difficulty: 'hard' },
            success: { text: 'He agrees to work for lemons. Pip calls you "a natural". You are not sure it is a compliment.', end: peace(1.2) },
            failure: { text: 'He haggles you up. Pip pays him out of your reward.', end: peace(0.6) },
          },
        ],
      },
    },
  },
};

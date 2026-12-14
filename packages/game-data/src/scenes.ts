import { createRng, seedFromString } from '@slightly-heroic/combat';
import type { Attribute, Attributes, StatBonuses } from './items.js';

/**
 * Scenes: what happens on arrival when an adventure isn't (only) a fight. A scene is a short chain
 * of moments; each offers choices, some with a stat check, some with a gold price. A choice leads to
 * the next moment, a peaceful ending (a share of the pay), or a fight (harder or easier than usual).
 * Drawing your weapon is always an option. The server rolls the checks; clients show the odds.
 *
 * Two kinds are built on it: negotiations (talk your way through; the weapon is always an option)
 * and explorations (pick a path through a place; finds along the way add to the pay).
 */

export type AdventureKind = 'combat' | 'negotiation' | 'exploration';

export const ADVENTURE_KIND_INFO: Record<AdventureKind, { label: string; icon: string; chip: string; blurb: string; action: string }> = {
  combat: { label: 'Combat', icon: '⚔', chip: '⚔ Fight', blurb: 'Someone needs hitting.', action: 'Fight!' },
  negotiation: {
    label: 'Negotiation',
    icon: '💬',
    chip: '💬 Talk first',
    blurb: 'Talk first. Your stats set the odds, gold can smooth things over, and you can always draw your weapon.',
    action: '💬 Talk',
  },
  exploration: {
    label: 'Exploration',
    icon: '🧭',
    chip: '🧭 Explore',
    blurb: 'Pick a path. Your stats set the odds, there is always a safe way on, and whatever you find along the way is yours.',
    action: '🧭 Explore',
  },
};

/** Kinds that play a scene on arrival. */
export function hasScene(kind: AdventureKind): boolean {
  return kind !== 'combat';
}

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

/** Found on the way, paid if it ends well: gold as a share of the adventure's gold, gear as added chance (0.1 = +10 points). */
export interface SceneFind {
  gold?: number;
  gear?: number;
}

/** A blessing (or curse) that lasts for the rest of a dungeon run (dungeon events only). */
export interface SceneBuff {
  /** Shown on the run: "Mildly Refreshed". */
  label: string;
  attributes?: Partial<Attributes>;
  stats?: StatBonuses;
}

export interface SceneResult {
  text: string;
  find?: SceneFind;
  /** Dungeon events: lasts the rest of the run. */
  buff?: SceneBuff;
  /** Dungeon events: a run flag (one of the dungeon's `flags`), which can change later fights. */
  flag?: string;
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
  /** Drawing your weapon is on offer in every moment (default). Off where there's nobody to fight yet. */
  weapon?: boolean;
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
export const CHECK_ODDS = { slope: 0.5, min: 0.1, max: 0.95 };

/**
 * The chance a check succeeds, 0.10..0.95, in steps of 5% (gear counts: these are total attributes). Relative to the hero's level, so a check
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

/** A moment's choices, the weapon included where the scene has one. */
/**
 * The choices still open at a moment. A failure can lead back to the same moment (`next` = its own id):
 * the choice that failed is gone ("they won't fall for that twice"), the rest stay.
 */
/** One step taken in a scene, as the server logs it. */
export interface SceneLogEntry {
  moment: string;
  choice: string;
  success: boolean | null;
}

export function momentChoices(moment: SceneMoment, weapon = true, log: readonly SceneLogEntry[] = []): SceneChoice[] {
  const open = moment.choices.filter((c) => !log.some((e) => e.moment === moment.id && e.choice === c.id));
  return weapon ? [...open, { id: FIGHT_CHOICE, label: 'Draw your weapon', success: FIGHT_RESULT }] : open;
}

export function sceneHasWeapon(templateId: string): boolean {
  return SCENES[templateId]?.weapon !== false;
}

export function findChoice(moment: SceneMoment, choiceId: string, weapon = true, log: readonly SceneLogEntry[] = []): SceneChoice | null {
  return momentChoices(moment, weapon, log).find((c) => c.id === choiceId) ?? null;
}

/** What a choice hints at, shown as small icons; worked out from the script, so nothing to tag by hand. */
export type ChoiceHint = 'bonus' | 'gold' | 'gear' | 'fight' | 'safe';

export function choiceHints(choice: SceneChoice): ChoiceHint[] {
  if (choice.id === FIGHT_CHOICE) return [];
  const ok = choice.success;
  const hints: ChoiceHint[] = [];
  if (ok.end?.kind === 'peace' && ok.end.pay > 1) hints.push('bonus');
  if (ok.find?.gold) hints.push('gold');
  if (ok.find?.gear) hints.push('gear');
  if (ok.end?.kind === 'fight' || choice.failure?.end?.kind === 'fight') hints.push('fight');
  if (!choice.check && !choice.price && ok.end?.kind !== 'fight') hints.push('safe');
  return hints;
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

/** Everything found along the way so far, from the log of choices. */
export function sceneFinds(templateId: string, log: readonly SceneLogEntry[]): Required<SceneFind> {
  const out = { gold: 0, gear: 0 };
  for (const e of log) {
    const find = loggedResult(templateId, e.moment, e.choice, e.success)?.find;
    out.gold += find?.gold ?? 0;
    out.gear += find?.gear ?? 0;
  }
  return out;
}

/** A find in plain words, for the outcome line: "+12 gold", "a better chance of gear". */
export function findLabel(find: SceneFind, adventureGold: number): string | null {
  const parts: string[] = [];
  if (find.gold) parts.push(`+${Math.max(1, Math.round(adventureGold * find.gold))} gold`);
  if (find.gear) parts.push('a better chance of gear');
  return parts.length ? parts.join(', ') : null;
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
            failure: { text: 'He holds your permit next to his permit. His is bigger. "Denied." He keeps yours, too.', next: 'demand' },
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
            failure: { text: 'You blink first. They cheer, and take a victory nibble of the cheese. That won\'t work twice.', next: 'demands' },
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
            failure: { text: 'The goblin examines the deed carefully. "This is a recipe for onion soup." He keeps it anyway, for later.', next: 'door' },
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
            failure: { text: '"Heaven?" says the sheet. "Heard of it. Bit far. Next."', next: 'boo' },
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
            failure: { text: '"Accountancy?" The goblin shudders. "I\'ve seen what it does to people."', next: 'unmasked' },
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
            failure: { text: '"We don\'t need a manager," says the smallest goblin. "I am the manager."', next: 'stand' },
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

  // ─── Explorations: no weapon until there's someone to fight; every moment has a sure way on. ───

  extremely_haunted_woods: {
    start: 'fork',
    weapon: false,
    moments: {
      fork: {
        id: 'fork',
        speaker: 'narrator',
        text: 'The path splits three ways. One has footprints, sandal-sized. One has strange lights bobbing between the trees. One has a sign saying SHORTCUT, in goblin handwriting.',
        choices: [
          { id: 'prints', label: 'Follow the sandal prints', success: { text: 'The prints wander, stop, and wander again. Kevin was clearly thinking very hard.', next: 'camp' } },
          {
            id: 'lights',
            label: 'Head for the lights',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'You work out that the lights are fireflies, which saves a lot of screaming. Among them, someone has dropped a purse.', next: 'wizard', find: { gold: 0.2 } },
            failure: { text: 'The lights are goblins with lanterns. They were not expecting company.', end: fight(1) },
          },
          {
            id: 'shortcut',
            label: 'Take the suspicious shortcut',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'Against all odds it is a real shortcut, and you trip over an abandoned pack on the way.', next: 'camp', find: { gear: 0.1 } },
            failure: { text: 'The shortcut leads straight into a goblin ambush. The sign was bait. Of course it was.', end: fight(2) },
          },
        ],
      },
      camp: {
        id: 'camp',
        speaker: 'narrator',
        text: 'An abandoned campsite: a cold fire, half a sandwich, and a note. GONE TO FIND MYSELF. BACK SOON. K.',
        choices: [
          {
            id: 'search',
            label: 'Search the campsite',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: "Under a log: a little stash of coins, and Kevin's spare sandals.", next: 'clearing', find: { gold: 0.3 } },
            failure: { text: 'You disturb a nest of something. It is angry, and it has friends with bows.', end: fight(1) },
          },
          { id: 'on', label: 'Press on deeper', success: { text: 'The trees get closer together, and so do the goblins.', next: 'clearing' } },
        ],
      },
      wizard: {
        id: 'wizard',
        speaker: 'narrator',
        text: 'Past the fireflies, a confused wizard is reading a map upside down. "Kevin? Tall, sandals, very calm? Went that way. Or that way."',
        choices: [
          {
            id: 'point',
            label: 'Ask him to point properly',
            check: { stat: 'int', difficulty: 'easy' },
            success: { text: 'He turns the map round, gasps, and points. You find Kevin in minutes.', end: peace(1.1) },
            failure: { text: 'He points three ways at once. You go a fourth. You find Kevin eventually, and a great many brambles.', end: peace(0.8) },
          },
          {
            id: 'lunch',
            label: 'Steal his lunch',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'It is a very good lunch, and under it, wrapped in a napkin, is something shiny. You find Kevin by the smell of sandwiches.', end: peace(1), find: { gear: 0.15 } },
            failure: { text: 'Wizards always notice. He shouts for help, and goblins come running out of the trees.', end: fight(1) },
          },
          { id: 'that_way', label: 'Thank him and go "that way"', success: { text: '"That way" turns out to be right.', next: 'clearing' } },
        ],
      },
      clearing: {
        id: 'clearing',
        speaker: 'narrator',
        text: 'In a clearing, Brother Kevin sits cross-legged, deep in thought. Two goblins are deep in his bag.',
        choices: [
          {
            id: 'sneak',
            label: 'Sneak Kevin out',
            check: { stat: 'dex', difficulty: 'hard' },
            success: { text: 'You lead Kevin away while the goblins argue over a sandwich. He thanks you for "the journey".', end: peace(1.15) },
            failure: { text: 'Mid-escape, Kevin stops to say goodbye to the goblins. Politely. At length.', end: fight(0) },
          },
          {
            id: 'charge',
            label: 'Charge in',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: 'You charge. They were not ready, and they fight badly.', end: fight(-1) },
            failure: { text: 'You charge, trip on a root, and arrive at the fight on your face.', end: fight(1) },
          },
          { id: 'snack', label: 'Throw the snack the other way', success: { text: 'The goblins chase the snack. Kevin chases the snack. You chase Kevin. Everyone gets home, hungry.', end: peace(0.9) } },
        ],
      },
    },
  },

  down_the_wrong_pipe: {
    start: 'grate',
    weapon: false,
    moments: {
      grate: {
        id: 'grate',
        speaker: 'narrator',
        text: "Below the grate the tunnel forks. Left smells bad. Right smells worse. Straight on is under water, but there's something shiny down there.",
        choices: [
          { id: 'left', label: 'Go left', success: { text: 'Left is bad, but the kind of bad you get used to.', next: 'town' } },
          {
            id: 'right',
            label: 'Go right, holding your breath',
            check: { stat: 'vit', difficulty: 'normal' },
            success: { text: 'You hold your breath for longer than seems possible and come out by a heap of things people have dropped.', next: 'town', find: { gold: 0.3 } },
            failure: { text: 'You gag, loudly. Every rat in the tunnel turns round.', end: fight(1) },
          },
          {
            id: 'dive',
            label: 'Dive for the shiny thing',
            check: { stat: 'vit', difficulty: 'hard' },
            success: { text: 'It is a ring. It is probably not cursed. You pocket it and surface in a dry tunnel.', next: 'town', find: { gear: 0.15 } },
            failure: { text: 'You come up gasping and covered in something, in the middle of a rat meeting.', end: fight(2) },
          },
        ],
      },
      town: {
        id: 'town',
        speaker: 'narrator',
        text: "The rats have built a little town out of lost things. Gunther's key hangs in the middle from a spoon, like a chandelier.",
        choices: [
          {
            id: 'climb',
            label: 'Climb up and grab it',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'You get the key, and three spoons, before anyone notices. You leave quietly, rich in spoons.', end: peace(1.1), find: { gold: 0.1 } },
            failure: { text: 'The spoon chandelier comes down, with you on it. The town is furious.', end: fight(1) },
          },
          {
            id: 'trade',
            label: 'Swap it for a button',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'A rat considers your button, takes it, and hands over the key. Fair trade.', end: peace(1) },
            failure: { text: "A rat inspects your button and hands it back. Not today. The town goes back to ignoring you.", next: 'town' },
          },
          { id: 'wait', label: 'Wait for them to sleep', success: { text: 'It takes hours. You leave with the key, and a cramp you will have for days.', end: peace(0.8) } },
        ],
      },
    },
  },

  not_a_treasure_map: {
    start: 'edge',
    weapon: false,
    moments: {
      edge: {
        id: 'edge',
        speaker: 'narrator',
        text: 'The map shows two ways down into the quarry: the old cart track, which is the long way, or the crane, which still has a rope on it. Mostly.',
        choices: [
          { id: 'track', label: 'Take the cart track', success: { text: 'The track is long, dull and completely safe. You are almost disappointed.', next: 'pit' } },
          {
            id: 'crane',
            label: 'Ride the crane down',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: 'You lower yourself hand over hand, and land beside a crate of quarry wages nobody ever collected.', next: 'pit', find: { gold: 0.3 } },
            failure: { text: 'The rope gives way halfway down. You land on a goblin guard, who takes it personally.', end: fight(1) },
          },
          {
            id: 'small_print',
            label: "Read the map's small print",
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'In tiny writing: "Secret tunnel behind the big rock. Not a wizard thing." You find the rock.', next: 'tunnel' },
            failure: { text: 'You were reading it upside down. You set off the wrong way, then the right way, very late.', next: 'pit' },
          },
        ],
      },
      tunnel: {
        id: 'tunnel',
        speaker: 'narrator',
        text: 'At the end of the secret tunnel: a chest, and a sleeping goblin with a crossbow on his chest.',
        choices: [
          {
            id: 'tiptoe',
            label: 'Tiptoe past him',
            check: { stat: 'dex', difficulty: 'hard' },
            success: { text: 'You open the chest without a sound. Inside, some gold and a wand, which is definitely not a wizard thing.', end: peace(1.2), find: { gear: 0.15 } },
            failure: { text: 'Your knee clicks. He wakes up, and so do his friends.', end: fight(0) },
          },
          { id: 'round', label: 'Back out and go round', success: { text: 'You back out, politely, and take the long way.', next: 'pit' } },
        ],
      },
      pit: {
        id: 'pit',
        speaker: 'narrator',
        text: 'At the bottom of the quarry, an X is painted on a boulder. Two goblins are trying to dig under it with spoons.',
        choices: [
          {
            id: 'lever',
            label: 'Work the crane to lift the boulder',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'Up goes the boulder; off go the goblins. Underneath is a box marked NOT WIZARD STUFF.', end: peace(1.1) },
            failure: { text: "Wrong lever. Somewhere far above, a bell rings. Nothing else happens. The goblins keep digging.", next: 'pit' },
          },
          {
            id: 'dig',
            label: 'Help them dig, then take it',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'When the box comes up, you are holding it and they are holding the spoons. Everyone seems happy with that.', end: peace(1), find: { gold: 0.1 } },
            failure: { text: 'When the box comes up, all three of you are holding it.', end: fight(0) },
          },
          { id: 'wait', label: 'Wait for them to give up', success: { text: 'They dig all afternoon and give up at sunset. You take the box. It took a while.', end: peace(0.8) } },
        ],
      },
    },
  },

  lost_in_the_corn: {
    start: 'entrance',
    weapon: false,
    moments: {
      entrance: {
        id: 'entrance',
        speaker: 'narrator',
        text: "The maze looks much bigger from inside. A scarecrow at the first turn is pointing left. It's pointing very hard.",
        choices: [
          { id: 'left', label: 'Go where the scarecrow points', success: { text: 'You suspect the scarecrow has been bribed, but left is fine.', next: 'middle' } },
          {
            id: 'right',
            label: 'Go the other way',
            check: { stat: 'luk', difficulty: 'normal' },
            success: { text: 'Right is the shortcut. On the way you find a purse someone dropped in a panic.', next: 'middle', find: { gold: 0.3 } },
            failure: { text: 'Right goes nowhere, then somewhere, then into a goblin having a nap.', end: fight(1) },
          },
          {
            id: 'climb',
            label: 'Climb the scarecrow for a look',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'From the top you can see the whole maze, the nephew, and a small, smug goblin.', next: 'lookout' },
            failure: { text: 'The scarecrow wobbles, then falls, with you on it, onto a goblin.', end: fight(0) },
          },
        ],
      },
      lookout: {
        id: 'lookout',
        speaker: 'narrator',
        text: "Now you know where everyone is. The goblin is three turns away, eyeing the nephew's lunch basket, and he hasn't seen you.",
        choices: [
          {
            id: 'ambush',
            label: 'Ambush the goblin',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: "You come round the corner at full speed. He gets into a fight he can't win.", end: fight(-1) },
            failure: { text: 'He hears you coming a mile off. You arrive at the fight out of breath.', end: fight(1) },
          },
          { id: 'nephew', label: 'Go straight to the nephew', success: { text: 'You go straight to the nephew. The goblin follows, for the basket.', next: 'middle' } },
        ],
      },
      middle: {
        id: 'middle',
        speaker: 'narrator',
        text: 'In the middle of the maze the nephew is sitting on the lunch basket, refusing to move. A goblin is circling, looking at the basket.',
        choices: [
          {
            id: 'talk',
            label: 'Talk the nephew round',
            check: { stat: 'int', difficulty: 'easy' },
            success: { text: 'You explain that there is more lunch at home. He believes you. You hope it is true.', end: peace(1) },
            failure: { text: "He puts his fingers in his ears and hums. The goblin hums along.", next: 'middle' },
          },
          {
            id: 'carry',
            label: 'Pick him up, basket and all',
            check: { stat: 'str', difficulty: 'normal' },
            success: { text: 'You carry them both out. The goblin follows for a while, hopeful, then gives up.', end: peace(1.1) },
            failure: { text: 'He is heavier than he looks. The goblin uses the moment.', end: fight(1) },
          },
          { id: 'share', label: 'Share the lunch with the goblin', success: { text: 'Lunch three ways. The goblin shows you the way out. Nobody gets enough lunch.', end: peace(0.8) } },
        ],
      },
    },
  },

  lost_delivery: {
    start: 'bank',
    weapon: false,
    moments: {
      bank: {
        id: 'bank',
        speaker: 'narrator',
        text: 'Under the bridge the river is slow and full of paper. Downstream, the forms have drifted. Upstream, there is a goblin camp built out of… forms.',
        choices: [
          {
            id: 'wade',
            label: 'Wade downstream',
            check: { stat: 'vit', difficulty: 'normal' },
            success: { text: "The water is cold. You gather a stack of soggy forms and, tangled in them, someone's purse.", next: 'weir', find: { gold: 0.25 } },
            failure: { text: 'You slip and go downstream yourself, faster than the forms, and fetch up by the goblin camp.', next: 'camp' },
          },
          { id: 'camp', label: 'Walk up to the camp', success: { text: 'Walls of forms. A roof of forms. A hat made of a form.', next: 'camp' } },
        ],
      },
      weir: {
        id: 'weir',
        speaker: 'narrator',
        text: 'The last forms are caught in the branches at the weir. Just past them, a goblin is sorting forms into "hats" and "not hats".',
        choices: [
          {
            id: 'fish',
            label: 'Fish them out carefully',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'Every form, dry-ish, and an old belt buckle wedged in the weir.', end: peace(1.1), find: { gear: 0.1 } },
            failure: { text: 'You fall in. The goblin laughs. You do not take that well.', end: fight(0) },
          },
          { id: 'go', label: "Take what you've got and go", success: { text: 'You head back with most of the forms. "Most," says Fennimore later, "is a strong word."', end: peace(0.8) } },
        ],
      },
      camp: {
        id: 'camp',
        speaker: 'narrator',
        text: 'The goblins see you and freeze. One quietly takes off his form hat.',
        choices: [
          {
            id: 'inspect',
            label: 'Announce an official inspection',
            check: { stat: 'int', difficulty: 'normal' },
            success: { text: 'You read them the form about forms. They hand everything over and ask for a receipt.', end: peace(1.15) },
            failure: { text: 'You read the wrong form. It was a declaration of war. A very old one.', end: fight(1) },
          },
          {
            id: 'grab',
            label: 'Grab an armful and run',
            check: { stat: 'dex', difficulty: 'normal' },
            success: { text: 'You grab a wall and run. The camp folds up behind you, quite literally.', end: peace(1) },
            failure: { text: 'You grab the wall that was holding up the roof.', end: fight(0) },
          },
          {
            id: 'clear',
            label: 'Clear the camp',
            check: { stat: 'str', difficulty: 'easy' },
            success: { text: 'They scatter before you even reach them. Two come back, half-heartedly.', end: fight(-1) },
            failure: { text: 'They do not scatter. They have been waiting for this.', end: fight(0) },
          },
          { id: 'ask', label: 'Ask nicely', success: { text: "They give you back the forms they weren't using, which is about half.", end: peace(0.7) } },
        ],
      },
    },
  },
};

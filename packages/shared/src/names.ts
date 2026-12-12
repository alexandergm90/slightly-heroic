/**
 * Hero name rules, shared by the app (instant feedback) and the API (the final say).
 * Pure functions, no dependencies.
 */

export const NAME_MIN = 3;
export const NAME_MAX = 16;

export type NameProblemCode = 'too_short' | 'too_long' | 'bad_characters' | 'not_allowed' | 'taken';

export interface NameProblem {
  code: NameProblemCode;
  message: string;
}

const SHAPE = /^\p{L}+(?:[ '\-]\p{L}+)?$/u;

/** Trim and squash inner whitespace; what gets stored and shown. */
export function cleanName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * The uniqueness key: case, accents, spaces, hyphens and apostrophes don't count,
 * so "Cedric", "cédric" and "Ce-dric" are the same name.
 */
export function nameKey(raw: string): string {
  return cleanName(raw)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}]/gu, '');
}

// ─── Bad words ───────────────────────────────────────────────────────────────
// A starter list, not an exhaustive one. Names are also checked after undoing
// look-alike digits (n1gg, 5hit) and stretched letters (fuuuck).

/** Rejected anywhere inside a name. */
const BLOCKED_ANYWHERE = [
  'fuck', 'shit', 'cunt', 'nigger', 'nigga', 'nigg', 'faggot', 'fagot', 'slut', 'whore', 'rapist',
  'nazi', 'hitler', 'penis', 'vagina', 'pussy', 'bitch', 'porn', 'twat', 'wank',
  'jizz', 'retard', 'dildo', 'bollock', 'bastard', 'motherf', 'kkk', 'tranny', 'paedo',
  'pedo', 'molest', 'incest', 'orgasm', 'boob',
];
/** Rejected only as a whole word (so Cassandra, Dickens, Hancock, Analise and Grapes are fine). */
const BLOCKED_WORDS = [
  'ass', 'arse', 'dick', 'cum', 'tit', 'tits', 'piss', 'crap', 'fag', 'spic', 'chink', 'kike',
  'gook', 'wop', 'coon', 'homo', 'sex', 'nude', 'butt', 'poop', 'turd', 'prick', 'scum', 'cock',
  'rape', 'anal', 'semen', 'heil',
];
/** Staff and system names nobody gets to impersonate. */
const RESERVED = [
  'admin', 'administrator', 'moderator', 'mod', 'gamemaster', 'gm', 'support', 'staff', 'system',
  'official', 'developer', 'dev', 'guild', 'guildclerk', 'clerk', 'server', 'null', 'undefined',
  'blunderhelm', 'slightlyheroic', 'kinggrubbert', 'grubbert',
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
const unleet = (s: string) => s.replace(/[0-9@$!|]/g, (c) => LEET[c] ?? c);
const squash = (s: string) => s.replace(/(.)\1+/g, '$1');
const letters = (s: string) =>
  unleet(s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()).replace(/[^a-z]/g, '');

/** True when the name contains a blocked word or is a reserved name. */
export function isNameBlocked(raw: string): boolean {
  const all = letters(raw);
  const allSquashed = squash(all);
  if (RESERVED.includes(all) || RESERVED.includes(allSquashed)) return true;
  for (const w of BLOCKED_ANYWHERE) {
    if (all.includes(w)) return true;
    // Squashed forms catch "fuuuck"; skip very short ones so "nigg" can't flag "knight".
    const sw = squash(w);
    if (sw.length >= 4 && allSquashed.includes(sw)) return true;
  }
  const words = raw
    .split(/[ '\-]+/)
    .map(letters)
    .filter(Boolean);
  return words.some((w) => BLOCKED_WORDS.includes(w) || BLOCKED_WORDS.includes(squash(w)) || RESERVED.includes(w));
}

/** Format and content checks. Uniqueness is the server's job. */
export function nameProblem(raw: string): NameProblem | null {
  const name = cleanName(raw);
  if (name.length < NAME_MIN) return { code: 'too_short', message: `At least ${NAME_MIN} letters, please.` };
  if (name.length > NAME_MAX) return { code: 'too_long', message: `${NAME_MAX} letters at most. The forms are small.` };
  if (!SHAPE.test(name)) return { code: 'bad_characters', message: 'Letters only, with at most one space, hyphen or apostrophe.' };
  if (isNameBlocked(name)) return { code: 'not_allowed', message: "The clerk refuses to write that down. Try another name." };
  return null;
}

/** Variations to offer when a name is taken, in order of preference; each still passes nameProblem. */
export function nameVariations(raw: string): string[] {
  const name = cleanName(raw);
  const first = name.split(/[ '\-]/)[0] ?? name;
  return [`${name} Jr`, `${name} Again`, `${first} Also`, `${first} Too`, `Young ${first}`, `Other ${first}`, `${first}-Bob`].filter(
    (n) => !nameProblem(n),
  );
}

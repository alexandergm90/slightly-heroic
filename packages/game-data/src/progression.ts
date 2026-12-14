/**
 * Experience and levels. `xp` is always the progress inside the current level (0..xpToNext).
 * Levels 1–10 come from a hand-tuned table (about 4–6 fights a level). Past it the cost grows as a
 * power of the level, so it keeps rising but stays readable: about 9,000 XP at Lv 20, 112,000 at
 * Lv 50 and 731,000 at Lv 99, with 20 million XP for the whole climb, far inside a 32-bit column.
 *
 * The curve sets the size of the numbers, not the pace: rewards are paid in fractions of
 * `xpToNext` (tavern.ts `xpPerFatigue`), so how many days a level takes comes from ALLOWANCE_LEVELS.
 */

/** XP needed to go from level N to N+1, for N = 1, 2, 3... */
export const XP_TABLE = [100, 150, 220, 300, 400, 520, 660, 820, 1000];
/** Past the table: xpToNext(L) = 1000 × (L / 9) ^ XP_CURVE_POWER, rounded to tens. */
export const XP_CURVE_POWER = 2.75;

export function xpToNext(level: number): number {
  if (level < 1) return XP_TABLE[0]!;
  const fromTable = XP_TABLE[level - 1];
  if (fromTable !== undefined) return fromTable;
  const last = XP_TABLE[XP_TABLE.length - 1]!;
  return Math.round((last * (level / XP_TABLE.length) ** XP_CURVE_POWER) / 10) * 10;
}

export interface XpResult {
  level: number;
  xp: number;
  /** How many levels this reward gave (0 if none). */
  levelsGained: number;
}

/** Add XP, rolling over as many levels as it pays for. */
export function addXp(level: number, xp: number, gained: number): XpResult {
  let lv = Math.max(1, Math.floor(level));
  let cur = Math.max(0, Math.floor(xp)) + Math.max(0, Math.floor(gained));
  let levelsGained = 0;
  while (cur >= xpToNext(lv)) {
    cur -= xpToNext(lv);
    lv++;
    levelsGained++;
  }
  return { level: lv, xp: cur, levelsGained };
}

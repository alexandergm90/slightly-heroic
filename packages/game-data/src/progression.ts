/**
 * Experience and levels. `xp` is always the progress inside the current level (0..xpToNext).
 * Tuned for levels 1–10 (about 4–6 fights a level); past the table the curve keeps growing
 * by XP_GROWTH, so there is no hard cap.
 */

/** XP needed to go from level N to N+1, for N = 1, 2, 3... */
export const XP_TABLE = [100, 150, 220, 300, 400, 520, 660, 820, 1000];
export const XP_GROWTH = 1.2;

export function xpToNext(level: number): number {
  if (level < 1) return XP_TABLE[0]!;
  const fromTable = XP_TABLE[level - 1];
  if (fromTable !== undefined) return fromTable;
  const last = XP_TABLE[XP_TABLE.length - 1]!;
  return Math.round(last * XP_GROWTH ** (level - XP_TABLE.length));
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

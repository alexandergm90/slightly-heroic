// Crypt clear chance by level and class (crypt-spec §10): node scripts/crypt-band.mjs [runs]
import { DUNGEON_BY_KEY, populationRates, CLASSES } from '../dist/index.js';
const CRYPT = DUNGEON_BY_KEY.forgotten_crypt;
const runs = Number(process.argv[2] ?? 12);
const levels = (process.argv[3] ?? '22,24,26,28,30').split(',').map(Number);
const rows = {};
for (const l of levels) {
  const r = populationRates(CRYPT, l, runs);
  rows[`Lv ${l}`] = { ...Object.fromEntries(CLASSES.map((c, i) => [c, Math.round(r[i] * 100)])), avg: Math.round((r.reduce((a, b) => a + b) / r.length) * 100) };
}
console.table(rows);

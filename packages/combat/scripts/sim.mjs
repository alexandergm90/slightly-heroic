// Quick balance check: node scripts/sim.mjs [battles]
import { simulateBattle } from '../dist/index.js';

const n = Number(process.argv[2] ?? 1000);
const hero = { id: 'hero', name: 'Hero', team: 'hero', maxHp: 150, damageMin: 12, damageMax: 18, attackIntervalMs: 1800 };
const goblin = { id: 'goblin_1', name: 'Goblin', team: 'enemy', maxHp: 90, damageMin: 8, damageMax: 12, attackIntervalMs: 2200 };

let wins = 0, total = 0, hpLeft = 0;
for (let seed = 0; seed < n; seed++) {
  const r = simulateBattle({ seed, combatants: [hero, goblin] });
  total += r.durationMs;
  if (r.outcome === 'victory') {
    wins++;
    const last = [...r.events].reverse().find((e) => e.type === 'ATTACK' && e.targetId === 'hero');
    hpLeft += last ? last.targetHp : 150;
  }
}
console.log(`${n} battles: ${((wins / n) * 100).toFixed(1)}% wins, avg ${(total / n / 1000).toFixed(1)}s, avg hero HP left ${(hpLeft / Math.max(wins, 1)).toFixed(0)}`);

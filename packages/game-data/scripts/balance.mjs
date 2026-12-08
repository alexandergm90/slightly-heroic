// Balance report for the playground scenarios: node scripts/balance.mjs [battles]
// Compares: no abilities, the built-in auto-cast, and an attentive player who
// saves Shield Bash for telegraphed specials (reacting within ~400 ms).

function attentive(setup) {
  const b = new Battle({ ...setup, autoAbilities: false });
  const hasSpecials = setup.combatants.some((c) => c.special);
  let chargingSince = null;
  for (let t = 0; !b.finished; t += 50) {
    for (const e of b.advanceTo(t)) {
      if (e.type === 'CHARGE') chargingSince = e.timestamp;
      if ((e.type === 'INTERRUPTED' && e.kind === 'special') || (e.type === 'ATTACK' && e.kind === 'special')) chargingSince = null;
    }
    const hero = b.events[0].combatants[0];
    const hp = b.events.filter((e) => (e.type === 'ATTACK' || e.type === 'HEAL') && e.targetId === 'hero').at(-1)?.targetHp ?? hero.maxHp;
    const ready = (id) => (b.abilityReadyAt(id) ?? Infinity) <= t;
    if (ready('second_wind') && hp <= hero.maxHp * 0.5) b.act({ at: t, type: 'USE_ABILITY', abilityId: 'second_wind' });
    else if (ready('shield_bash') && (!hasSpecials || (chargingSince !== null && t - chargingSince >= 400)))
      b.act({ at: t, type: 'USE_ABILITY', abilityId: 'shield_bash' });
    else if (ready('heavy_swing')) b.act({ at: t, type: 'USE_ABILITY', abilityId: 'heavy_swing' });
  }
  return b.runToEnd();
}
import { Battle, simulateBattle } from '@slightly-heroic/combat';
import { SCENARIOS, scenarioSetup } from '../dist/index.js';

const n = Number(process.argv[2] ?? 1000);
const rows = [];
for (const s of SCENARIOS) {
  for (const mode of ['none', 'auto', 'attentive']) {
    let wins = 0, time = 0, hpLeft = 0, specialsLanded = 0, interrupts = 0;
    for (let seed = 0; seed < n; seed++) {
      const setup = scenarioSetup(s, seed, { autoAbilities: mode === 'auto' });
      const r = mode === 'attentive' ? attentive(setup) : simulateBattle(setup);
      time += r.durationMs;
      specialsLanded += r.events.filter((e) => e.type === 'ATTACK' && e.kind === 'special').length;
      interrupts += r.events.filter((e) => e.type === 'INTERRUPTED' && e.kind === 'special').length;
      if (r.outcome === 'victory') {
        wins++;
        const last = r.events.filter((e) => (e.type === 'ATTACK' || e.type === 'HEAL') && e.targetId === 'hero').at(-1);
        hpLeft += last ? last.targetHp : 150;
      }
    }
    rows.push({
      scenario: s.key,
      abilities: mode,
      'win %': ((wins / n) * 100).toFixed(1),
      'avg s': (time / n / 1000).toFixed(1),
      'hp left': (hpLeft / Math.max(wins, 1)).toFixed(0),
      'specials/fight': (specialsLanded / n).toFixed(2),
      'interrupts/fight': (interrupts / n).toFixed(2),
    });
  }
}
console.table(rows);

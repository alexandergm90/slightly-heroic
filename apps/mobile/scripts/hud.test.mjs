import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compactBalance, levelProgress } from '../src/game/hudValues.ts';

test('balances stay short without rounding up to the next unit', () => {
  for (const [amount, label] of [
    [0, '0'], [999, '999'], [1000, '1K'], [12500, '12.5K'], [99999, '99.9K'],
    [999999, '999K'], [1000000, '1M'], [1250000000, '1.2B'],
  ]) assert.equal(compactBalance(amount), label);
});

test('XP needs a real level target and stays within the frame', () => {
  assert.equal(levelProgress(240), 0);
  assert.equal(levelProgress(240, 0), 0);
  assert.equal(levelProgress(-1, 100), 0);
  assert.equal(levelProgress(375, 600), 0.625);
  assert.equal(levelProgress(650, 600), 1);
});

import { cleanActions } from './battles.service.js';

describe('cleanActions', () => {
  it('keeps well-formed actions in time order', () => {
    expect(
      cleanActions([
        { at: 900, type: 'SET_AUTO', enabled: true },
        { at: 100, type: 'USE_ABILITY', abilityId: 'heavy_swing' },
        { at: 300, type: 'SET_TARGET', targetId: 'goblin_1' },
      ]),
    ).toEqual([
      { at: 100, type: 'USE_ABILITY', abilityId: 'heavy_swing' },
      { at: 300, type: 'SET_TARGET', targetId: 'goblin_1' },
      { at: 900, type: 'SET_AUTO', enabled: true },
    ]);
  });

  it('refuses junk instead of guessing', () => {
    expect(cleanActions('nope')).toBeNull();
    expect(cleanActions([{ at: -5, type: 'SET_AUTO', enabled: true }])).toBeNull();
    expect(cleanActions([{ at: 5, type: 'WIN_NOW' }])).toBeNull();
    expect(cleanActions(Array.from({ length: 5000 }, () => ({ at: 1, type: 'SET_AUTO', enabled: true })))).toBeNull();
  });
});

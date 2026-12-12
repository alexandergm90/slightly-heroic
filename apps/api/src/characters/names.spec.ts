import { isNameBlocked, nameKey, nameProblem, nameVariations } from '@slightly-heroic/shared';

describe('hero name rules', () => {
  it.each(['Cedric', 'Thorgrim', 'Lúthiel', "Snik'Grub", 'Ironbelly', 'Cassandra', 'Dickens', 'Knight', 'Spicer', 'Hancock', 'Analise', 'Grapes'])(
    'allows %s',
    (n) => expect(nameProblem(n)).toBeNull(),
  );

  it.each(['Fuuuck', 'ShitLord', 'N1gger', 'Big Ass', 'Admin', 'Gu1ld', 'Hitler', 'Dick'])('blocks %s', (n) => expect(isNameBlocked(n)).toBe(true));

  it('checks shape and length', () => {
    expect(nameProblem('Al')?.code).toBe('too_short');
    expect(nameProblem('Bartholomew Longbottom')?.code).toBe('too_long');
    expect(nameProblem('R2D2')?.code).toBe('bad_characters');
    expect(nameProblem('Two  Spaces Here')?.code).toBe('bad_characters');
  });

  it('treats case, accents and punctuation as the same name', () => {
    expect(nameKey('Cédric')).toBe(nameKey('cedric'));
    expect(nameKey("Snik'Grub")).toBe(nameKey('snik grub'));
  });

  it('offers valid variations', () => {
    expect(nameVariations('Cedric')[0]).toBe('Cedric Jr');
    expect(nameVariations('Thorgrim Ironbel').every((n) => !nameProblem(n))).toBe(true);
  });
});

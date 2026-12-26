import { describe, expect, it } from 'vitest';
import { normalizedWords } from './normalize.js';

describe('normalizedWords', () => {
  it('lowercases, strips accents and splits on anything but letters and digits', () => {
    expect(normalizedWords("L'Assemblée — chiffres-clés 2027 !")).toEqual([
      'l',
      'assemblee',
      'chiffres',
      'cles',
      '2027',
    ]);
  });

  it('spells out the œ and æ ligatures', () => {
    expect(normalizedWords('Cœur')).toEqual(['coeur']);
    expect(normalizedWords('ŒUVRE et Æsop')).toEqual(['oeuvre', 'et', 'aesop']);
  });

  it('returns no word for an empty or punctuation-only text', () => {
    expect(normalizedWords('')).toEqual([]);
    expect(normalizedWords(' — ! ')).toEqual([]);
  });
});

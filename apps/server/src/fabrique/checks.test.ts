import { describe, expect, it } from 'vitest';
import {
  checkDraft,
  copiedRun,
  countWords,
  DRAFT_PROBLEM_MESSAGES,
  readingMinutes,
  type DraftProblem,
} from './checks.js';

/** A text of `n` distinct words (w0 w1 …), so that it never shares a run with another one. */
const words = (n: number, prefix = 'mot') =>
  Array.from({ length: n }, (_, i) => `${prefix}${String(i)}`).join(' ');

describe('countWords', () => {
  it('counts runs of letters and digits', () => {
    expect(countWords('Le conseil a voté 12 mesures.')).toBe(6);
  });

  it('keeps inner apostrophes and hyphens inside a word', () => {
    expect(countWords("L'Assemblée a-t-elle voté aujourd'hui ?")).toBe(4);
    expect(countWords('L’Assemblée')).toBe(1);
  });

  it('ignores punctuation, extra spaces and line breaks', () => {
    expect(countWords('  Un — deux ;\n\ntrois… ')).toBe(3);
  });

  it('counts accented words and numbers with separators', () => {
    expect(countWords('Éléphants échoués : 1 200 bêtes')).toBe(5);
  });

  it('is 0 for an empty or punctuation-only text', () => {
    expect(countWords('')).toBe(0);
    expect(countWords(' - ! ')).toBe(0);
  });
});

describe('readingMinutes', () => {
  it('is at least 1 minute, even for an empty body', () => {
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes(words(1))).toBe(1);
  });

  it('rounds up by 200 words per minute', () => {
    expect(readingMinutes(words(200))).toBe(1);
    expect(readingMinutes(words(201))).toBe(2);
    expect(readingMinutes(words(400))).toBe(2);
    expect(readingMinutes(words(401))).toBe(3);
  });
});

describe('copiedRun', () => {
  const source =
    "Le préfet a annoncé hier soir que la circulation serait rétablie dès demain matin sur l'ensemble de la ligne.";

  it('finds a run of 8 words copied from a source', () => {
    expect(
      copiedRun('Selon nous, la circulation serait rétablie dès demain matin sur la ligne.', [
        source,
      ]),
    ).toBe('la circulation serait retablie des demain matin sur');
  });

  it('ignores case, accents and punctuation differences', () => {
    expect(
      copiedRun('LA CIRCULATION, serait rétablie... des demain matin sur ', ['x', source]),
    ).toBe('la circulation serait retablie des demain matin sur');
  });

  it('does not stop at stop words: they count as words', () => {
    expect(copiedRun('a annoncé hier soir que la circulation serait', [source])).toBe(
      'a annonce hier soir que la circulation serait',
    );
  });

  it('detects a copy through ligatures: œuvre against oeuvre', () => {
    expect(
      copiedRun('une œuvre majeure du cinéma français contemporain présentée hier', [
        'Cette oeuvre majeure du cinema francais contemporain presentee hier soir',
      ]),
    ).toBe('oeuvre majeure du cinema francais contemporain presentee hier');
  });

  it('returns null for 7 copied words only', () => {
    expect(
      copiedRun('la circulation serait rétablie dès demain matin, puis autre chose', [source]),
    ).toBeNull();
  });

  it('honours a custom length', () => {
    expect(copiedRun('circulation serait rétablie', [source], 3)).toBe(
      'circulation serait retablie',
    );
    expect(copiedRun('circulation serait rétablie', [source], 4)).toBeNull();
  });

  it('does not match across partial words', () => {
    expect(copiedRun('la circulationn serait rétablie dès demain matin sur', [source])).toBeNull();
  });

  it('returns the first run in the body, whatever the source', () => {
    const other = 'alpha beta gamma delta epsilon zeta eta theta iota';
    expect(copiedRun(`${other} puis ${source}`, [source, other])).toBe(
      'alpha beta gamma delta epsilon zeta eta theta',
    );
  });

  it('returns null with no source, no body, or a body shorter than the length', () => {
    expect(copiedRun('la circulation serait rétablie dès demain matin sur', [])).toBeNull();
    expect(copiedRun('', [source])).toBeNull();
    expect(copiedRun('trop court', [source])).toBeNull();
  });
});

describe('checkDraft', () => {
  const ok = { title: 'Un titre correct', subtitle: 'Un sous-titre correct', body: words(150) };

  it('accepts a draft within all limits', () => {
    expect(checkDraft(ok, [words(150, 'autre')])).toBeNull();
  });

  it('refuses a body under 120 words, accepts exactly 120', () => {
    expect(checkDraft({ ...ok, body: words(119) }, [])).toBe('too_short');
    expect(checkDraft({ ...ok, body: words(120) }, [])).toBeNull();
  });

  it('refuses a body over 200 words, accepts exactly 200', () => {
    expect(checkDraft({ ...ok, body: words(201) }, [])).toBe('too_long');
    expect(checkDraft({ ...ok, body: words(200) }, [])).toBeNull();
  });

  it('refuses a title over 90 characters, accepts exactly 90', () => {
    expect(checkDraft({ ...ok, title: 'a'.repeat(91) }, [])).toBe('title_too_long');
    expect(checkDraft({ ...ok, title: 'a'.repeat(90) }, [])).toBeNull();
  });

  it('counts title and subtitle in characters, not UTF-16 units', () => {
    expect(checkDraft({ ...ok, title: '🌊'.repeat(50) }, [])).toBeNull();
    expect(checkDraft({ ...ok, subtitle: '🌊'.repeat(100) }, [])).toBeNull();
    expect(checkDraft({ ...ok, title: '🌊'.repeat(91) }, [])).toBe('title_too_long');
  });

  it('refuses a subtitle over 160 characters, accepts exactly 160', () => {
    expect(checkDraft({ ...ok, subtitle: 'a'.repeat(161) }, [])).toBe('subtitle_too_long');
    expect(checkDraft({ ...ok, subtitle: 'a'.repeat(160) }, [])).toBeNull();
  });

  it('refuses a body that copies 8 words in a row from a source', () => {
    const source = `${words(30, 'zz')} ${words(8, 'mot')} ${words(30, 'yy')}`;
    expect(checkDraft(ok, [source])).toBe('copied');
  });

  it('accepts a body that shares only 7 words in a row with a source', () => {
    expect(checkDraft(ok, [`${words(7, 'mot')} fin`])).toBeNull();
  });

  it('reports the length problem first', () => {
    const bad = { title: 'a'.repeat(91), subtitle: 'a'.repeat(161), body: words(10) };
    expect(checkDraft(bad, [words(10)])).toBe('too_short');
    expect(checkDraft({ ...bad, body: words(150) }, [words(150)])).toBe('title_too_long');
    expect(checkDraft({ ...bad, title: 'ok', body: words(150) }, [words(150)])).toBe(
      'subtitle_too_long',
    );
  });
});

describe('DRAFT_PROBLEM_MESSAGES', () => {
  const problems: DraftProblem[] = [
    'too_short',
    'too_long',
    'title_too_long',
    'subtitle_too_long',
    'copied',
  ];

  it('has a French sentence for each problem, addressed to the model', () => {
    expect(Object.keys(DRAFT_PROBLEM_MESSAGES).sort()).toEqual([...problems].sort());
    for (const problem of problems) expect(DRAFT_PROBLEM_MESSAGES[problem]).toMatch(/\.$/);
    expect(DRAFT_PROBLEM_MESSAGES.too_short).toBe('Le corps fait moins de 120 mots.');
  });
});

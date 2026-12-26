import { describe, expect, it } from 'vitest';
import { groupSubjects, STOP_WORDS, titleWords, type Candidate } from './subjects.js';

function candidate(overrides: Partial<Candidate> & { url: string }): Candidate {
  return {
    title: 'Titre quelconque',
    mediaId: 1,
    publishedAt: Date.UTC(2026, 11, 23, 8),
    ...overrides,
  };
}

const urls = (subjects: { candidates: Candidate[] }[]) =>
  subjects.map((s) => s.candidates.map((c) => c.url));

describe('titleWords', () => {
  it('lowercases and strips accents', () => {
    expect(titleWords('Éléphants ÉCHOUÉS')).toEqual(new Set(['elephants', 'echoues']));
  });

  it('turns punctuation, apostrophes and hyphens into separators', () => {
    expect(titleWords("L'Assemblée adopte le budget : chiffres-clés")).toEqual(
      new Set(['assemblee', 'adopte', 'budget', 'chiffres', 'cles']),
    );
  });

  it('drops words shorter than 4 letters, keeps numbers of 4+ digits', () => {
    expect(titleWords('Un PIB de 2027 en 12 mois')).toEqual(new Set(['2027', 'mois']));
  });

  it('lets œ and æ ligatures match their spelled-out form', () => {
    expect(titleWords('Cœur')).toEqual(titleWords('coeur'));
    expect(titleWords('Cœur')).toEqual(new Set(['coeur']));
  });

  it('drops French stop words', () => {
    expect(STOP_WORDS).toContain('dans');
    expect(STOP_WORDS).not.toContain('ont');
    expect(titleWords('Dans cette ville, nous avons voté pour des travaux')).toEqual(
      new Set(['ville', 'vote', 'travaux']),
    );
  });

  it('has only stop words that are already lowercase and unaccented', () => {
    for (const word of STOP_WORDS) {
      expect(word).toBe(word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
    }
  });

  it('returns an empty set for an empty title', () => {
    expect(titleWords('')).toEqual(new Set());
    expect(titleWords('— ! ?')).toEqual(new Set());
  });
});

describe('groupSubjects', () => {
  it('groups two headlines about the same fact from two media', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title: 'Le Parlement adopte le budget 2027 après un vote serré',
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title: 'Budget 2027 : le Parlement adopte le texte après un vote serré',
        }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://a.fr/1', 'https://b.fr/1']]);
  });

  it('separates two different facts', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title: 'Tempête sur la Bretagne : alerte orange',
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title: 'Le Parlement adopte le budget 2027',
        }),
      ],
      10,
    );
    expect(subjects).toHaveLength(2);
  });

  it('needs at least 2 shared words, even with a high Jaccard index', () => {
    // {tempete, bretagne} vs {tempete}: Jaccard 0.5 but only 1 common word.
    const subjects = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Tempête Bretagne' }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Tempête' }),
      ],
      10,
    );
    expect(subjects).toHaveLength(2);
  });

  it('needs a Jaccard index of at least 0.4', () => {
    // 2 common words out of 6 distinct: 0.33 → separate.
    const apart = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Grève cheminots lundi Paris' }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Grève cheminots demain Lyon' }),
      ],
      10,
    );
    expect(apart).toHaveLength(2);
    // 2 common words out of 5 distinct: exactly 0.4 → together.
    const together = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Grève cheminots lundi Paris' }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Grève cheminots lundi' }),
      ],
      10,
    );
    expect(together).toHaveLength(1);
    const boundary = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Grève cheminots lundi Paris' }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Grève cheminots Lyon' }),
      ],
      10,
    );
    // {greve, cheminots, lundi, paris} vs {greve, cheminots, lyon}: 2/5 = 0.4.
    expect(boundary).toHaveLength(1);
  });

  it('ignores accents and apostrophes when comparing', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title: "L'Assemblée vote la réforme des retraites",
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title: 'Assemblee : vote de la reforme des retraites',
        }),
      ],
      10,
    );
    expect(subjects).toHaveLength(1);
  });

  it('never groups two entries of the same media', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title: 'Le Parlement adopte le budget 2027',
        }),
        candidate({
          url: 'https://a.fr/2',
          mediaId: 1,
          title: 'Budget 2027 : le Parlement adopte le texte',
        }),
      ],
      10,
    );
    expect(subjects).toHaveLength(2);
  });

  it('caps a subject at 3 members and opens a new one for the 4th', () => {
    const title = 'Le Parlement adopte le budget 2027';
    const subjects = groupSubjects(
      [1, 2, 3, 4].map((n) =>
        candidate({
          url: `https://m${String(n)}.fr/x`,
          mediaId: n,
          title,
          publishedAt: Date.UTC(2026, 11, 23, n),
        }),
      ),
      10,
    );
    expect(subjects.map((s) => s.candidates.length)).toEqual([3, 1]);
  });

  it('joins the first created subject that fits, even if a later one fits too', () => {
    // Same-media entries open two subjects on the same fact; the third one picks the first.
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/3',
          mediaId: 1,
          title: 'Budget 2027 Parlement adopte',
          publishedAt: Date.UTC(2026, 11, 23, 9),
        }),
        candidate({
          url: 'https://a.fr/2',
          mediaId: 1,
          title: 'Budget 2027 Parlement adopte',
          publishedAt: Date.UTC(2026, 11, 23, 8),
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title: 'Budget 2027 Parlement adopte',
          publishedAt: Date.UTC(2026, 11, 23, 7),
        }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://a.fr/3', 'https://b.fr/1'], ['https://a.fr/2']]);
  });

  it('keeps members in candidate order: most recent first, then URL', () => {
    const title = 'Le Parlement adopte le budget 2027';
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://c.fr/1',
          mediaId: 3,
          title,
          publishedAt: Date.UTC(2026, 11, 23, 6),
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title,
          publishedAt: Date.UTC(2026, 11, 23, 8),
        }),
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title,
          publishedAt: Date.UTC(2026, 11, 23, 8),
        }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://a.fr/1', 'https://b.fr/1', 'https://c.fr/1']]);
  });

  it('sorts subjects by member count, then freshness, then URL', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://s1.fr/1',
          mediaId: 1,
          title: 'Tempête Bretagne alerte',
          publishedAt: Date.UTC(2026, 11, 23, 10),
        }),
        candidate({
          url: 'https://s2.fr/1',
          mediaId: 2,
          title: 'Marché immobilier baisse prix',
          publishedAt: Date.UTC(2026, 11, 23, 9),
        }),
        candidate({
          url: 'https://s3.fr/1',
          mediaId: 3,
          title: 'Football finale coupe victoire',
          publishedAt: Date.UTC(2026, 11, 23, 9),
        }),
        candidate({
          url: 'https://s4.fr/1',
          mediaId: 4,
          title: 'Football finale coupe victoire',
          publishedAt: Date.UTC(2026, 11, 23, 1),
        }),
        candidate({
          url: 'https://s5.fr/1',
          mediaId: 5,
          title: 'Élections municipales candidats listes',
          publishedAt: Date.UTC(2026, 11, 23, 9),
        }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([
      ['https://s3.fr/1', 'https://s4.fr/1'], // 2 members
      ['https://s1.fr/1'], // freshest single
      ['https://s2.fr/1'], // same date as s5, URL first
      ['https://s5.fr/1'],
    ]);
  });

  it('is deterministic whatever the input order', () => {
    const input = [
      candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Le Parlement adopte le budget 2027' }),
      candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Budget 2027 : le Parlement adopte' }),
      candidate({ url: 'https://c.fr/1', mediaId: 3, title: 'Tempête sur la Bretagne' }),
    ];
    expect(groupSubjects([...input].reverse(), 10)).toEqual(groupSubjects(input, 10));
  });

  it('keeps only the first `max` subjects', () => {
    const input = [
      candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Tempête Bretagne alerte' }),
      candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Marché immobilier baisse prix' }),
    ];
    expect(groupSubjects(input, 1)).toHaveLength(1);
    expect(groupSubjects(input, 5)).toHaveLength(2);
  });

  it('returns nothing when max is 0 or the list is empty', () => {
    expect(groupSubjects([candidate({ url: 'https://a.fr/1' })], 0)).toEqual([]);
    expect(groupSubjects([], 3)).toEqual([]);
  });

  it('does not group entries whose titles have no significant word', () => {
    const subjects = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title: 'Oui' }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title: 'Oui' }),
      ],
      10,
    );
    expect(subjects).toHaveLength(2);
  });

  it('compares dates as numbers, not as text', () => {
    const title = 'Le Parlement adopte le budget 2027';
    const subjects = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title, publishedAt: 99 }),
        candidate({ url: 'https://b.fr/1', mediaId: 2, title, publishedAt: 100 }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://b.fr/1', 'https://a.fr/1']]);
  });

  it('ignores a candidate whose URL is already taken by a previous one', () => {
    const title = 'Le Parlement adopte le budget 2027';
    const subjects = groupSubjects(
      [
        candidate({ url: 'https://a.fr/1', mediaId: 1, title, publishedAt: 2 }),
        candidate({ url: 'https://a.fr/1', mediaId: 2, title, publishedAt: 1 }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://a.fr/1']]);
  });

  it('breaks a tie between same-size, same-date subjects by ascending URL, whatever the input order', () => {
    const when = Date.UTC(2026, 11, 23, 9);
    const input = [
      candidate({
        url: 'https://z.fr/1',
        mediaId: 1,
        title: 'Tempête Bretagne alerte',
        publishedAt: when,
      }),
      candidate({
        url: 'https://a.fr/1',
        mediaId: 2,
        title: 'Marché immobilier baisse',
        publishedAt: when,
      }),
    ];
    expect(urls(groupSubjects([...input], 10))).toEqual([['https://a.fr/1'], ['https://z.fr/1']]);
    expect(urls(groupSubjects([...input].reverse(), 10))).toEqual([
      ['https://a.fr/1'],
      ['https://z.fr/1'],
    ]);
  });

  it('joins a subject by resembling its 2nd member only', () => {
    const subjects = groupSubjects(
      [
        candidate({
          url: 'https://a.fr/1',
          mediaId: 1,
          title: 'Grève cheminots lundi',
          publishedAt: 3,
        }),
        candidate({
          url: 'https://b.fr/1',
          mediaId: 2,
          title: 'Grève cheminots mardi Lyon',
          publishedAt: 2,
        }),
        // Resembles b (cheminots, mardi, lyon) but not a (only "cheminots").
        candidate({
          url: 'https://c.fr/1',
          mediaId: 3,
          title: 'Cheminots mardi Lyon',
          publishedAt: 1,
        }),
      ],
      10,
    );
    expect(urls(subjects)).toEqual([['https://a.fr/1', 'https://b.fr/1', 'https://c.fr/1']]);
  });

  it('does not mutate its input', () => {
    const input = [
      candidate({ url: 'https://b.fr/1', mediaId: 2, publishedAt: Date.UTC(2026, 11, 22, 8) }),
      candidate({ url: 'https://a.fr/1', mediaId: 1, publishedAt: Date.UTC(2026, 11, 23, 8) }),
    ];
    const copy = structuredClone(input);
    groupSubjects(input, 5);
    expect(input).toEqual(copy);
  });
});

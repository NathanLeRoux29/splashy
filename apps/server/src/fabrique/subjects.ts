/** One feed entry that could become a post. */
export interface Candidate {
  url: string;
  title: string;
  mediaId: number;
  /** ISO 8601 date, compared as text. */
  publishedAt: string;
}

/** Entries talking about the same fact, most recent first. */
export interface Subject {
  candidates: Candidate[];
}

/** Short list of French stop words, lowercase and unaccented (words under 4 letters are dropped anyway). */
export const STOP_WORDS: readonly string[] = [
  'ainsi',
  'alors',
  'apres',
  'aussi',
  'avant',
  'avec',
  'avez',
  'avons',
  'bien',
  'cela',
  'cette',
  'chez',
  'comme',
  'contre',
  'dans',
  'depuis',
  'dont',
  'donc',
  'elle',
  'elles',
  'encore',
  'entre',
  'etre',
  'fait',
  'leur',
  'leurs',
  'mais',
  'meme',
  'notre',
  'nous',
  'ont',
  'plus',
  'pour',
  'quand',
  'sans',
  'selon',
  'sera',
  'seront',
  'sont',
  'sous',
  'tous',
  'tout',
  'toute',
  'toutes',
  'tres',
  'vers',
  'vous',
];

const MIN_WORD_LENGTH = 4;
const MIN_JACCARD = 0.4;
const MIN_COMMON_WORDS = 2;
const MAX_MEMBERS = 3;

const stopWords = new Set(STOP_WORDS);

/** Lowercase, accents removed, every non letter/digit turned into a space, then split. */
export function titleWords(title: string): Set<string> {
  const words = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ');
  return new Set(words.filter((w) => w.length >= MIN_WORD_LENGTH && !stopWords.has(w)));
}

function areSimilar(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  let common = 0;
  for (const word of a) if (b.has(word)) common += 1;
  if (common < MIN_COMMON_WORDS) return false;
  return common / (a.size + b.size - common) >= MIN_JACCARD;
}

/** Most recent first, then URL ascending: a total order on distinct URLs. */
function compareCandidates(a: Candidate, b: Candidate): number {
  if (a.publishedAt !== b.publishedAt) return a.publishedAt < b.publishedAt ? 1 : -1;
  if (a.url === b.url) return 0;
  return a.url < b.url ? -1 : 1;
}

/**
 * Groups candidates by subject (same fact reported by several media) and keeps the `max` best
 * subjects: most media first, then freshest, then URL. Deterministic whatever the input order.
 */
export function groupSubjects(candidates: readonly Candidate[], max: number): Subject[] {
  const sorted = [...candidates].sort(compareCandidates);
  const groups: { subject: Subject; lead: Candidate; words: Set<string>[] }[] = [];
  for (const candidate of sorted) {
    const words = titleWords(candidate.title);
    const group = groups.find(
      ({ subject, words: memberWords }) =>
        subject.candidates.length < MAX_MEMBERS &&
        subject.candidates.every((c) => c.mediaId !== candidate.mediaId) &&
        memberWords.some((w) => areSimilar(w, words)),
    );
    if (group) {
      group.subject.candidates.push(candidate);
      group.words.push(words);
    } else {
      groups.push({ subject: { candidates: [candidate] }, lead: candidate, words: [words] });
    }
  }
  // Members are already sorted, so the first one is the most recent of the subject.
  return groups
    .sort(
      (a, b) =>
        b.subject.candidates.length - a.subject.candidates.length ||
        compareCandidates(a.lead, b.lead),
    )
    .map(({ subject }) => subject)
    .slice(0, Math.max(0, max));
}

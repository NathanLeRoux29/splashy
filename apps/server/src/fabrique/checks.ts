import { normalizedWords } from './normalize.js';

const WORDS_PER_MINUTE = 200;
const MIN_BODY_WORDS = 120;
const MAX_BODY_WORDS = 200;
const MAX_TITLE_LENGTH = 90;
const MAX_SUBTITLE_LENGTH = 160;
const COPIED_RUN_LENGTH = 8;

/** Why a draft is refused by the fixed checks. */
export type DraftProblem =
  'too_short' | 'too_long' | 'title_too_long' | 'subtitle_too_long' | 'copied';

/** Sent as is to the model, which writes the post again. */
export const DRAFT_PROBLEM_MESSAGES: Record<DraftProblem, string> = {
  too_short: `Le corps fait moins de ${String(MIN_BODY_WORDS)} mots.`,
  too_long: `Le corps fait plus de ${String(MAX_BODY_WORDS)} mots.`,
  title_too_long: `Le titre fait plus de ${String(MAX_TITLE_LENGTH)} caractères.`,
  subtitle_too_long: `Le sous-titre fait plus de ${String(MAX_SUBTITLE_LENGTH)} caractères.`,
  copied: `Le corps recopie ${String(COPIED_RUN_LENGTH)} mots de suite ou plus d'une source : reformule avec tes propres mots.`,
};

/** Runs of letters or digits; inner apostrophes and hyphens stay inside the word. */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Reading time in minutes: 200 words per minute, rounded up, at least 1. */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.ceil(countWords(body) / WORDS_PER_MINUTE));
}

/**
 * The first run of `length` consecutive words of `body` found in one of the sources (compared
 * on normalized words, stop words included), or null. The run is returned normalized (lowercase,
 * unaccented, single spaces), not as written in the body.
 */
export function copiedRun(
  body: string,
  sources: readonly string[],
  length = COPIED_RUN_LENGTH,
): string | null {
  const bodyWords = normalizedWords(body);
  // Padded with spaces so that a run only matches whole words.
  const haystacks = sources.map((source) => ` ${normalizedWords(source).join(' ')} `);
  for (let start = 0; start + length <= bodyWords.length; start += 1) {
    const run = bodyWords.slice(start, start + length).join(' ');
    if (haystacks.some((haystack) => haystack.includes(` ${run} `))) return run;
  }
  return null;
}

/** Length in characters (code points), like SQLite's `length()`, not in UTF-16 units. */
function characters(text: string): number {
  return Array.from(text).length;
}

/** The fixed checks on a draft, in this order; the first problem found, or null. */
export function checkDraft(
  draft: { title: string; subtitle: string; body: string },
  sources: readonly string[],
): DraftProblem | null {
  const words = countWords(draft.body);
  if (words < MIN_BODY_WORDS) return 'too_short';
  if (words > MAX_BODY_WORDS) return 'too_long';
  if (characters(draft.title) > MAX_TITLE_LENGTH) return 'title_too_long';
  if (characters(draft.subtitle) > MAX_SUBTITLE_LENGTH) return 'subtitle_too_long';
  if (copiedRun(draft.body, sources) !== null) return 'copied';
  return null;
}

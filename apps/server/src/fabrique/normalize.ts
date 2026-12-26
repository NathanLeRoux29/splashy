/**
 * Splits a text into comparable words: lowercase, accents removed, `œ`/`æ` spelled out, and
 * anything but letters and digits taken as a separator. Shared by the subject grouping and the
 * copy check so that they never disagree on what a word is.
 */
export function normalizedWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}

const TRACKING_PARAM = /^(utm_.*|xtor|at_.*|fbclid|gclid)$/i;

/**
 * Canonical form of an article URL, used to tell whether an entry was already seen: http(s)
 * only, no fragment, no tracking parameters, lowercase host. Returns null for anything else.
 */
export function normalizeArticleUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  parsed.hash = '';
  // Raw segments are filtered, never re-serialized: what is kept stays byte for byte.
  const kept = parsed.search
    .slice(1)
    .split('&')
    .filter((segment) => segment !== '' && !isTracking(segment));
  parsed.search = kept.join('&');
  return parsed.href;
}

function isTracking(segment: string): boolean {
  const name = segment.split('=')[0] ?? '';
  try {
    return TRACKING_PARAM.test(decodeURIComponent(name));
  } catch {
    return false;
  }
}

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
  for (const name of [...parsed.searchParams.keys()]) {
    if (TRACKING_PARAM.test(name)) parsed.searchParams.delete(name);
  }
  return parsed.href;
}

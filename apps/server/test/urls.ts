// Repris de Murphy (36e6ca0:apps/server/test/urls.ts), adapté à Splashy.
/** A URL with credentials, built at run time so that none appears in the source (secretlint). */
export function withCredentials(url: string, username: string, password: string): string {
  const parsed = new URL(url);
  parsed.username = username;
  parsed.password = password;
  return parsed.href;
}

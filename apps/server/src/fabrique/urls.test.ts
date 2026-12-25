import { describe, expect, it } from 'vitest';
import { normalizeArticleUrl } from './urls.js';

describe('normalizeArticleUrl', () => {
  it('keeps a clean http(s) URL as is', () => {
    expect(normalizeArticleUrl('https://exemple.fr/actu/budget-2027')).toBe(
      'https://exemple.fr/actu/budget-2027',
    );
    expect(normalizeArticleUrl('http://exemple.fr/actu')).toBe('http://exemple.fr/actu');
  });

  it('lowercases the host but not the path', () => {
    expect(normalizeArticleUrl('https://WWW.Exemple.FR/Actu/Budget')).toBe(
      'https://www.exemple.fr/Actu/Budget',
    );
  });

  it('drops the fragment', () => {
    expect(normalizeArticleUrl('https://exemple.fr/actu#commentaires')).toBe(
      'https://exemple.fr/actu',
    );
  });

  it('removes tracking parameters and keeps the others, in order', () => {
    expect(
      normalizeArticleUrl(
        'https://exemple.fr/actu?id=42&utm_source=rss&utm_medium=feed&xtor=RSS-3&at_medium=1&at_campaign=x&fbclid=abc&gclid=def&page=2',
      ),
    ).toBe('https://exemple.fr/actu?id=42&page=2');
  });

  it('leaves no trailing "?" when every parameter is tracking', () => {
    expect(normalizeArticleUrl('https://exemple.fr/actu?utm_source=rss&fbclid=abc#haut')).toBe(
      'https://exemple.fr/actu',
    );
  });

  it('only matches whole tracking names, not look-alikes', () => {
    expect(normalizeArticleUrl('https://exemple.fr/a?utmx=1&format=2&at=3&xtor2=4')).toBe(
      'https://exemple.fr/a?utmx=1&format=2&at=3&xtor2=4',
    );
  });

  it('rejects other schemes and invalid input', () => {
    expect(normalizeArticleUrl('ftp://exemple.fr/actu')).toBeNull();
    expect(normalizeArticleUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeArticleUrl('mailto:redaction@exemple.fr')).toBeNull();
    expect(normalizeArticleUrl('/actu/relative')).toBeNull();
    expect(normalizeArticleUrl('')).toBeNull();
  });

  it('is idempotent', () => {
    const once = normalizeArticleUrl('https://Exemple.fr/actu?utm_source=x&a=1#y');
    expect(once).not.toBeNull();
    expect(normalizeArticleUrl(once ?? '')).toBe(once);
  });
});

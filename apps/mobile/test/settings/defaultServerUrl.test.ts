// Repris de Murphy (ae6a511:apps/mobile/test/settings/defaultServerUrl.test.ts), adapté à Splashy.
import { defaultServerUrl } from '../../src/settings/defaultServerUrl';

// Jest donne à chaque fichier sa copie de process.env : effacer avant chaque test suffit, même si
// la variable vient du shell.
beforeEach(() => {
  delete process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL;
});

describe('defaultServerUrl', () => {
  it('propose l’adresse donnée, normalisée comme le champ de l’écran de connexion', () => {
    expect(defaultServerUrl(' http://192.0.2.10:3001/ ')).toBe('http://192.0.2.10:3001');
  });

  it.each(['', '   '])('ne propose rien sans adresse (%j)', (raw) => {
    expect(defaultServerUrl(raw)).toBe('');
  });

  it.each([
    '192.0.2.10:3001',
    'ftp://192.0.2.10',
    'http://moi@192.0.2.10:3001',
    'http://192.0.2.10:3001/?x=1',
  ])('ne propose rien pour une adresse que l’écran de connexion refuserait (%j)', (raw) => {
    expect(defaultServerUrl(raw)).toBe('');
  });

  it('lit par défaut EXPO_PUBLIC_DEFAULT_SERVER_URL', () => {
    process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL = 'http://198.51.100.1:3001';

    expect(defaultServerUrl()).toBe('http://198.51.100.1:3001');
  });

  it('ne propose rien quand EXPO_PUBLIC_DEFAULT_SERVER_URL est absente', () => {
    expect(defaultServerUrl()).toBe('');
  });
});

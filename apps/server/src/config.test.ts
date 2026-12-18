// Repris de Murphy (ae6a511:apps/server/src/config.test.ts), adapté à Splashy.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG_VARIABLES, ConfigError, loadConfig } from './config.js';

const validEnv = {
  ACCESS_TOKEN: 'a'.repeat(16),
};

const required = ['ACCESS_TOKEN'] as const;
const optional = ['PORT', 'HOST', 'DB_PATH', 'LOG_LEVEL'] as const;

function errorOf(env: NodeJS.ProcessEnv): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return error as ConfigError;
  }
  throw new Error('loadConfig should have thrown');
}

function messageOf(env: NodeJS.ProcessEnv): string {
  return errorOf(env).message;
}

function parseEnvFile(path: URL): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.trim() === '' || line.startsWith('#')) continue;
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (match?.[1] === undefined || match[2] === undefined) {
      throw new Error(`Unexpected line in .env.example: ${line}`);
    }
    if (match[1] in entries) throw new Error(`Duplicate key in .env.example: ${match[1]}`);
    entries[match[1]] = match[2];
  }
  return entries;
}

const envExampleUrl = new URL('../.env.example', import.meta.url);

describe('loadConfig', () => {
  it('loads a complete configuration and applies the defaults', () => {
    expect(loadConfig(validEnv)).toEqual({
      accessToken: 'a'.repeat(16),
      port: 3001,
      host: '0.0.0.0',
      dbPath: './data/splashy.sqlite',
      logLevel: 'info',
    });
  });

  it('listens on 3001 by default, beside Murphy on 3000', () => {
    expect(loadConfig({ ACCESS_TOKEN: 'a-very-long-access-token' }).port).toBe(3001);
  });

  it('reads no variable of the model yet', () => {
    expect(CONFIG_VARIABLES).toEqual(['ACCESS_TOKEN', 'PORT', 'HOST', 'DB_PATH', 'LOG_LEVEL']);
  });

  it('loads explicit optional values', () => {
    const config = loadConfig({
      ...validEnv,
      PORT: '0',
      HOST: '127.0.0.1',
      DB_PATH: './tmp/test.sqlite',
      LOG_LEVEL: 'silent',
    });
    expect(config).toMatchObject({
      port: 0,
      host: '127.0.0.1',
      dbPath: './tmp/test.sqlite',
      logLevel: 'silent',
    });
  });

  it('throws an error named ConfigError', () => {
    expect(errorOf({}).name).toBe('ConfigError');
  });

  it.each(required)('names %s when it is missing', (name) => {
    const env = Object.fromEntries(Object.entries(validEnv).filter(([key]) => key !== name));
    const message = messageOf(env);
    expect(message).toContain(name);
    expect(message).toContain('manquante');
  });

  it.each(required)('names %s when it is empty, with the reason', (name) => {
    expect(messageOf({ ...validEnv, [name]: '' })).toBe(
      `Configuration invalide : ${name} (ne doit pas être vide)`,
    );
  });

  it('never includes a provided value in the error message', () => {
    const message = messageOf({
      ACCESS_TOKEN: 'jeton', // too short, and no longer long enough to carry the marker
      PORT: 'valeur-port-secret',
      HOST: 'ok',
      DB_PATH: 'ok',
      LOG_LEVEL: 'valeur-niveau-secret',
    });
    expect(message).not.toMatch(/secret/);
    for (const name of CONFIG_VARIABLES.filter((n) => n !== 'HOST' && n !== 'DB_PATH')) {
      expect(message).toContain(name);
    }
  });

  describe('secrets', () => {
    it.each([
      `${'a'.repeat(16)} b`,
      `${'a'.repeat(16)}\tb`,
      `${'a'.repeat(16)}\nb`,
      `${'a'.repeat(15)}\u00e9`,
      `${'a'.repeat(15)}\u0000`,
    ])('rejects an ACCESS_TOKEN that is not printable ASCII without space (%j)', (token) => {
      expect(messageOf({ ...validEnv, ACCESS_TOKEN: token })).toBe(
        'Configuration invalide : ACCESS_TOKEN (ne doit contenir que des caractères ASCII sans espace)',
      );
    });

    it('rejects a 5-character ACCESS_TOKEN and accepts a 6-character one', () => {
      expect(messageOf({ ...validEnv, ACCESS_TOKEN: 'a'.repeat(5) })).toBe(
        'Configuration invalide : ACCESS_TOKEN (doit faire au moins 6 caractères)',
      );
      expect(loadConfig({ ...validEnv, ACCESS_TOKEN: 'a'.repeat(6) }).accessToken).toHaveLength(6);
    });

    it('rejects a long ACCESS_TOKEN that starts with the example placeholder', () => {
      expect(messageOf({ ...validEnv, ACCESS_TOKEN: 'remplace-moi-et-plus-long' })).toBe(
        'Configuration invalide : ACCESS_TOKEN (doit être remplacé par un vrai code)',
      );
    });
  });

  describe('optional variables', () => {
    it.each(['', '   '])('treats %j as unset and applies the defaults', (blank) => {
      const env = { ...validEnv, ...Object.fromEntries(optional.map((name) => [name, blank])) };
      expect(loadConfig(env)).toEqual(loadConfig(validEnv));
    });

    it.each(['abc', '-1', '65536', '70000', '1.5', '+80'])('rejects PORT %j', (port) => {
      expect(messageOf({ ...validEnv, PORT: port })).toBe(
        'Configuration invalide : PORT (doit être un entier entre 0 et 65535)',
      );
    });

    it('accepts the boundary ports 0 and 65535', () => {
      expect(loadConfig({ ...validEnv, PORT: '0' }).port).toBe(0);
      expect(loadConfig({ ...validEnv, PORT: '65535' }).port).toBe(65535);
    });

    it('rejects an unknown LOG_LEVEL and accepts every known one', () => {
      expect(messageOf({ ...validEnv, LOG_LEVEL: 'verbose' })).toBe(
        "Configuration invalide : LOG_LEVEL (doit valoir l'une de ces valeurs : fatal, error, warn, info, debug, trace, silent)",
      );
      for (const level of ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']) {
        expect(loadConfig({ ...validEnv, LOG_LEVEL: level }).logLevel).toBe(level);
      }
    });
  });

  it('returns a frozen object', () => {
    expect(Object.isFrozen(loadConfig(validEnv))).toBe(true);
  });

  it('keeps .env.example in sync with the variables loadConfig knows', () => {
    expect(Object.keys(parseEnvFile(envExampleUrl)).sort()).toEqual([...CONFIG_VARIABLES].sort());
  });

  it('rejects .env.example as is because of ACCESS_TOKEN only', () => {
    expect(messageOf(parseEnvFile(envExampleUrl))).toBe(
      'Configuration invalide : ACCESS_TOKEN (doit être remplacé par un vrai code)',
    );
  });
});

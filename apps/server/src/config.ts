// Repris de Murphy (ae6a511:apps/server/src/config.ts), adapté à Splashy.
import {
  ACCESS_TOKEN_MIN_LENGTH,
  accessTokenProblem,
  type AccessTokenProblem,
} from '@splashy/shared';
import { z } from 'zod';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** The base when `DB_PATH` is not set. */
const DEFAULT_DB_PATH = './data/splashy.sqlite';

type LogLevel = (typeof LOG_LEVELS)[number];

export interface Config {
  readonly accessToken: string;
  readonly port: number;
  readonly host: string;
  readonly dbPath: string;
  readonly logLevel: LogLevel;
}

/**
 * Thrown when the environment is invalid. The message names every faulty
 * variable and never contains a value.
 */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

// Environment values are strings or undefined, so the only type error is a missing variable.
const requiredString = z.string({ error: 'manquante' });

const text = requiredString.min(1, 'ne doit pas être vide');

// The rule is shared with the app (`@splashy/shared`); only the wording is the server's.
const ACCESS_TOKEN_MESSAGES: Record<AccessTokenProblem, string> = {
  empty: 'ne doit pas être vide',
  invalid_characters: 'ne doit contenir que des caractères ASCII sans espace',
  placeholder: 'doit être remplacé par un vrai code',
  too_short: `doit faire au moins ${String(ACCESS_TOKEN_MIN_LENGTH)} caractères`,
};

const accessToken = requiredString.check((ctx) => {
  const problem = accessTokenProblem(ctx.value);
  if (problem !== null) {
    ctx.issues.push({ code: 'custom', message: ACCESS_TOKEN_MESSAGES[problem], input: ctx.value });
  }
});

function integer(min: number, max: number) {
  const rule = `doit être un entier entre ${String(min)} et ${String(max)}`;
  return z
    .string({ error: 'doit être un entier' })
    .regex(/^\d{1,15}$/, rule)
    .transform(Number)
    .refine((n) => n >= min && n <= max, rule);
}

const schema = z.object({
  ACCESS_TOKEN: accessToken,
  PORT: integer(0, 65535).default(3001),
  HOST: text.default('0.0.0.0'),
  DB_PATH: text.default(DEFAULT_DB_PATH),
  LOG_LEVEL: z
    .enum(LOG_LEVELS, { error: `doit valoir l'une de ces valeurs : ${LOG_LEVELS.join(', ')}` })
    .default('info'),
});

const OPTIONAL_VARIABLES = ['PORT', 'HOST', 'DB_PATH', 'LOG_LEVEL'];

/** Names of every environment variable `loadConfig` reads. */
export const CONFIG_VARIABLES: readonly string[] = Object.keys(schema.shape);

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  // A blank optional variable counts as unset (docker compose expands `${VAR}` to "").
  const input = Object.fromEntries(
    Object.entries(env).filter(
      ([name, value]) => !(OPTIONAL_VARIABLES.includes(name) && value?.trim() === ''),
    ),
  );
  const result = schema.safeParse(input);
  if (!result.success) {
    const problems = new Map<string, string>();
    for (const issue of result.error.issues) {
      const name = String(issue.path[0]);
      if (!problems.has(name)) problems.set(name, issue.message);
    }
    const details = [...problems].map(([name, message]) => `${name} (${message})`).join(', ');
    throw new ConfigError(`Configuration invalide : ${details}`);
  }
  const values = result.data;
  return Object.freeze({
    accessToken: values.ACCESS_TOKEN,
    port: values.PORT,
    host: values.HOST,
    dbPath: values.DB_PATH,
    logLevel: values.LOG_LEVEL,
  });
}

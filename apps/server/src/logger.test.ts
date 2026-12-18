// Repris de Murphy (ae6a511:apps/server/src/logger.test.ts), adapté à Splashy.
import { describe, expect, it } from 'vitest';
import { buildTestApp, TEST_TOKEN } from '../test/helpers.js';
import { buildLoggerOptions } from './logger.js';

const { serializers } = buildLoggerOptions({ logLevel: 'info' });
// Typed by Fastify for its own errors only: the serializer receives whatever is logged as `err`.
const serializeError = serializers.err as unknown as (error: unknown) => Record<string, unknown>;

function loggedPath(url: string): unknown {
  return serializers.req({ method: 'GET', url, id: 'req-1' }).path;
}

describe('buildLoggerOptions', () => {
  it('takes the level from the config', () => {
    expect(buildLoggerOptions({ logLevel: 'warn' }).level).toBe('warn');
  });

  it('logs only the method, the path without query string and the request id', async () => {
    const lines: string[] = [];
    const { app, authHeaders } = await buildTestApp({
      logLevel: 'info',
      loggerStream: { write: (line: string) => lines.push(line) },
    });
    await app.inject({ method: 'GET', url: '/unknown?secret=hunter2', headers: authHeaders });
    await app.inject({
      method: 'GET',
      url: '/unknown',
      headers: { authorization: 'Bearer wrong-code-value' },
    });

    const output = lines.join('');
    expect(output).toContain('"path":"/unknown"');
    expect(output).not.toContain('hunter2');
    expect(output).not.toContain('secret=');
    expect(output).not.toContain(TEST_TOKEN);
    expect(output).not.toContain('wrong-code-value');
    const request = lines
      .map((line) => JSON.parse(line) as { req?: Record<string, unknown> })
      .find((entry) => entry.req !== undefined)?.req;
    expect(Object.keys(request ?? {}).sort()).toEqual(['id', 'method', 'path']);
    expect(request).toMatchObject({ method: 'GET', path: '/unknown' });
  });

  describe('the logged path', () => {
    it.each([
      { url: '/health', path: '/health' },
      { url: '/health?x=secret', path: '/health' },
      { url: '/health#frag', path: '/health' },
      { url: '/health?x=1#frag', path: '/health' },
      { url: '/a#b?c', path: '/a' },
      { url: 'http://user:pass@host/health?x=secret#frag', path: '/health' },
      { url: 'HTTPS://host:8443/notes/1', path: '/notes/1' },
      { url: 'http://user:pass@host', path: '/' },
      { url: 'http://user:pass@host?x=secret', path: '/' },
      { url: '//user:pass@host/health', path: '/health' },
    ])('logs $url as $path', ({ url, path }) => {
      expect(loggedPath(url)).toBe(path);
    });

    it.each(['*', 'host:443', 'user:pass@host', 'mailto:someone'])(
      'never logs a target that is not a path: %s',
      (url) => {
        expect(loggedPath(url)).toBe('<non-path target>');
      },
    );
  });

  describe('the error serializer', () => {
    it('keeps only the type, the message and the stack of an ordinary error', () => {
      const error = Object.assign(new TypeError('boom'), {
        url: 'http://llm.test/v1',
        body: 'the request body',
        cause: new Error('the cause'),
      });
      const logged = serializeError(error);
      expect(Object.keys(logged).sort()).toEqual(['message', 'stack', 'type']);
      expect(logged).toEqual({ type: 'TypeError', message: 'boom', stack: error.stack });
    });

    it('keeps only the type of a thrown value that is not an error', () => {
      expect(serializeError('a secret string')).toEqual({ type: 'string' });
      expect(serializeError({ url: 'http://llm.test' })).toEqual({ type: 'object' });
    });
  });

  it.each([
    { name: 'req.headers.authorization', fields: { req: { headers: { authorization: 'S' } } } },
    { name: 'req.headers.cookie', fields: { req: { headers: { cookie: 'S' } } } },
    { name: 'headers.authorization', fields: { headers: { authorization: 'S' } } },
    { name: 'headers.cookie', fields: { headers: { cookie: 'S' } } },
    { name: 'config.accessToken', fields: { config: { accessToken: 'S' } } },
    { name: 'accessToken', fields: { accessToken: 'S' } },
    { name: 'apiKey', fields: { apiKey: 'S' } },
  ])('masks $name when it is logged by mistake', async ({ name, fields }) => {
    const lines: string[] = [];
    const { app } = await buildTestApp({
      logLevel: 'info',
      loggerStream: { write: (line: string) => lines.push(line) },
    });
    const secret = `the-secret-${name}`;
    // The leaf value 'S' becomes the secret, wherever the path puts it.
    app.log.info(JSON.parse(JSON.stringify(fields).replace('"S"', JSON.stringify(secret))));
    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0] ?? '{}') as Record<string, unknown>;
    const value = name.split('.').reduce<unknown>((node, key) => {
      return typeof node === 'object' && node !== null
        ? (node as Record<string, unknown>)[key]
        : undefined;
    }, entry);
    // Under `req`, the request serializer already drops every header: the mask is a second net.
    expect(value).toBe(name.startsWith('req.') ? undefined : '[masqué]');
    expect(lines[0]).not.toContain(secret);
  });
});

describe('error logging', () => {
  it('never copies the message of an error into the log message', async () => {
    const lines: string[] = [];
    const { app, authHeaders } = await buildTestApp({
      logLevel: 'info',
      loggerStream: { write: (line: string) => lines.push(line) },
    });
    await app.register((instance, _options, done) => {
      instance.get('/boom', () => {
        throw new Error('secret-interne');
      });
      done();
    });
    const response = await app.inject({ method: 'GET', url: '/boom', headers: authHeaders });
    expect(response.statusCode).toBe(500);
    const failed = lines
      .map((line) => JSON.parse(line) as { msg?: string })
      .find((entry) => entry.msg === 'request failed');
    expect(failed?.msg).toBe('request failed');
    expect(failed?.msg).not.toContain('secret-interne');
  });
});

describe('log privacy', () => {
  const WRONG_CODE = 'wrong-code-value-123';

  it('logs no secret and no query string, even at trace level', async () => {
    const lines: string[] = [];
    const { app, authHeaders } = await buildTestApp({
      logLevel: 'trace',
      loggerStream: { write: (line: string) => lines.push(line) },
    });

    expect(
      (await app.inject({ method: 'GET', url: '/health', headers: authHeaders })).statusCode,
    ).toBe(200);
    const refused = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { authorization: `Bearer ${WRONG_CODE}` },
    });
    expect(refused.statusCode).toBe(401);
    await app.inject({ method: 'GET', url: '/unknown?x=secret#frag', headers: authHeaders });
    expect(
      (await app.inject({ method: 'GET', url: '/%zz', headers: authHeaders })).statusCode,
    ).toBe(400);

    await app.close();
    const output = lines.join('');
    expect(output).toContain('"path":"/unknown"');
    for (const forbidden of [TEST_TOKEN, WRONG_CODE, 'secret', 'frag']) {
      expect(output, forbidden).not.toContain(forbidden);
    }
  });
});

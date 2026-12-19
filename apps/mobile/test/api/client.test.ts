// Repris de Murphy (ae6a511:apps/mobile/test/api/client.test.ts), adapté à Splashy.
import { createApiClient } from '../../src/api/client';
import { ApiError, type ApiFailure } from '../../src/api/errors';
import { envelope, hang, json, serve, type Handler } from '../fakeServer';
import { manualTimers } from '../timers';

const TOKEN = 'code-secret-de-test-0123456789';
const BASE = 'http://192.0.2.10:3001';

function setup(handler: Handler) {
  const fetchMock = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const requests = serve(fetchMock, BASE, handler);
  const timers = manualTimers();
  const client = createApiClient({
    getSettings: () => ({ serverUrl: BASE, accessToken: TOKEN }),
    fetch: fetchMock,
    timers,
  });
  return { client, requests, timers };
}

/** Waits for the promise to fail, checks the failure, and checks that the access code leaked nowhere. */
async function expectFailure(promise: Promise<unknown>, failure: ApiFailure): Promise<void> {
  const error: unknown = await promise.then(
    () => {
      throw new Error('la promesse aurait dû échouer');
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  const apiError = error as ApiError;
  expect(apiError.failure).toEqual(failure);
  for (const text of [
    JSON.stringify(apiError),
    String(apiError),
    apiError.message,
    apiError.stack,
  ]) {
    expect(text ?? '').not.toContain(TOKEN);
  }
}

describe('client de l’API : health', () => {
  it('appelle GET <adresse>/health avec le code d’accès, sans suivre de redirection', async () => {
    const { client, requests } = setup(() => json({ status: 'ok' }));

    await expect(client.health()).resolves.toEqual({ status: 'ok' });

    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request?.method).toBe('GET');
    expect(request?.path).toBe('/health');
    expect(request?.headers.get('authorization')).toBe(`Bearer ${TOKEN}`);
    expect(request?.redirect).toBe('error');
  });

  it('garde le chemin de l’adresse du serveur', async () => {
    const fetchMock = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
    const requests = serve(fetchMock, `${BASE}/splashy`, () => json({ status: 'ok' }));
    const client = createApiClient({
      getSettings: () => ({ serverUrl: `${BASE}/splashy`, accessToken: TOKEN }),
      fetch: fetchMock,
      timers: manualTimers(),
    });

    await client.health();

    expect(requests[0]?.path).toBe('/health');
  });

  it('transforme un 401 en unauthorized', async () => {
    const { client } = setup(() => envelope(401, 'unauthorized', "Code d'accès incorrect."));

    await expectFailure(client.health(), { kind: 'unauthorized' });
  });

  it('transforme un 503 avec l’enveloppe en server, avec le message du serveur', async () => {
    const { client } = setup(() =>
      envelope(503, 'unavailable', 'La base de données ne répond pas.'),
    );

    await expectFailure(client.health(), {
      kind: 'server',
      status: 503,
      code: 'unavailable',
      message: 'La base de données ne répond pas.',
    });
  });

  it('transforme un 503 sans enveloppe en offline', async () => {
    const { client } = setup(() => json({ error: 'Service Unavailable' }, 503));

    await expectFailure(client.health(), { kind: 'offline' });
  });

  it.each([
    ['un corps qui n’est pas du JSON', () => new Response('<html></html>', { status: 200 })],
    ['un JSON qui ne suit pas le contrat', () => json({ status: 'en panne' })],
    [
      'un JSON mal formé',
      () => new Response('{', { status: 200, headers: { 'content-type': 'application/json' } }),
    ],
  ])('transforme %s en invalid-response', async (_label, answer) => {
    const { client } = setup(answer);

    await expectFailure(client.health(), { kind: 'invalid-response' });
  });

  it('refuse un succès qui n’est pas un 200', async () => {
    const { client } = setup(() => json({ status: 'ok' }, 201));

    await expectFailure(client.health(), { kind: 'invalid-response' });
  });

  it('transforme une panne du réseau en offline', async () => {
    const { client } = setup(() => {
      throw new TypeError(`Network request failed (${TOKEN})`);
    });

    await expectFailure(client.health(), { kind: 'offline' });
  });

  it('annule la requête et donne offline quand elle dépasse 15 s', async () => {
    const { client, requests, timers } = setup(hang);

    const pending = client.health();
    const failed = expectFailure(pending, { kind: 'offline' });
    timers.advance(14_999);
    expect(requests[0]?.signal?.aborted).toBe(false);
    timers.advance(1);

    await failed;
    expect(requests[0]?.signal?.aborted).toBe(true);
    expect(timers.pending()).toBe(0);
  });

  it('arrête le minuteur quand la réponse arrive', async () => {
    const { client, timers } = setup(() => json({ status: 'ok' }));

    await client.health();

    expect(timers.pending()).toBe(0);
  });

  it('donne offline si les réglages sont illisibles', async () => {
    const client = createApiClient({
      getSettings: () => {
        throw new Error(`réglages illisibles ${TOKEN}`);
      },
      fetch: jest.fn(),
      timers: manualTimers(),
    });

    await expectFailure(client.health(), { kind: 'offline' });
  });

  it('masque le code d’accès si le serveur le renvoie dans son message', async () => {
    const { client } = setup(() => envelope(503, 'unavailable', `Code ${TOKEN} refusé.`));

    await expectFailure(client.health(), {
      kind: 'server',
      status: 503,
      code: 'unavailable',
      message: 'Code •••• refusé.',
    });
  });

  it('lit les réglages à chaque requête', async () => {
    let serverUrl = BASE;
    const fetchMock = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
    serve(fetchMock, 'http://', () => json({ status: 'ok' }));
    const client = createApiClient({
      getSettings: () => ({ serverUrl, accessToken: TOKEN }),
      fetch: fetchMock,
      timers: manualTimers(),
    });

    await client.health();
    serverUrl = 'http://198.51.100.1:3001';
    await client.health();

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${BASE}/health`,
      'http://198.51.100.1:3001/health',
    ]);
  });
});

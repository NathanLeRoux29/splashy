// Repris de Murphy (ae6a511:apps/mobile/test/fakeServer.ts), adapté à Splashy.

/**
 * A stand-in for the Splashy server, behind a fake `fetch`: the tests decide every answer, and no
 * test ever reaches a real server.
 */

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

/** The error answer of the server: `{ error: { code, message } }`. */
export function envelope(status: number, code: string, text: string): Response {
  return json({ error: { code, message: text } }, status);
}

export interface Request {
  method: string;
  /** The path after the server address, e.g. `/health`. */
  path: string;
  headers: Headers;
  redirect: RequestInit['redirect'];
  signal: AbortSignal | null | undefined;
}

export type Handler = (request: Request) => Response | Promise<Response>;

/** A request that never gets an answer, until it is aborted. */
export function hang({ signal }: Request): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    });
  });
}

/**
 * Wires `fetchMock` to `handler`. `base` is the server address of the settings: a request to
 * any other address fails the test. Returns the requests received, in order.
 */
export function serve(
  fetchMock: jest.MockedFunction<typeof fetch>,
  base: string,
  handler: Handler,
): Request[] {
  const requests: Request[] = [];
  fetchMock.mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(base)) throw new Error(`Adresse inattendue : ${url}`);
    const request: Request = {
      method: init?.method ?? 'GET',
      path: url.slice(base.length),
      headers: new Headers(init?.headers),
      redirect: init?.redirect,
      signal: init?.signal,
    };
    requests.push(request);
    return Promise.resolve(handler(request));
  });
  return requests;
}

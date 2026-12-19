// Repris de Murphy (ae6a511:apps/mobile/src/api/client.ts), adapté à Splashy.
import { healthResponseSchema, type HealthResponse } from '@splashy/shared';

import { ApiError, failureFromResponse, parseJsonBody } from './errors';

export interface Settings {
  serverUrl: string;
  accessToken: string;
}

export interface Timers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface ApiClient {
  health(): Promise<HealthResponse>;
}

export interface ApiClientDeps {
  getSettings: () => Settings;
  fetch: typeof fetch;
  /** 15 000 ms by default. A request that takes longer is aborted and fails as `offline`. */
  timeoutMs?: number;
  timers?: Timers;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/** The platform's timers, for the app; tests inject manual ones. */
const systemTimers: Timers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

/** A route of the server's contract, with what its answer must be. */
interface Endpoint {
  method: 'GET';
  /** Appended to the server address as is: `new URL(path, base)` would drop the base's path. */
  path: string;
  /** The only success status the contract allows for this route. */
  status: number;
}

interface Schema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

/** The data, read by `schema`; anything it cannot read fails as `invalid-response`. */
function validate<T>(schema: Schema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new ApiError({ kind: 'invalid-response' });
  return result.data;
}

/**
 * Builds every request sent to the server, so that its rules live in one place: the access code
 * in the `Authorization` header only, no redirect, the URL built by concatenation.
 */
function buildRequest(
  settings: Settings,
  endpoint: Endpoint,
  signal: AbortSignal,
): { url: string; init: RequestInit } {
  const init: RequestInit = {
    method: endpoint.method,
    headers: { authorization: `Bearer ${settings.accessToken}` },
    signal,
    // A redirect could send the access code to another server: it fails as `offline`.
    redirect: 'error',
  };
  return { url: settings.serverUrl + endpoint.path, init };
}

/**
 * Sends a request to an endpoint and gives the parsed JSON body of a success; throws an
 * `ApiError` otherwise.
 */
type Requester = (endpoint: Endpoint) => Promise<unknown>;

function createRequester(deps: ApiClientDeps): Requester {
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timers = deps.timers ?? systemTimers;

  return async function request(endpoint) {
    let settings: Settings;
    try {
      settings = deps.getSettings();
    } catch {
      // Unreadable settings: the server cannot be reached. The original error is dropped too.
      throw new ApiError({ kind: 'offline' });
    }
    const controller = new AbortController();
    const { url, init } = buildRequest(settings, endpoint, controller.signal);
    const timer = timers.setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    let response: Response;
    let text: string;
    try {
      // The timeout covers the body too: an abort during `text()` rejects it.
      response = await deps.fetch(url, init);
      text = await response.text();
    } catch {
      // Network failure, refused redirect or timeout. The original error is dropped: no detail leaks.
      throw new ApiError({ kind: 'offline' });
    } finally {
      timers.clearTimeout(timer);
    }

    if (response.status !== endpoint.status) {
      throw new ApiError(failureFromResponse(response, text, { secret: settings.accessToken }));
    }
    const data = parseJsonBody(response, text);
    if (data === undefined) throw new ApiError({ kind: 'invalid-response' });
    return data;
  };
}

export function createApiClient(deps: ApiClientDeps): ApiClient {
  const request = createRequester(deps);

  return {
    async health() {
      const data = await request({ method: 'GET', path: '/health', status: 200 });
      return validate(healthResponseSchema, data);
    },
  };
}

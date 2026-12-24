// Browser client for per-user backend data (bookings, chat, wallet...). It calls the backend directly: routing these
// through the website can't be cached and would only add a Worker request per call (01-project-setup.md).
// Public, same-for-everyone data goes through cached website routes instead (/api/astrologers/top, /api/ghost/*).

export type Pagination = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  [key: string]: unknown;
};

/** The backend's response envelope (`Result` in the backend). */
type Envelope<T> = {
  success?: boolean;
  data?: T | null;
  message?: string;
  pagination?: Pagination;
  errors?: { statusCode?: number; message?: string }[];
};

export type BackendResult<T> = {
  data: T;
  pagination?: Pagination;
  message?: string;
  /** The whole response body, for the routes that answer without the envelope (most payment routes). */
  body: unknown;
};

export class BackendError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: Envelope<unknown>['errors'] = [],
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

export type BackendClientDeps = {
  /** API root including /api/v1. */
  baseUrl: string;
  /** Token for the next request, or null when logged out (public endpoints still work). */
  getToken: () => Promise<string | null>;
  /** New token after `failedToken` got a 401; null when the user must log in again. */
  refreshToken: (failedToken: string) => Promise<string | null>;
  /** Called once when the session can't be refreshed. */
  onAuthLost: () => void;
  timeZone?: string;
  fetchImpl?: typeof fetch;
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RequestOptions = {
  /** Let the request finish after the page closes (small JSON bodies only: browsers cap keepalive at 64 KB). */
  keepalive?: boolean;
};

export function createBackendClient({
  baseUrl,
  getToken,
  refreshToken,
  onAuthLost,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  fetchImpl = (...args) => fetch(...args),
}: BackendClientDeps) {
  const root = baseUrl.replace(/\/+$/, '');

  const send = (
    method: Method,
    path: string,
    token: string | null,
    body?: unknown,
    options?: RequestOptions,
  ) => {
    const headers: Record<string, string> = {
      accept: 'application/json',
      // The backend translates its answers for a Nepali browser, status words like "Completed" included.
      'accept-language': 'en',
      'x-timezone': timeZone,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined && !(body instanceof FormData))
      headers['Content-Type'] = 'application/json';
    return fetchImpl(`${root}${path.startsWith('/') ? path : `/${path}`}`, {
      method,
      headers,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      ...(options?.keepalive && { keepalive: true }),
    });
  };

  async function request<T>(
    method: Method,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<BackendResult<T>> {
    const token = await getToken();
    let res = await send(method, path, token, body, options);

    // One retry with a refreshed token. A 401 alone never logs the user out (the app's "401 -> wipe tokens" chain
    // logged people out on unrelated 401s); only a refused refresh does.
    if (res.status === 401 && token) {
      const next = await refreshToken(token);
      if (!next) {
        onAuthLost();
      } else if (next !== token) {
        res = await send(method, path, next, body, options);
      }
    }

    const json = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (!res.ok || json?.success === false) {
      const message =
        json?.errors?.[0]?.message ?? json?.message ?? `Request failed (${res.status})`;
      throw new BackendError(message, res.status, json?.errors);
    }
    return {
      data: (json?.data ?? null) as T,
      pagination: json?.pagination,
      message: json?.message,
      body: json,
    };
  }

  return {
    request,
    get: async <T>(path: string) => (await request<T>('GET', path)).data,
    post: async <T>(path: string, body?: unknown, options?: RequestOptions) =>
      (await request<T>('POST', path, body ?? {}, options)).data,
    put: async <T>(path: string, body?: unknown) =>
      (await request<T>('PUT', path, body ?? {})).data,
    patch: async <T>(path: string, body?: unknown) =>
      (await request<T>('PATCH', path, body ?? {})).data,
    delete: async <T>(path: string, body?: unknown) =>
      (await request<T>('DELETE', path, body)).data,
    /** Routes that return their DTO as the body itself, not inside `{ success, data }`. */
    bare: {
      get: async <T>(path: string) => (await request<unknown>('GET', path)).body as T,
      post: async <T>(path: string, body?: unknown) =>
        (await request<unknown>('POST', path, body ?? {})).body as T,
    },
    /** For connections that carry the token themselves (the chat socket), with the same refresh rules as requests. */
    auth: {
      token: getToken,
      /** New token after the server refused `failedToken`; null (and the sign-out) when the session is over. */
      renew: async (failedToken: string) => {
        const next = await refreshToken(failedToken);
        if (!next) onAuthLost();
        return next;
      },
    },
  };
}

export type BackendClient = ReturnType<typeof createBackendClient>;

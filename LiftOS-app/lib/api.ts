export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}

const rawBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/v1';
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

type RefreshResponse = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: string;
};

type AuthBridge = {
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  onTokensRefreshed: (tokens: RefreshResponse) => void;
  onAuthInvalid: () => void;
};

let authBridge: AuthBridge | null = null;
let refreshPromise: Promise<RefreshResponse | null> | null = null;

export function configureApiAuthBridge(bridge: AuthBridge) {
  authBridge = bridge;
}

function normalizeHeaders(initHeaders?: HeadersInit): Record<string, string> {
  if (!initHeaders) return {};
  if (Array.isArray(initHeaders)) {
    return Object.fromEntries(initHeaders);
  }
  if (initHeaders instanceof Headers) {
    return Object.fromEntries(initHeaders.entries());
  }
  return { ...initHeaders };
}

async function tryRefreshTokens(): Promise<RefreshResponse | null> {
  if (!authBridge) return null;
  const refreshToken = authBridge.getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        authBridge?.onAuthInvalid();
        return null;
      }

      const tokens = (await response.json()) as RefreshResponse;
      authBridge?.onTokensRefreshed(tokens);
      return tokens;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { retryOnUnauthorized?: boolean } = {}
): Promise<T> {
  const headers = normalizeHeaders(init.headers);
  const hasBody = init.body != null;

  if (hasBody && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!headers.Authorization && authBridge?.getAccessToken()) {
    headers.Authorization = `Bearer ${authBridge.getAccessToken()}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const hasJson = response.headers.get('content-type')?.includes('application/json');
  const payload = hasJson ? await response.json() : null;

  const shouldRetry =
    options.retryOnUnauthorized !== false &&
    response.status === 401 &&
    !path.startsWith('/auth/');
  if (shouldRetry) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) {
      return apiRequest<T>(
        path,
        {
          ...init,
          headers: {
            ...headers,
            Authorization: `Bearer ${refreshed.accessToken}`,
          },
        },
        { retryOnUnauthorized: false }
      );
    }
  }

  if (!response.ok) {
    const message =
      (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : 'Request failed');
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

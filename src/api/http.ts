/**
 * Shared HTTP transport, Bearer auth header injection, and error/blob helpers (F0.2).
 *
 * Domain endpoint factories under `./endpoints/*` depend only on `HttpTransport`
 * so REST concerns (base URL normalization, FastAPI error parsing, RFC 5987
 * filename parsing) live in one place.
 */

/** Structured error thrown when the OpenScientist backend returns a non-2xx HTTP status. */
export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export interface ClientConfig {
  baseUrl: string;
  apiKey: string;
}

/** Binary payload and response metadata returned by report/artifact endpoints. */
export interface ArtifactFileResult {
  blob: Blob;
  contentType: string;
  filename: string | null;
}

/** Low-level authenticated HTTP transport passed into each domain endpoint factory. */
export interface HttpTransport {
  readonly baseUrl: string;
  readonly apiKey: string;
  requestJson<T>(path: string, init?: RequestInit & { skipAuth?: boolean }): Promise<T>;
  requestBlob(path: string, signal?: AbortSignal): Promise<ArtifactFileResult>;
}

/** Strips trailing slashes and falls back to the same-origin proxy path `/api/v1`. */
export function normalizeBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  return trimmed || '/api/v1';
}

/**
 * Extracts a human-readable error string from FastAPI (`detail` string or
 * Pydantic validation array), plain text responses, or HTTP status fallbacks.
 */
export function extractErrorMessage(status: number, body: unknown): string {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    if (Array.isArray(record.detail)) {
      return record.detail
        .map((item) => {
          if (item && typeof item === 'object') {
            const e = item as { loc?: unknown[]; msg?: string };
            const loc = Array.isArray(e.loc) ? e.loc.join('.') : '';
            return loc ? `${loc}: ${e.msg ?? 'invalid'}` : (e.msg ?? 'Validation error');
          }
          return String(item);
        })
        .join('; ');
    }
    if (typeof record.message === 'string') return record.message;
  }
  if (typeof body === 'string' && body.trim()) {
    return body.slice(0, 240);
  }
  const fallbacks: Record<number, string> = {
    400: 'Invalid request parameters',
    401: 'Unauthorized — check your Bearer API key (name:secret)',
    403: 'Permission denied for this operation',
    404: 'Resource not found or access denied',
    409: 'Job state conflict (e.g. job is not awaiting feedback)',
    413: 'Payload or uploaded file exceeds size limits',
    422: 'Request validation failed',
    429: 'Rate limit exceeded — please wait a moment',
  };
  return fallbacks[status] ?? `HTTP ${status}`;
}

/** Parses RFC 5987 `filename*` or standard `filename` from a `Content-Disposition` header. */
function parseFilename(disposition: string | null): string | null {
  if (!disposition) return null;
  const utfMatch = disposition.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utfMatch) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const plainMatch = disposition.match(/filename="?([^";\n]+)"?/i);
  return plainMatch ? plainMatch[1] : null;
}

/** Creates an authenticated HTTP transport bound to a `baseUrl` and optional Bearer `apiKey`. */
export function createHttpTransport(config: ClientConfig): HttpTransport {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const apiKey = config.apiKey.trim();

  function authHeaders(extra?: Record<string, string>): HeadersInit {
    const headers: Record<string, string> = { ...extra };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    return headers;
  }

  async function requestJson<T>(
    path: string,
    init: RequestInit & { skipAuth?: boolean } = {},
  ): Promise<T> {
    const { skipAuth, headers: customHeaders, ...rest } = init;
    const headers = new Headers(customHeaders);
    if (!skipAuth && apiKey) {
      headers.set('Authorization', `Bearer ${apiKey}`);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      headers,
    });

    if (res.status === 204) {
      return undefined as T;
    }

    const ct = res.headers.get('content-type') || '';
    const isJson = ct.includes('application/json');
    const body = isJson ? await res.json().catch(() => null) : await res.text().catch(() => '');

    if (!res.ok) {
      throw new ApiError(res.status, extractErrorMessage(res.status, body), body);
    }

    return body as T;
  }

  async function requestBlob(path: string, signal?: AbortSignal): Promise<ArtifactFileResult> {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: authHeaders(),
      signal,
    });

    if (!res.ok) {
      const ct = res.headers.get('content-type') || '';
      const body = ct.includes('application/json')
        ? await res.json().catch(() => null)
        : await res.text().catch(() => '');
      throw new ApiError(res.status, extractErrorMessage(res.status, body), body);
    }

    const blob = await res.blob();
    return {
      blob,
      contentType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
      filename: parseFilename(res.headers.get('content-disposition')),
    };
  }

  return {
    baseUrl,
    apiKey,
    requestJson,
    requestBlob,
  };
}

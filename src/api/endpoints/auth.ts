/**
 * Health probe & personal API key endpoints (`/health`, `/keys`) (F0.2).
 */
import type { HttpTransport } from '../http';
import type { APIKeyCreateResponse, APIKeyListResponse } from '../types/auth';
import type { HealthResponse } from '../types/common';

/** Creates health and API key management API methods bound to `http`. */
export function createAuthEndpoints(http: HttpTransport) {
  return {
    /** Unauthenticated backend health & version check (`GET /health`). */
    health(): Promise<HealthResponse> {
      return http.requestJson<HealthResponse>('/health', { skipAuth: true });
    },

    listApiKeys(): Promise<APIKeyListResponse> {
      return http.requestJson<APIKeyListResponse>('/keys');
    },

    createApiKey(name: string): Promise<APIKeyCreateResponse> {
      return http.requestJson<APIKeyCreateResponse>('/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
    },

    revokeApiKey(keyId: string): Promise<void> {
      return http.requestJson<void>(`/keys/${encodeURIComponent(keyId)}`, {
        method: 'DELETE',
      });
    },
  };
}

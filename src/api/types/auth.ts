/**
 * Authentication & personal API key contracts (`/api/v1/keys`) (F0.2).
 */

/** Metadata for a personal Bearer API key (secret value is never returned after creation). */
export interface APIKeyResponse {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  is_active: boolean;
}

/** Returned once on `POST /api/v1/keys`; `key` holds the full `name:secret` Bearer token. */
export interface APIKeyCreateResponse extends APIKeyResponse {
  key: string;
}

export interface APIKeyListResponse {
  keys: APIKeyResponse[];
}

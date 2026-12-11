/**
 * Composed OpenScientist REST API client (F0.2).
 *
 * Assembles the shared HTTP transport (`./http.ts`) with domain-specific
 * endpoint modules (`./endpoints/*`) into a single memoization-friendly client
 * object. Callers that only need one domain can also import endpoint factories
 * directly.
 */
import { createAuthEndpoints } from './endpoints/auth';
import { createJobsEndpoints } from './endpoints/jobs';
import { createPipelineEndpoints } from './endpoints/pipeline';
import { createSharesEndpoints } from './endpoints/shares';
import { createSkillsEndpoints } from './endpoints/skills';
import {
  ApiError,
  createHttpTransport,
  type ArtifactFileResult,
  type ClientConfig,
  type HttpTransport,
} from './http';

export { ApiError, createHttpTransport };
export type { ArtifactFileResult, ClientConfig, HttpTransport };

/** Instantiates a full OpenScientist `/api/v1` client bound to `config`. */
export function createApiClient(config: ClientConfig) {
  const http = createHttpTransport(config);

  return {
    baseUrl: http.baseUrl,
    apiKey: http.apiKey,
    ...createAuthEndpoints(http),
    ...createJobsEndpoints(http),
    ...createPipelineEndpoints(http),
    ...createSharesEndpoints(http),
    ...createSkillsEndpoints(http),
  };
}

export type OpenScientistClient = ReturnType<typeof createApiClient>;

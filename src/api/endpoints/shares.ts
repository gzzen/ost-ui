/**
 * Job sharing & collaborator management endpoints (`/shares`) (F0.2).
 */
import type { HttpTransport } from '../http';
import type {
  ShareListResponse,
  ShareResponse,
  ShareTargetLookupResponse,
} from '../types/shares';

/** Creates job collaboration sharing methods bound to `http`. */
export function createSharesEndpoints(http: HttpTransport) {
  return {
    lookupShareTarget(email: string): Promise<ShareTargetLookupResponse> {
      const qs = new URLSearchParams({ email });
      return http.requestJson<ShareTargetLookupResponse>(`/shares/lookup?${qs.toString()}`);
    },

    listJobShares(jobId: string): Promise<ShareListResponse> {
      return http.requestJson<ShareListResponse>(`/shares/job/${encodeURIComponent(jobId)}`);
    },

    createShare(input: {
      job_id: string;
      shared_with_email: string;
      permission_level: 'view' | 'edit';
    }): Promise<ShareResponse> {
      return http.requestJson<ShareResponse>('/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
    },

    revokeShare(shareId: string): Promise<void> {
      return http.requestJson<void>(`/shares/${encodeURIComponent(shareId)}`, {
        method: 'DELETE',
      });
    },
  };
}

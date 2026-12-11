/**
 * Job sharing & collaborator lookup contracts (`/api/v1/shares`) (F0.2).
 */

export interface ShareResponse {
  id: string;
  job_id: string;
  shared_with_user_id: string;
  shared_with_email: string;
  shared_with_name: string;
  permission_level: 'view' | 'edit' | string;
}

export interface ShareListResponse {
  shares: ShareResponse[];
  total: number;
}

export interface ShareTarget {
  id: string;
  name: string;
}

export interface ShareTargetLookupResponse {
  target: ShareTarget | null;
}

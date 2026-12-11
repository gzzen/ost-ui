/**
 * Skills catalog & external skill source contracts (`/api/v1/skills`) (F0.2).
 */

export interface SkillResponse {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  tags: string[];
  is_enabled: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface SkillDetailResponse extends SkillResponse {
  content: string;
  source_path: string | null;
}

export interface SkillListResponse {
  skills: SkillResponse[];
  total: number;
}

export interface CategoryListResponse {
  categories: string[];
}

export interface SkillSourceResponse {
  id: string;
  name: string;
  source_type: 'github' | 'local' | string;
  url: string | null;
  branch: string;
  is_enabled: boolean;
  last_synced_at: string | null;
  sync_error: string | null;
}

export interface SkillSourceListResponse {
  sources: SkillSourceResponse[];
  total: number;
}

export interface SkillSourceCreateInput {
  name: string;
  source_type: 'github' | 'local';
  url?: string | null;
  path?: string | null;
  branch?: string;
  skills_path?: string;
}

export interface SyncTriggerResponse {
  source_id: string;
  source_name: string;
  success: boolean;
  created: number;
  updated: number;
  unchanged: number;
  errors: number;
  error_message: string | null;
}

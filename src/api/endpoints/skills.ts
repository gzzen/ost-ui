/**
 * Skills catalog & external skill source endpoints (`/skills`) (F0.2).
 */
import type { HttpTransport } from '../http';
import type {
  CategoryListResponse,
  SkillDetailResponse,
  SkillListResponse,
  SkillSourceCreateInput,
  SkillSourceListResponse,
  SkillSourceResponse,
  SyncTriggerResponse,
} from '../types/skills';

/** Creates skills catalog and admin source-sync methods bound to `http`. */
export function createSkillsEndpoints(http: HttpTransport) {
  return {
    listSkills(params?: {
      category?: string;
      search?: string;
      tags?: string[];
      offset?: number;
      limit?: number;
    }): Promise<SkillListResponse> {
      const qs = new URLSearchParams();
      if (params?.category) qs.set('category', params.category);
      if (params?.search) qs.set('search', params.search);
      if (params?.tags) {
        for (const tag of params.tags) qs.append('tags', tag);
      }
      if (params?.offset != null) qs.set('offset', String(params.offset));
      if (params?.limit != null) qs.set('limit', String(params.limit));
      const query = qs.toString();
      return http.requestJson<SkillListResponse>(`/skills${query ? `?${query}` : ''}`);
    },

    listSkillCategories(): Promise<CategoryListResponse> {
      return http.requestJson<CategoryListResponse>('/skills/categories');
    },

    getSkill(skillId: string): Promise<SkillDetailResponse> {
      return http.requestJson<SkillDetailResponse>(`/skills/${encodeURIComponent(skillId)}`);
    },

    getSkillBySlug(category: string, slug: string): Promise<SkillDetailResponse> {
      return http.requestJson<SkillDetailResponse>(
        `/skills/by-slug/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`,
      );
    },

    listSkillSources(): Promise<SkillSourceListResponse> {
      return http.requestJson<SkillSourceListResponse>('/skills/sources');
    },

    createSkillSource(input: SkillSourceCreateInput): Promise<SkillSourceResponse> {
      return http.requestJson<SkillSourceResponse>('/skills/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
    },

    syncSkillSource(sourceId: string): Promise<SyncTriggerResponse> {
      return http.requestJson<SyncTriggerResponse>(
        `/skills/sources/${encodeURIComponent(sourceId)}/sync`,
        {
          method: 'POST',
        },
      );
    },

    deleteSkillSource(sourceId: string): Promise<void> {
      return http.requestJson<void>(`/skills/sources/${encodeURIComponent(sourceId)}`, {
        method: 'DELETE',
      });
    },
  };
}

/**
 * Form state, defaults, and payload builder for the "+ New Jobs" entry page (M2.2a + M2.2e).
 *
 * Keeps only basic fields (`short_title`, `description`, `max_iterations`,
 * `use_hypotheses`) alongside `research_question` and `data_files`, defaulting
 * every new job to co-investigation mode (`coinvestigate` + `interactive`).
 */
import type { CreateJobInput } from '../../api/types/jobs';

/** Optional basic fields housed inside the collapsible `Advanced >` panel (M2.2a). */
export interface BasicAdvancedFields {
  shortTitle: string;
  description: string;
  maxIterations: string;
  useHypotheses: boolean;
}

/** Default basic advanced fields. */
export const DEFAULT_ADVANCED_FIELDS: BasicAdvancedFields = {
  shortTitle: '',
  description: '',
  maxIterations: '3',
  useHypotheses: false,
};

/** Validates inputs and constructs the `CreateJobInput` payload for `POST /api/v1/jobs`. */
export function buildCreateJobPayload(
  researchQuestion: string,
  files: File[],
  advanced: BasicAdvancedFields,
): CreateJobInput {
  const question = researchQuestion.trim();
  if (!question) {
    throw new Error('Research question is required.');
  }

  const parsedIter = advanced.maxIterations.trim() ? Number(advanced.maxIterations) : null;
  if (parsedIter != null && (!Number.isInteger(parsedIter) || parsedIter < 1)) {
    throw new Error('max_iterations must be an integer >= 1.');
  }

  return {
    research_question: question,
    short_title: advanced.shortTitle.trim() || null,
    description: advanced.description.trim() || null,
    max_iterations: parsedIter,
    use_hypotheses: advanced.useHypotheses,
    // Default to co-investigation mode paired with the interactive summary profile.
    investigation_mode: 'coinvestigate',
    pipeline_profile: 'interactive',
    data_files: files,
  };
}

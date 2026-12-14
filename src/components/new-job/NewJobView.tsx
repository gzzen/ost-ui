/**
 * GPT-like New Job entry page (M2.2a basic fields + M2.2e data files + schema-driven pipeline).
 *
 * Displays only the Research Question composer and Data Files attachment field
 * by default, launching in co-investigation mode. Expanding `Advanced >` lazily
 * discovers backend profiles, plugins, and JSON Schemas so newly registered
 * server plugins automatically render their configuration fields.
 */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, ChevronDown, ChevronRight } from 'lucide-react';
import '../../styles/features/new-job.css';
import type { JobResponse } from '../../api/types/jobs';
import { useApp } from '../../context/AppContext';
import { usePipelineMetadata } from '../../hooks/usePipelineMetadata';
import { ErrorBanner } from '../ui';
import { AdvancedOptionsPanel } from './AdvancedOptionsPanel';
import { DataFilesField } from './DataFilesField';
import {
  buildCreateJobPayload,
  DEFAULT_ADVANCED_FIELDS,
  seedPipelineDrafts,
  type AdvancedJobFields,
} from './jobForm';

export interface NewJobViewProps {
  /** Called with the newly created job so the router can open its workspace immediately. */
  onCreated: (job: JobResponse) => void;
}

/** Centered, prompt-first job creation page defaulting to co-investigation mode. */
export function NewJobView({ onCreated }: NewJobViewProps) {
  const { client } = useApp();
  const [researchQuestion, setResearchQuestion] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [advanced, setAdvanced] = useState<AdvancedJobFields>(DEFAULT_ADVANCED_FIELDS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lazily fetch server profiles/plugins/schemas the first time `Advanced >` is opened.
  const pipelineMeta = usePipelineMetadata(showAdvanced);
  const seededOnceRef = useRef(false);

  // Seed initial drafts from the default profile whenever fresh discovery metadata finishes loading.
  useEffect(() => {
    if (!pipelineMeta.loaded) {
      seededOnceRef.current = false;
      return;
    }
    if (seededOnceRef.current) return;
    seededOnceRef.current = true;
    setAdvanced((prev) => {
      const profile =
        pipelineMeta.profiles.find((p) => p.name === prev.pipelineProfile) ?? null;
      return {
        ...prev,
        ...seedPipelineDrafts(profile, pipelineMeta.plugins, pipelineMeta.schema),
      };
    });
  }, [pipelineMeta.loaded, pipelineMeta.profiles, pipelineMeta.plugins, pipelineMeta.schema]);

  const patchAdvanced = (patch: Partial<AdvancedJobFields>) => {
    setAdvanced((prev) => ({ ...prev, ...patch }));
  };

  const addFiles = (incoming: FileList | File[]) => {
    const next = Array.from(incoming);
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const unique = next.filter((f) => !existing.has(`${f.name}:${f.size}`));
      return [...prev, ...unique];
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const submitJob = async () => {
    let payload;
    try {
      payload = buildCreateJobPayload(
        researchQuestion,
        files,
        advanced,
        pipelineMeta.plugins,
        pipelineMeta.schema,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid job configuration');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await client.createJob(payload);
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create job');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitJob();
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !submitting) {
      e.preventDefault();
      void submitJob();
    }
  };

  return (
    <section className="new-job-shell" aria-label="New Job">
      <div className="new-job-hero">
        <h1 className="new-job-hero-title">What would you like to investigate?</h1>
        <p className="new-job-hero-subtitle">
          Enter a research question and optional data files to launch a co-investigation.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      <form onSubmit={handleSubmit} className="stack">
        <div className="composer-card">
          <div className="composer-body">
            <textarea
              className="composer-textarea"
              placeholder="e.g. Which kinases drive resistance in treated samples?"
              value={researchQuestion}
              onChange={(e) => setResearchQuestion(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              aria-label="Research Question"
              autoFocus
            />

            <DataFilesField files={files} onAddFiles={addFiles} onRemoveFile={removeFile} />
          </div>

          <div className="composer-footer">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
            >
              <span>Advanced</span>
              {showAdvanced ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>

            <div className="row gap-sm">
              <span className="text-xs subtle">⌘/Ctrl + Enter</span>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !researchQuestion.trim()}
              >
                {submitting
                  ? 'Starting…'
                  : files.length > 0
                    ? `Start (${files.length} ${files.length === 1 ? 'file' : 'files'})`
                    : 'Start'}
                <ArrowUp size={14} />
              </button>
            </div>
          </div>
        </div>

        {showAdvanced && (
          <AdvancedOptionsPanel
            fields={advanced}
            pipelineMeta={pipelineMeta}
            onPatch={patchAdvanced}
          />
        )}
      </form>
    </section>
  );
}

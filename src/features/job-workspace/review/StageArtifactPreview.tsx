/**
 * Lazy inline preview accordion for a single `StageResult` artifact (M4.1).
 *
 * Fetches artifact content via `useArtifact` (M1.6) only when expanded, so
 * collapsed review cards issue zero extra HTTP requests and image blob URLs
 * are automatically revoked on collapse/unmount.
 */
import { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, FileText } from 'lucide-react';
import type { ArtifactRef } from '@/api/types/pipeline';
import { MarkdownView } from '@/components/MarkdownView';
import { useArtifact } from '@/hooks/useArtifact';
import './review.css';

export interface StageArtifactPreviewProps {
  jobId: string;
  artifact: ArtifactRef;
  onOpenArtifact: (relPath: string) => void;
}

/** Returns true when an artifact should render through `MarkdownView` rather than raw `<pre>`. */
function isMarkdownArtifact(artifact: ArtifactRef): boolean {
  return (
    artifact.kind === 'markdown_review' ||
    artifact.kind === 'iteration_summary' ||
    artifact.kind === 'report_version' ||
    artifact.path.endsWith('.md')
  );
}

/** Expandable stage artifact row with lazy inline Markdown, image, or text preview. */
export function StageArtifactPreview({
  jobId,
  artifact,
  onOpenArtifact,
}: StageArtifactPreviewProps) {
  const [open, setOpen] = useState(false);

  const { objectUrl, text, loading, error } = useArtifact(
    jobId,
    open ? artifact.path : null,
    { mode: 'auto' },
  );

  return (
    <div className="review-artifact-item">
      <div className="row-between review-artifact-header">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ paddingLeft: 2, textAlign: 'left' }}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <FileText size={13} />
          <span style={{ fontWeight: 500, color: 'var(--ink)' }}>
            {artifact.label || artifact.path.split('/').pop() || artifact.path}
          </span>
          <span className="badge badge-neutral">{artifact.kind}</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm mono"
          onClick={() => onOpenArtifact(artifact.path)}
          title="Open in Artifact Explorer"
        >
          <span className="subtle" style={{ fontSize: 11 }}>
            {artifact.path}
          </span>
          <ExternalLink size={12} />
        </button>
      </div>

      {open && (
        <div className="review-artifact-body">
          {loading ? (
            <div className="text-xs muted">Loading {artifact.path}…</div>
          ) : error ? (
            <div className="text-xs" style={{ color: 'var(--danger-ink)' }}>
              {error}
            </div>
          ) : objectUrl ? (
            <img
              src={objectUrl}
              alt={artifact.label || artifact.path}
              className="review-artifact-img"
            />
          ) : text !== null ? (
            isMarkdownArtifact(artifact) ? (
              <MarkdownView content={text} jobId={jobId} />
            ) : (
              <pre className="code-block m-0">{text}</pre>
            )
          ) : (
            <div className="text-xs muted">Preview unavailable for this artifact type.</div>
          )}
        </div>
      )}
    </div>
  );
}

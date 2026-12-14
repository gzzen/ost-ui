/**
 * Authenticated inline plot preview card for Co-Investigation turns (M3.1).
 *
 * Uses the shared `useArtifact` hook (M1.6) for Bearer-authenticated image
 * fetching, abort-on-unmount, and automatic object URL revocation.
 */
import { ExternalLink } from 'lucide-react';
import { useArtifact } from '@/hooks/useArtifact';
import './co-investigation.css';

export interface InlinePlotCardProps {
  jobId: string;
  path: string;
  title: string;
  onOpenArtifact: (relPath: string) => void;
}

/** Compact card previewing an iteration plot with a drill-down link to Artifact Explorer. */
export function InlinePlotCard({
  jobId,
  path,
  title,
  onOpenArtifact,
}: InlinePlotCardProps) {
  const { objectUrl, loading, error } = useArtifact(jobId, path, { mode: 'url' });

  return (
    <div className="card" style={{ overflow: 'hidden', background: 'var(--bg)' }}>
      <div
        className="row-between"
        style={{ padding: '6px 10px', borderBottom: '1px solid var(--border)' }}
      >
        <span className="text-xs" style={{ fontWeight: 500 }}>
          {title}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm mono"
          style={{ height: 22, padding: '0 6px', fontSize: 11 }}
          onClick={() => onOpenArtifact(path)}
          title="Open in Artifact Explorer"
        >
          {path.split('/').pop()} <ExternalLink size={11} />
        </button>
      </div>

      <div className="coinv-plot-preview">
        {error ? (
          <span className="text-xs subtle">Could not preview image</span>
        ) : loading || !objectUrl ? (
          <span className="text-xs subtle">Loading plot…</span>
        ) : (
          <img src={objectUrl} alt={title} className="coinv-plot-img" />
        )}
      </div>
    </div>
  );
}

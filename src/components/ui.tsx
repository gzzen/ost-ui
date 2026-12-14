/**
 * Core shared UI primitives (M1.1).
 *
 * Exports lightweight, stateless/low-state building blocks styled by F0.3
 * (`controls.css` + `shell.css`):
 * - `StatusBadge`: job lifecycle badge with pulsing dot for active states
 * - `VerdictBadge`: pipeline stage verdict badge
 * - `CopyButton`: clipboard button with transient copied confirmation
 * - `ErrorBanner`: dismissible inline error alert
 *
 * Markdown rendering (`MarkdownView`) is intentionally kept separate for M1.3.
 */
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { JobStatus } from '../api/types/common';
import type { StageVerdict } from '../api/types/pipeline';
import { isActiveStatus, statusTone, verdictTone } from '../utils/status';

/** Renders a semantic badge for a `JobStatus`, including a pulsing dot when active. */
export function StatusBadge({ status }: { status: JobStatus }) {
  const tone = statusTone(status);
  const active = isActiveStatus(status);
  return (
    <span className={`badge badge-${tone}`}>
      {active && <span className={`dot ${tone === 'info' ? 'dot-ok' : 'dot-warn'} dot-pulse`} />}
      {status}
    </span>
  );
}

/** Renders a semantic badge for a pipeline `StageVerdict`. */
export function VerdictBadge({ verdict }: { verdict: StageVerdict }) {
  const tone = verdictTone(verdict);
  return <span className={`badge badge-${tone}`}>{verdict}</span>;
}

/**
 * Ghost button that writes `text` to the system clipboard and briefly shows a
 * confirmation checkmark. Stops click propagation so it is safe inside clickable rows.
 */
export function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async (e: MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    } catch {
      // Ignore clipboard permission failures in non-secure / restricted contexts.
    }
  };

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={handleCopy}
      title="Copy to clipboard"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
}

/** Dismissible inline error alert banner; renders nothing when `message` is null/empty. */
export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="banner banner-error" role="alert">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ height: 22, padding: '0 4px', color: 'inherit' }}
          onClick={onDismiss}
          aria-label="Dismiss error"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/**
 * Pure display formatters and browser blob-download helper (M1.2).
 *
 * Uses standard `Intl` APIs with an optional `locale` parameter so timestamps
 * and relative times stay compact today and localize cleanly in a future i18n pass.
 * Status/verdict tone helpers live in `./status.ts` and are re-exported here
 * for callers that import formatting utilities from one place.
 */
export {
  isActiveStatus,
  isTerminalStatus,
  statusTone,
  verdictTone,
  type BadgeTone,
} from './status';

/**
 * Formats an ISO timestamp relative to now (e.g. `5m ago`, `2h ago`, `3d ago`),
 * falling back to a localized calendar date beyond 14 days.
 */
export function formatRelativeTime(
  iso: string | null | undefined,
  locale?: string,
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  // RelativeTimeFormat uses negative values for past times and positive for future times.
  const sign = diffSec >= 0 ? -1 : 1;

  if (abs < 45) {
    if (!locale) return 'just now';
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'narrow' }).format(
      0,
      'second',
    );
  }

  if (abs < 86400 * 14) {
    const rtf = new Intl.RelativeTimeFormat(locale ?? 'en', {
      numeric: 'always',
      style: 'narrow',
    });
    if (abs < 3600) return rtf.format(sign * Math.floor(abs / 60), 'minute');
    if (abs < 86400) return rtf.format(sign * Math.floor(abs / 3600), 'hour');
    return rtf.format(sign * Math.floor(abs / 86400), 'day');
  }

  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Formats an ISO timestamp as a compact date + time string (`Dec 11, 14:20:15`). */
export function formatTimestamp(
  iso: string | null | undefined,
  locale?: string,
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Formats an ISO timestamp as 24-hour wall-clock time (`14:20:15`) for live event logs. */
export function formatTimeOnly(
  iso: string | null | undefined,
  locale?: string,
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/** Formats a millisecond duration (`420ms`, `12.4s`, `3m 18s`). */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const min = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${min}m ${rem}s`;
}

/** Formats a raw byte count into B / KB / MB. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Truncates long UUID strings to their 8-character prefix for compact display. */
export function shortId(id: string): string {
  return id.length > 12 ? id.slice(0, 8) : id;
}

/**
 * Triggers a browser file download from an in-memory `Blob` and revokes the
 * temporary object URL after the browser initiates the save dialog.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

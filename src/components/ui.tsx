/**
 * Core shared UI primitives (Day-0 minimal subset for F0.5).
 *
 * At Level 0 this file exports only `ErrorBanner` (needed by `AuthGate`).
 * Additional Level 1 primitives (`StatusBadge`, `VerdictBadge`, `CopyButton`)
 * plug in here cleanly when M1.1 is opted in.
 */
import { X } from 'lucide-react';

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

/**
 * Shared composition shell for cards in the Co-Investigation timeline (M3.1).
 *
 * Provides uniform surface tones, optional reply indentation, consistent header
 * alignment (kicker, title, right-side actions, timestamp), optional collapse
 * behavior (useful for verbose Action / Review cards), and a divided footer slot.
 * Domain-specific fetching and rendering belong in each concrete card component.
 */
import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatTimeOnly, formatTimestamp } from '@/utils/format';
import './co-investigation.css';

/** Visual surface and accent treatment for a `ThreadCard`. */
export type ThreadCardTone = 'default' | 'active' | 'user' | 'warn' | 'subtle';

export interface ThreadCardProps {
  /** Surface and border accent variant (defaults to `'default'`). */
  tone?: ThreadCardTone;
  /** Indents the card horizontally to visually associate replies with a parent card. */
  indent?: boolean;
  /** Uses tighter padding and vertical spacing for lightweight cards (e.g. feedback, actions). */
  compact?: boolean;
  /** Top label row — plain strings render in `.section-label`; custom nodes render as-is. */
  kicker?: ReactNode;
  /** Primary card headline rendered beneath `kicker`. */
  title?: ReactNode;
  /** Right-aligned header controls (artifact links, badges, action buttons). */
  headerActions?: ReactNode;
  /** Optional ISO timestamp shown on the right edge of the header. */
  timestamp?: string | null;
  /** Display precision for `timestamp` (`'time'` shows HH:MM:SS with full tooltip; `'full'` shows date + time). */
  timestampFormat?: 'time' | 'full';
  /** Adds a collapse toggle button in the header so verbose cards can fold their body/footer. */
  collapsible?: boolean;
  /** Initial open state when `collapsible` is enabled (defaults to `true`). */
  defaultOpen?: boolean;
  /** Optional footer block rendered beneath a subtle top divider when expanded. */
  footer?: ReactNode;
  /** Additional CSS class names appended to the card container. */
  className?: string;
  children?: ReactNode;
}

const TONE_CLASS: Record<ThreadCardTone, string> = {
  default: 'card card-pad',
  active: 'card card-pad thread-card-active',
  user: 'thread-card-user',
  warn: 'card card-pad thread-card-warn',
  subtle: 'card card-pad thread-card-subtle',
};

/** Composable base card chrome for all Co-Investigation feed and dock cards. */
export function ThreadCard({
  tone = 'default',
  indent = false,
  compact = false,
  kicker,
  title,
  headerActions,
  timestamp,
  timestampFormat = 'time',
  collapsible = false,
  defaultOpen = true,
  footer,
  className,
  children,
}: ThreadCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const isExpanded = !collapsible || open;

  const hasHeader = Boolean(
    kicker || title || headerActions || timestamp || collapsible,
  );

  const rootClasses = [
    'stack thread-card',
    TONE_CLASS[tone],
    indent ? 'thread-card-indent' : '',
    compact ? 'thread-card-compact' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      {hasHeader && (
        <div className="row-between thread-card-header">
          <div className="row gap-xs thread-card-heading">
            {collapsible && (
              <button
                type="button"
                className="btn btn-ghost btn-sm thread-card-collapse-btn"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                aria-label={open ? 'Collapse card' : 'Expand card'}
              >
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            )}
            <div className="stack thread-card-titles">
              {kicker != null &&
                (typeof kicker === 'string' ? (
                  <div className="section-label mb-0">{kicker}</div>
                ) : (
                  kicker
                ))}
              {title != null &&
                (typeof title === 'string' ? (
                  <div className="thread-card-title">{title}</div>
                ) : (
                  title
                ))}
            </div>
          </div>

          {(headerActions || timestamp) && (
            <div className="row gap-xs thread-card-meta">
              {headerActions}
              {timestamp && (
                <span
                  className="text-xs subtle mono"
                  title={timestampFormat === 'time' ? formatTimestamp(timestamp) : undefined}
                >
                  {timestampFormat === 'full'
                    ? formatTimestamp(timestamp)
                    : formatTimeOnly(timestamp)}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {isExpanded && children}

      {isExpanded && footer && (
        <div className="divider-top thread-card-footer">{footer}</div>
      )}
    </div>
  );
}

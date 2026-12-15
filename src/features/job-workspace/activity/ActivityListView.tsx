/**
 * Shared chronological list of expandable `ActivityRow` items.
 *
 * Encapsulates row expand/collapse state, optional bounded scrolling with
 * live auto-scroll (for GPT-like in-iteration streaming), and empty/loading states
 * so both `ActivityCard` and `ActivitySection` stay thin.
 */
import { useEffect, useRef, useState } from 'react';
import type { ActivityItem } from './activityModel';
import { ActivityRow } from './ActivityRow';
import './activity.css';

export interface ActivityListViewProps {
  items: readonly ActivityItem[];
  loading?: boolean;
  /** Whether each row displays its `Iter N` pill. */
  showIteration?: boolean;
  /** Wraps the list inside a bordered scrollable viewport of `maxHeight` px when set. */
  maxHeight?: number;
  /** Automatically scrolls to the newest item as items stream in. */
  autoScroll?: boolean;
  /** Renders the list inside a `.card` wrapper (true for Discovery, false inside `ThreadCard`). */
  framed?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  outputChars: number;
  onExpandOutputLimit?: () => void;
  onOpenArtifact: (path: string) => void;
}

/** Renders a chronological list of expandable `ActivityRow`s with shared expand/scroll behavior. */
export function ActivityListView({
  items,
  loading = false,
  showIteration = true,
  maxHeight,
  autoScroll = false,
  framed = false,
  emptyTitle = 'No activity recorded yet.',
  emptyDescription = 'Code executions, PubMed searches, and live lifecycle events appear here as the agent works.',
  outputChars,
  onExpandOutputLimit,
  onOpenArtifact,
}: ActivityListViewProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [items.length, autoScroll]);

  const toggleKey = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const containerClass = [
    'activity-list',
    framed ? 'card' : '',
    maxHeight != null ? 'activity-list-scroll' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (loading && items.length === 0) {
    return (
      <div className={framed ? 'card empty-state' : 'text-xs muted'} style={framed ? undefined : { padding: '8px 0' }}>
        Loading activity…
      </div>
    );
  }

  if (items.length === 0) {
    return framed ? (
      <div className="card empty-state">
        <div>{emptyTitle}</div>
        {emptyDescription && <p className="text-xs">{emptyDescription}</p>}
      </div>
    ) : (
      <div className="text-xs muted" style={{ padding: '4px 0' }}>
        {emptyTitle}
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className={containerClass}
      style={maxHeight != null ? { maxHeight } : undefined}
    >
      {items.map((item) => (
        <ActivityRow
          key={item.id}
          item={item}
          expanded={expandedKeys.has(item.id)}
          onToggle={() => toggleKey(item.id)}
          showIteration={showIteration}
          outputChars={outputChars}
          onExpandOutputLimit={onExpandOutputLimit}
          onOpenArtifact={onOpenArtifact}
        />
      ))}
    </div>
  );
}

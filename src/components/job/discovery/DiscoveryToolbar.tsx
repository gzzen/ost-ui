/**
 * Iteration filter toolbar for the Discovery Dashboard (M3.2).
 *
 * Renders `All Iters` / `Iter N` filter pills; section selection is driven by
 * `DiscoveryStatStrip` instead of duplicating section tabs here.
 */

/** Identifiers for the 6 pluggable Discovery sub-views (M3.2a–M3.2f). */
export type DiscoverySectionId =
  | 'summaries'
  | 'hypotheses'
  | 'findings'
  | 'actions'
  | 'literature'
  | 'visualizations';

/** Active Discovery view mode: unified `'all'` or one focused sub-view. */
export type DiscoveryViewMode = 'all' | DiscoverySectionId;

export interface DiscoveryToolbarProps {
  availableIterations: readonly number[];
  selectedIteration: number | null;
  onSelectIteration: (iteration: number | null) => void;
}

/** Toolbar rendering iteration filter pills (`All Iters`, `Iter 1`, ...); hidden when no iterations exist. */
export function DiscoveryToolbar({
  availableIterations,
  selectedIteration,
  onSelectIteration,
}: DiscoveryToolbarProps) {
  if (availableIterations.length === 0) return null;

  return (
    <div className="toolbar" style={{ marginBottom: 0 }}>
      <div className="pill-group" role="group" aria-label="Filter by iteration">
        <button
          type="button"
          className={`pill ${selectedIteration === null ? 'active' : ''}`}
          onClick={() => onSelectIteration(null)}
        >
          All Iters
        </button>
        {availableIterations.map((iter) => (
          <button
            key={iter}
            type="button"
            className={`pill mono ${selectedIteration === iter ? 'active' : ''}`}
            onClick={() => onSelectIteration(iter)}
          >
            Iter {iter}
          </button>
        ))}
      </div>
    </div>
  );
}

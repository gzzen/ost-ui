/**
 * Iteration filter toolbar for the Discovery Dashboard (M3.2).
 *
 * Renders an `All Iterations` toggle alongside a compact numeric stepper
 * (`<` / input / `>`) so jobs with many iterations stay uncluttered.
 */
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import '../../../styles/features/discovery.css';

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

/** Toolbar rendering `All Iterations` and a bounded `[<] [N] [>]` iteration stepper. */
export function DiscoveryToolbar({
  availableIterations,
  selectedIteration,
  onSelectIteration,
}: DiscoveryToolbarProps) {
  const [draft, setDraft] = useState<string>(
    selectedIteration != null ? String(selectedIteration) : '',
  );

  // Keep the local text input synchronized when selection changes via buttons or job switches.
  useEffect(() => {
    setDraft(selectedIteration != null ? String(selectedIteration) : '');
  }, [selectedIteration]);

  if (availableIterations.length === 0) return null;

  const minIter = availableIterations[0];
  const maxIter = availableIterations[availableIterations.length - 1];

  const clampIter = (n: number) => Math.max(minIter, Math.min(maxIter, n));

  const handleDecrease = () => {
    if (selectedIteration == null) {
      onSelectIteration(maxIter);
      return;
    }
    if (selectedIteration > minIter) {
      onSelectIteration(selectedIteration - 1);
    }
  };

  const handleIncrease = () => {
    if (selectedIteration == null) {
      onSelectIteration(minIter);
      return;
    }
    if (selectedIteration < maxIter) {
      onSelectIteration(selectedIteration + 1);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Allow digits only so users can type cleanly without native number-input spin buttons.
    const raw = e.target.value.replace(/[^\d]/g, '');
    setDraft(raw);
    if (raw === '') {
      onSelectIteration(null);
      return;
    }
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed >= minIter && parsed <= maxIter) {
      onSelectIteration(parsed);
    }
  };

  const commitDraft = () => {
    if (draft.trim() === '') {
      onSelectIteration(null);
      return;
    }
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(selectedIteration != null ? String(selectedIteration) : '');
      return;
    }
    const clamped = clampIter(Math.trunc(parsed));
    setDraft(String(clamped));
    onSelectIteration(clamped);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraft();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleIncrease();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleDecrease();
    }
  };

  return (
    <div className="toolbar" style={{ marginBottom: 0 }}>
      <div className="row" role="group" aria-label="Filter by iteration" style={{ gap: 8 }}>
        <button
          type="button"
          className={`pill ${selectedIteration === null ? 'active' : ''}`}
          onClick={() => onSelectIteration(null)}
        >
          All Iterations
        </button>

        <div className="iter-stepper">
          <button
            type="button"
            className="btn btn-sm iter-stepper-btn"
            onClick={handleDecrease}
            disabled={selectedIteration != null && selectedIteration <= minIter}
            title="Previous iteration"
            aria-label="Previous iteration"
          >
            <ChevronLeft size={14} />
          </button>

          <input
            type="text"
            inputMode="numeric"
            className="input input-sm mono iter-stepper-input"
            value={draft}
            placeholder={`${minIter}–${maxIter}`}
            onChange={handleInputChange}
            onBlur={commitDraft}
            onKeyDown={handleKeyDown}
            aria-label="Iteration number"
            title={`Enter iteration (${minIter}–${maxIter})`}
          />

          <button
            type="button"
            className="btn btn-sm iter-stepper-btn"
            onClick={handleIncrease}
            disabled={selectedIteration != null && selectedIteration >= maxIter}
            title="Next iteration"
            aria-label="Next iteration"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        {/* <span className="text-xs subtle mono">
          / {maxIter}
        </span> */}
      </div>
    </div>
  );
}

/**
 * Jump-to-UUID input form for opening shared or public jobs directly (M2.1).
 *
 * Isolates its input state so typing a job ID does not re-render the jobs table.
 */
import React, { useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';

export interface JobJumpFormProps {
  /** Called with the trimmed job UUID when submitted. */
  onJump: (jobId: string) => void;
}

/** Compact inline form to navigate directly to a job by ID. */
export function JobJumpForm({ onJump }: JobJumpFormProps) {
  const [jumpId, setJumpId] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpId.trim();
    if (cleaned) {
      onJump(cleaned);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="row" style={{ gap: 6 }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search
          size={13}
          className="subtle"
          style={{ position: 'absolute', left: 9, pointerEvents: 'none' }}
        />
        <input
          type="text"
          className="input input-sm mono"
          style={{ paddingLeft: 28, width: 210 }}
          placeholder="Open job by ID (shared/public)"
          value={jumpId}
          onChange={(e) => setJumpId(e.target.value)}
        />
      </div>
      {jumpId.trim() && (
        <button type="submit" className="btn btn-sm">
          Open <ArrowUpRight size={13} />
        </button>
      )}
    </form>
  );
}

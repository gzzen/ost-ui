/**
 * REST snapshot loader hook for a single job workspace (M2.3).
 *
 * Manages `GET /jobs/{id}`, `/stages`, and `/knowledge` state with:
 * - `activeJobIdRef` stale-response and unmount guards
 * - coalesced `loadKnowledge` refetches so bursty SSE deltas never pile up
 * - `jobRef` mirror so callers can compare status transitions outside `setState`
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { JobDetailResponse } from '../api/types/jobs';
import type { JobKnowledgeResponse } from '../api/types/knowledge';
import type { JobStagesResponse } from '../api/types/pipeline';
import { useApp } from '../context/AppContext';

/** Snapshot state, setters, refs, and loaders returned by `useJobSnapshots()`. */
export interface JobSnapshotsState {
  job: JobDetailResponse | null;
  setJob: Dispatch<SetStateAction<JobDetailResponse | null>>;
  stages: JobStagesResponse | null;
  knowledge: JobKnowledgeResponse | null;
  setKnowledge: Dispatch<SetStateAction<JobKnowledgeResponse | null>>;
  loading: boolean;
  error: string | null;
  setError: (msg: string | null) => void;
  clearError: () => void;
  stagesError: string | null;
  knowledgeLoading: boolean;
  knowledgeError: string | null;
  actionsSignal: number;
  bumpActionsSignal: () => void;
  activeJobIdRef: RefObject<string | null>;
  jobRef: RefObject<JobDetailResponse | null>;
  loadJob: () => Promise<void>;
  loadStages: () => Promise<void>;
  loadKnowledge: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshKnowledge: () => void;
}

/** Loads and resets REST snapshots (`job`, `stages`, `knowledge`) for `jobId`. */
export function useJobSnapshots(jobId: string): JobSnapshotsState {
  const { client } = useApp();
  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [stages, setStages] = useState<JobStagesResponse | null>(null);
  const [knowledge, setKnowledge] = useState<JobKnowledgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stagesError, setStagesError] = useState<string | null>(null);
  const [knowledgeLoading, setKnowledgeLoading] = useState(true);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [actionsSignal, setActionsSignal] = useState(0);

  // Coalesce bursty SSE `knowledge_updated` deltas so at most one knowledge fetch is in flight.
  const knowledgeInFlightRef = useRef(false);
  const knowledgeQueuedRef = useRef(false);
  // Tracks the active jobId (null when unmounted) so stale responses never overwrite newer job state.
  const activeJobIdRef = useRef<string | null>(jobId);
  // Mirrors `job` so SSE/poll callbacks can detect transitions without running side effects inside setState.
  const jobRef = useRef<JobDetailResponse | null>(null);
  jobRef.current = job;

  const bumpActionsSignal = useCallback(() => {
    setActionsSignal((n) => n + 1);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const loadJob = useCallback(async () => {
    const targetId = jobId;
    setError(null);
    try {
      const detail = await client.getJob(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setJob(detail);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setError(err instanceof Error ? err.message : 'Failed to load job');
    } finally {
      if (activeJobIdRef.current === targetId) {
        setLoading(false);
      }
    }
  }, [client, jobId]);

  const loadStages = useCallback(async () => {
    const targetId = jobId;
    setStagesError(null);
    try {
      const res = await client.getJobStages(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setStages(res);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setStagesError(err instanceof Error ? err.message : 'Could not load stage metadata');
    }
  }, [client, jobId]);

  const loadKnowledge = useCallback(async () => {
    const targetId = jobId;
    if (knowledgeInFlightRef.current) {
      knowledgeQueuedRef.current = true;
      return;
    }
    knowledgeInFlightRef.current = true;
    setKnowledgeError(null);
    try {
      const res = await client.getJobKnowledge(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setKnowledge(res);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setKnowledgeError(err instanceof Error ? err.message : 'Could not load knowledge state');
    } finally {
      if (activeJobIdRef.current === targetId) {
        setKnowledgeLoading(false);
        knowledgeInFlightRef.current = false;
        if (knowledgeQueuedRef.current) {
          knowledgeQueuedRef.current = false;
          void loadKnowledge();
        }
      }
    }
  }, [client, jobId]);

  const refreshAll = useCallback(async () => {
    bumpActionsSignal();
    await Promise.all([loadJob(), loadStages(), loadKnowledge()]);
  }, [bumpActionsSignal, loadJob, loadStages, loadKnowledge]);

  const refreshKnowledge = useCallback(() => {
    void loadKnowledge();
    bumpActionsSignal();
  }, [loadKnowledge, bumpActionsSignal]);

  // Reset workspace state and load initial snapshots whenever `jobId` (or client) changes.
  useEffect(() => {
    activeJobIdRef.current = jobId;
    setLoading(true);
    setKnowledgeLoading(true);
    setJob(null);
    setStages(null);
    setKnowledge(null);
    setError(null);
    setStagesError(null);
    setKnowledgeError(null);
    knowledgeInFlightRef.current = false;
    knowledgeQueuedRef.current = false;
    void refreshAll();
    return () => {
      activeJobIdRef.current = null;
    };
  }, [jobId, refreshAll]);

  return {
    job,
    setJob,
    stages,
    knowledge,
    setKnowledge,
    loading,
    error,
    setError,
    clearError,
    stagesError,
    knowledgeLoading,
    knowledgeError,
    actionsSignal,
    bumpActionsSignal,
    activeJobIdRef,
    jobRef,
    loadJob,
    loadStages,
    loadKnowledge,
    refreshAll,
    refreshKnowledge,
  };
}

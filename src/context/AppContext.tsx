/**
 * Global application auth, endpoint configuration, API client, and health context (F0.4).
 *
 * Persists the user's Bearer API key (`name:secret`) and optional API base URL
 * in `localStorage`, provides a memoized `OpenScientistClient`, and probes
 * `GET /api/v1/health` automatically whenever the client configuration changes.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createApiClient, type OpenScientistClient } from '../api/client';
import type { HealthResponse } from '../api/types/common';

const STORAGE_KEY_API = 'openscientist.apiKey';
const STORAGE_KEY_URL = 'openscientist.baseUrl';
const DEFAULT_BASE_URL = '/api/v1';

/** Result state of the unauthenticated `GET /api/v1/health` probe. */
export type HealthState =
  | { status: 'checking' }
  | { status: 'ok'; data: HealthResponse; checkedAt: number }
  | { status: 'error'; message: string; checkedAt: number };

/** Values and actions exposed to consumers via `useApp()`. */
export interface AppContextValue {
  apiKey: string;
  baseUrl: string;
  client: OpenScientistClient;
  health: HealthState;
  setApiKey: (key: string) => void;
  setBaseUrl: (url: string) => void;
  clearApiKey: () => void;
  checkHealth: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Root context provider managing credentials, backend endpoint, API client,
 * and live health status for the application shell and feature views.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKeyState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_API) ?? '';
    } catch {
      // Fall back to in-memory state if storage is unavailable (e.g. restricted contexts).
      return '';
    }
  });

  const [baseUrl, setBaseUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_URL) || DEFAULT_BASE_URL;
    } catch {
      return DEFAULT_BASE_URL;
    }
  });

  const [health, setHealth] = useState<HealthState>({ status: 'checking' });

  const setApiKey = useCallback((next: string) => {
    const clean = next.trim();
    setApiKeyState(clean);
    try {
      if (clean) localStorage.setItem(STORAGE_KEY_API, clean);
      else localStorage.removeItem(STORAGE_KEY_API);
    } catch {
      // Ignore storage quota / privacy-mode failures; in-memory state remains active.
    }
  }, []);

  const clearApiKey = useCallback(() => setApiKey(''), [setApiKey]);

  const setBaseUrl = useCallback((next: string) => {
    const clean = next.trim() || DEFAULT_BASE_URL;
    setBaseUrlState(clean);
    try {
      localStorage.setItem(STORAGE_KEY_URL, clean);
    } catch {
      // Ignore storage failures.
    }
  }, []);

  // Memoize the client so downstream effects/hooks only re-run when credentials or endpoint change.
  const client = useMemo(() => createApiClient({ baseUrl, apiKey }), [baseUrl, apiKey]);

  const checkHealth = useCallback(async () => {
    setHealth({ status: 'checking' });
    try {
      const data = await client.health();
      setHealth({ status: 'ok', data, checkedAt: Date.now() });
    } catch (err) {
      setHealth({
        status: 'error',
        message: err instanceof Error ? err.message : 'Unable to reach server',
        checkedAt: Date.now(),
      });
    }
  }, [client]);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const value = useMemo<AppContextValue>(
    () => ({
      apiKey,
      baseUrl,
      client,
      health,
      setApiKey,
      setBaseUrl,
      clearApiKey,
      checkHealth,
    }),
    [apiKey, baseUrl, client, health, setApiKey, setBaseUrl, clearApiKey, checkHealth],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** Returns the current `AppContextValue`; must be called inside `<AppProvider>`. */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

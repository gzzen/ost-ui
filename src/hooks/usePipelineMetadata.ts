/**
 * Discovery hook for backend pipeline profiles, plugins, and config schemas.
 *
 * Fetches `/pipeline/profiles`, `/pipeline/plugins`, and `/pipeline/schema` in
 * parallel once enabled, keeping the frontend completely agnostic of which
 * profiles or plugins exist on the connected OpenScientist server.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PipelinePluginDescriptor,
  PipelineProfileInfo,
  PipelineSchemaResponse,
} from '../api/types/pipeline';
import { useApp } from '../context/AppContext';

export interface PipelineMetadataState {
  profiles: PipelineProfileInfo[];
  plugins: PipelinePluginDescriptor[];
  schema: PipelineSchemaResponse | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Loads server-declared pipeline profiles, plugins, and JSON Schemas when `enabled` is true.
 * Caches the loaded metadata for the current `client` instance so toggling the Advanced
 * panel closed and open does not re-fetch.
 */
export function usePipelineMetadata(enabled: boolean): PipelineMetadataState {
  const { client } = useApp();
  const [profiles, setProfiles] = useState<PipelineProfileInfo[]>([]);
  const [plugins, setPlugins] = useState<PipelinePluginDescriptor[]>([]);
  const [schema, setSchema] = useState<PipelineSchemaResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Track which client instance has already been fetched to avoid redundant requests.
  const loadedClientRef = useRef<typeof client | null>(null);

  const reload = useCallback(() => {
    loadedClientRef.current = null;
    setLoaded(false);
    setReloadToken((n) => n + 1);
  }, []);

  // Reset cached metadata if the user switches endpoint or API key.
  useEffect(() => {
    if (loadedClientRef.current && loadedClientRef.current !== client) {
      loadedClientRef.current = null;
      setProfiles([]);
      setPlugins([]);
      setSchema(null);
      setLoaded(false);
      setError(null);
    }
  }, [client]);

  useEffect(() => {
    if (!enabled) return;
    if (loadedClientRef.current === client) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    void Promise.all([
      client.listPipelineProfiles(),
      client.listPipelinePlugins(),
      client.getPipelineSchema(),
    ])
      .then(([profilesRes, pluginsRes, schemaRes]) => {
        if (cancelled) return;
        loadedClientRef.current = client;
        setProfiles(profilesRes.profiles);
        setPlugins(pluginsRes.plugins);
        setSchema(schemaRes);
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load pipeline metadata');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client, enabled, reloadToken]);

  return {
    profiles,
    plugins,
    schema,
    loading,
    loaded,
    error,
    reload,
  };
}

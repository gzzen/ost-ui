/**
 * Shared hook for fetching authenticated job artifacts (M1.6).
 *
 * Centralizes `AbortController` cancellation, `URL.createObjectURL` /
 * `URL.revokeObjectURL` cleanup, and text vs. binary decoding so panels
 * displaying plots, Markdown summaries, reports, or arbitrary workspace files
 * do not duplicate fetch/cleanup boilerplate.
 */
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';

/** Controls how the fetched artifact `Blob` is decoded for rendering. */
export type ArtifactDecodeMode = 'auto' | 'url' | 'text';

export interface UseArtifactOptions {
  /**
   * - `'auto'` (default): decodes UTF-8 `text` for text/JSON/Markdown files and
   *   creates an `objectUrl` for binary/media files (images, PDFs).
   * - `'url'`: always creates and manages an `objectUrl`.
   * - `'text'`: always decodes UTF-8 `text`.
   */
  mode?: ArtifactDecodeMode;
  /** Set `false` to defer fetching until a panel/card is expanded or visible. */
  enabled?: boolean;
}

export interface UseArtifactResult {
  loading: boolean;
  error: string | null;
  blob: Blob | null;
  /** Temporary `blob:` URL (populated in `'url'` mode or binary `'auto'` mode). */
  objectUrl: string | null;
  /** Decoded UTF-8 text (populated in `'text'` mode or textual `'auto'` mode). */
  text: string | null;
  contentType: string | null;
  filename: string | null;
  /** Re-fetches the current artifact from the backend. */
  reload: () => void;
}

interface ArtifactState {
  loading: boolean;
  error: string | null;
  blob: Blob | null;
  objectUrl: string | null;
  text: string | null;
  contentType: string | null;
  filename: string | null;
}

const EMPTY_STATE: ArtifactState = {
  loading: false,
  error: null,
  blob: null,
  objectUrl: null,
  text: null,
  contentType: null,
  filename: null,
};

/** Extensions treated as UTF-8 text when the backend reports `application/octet-stream`. */
const TEXT_EXTENSIONS = new Set([
  'md',
  'markdown',
  'txt',
  'json',
  'jsonl',
  'yaml',
  'yml',
  'csv',
  'tsv',
  'py',
  'r',
  'sh',
  'log',
  'xml',
  'toml',
  'ini',
]);

/** Heuristic determining whether an artifact should be decoded as UTF-8 text in `'auto'` mode. */
function isTextArtifact(contentType: string, relPath: string): boolean {
  const ct = contentType.split(';')[0].trim().toLowerCase();
  // Keep SVG and other image MIME types on the binary `objectUrl` path for `<img>` rendering.
  if (ct.startsWith('image/')) return false;
  if (
    ct.startsWith('text/') ||
    ct === 'application/json' ||
    ct === 'application/xml' ||
    ct === 'application/javascript' ||
    ct === 'application/yaml' ||
    ct === 'application/x-yaml' ||
    ct.endsWith('+json') ||
    ct.endsWith('+xml')
  ) {
    return true;
  }

  const cleanPath = relPath.split('?')[0];
  const dotIdx = cleanPath.lastIndexOf('.');
  if (dotIdx === -1) return false;
  const ext = cleanPath.slice(dotIdx + 1).toLowerCase();
  return TEXT_EXTENSIONS.has(ext);
}

/**
 * Fetches a workspace-relative artifact from `GET /api/v1/jobs/{jobId}/artifacts/{relPath}`
 * with Bearer auth, aborting stale requests and revoking created object URLs automatically.
 */
export function useArtifact(
  jobId: string | null | undefined,
  relPath: string | null | undefined,
  options?: UseArtifactOptions,
): UseArtifactResult {
  const { client } = useApp();
  const mode = options?.mode ?? 'auto';
  const enabled = options?.enabled ?? true;

  const [state, setState] = useState<ArtifactState>(EMPTY_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    const cleanPath = relPath?.trim() ?? '';
    if (!enabled || !jobId || !cleanPath) {
      setState(EMPTY_STATE);
      return;
    }

    const controller = new AbortController();
    let createdUrl: string | null = null;

    setState({ ...EMPTY_STATE, loading: true });

    void (async () => {
      try {
        const res = await client.getArtifact(jobId, cleanPath, controller.signal);
        if (controller.signal.aborted) return;

        const wantsText =
          mode === 'text' || (mode === 'auto' && isTextArtifact(res.contentType, cleanPath));
        const wantsUrl = mode === 'url' || (mode === 'auto' && !wantsText);

        let text: string | null = null;
        if (wantsText) {
          text = await res.blob.text();
          if (controller.signal.aborted) return;
        }

        if (wantsUrl) {
          createdUrl = URL.createObjectURL(res.blob);
        }

        setState({
          loading: false,
          error: null,
          blob: res.blob,
          objectUrl: createdUrl,
          text,
          contentType: res.contentType,
          filename: res.filename,
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setState({
          ...EMPTY_STATE,
          error: err instanceof Error ? err.message : 'Failed to load artifact',
        });
      }
    })();

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [client, jobId, relPath, mode, enabled, reloadToken]);

  return {
    ...state,
    reload,
  };
}

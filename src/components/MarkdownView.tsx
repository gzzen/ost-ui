/**
 * Sanitized Markdown view with authenticated job-artifact image hydration (M1.3).
 *
 * Kept separate from `./ui.tsx` so views that do not render Markdown never pull
 * `marked` or `dompurify` into their dependency graph. Styled by `src/styles/prose.css`.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { renderMarkdown } from '../utils/markdown';

export interface MarkdownViewProps {
  /** Raw Markdown source to render. */
  content: string;
  /** Optional extra CSS class names appended alongside `.prose`. */
  className?: string;
  /**
   * When provided, relative image references inside `content` are fetched with
   * Bearer auth from `/jobs/{jobId}/artifacts/{relPath}` and hydrated via
   * temporary object URLs (automatically aborted and revoked on cleanup).
   */
  jobId?: string;
}

/** Renders sanitized GFM Markdown inside a `.prose` container. */
export function MarkdownView({ content, className = '', jobId }: MarkdownViewProps) {
  const { client } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const html = useMemo(
    () => renderMarkdown(content, { deferRelativeImages: Boolean(jobId) }),
    [content, jobId],
  );

  useEffect(() => {
    if (!jobId || !containerRef.current) return;
    const imgs = Array.from(
      containerRef.current.querySelectorAll<HTMLImageElement>('img[data-artifact-src]'),
    );
    if (imgs.length === 0) return;

    const controller = new AbortController();
    const createdUrls: string[] = [];

    for (const img of imgs) {
      const relPath = img.getAttribute('data-artifact-src');
      if (!relPath) continue;
      client
        .getArtifact(jobId, relPath, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const url = URL.createObjectURL(res.blob);
          createdUrls.push(url);
          img.src = url;
        })
        .catch(() => {
          // Leave broken image alt fallback readable without surfacing noisy toasts.
          if (!controller.signal.aborted) {
            img.alt = img.alt || relPath;
          }
        });
    }

    return () => {
      controller.abort();
      for (const url of createdUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [client, jobId, html]);

  const classes = className ? `prose ${className}` : 'prose';

  return (
    <div
      ref={containerRef}
      className={classes}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

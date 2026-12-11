/**
 * Sanitized GitHub-Flavored Markdown (GFM) renderer with optional deferred
 * artifact image rewriting (M1.3).
 *
 * Uses `marked` for GFM parsing and `DOMPurify` to strip unsafe HTML before
 * injection. When `deferRelativeImages` is enabled, relative `<img src="...">`
 * paths (such as `plots/volcano.png`) are moved to `data-artifact-src` so the
 * browser does not issue unauthenticated requests before `MarkdownView` hydrates
 * them via `client.getArtifact()`.
 */
import DOMPurify from 'dompurify';
import { marked } from 'marked';

marked.setOptions({
  gfm: true,
  breaks: false,
});

/**
 * Returns true when an image `src` points to a workspace-relative artifact path
 * rather than an external URL, data/blob URI, anchor, or root-relative path.
 */
function isRelativeArtifactSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (/^(https?:|data:|blob:|mailto:|#|\/)/i.test(trimmed)) return false;
  return true;
}

/**
 * Parses Markdown into sanitized HTML.
 *
 * Pass `{ deferRelativeImages: true }` when rendering job-scoped documents
 * (reports, iteration summaries, findings) so relative plot paths can be fetched
 * with Bearer authentication instead of failing with HTTP 401/404.
 */
export function renderMarkdown(
  source: string,
  options?: { deferRelativeImages?: boolean },
): string {
  const html = marked.parse(source, { async: false });
  const sanitized = DOMPurify.sanitize(typeof html === 'string' ? html : '');
  if (!options?.deferRelativeImages || typeof DOMParser === 'undefined') {
    return sanitized;
  }

  const doc = new DOMParser().parseFromString(sanitized, 'text/html');
  const images = doc.querySelectorAll('img[src]');
  for (const img of images) {
    const src = img.getAttribute('src') || '';
    if (isRelativeArtifactSrc(src)) {
      img.setAttribute('data-artifact-src', src);
      img.removeAttribute('src');
    }
  }
  return doc.body.innerHTML;
}

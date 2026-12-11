/**
 * Fetch-based Server-Sent Events (SSE) parser for OpenScientist job streams (F0.2).
 *
 * Uses `fetch()` + `ReadableStream` rather than browser `EventSource` so we can
 * send `Authorization: Bearer ...` and `Last-Event-ID` headers without leaking
 * credentials into query strings.
 */
import { ApiError } from './http';
import type { KnowledgeUpdatedCounts, KnowledgeUpdatedEvent } from './types/knowledge';
import type { JobEvent } from './types/pipeline';

export interface StreamEventsOptions {
  baseUrl: string;
  apiKey: string;
  jobId: string;
  /** When true, holds the connection open for live events; when false, replays history and closes. */
  follow: boolean;
  /** Replay only persisted events with `seq > afterSeq`. */
  afterSeq?: number;
  /** Sent as the standard `Last-Event-ID` resume header on reconnects. */
  lastEventId?: number;
  signal: AbortSignal;
  onOpen?: () => void;
  onEvent: (event: JobEvent) => void;
  /** Fires specifically for ephemeral `knowledge_updated` delta frames (also forwarded to `onEvent`). */
  onKnowledgeUpdated?: (update: KnowledgeUpdatedEvent) => void;
  /** Fires on SSE comment lines (`: keepalive`) used to keep proxies from timing out idle streams. */
  onKeepalive?: () => void;
}

/** Defensively normalizes the numeric counts block inside a `knowledge_updated` frame. */
function parseCounts(raw: unknown): KnowledgeUpdatedCounts {
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    hypotheses: num(rec.hypotheses),
    findings: num(rec.findings),
    literature: num(rec.literature),
    iteration_summaries: num(rec.iteration_summaries),
    visualizations: num(rec.visualizations),
    actions: num(rec.actions),
  };
}

/**
 * Streams Server-Sent Events from `GET /api/v1/jobs/{job_id}/events` until the
 * server closes the stream or `opts.signal` is aborted.
 */
export async function streamJobEvents(opts: StreamEventsOptions): Promise<void> {
  const base = opts.baseUrl.trim().replace(/\/+$/, '') || '/api/v1';
  const qs = new URLSearchParams();
  qs.set('follow', String(opts.follow));
  if (opts.afterSeq != null && opts.afterSeq > 0) {
    qs.set('after_seq', String(opts.afterSeq));
  }

  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
  };
  if (opts.apiKey.trim()) {
    headers.Authorization = `Bearer ${opts.apiKey.trim()}`;
  }
  if (opts.lastEventId != null && opts.lastEventId >= 0) {
    headers['Last-Event-ID'] = String(opts.lastEventId);
  }

  const res = await fetch(
    `${base}/jobs/${encodeURIComponent(opts.jobId)}/events?${qs.toString()}`,
    {
      headers,
      signal: opts.signal,
    },
  );

  if (!res.ok) {
    const ct = res.headers.get('content-type') || '';
    const body = ct.includes('application/json')
      ? await res.json().catch(() => null)
      : await res.text().catch(() => '');
    const msg =
      body && typeof body === 'object' && 'detail' in body && typeof body.detail === 'string'
        ? body.detail
        : `Event stream error (HTTP ${res.status})`;
    throw new ApiError(res.status, msg, body);
  }

  opts.onOpen?.();

  if (!res.body) return;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  let eventId: string | null = null;
  let eventName: string | null = null;
  let dataLines: string[] = [];

  /** Flushes accumulated SSE `id`/`event`/`data` lines on each blank-line frame boundary. */
  const dispatchFrame = () => {
    if (dataLines.length === 0) {
      eventId = null;
      eventName = null;
      return;
    }
    const rawData = dataLines.join('\n');
    try {
      const parsed = JSON.parse(rawData) as Record<string, unknown>;
      const resolvedEvent =
        typeof parsed.event === 'string' && parsed.event
          ? parsed.event
          : eventName ?? 'event';

      // `knowledge_updated` is an ephemeral live delta (seq=0) emitted alongside
      // persisted milestone events so discovery panels know which slices to refetch.
      if (resolvedEvent === 'knowledge_updated') {
        const update: KnowledgeUpdatedEvent = {
          job_id: typeof parsed.job_id === 'string' ? parsed.job_id : opts.jobId,
          ts: typeof parsed.ts === 'string' ? parsed.ts : new Date().toISOString(),
          status: typeof parsed.status === 'string' ? parsed.status : 'running',
          current_iteration:
            typeof parsed.current_iteration === 'number' ? parsed.current_iteration : 0,
          agent_status: typeof parsed.agent_status === 'string' ? parsed.agent_status : null,
          changed: Array.isArray(parsed.changed) ? parsed.changed.map(String) : [],
          counts: parseCounts(parsed.counts),
        };
        opts.onKnowledgeUpdated?.(update);

        const evt: JobEvent = {
          seq: 0,
          ts: update.ts,
          job_id: update.job_id,
          event: 'knowledge_updated',
          hook: null,
          plugin: null,
          revision_round: null,
          ephemeral: true,
          data: {
            status: update.status,
            current_iteration: update.current_iteration,
            agent_status: update.agent_status,
            changed: update.changed,
            counts: update.counts,
          },
        };
        opts.onEvent(evt);
        return;
      }

      const seq =
        typeof parsed.seq === 'number'
          ? parsed.seq
          : eventId != null && /^\d+$/.test(eventId)
            ? Number(eventId)
            : 0;
      const evt: JobEvent = {
        seq,
        ts: typeof parsed.ts === 'string' ? parsed.ts : new Date().toISOString(),
        job_id: typeof parsed.job_id === 'string' ? parsed.job_id : opts.jobId,
        event: resolvedEvent,
        hook: (typeof parsed.hook === 'string' ? parsed.hook : null) as JobEvent['hook'],
        plugin: typeof parsed.plugin === 'string' ? parsed.plugin : null,
        revision_round:
          typeof parsed.revision_round === 'number' ? parsed.revision_round : null,
        data:
          parsed.data && typeof parsed.data === 'object'
            ? (parsed.data as Record<string, unknown>)
            : {},
        ephemeral: seq === 0 && eventId == null,
      };
      opts.onEvent(evt);
    } catch {
      // Ignore malformed non-JSON frames so a single bad line never kills the stream.
    } finally {
      eventId = null;
      eventName = null;
      dataLines = [];
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx).replace(/\r$/, '');
        buffer = buffer.slice(newlineIdx + 1);

        if (line === '') {
          dispatchFrame();
        } else if (line.startsWith(':')) {
          opts.onKeepalive?.();
        } else {
          const colonIdx = line.indexOf(':');
          const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
          const rawVal = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
          // Per SSE spec, strip at most one leading space after the field colon.
          const val = rawVal.startsWith(' ') ? rawVal.slice(1) : rawVal;

          if (field === 'id') {
            eventId = val;
          } else if (field === 'event') {
            eventName = val;
          } else if (field === 'data') {
            dataLines.push(val);
          }
        }

        newlineIdx = buffer.indexOf('\n');
      }
    }
    if (dataLines.length > 0) {
      dispatchFrame();
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Consensus answer card and dataset file chips for the Discovery Dashboard (M3.2).
 */
import type { JobKnowledgeResponse } from '../../../api/types/knowledge';
import { MarkdownView } from '../../MarkdownView';

export interface DiscoveryOverviewMetaProps {
  jobId: string;
  knowledge: JobKnowledgeResponse | null;
}

/** Renders the synthesized `consensus_answer` (Markdown) and attached dataset filename chips. */
export function DiscoveryOverviewMeta({ jobId, knowledge }: DiscoveryOverviewMetaProps) {
  const rawFiles = knowledge?.data_summary?.files;
  const dataFiles = Array.isArray(rawFiles) ? rawFiles.map(String) : [];
  // const fileSizeMb =
  //   typeof knowledge?.data_summary?.file_size_mb === 'number'
  //     ? knowledge.data_summary.file_size_mb
  //     : null;

  if (!knowledge?.consensus_answer && dataFiles.length === 0) {
    return null;
  }

  return (
    <>
      {knowledge?.consensus_answer && (
        <div className="card card-pad stack" style={{ gap: 6 }}>
          <div className="section-label" style={{ marginBottom: 0 }}>
            Consensus Answer
          </div>
          <MarkdownView content={knowledge.consensus_answer} jobId={jobId} />
        </div>
      )}

      {/* {dataFiles.length > 0 && (
        <div className="row text-xs muted" style={{ gap: 6 }}>
          <span className="section-label" style={{ marginBottom: 0 }}>
            Dataset:
          </span>
          {dataFiles.map((file) => (
            <span key={file} className="badge badge-neutral">
              {file}
            </span>
          ))}
          {fileSizeMb != null && <span className="mono subtle">{fileSizeMb} MB</span>}
        </div>
      )} */}
    </>
  );
}

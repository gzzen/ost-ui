/**
 * Drag-and-drop & file-picker attachment field for job datasets (New Jobs page).
 */
import { useRef, useState } from 'react';
import { Paperclip, Upload, X } from 'lucide-react';
import '../../styles/features/new-job.css';
import { formatBytes } from '../../utils/format';

export interface DataFilesFieldProps {
  files: readonly File[];
  onAddFiles: (incoming: FileList | File[]) => void;
  onRemoveFile: (index: number) => void;
}

/** Compact dropzone and removable file chips for optional multipart `data_files` uploads. */
export function DataFilesField({ files, onAddFiles, onRemoveFile }: DataFilesFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length > 0) onAddFiles(e.dataTransfer.files);
        }}
      >
        <Upload size={14} className="muted" />
        <span className="text-xs muted">
          Attach data files (CSV, TSV, JSON, etc.) — drop here or click to browse
        </span>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files) onAddFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <div className="file-chip-list">
          {files.map((file, idx) => (
            <div key={`${file.name}-${file.size}-${idx}`} className="file-chip">
              <Paperclip size={12} className="muted" />
              <span className="mono">{file.name}</span>
              <span className="subtle">{formatBytes(file.size)}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 20, padding: '0 3px' }}
                onClick={() => onRemoveFile(idx)}
                aria-label={`Remove ${file.name}`}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

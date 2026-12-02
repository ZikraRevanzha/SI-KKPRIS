import { useId, type ChangeEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { Badge, ProgressBar } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { components } from '@/api/schema';

type StatusAnggota = components['schemas']['StatusAnggotaEnum'];
type StatusPengajuanResign = components['schemas']['StatusPengajuanResignEnum'];
type StatusKliringResign = components['schemas']['StatusKliringResignEnum'];

export function StatusAnggotaBadge({
  status,
  label,
}: {
  status: StatusAnggota;
  label?: string;
}) {
  if (status === 'AKTIF') {
    return <Badge variant="success">{label ?? 'Aktif'}</Badge>;
  }
  if (status === 'PROSES_RESIGN') {
    return <Badge variant="warning">{label ?? 'Proses Resign'}</Badge>;
  }
  return <Badge variant="danger">{label ?? 'Non-Aktif Keluar'}</Badge>;
}

export function StatusPengajuanResignBadge({
  status,
  label,
}: {
  status: StatusPengajuanResign;
  label?: string;
}) {
  if (status === 'DISETUJUI_KELUAR') {
    return <Badge variant="success">{label ?? 'Disetujui Keluar'}</Badge>;
  }
  if (status === 'MENUNGGU_VERIFIKASI') {
    return <Badge variant="warning">{label ?? 'Menunggu Verifikasi'}</Badge>;
  }
  return <Badge variant="danger">{label ?? 'Ditolak'}</Badge>;
}

export function StatusKliringBadge({
  status,
  label,
}: {
  status: StatusKliringResign;
  label?: string;
}) {
  if (status === 'SELESAI_KLIRING' || status === 'HAK_PENGEMBALIAN') {
    return <Badge variant="success">{label ?? status}</Badge>;
  }
  if (status === 'WAJIB_SETOR_PELUNASAN') {
    return <Badge variant="danger">{label ?? status}</Badge>;
  }
  return <Badge variant="info">{label ?? status}</Badge>;
}

export interface FileDropzoneProps {
  id?: string;
  label: string;
  helperText: string;
  accept?: string;
  file: File | null;
  error?: string | null;
  disabled?: boolean;
  uploadProgress?: number | null;
  onFileChange: (file: File | null) => void;
}

/**
 * Area unggah berkas aksesibel dengan input file .sr-only (bukan display:none)
 * agar fokus keyboard dan pembaca layar tetap bekerja sesuai modern-web-guidance/forms.
 */
export function FileDropzone({
  id: propId,
  label,
  helperText,
  accept = '.pdf,.jpg,.jpeg,.png',
  file,
  error,
  disabled = false,
  uploadProgress = null,
  onFileChange,
}: FileDropzoneProps) {
  const autoId = useId();
  const inputId = propId ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const dipilih = event.target.files?.[0] ?? null;
    onFileChange(dipilih);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>

      <div
        className={cn(
          'relative rounded-lg border-2 border-dashed bg-surface-subtle p-4 transition-colors duration-150',
          'focus-within:border-brand focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand',
          error ? 'border-status-danger bg-status-danger-bg' : 'border-border-strong',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <input
          id={inputId}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleChange}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : hintId}
          className="sr-only"
        />

        {file ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                <p id={hintId} className="text-xs text-ink-muted">
                  {(file.size / 1024).toFixed(1)} KB · Siap diunggah
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor={inputId}
                className={cn(
                  'inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border-input bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-subtle',
                  disabled && 'pointer-events-none',
                )}
              >
                Ganti
              </label>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onFileChange(null)}
                aria-label={`Hapus berkas ${file.name}`}
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary hover:bg-status-danger-bg hover:text-status-danger disabled:cursor-not-allowed"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <label
            htmlFor={inputId}
            className={cn(
              'flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 text-center',
              disabled && 'pointer-events-none',
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-medium text-ink">
              Pilih berkas (PDF, JPG, atau PNG)
            </span>
            <span id={hintId} className="text-xs text-ink-muted">
              {helperText}
            </span>
          </label>
        )}

        {uploadProgress !== null && (
          <div className="mt-3">
            <ProgressBar value={uploadProgress} label="Progres unggah berkas" />
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}

import { AlertCircle, CheckCircle2, Loader2, Upload } from 'lucide-react';
import { useId, useState, type ChangeEvent } from 'react';

interface UploadZoneProps {
  label: string;
  hint: string;
  /** Uploaded file name, if any. */
  fileName: string | null;
  accept: string;
  /** Upload the file; resolve when done, reject with a user-facing message. */
  onFile: (file: File) => Promise<void>;
  /** Validation error from the form (e.g. "required"). */
  error?: string;
  replaceLabel: string;
  uploadingLabel: string;
}

/**
 * Upload zone — dashed border while empty; successSoft with the file name once uploaded.
 * A real file input (keyboard and screen-reader friendly) under a styled label.
 */
export function UploadZone({ label, hint, fileName, accept, onFile, error, replaceLabel, uploadingLabel }: UploadZoneProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const shownError = uploadError ?? error;
  const describedBy = `${id}-hint${shownError ? ` ${id}-error` : ''}`;

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setUploadError(null);
    try {
      await onFile(file);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const done = Boolean(fileName) && !busy;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={`flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-[1.5px] p-5 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
          done
            ? 'border-status-success bg-status-success-soft'
            : shownError
              ? 'border-dashed border-status-danger bg-surface'
              : 'border-dashed border-fg-tertiary bg-surface hover:border-accent'
        }`}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-5 animate-spin text-fg-secondary" />
        ) : done ? (
          <CheckCircle2 aria-hidden className="size-5 text-status-success" />
        ) : (
          <Upload aria-hidden className="size-5 text-accent" strokeWidth={1.75} />
        )}
        <span className="text-body-s-medium text-fg">{label}</span>
        <span className={`text-caption break-all ${done ? 'text-status-success' : 'text-fg-secondary'}`}>
          {busy ? uploadingLabel : done ? `${fileName} · ${replaceLabel}` : hint}
        </span>
        <input
          id={id}
          type="file"
          accept={accept}
          onChange={onChange}
          disabled={busy}
          aria-describedby={describedBy}
          aria-invalid={shownError ? true : undefined}
          className="sr-only"
        />
      </label>
      <span id={`${id}-hint`} className="sr-only">
        {hint}
      </span>
      {shownError && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-caption text-status-danger">
          <AlertCircle aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
          {shownError}
        </p>
      )}
    </div>
  );
}

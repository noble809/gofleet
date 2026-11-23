import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

interface InlineStatusProps {
  /** neutral = in progress (spinner); info = a note. */
  tone: 'success' | 'danger' | 'neutral' | 'info';
  text: string;
}

/** Availability / error banner. Always icon + text, never colour alone. */
export function InlineStatus({ tone, text }: InlineStatusProps) {
  const styles = {
    success: 'bg-status-success-soft text-status-success',
    danger: 'bg-status-danger-soft text-status-danger',
    neutral: 'bg-subtle text-fg-secondary',
    info: 'bg-subtle text-fg',
  }[tone];
  const Icon = { success: CheckCircle2, danger: AlertCircle, neutral: Loader2, info: Info }[tone];
  return (
    <p className={`flex items-start gap-2 rounded-control px-4 py-3 text-body-s-medium ${styles}`}>
      <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${tone === 'neutral' ? 'animate-spin' : ''}`} strokeWidth={2} />
      {text}
    </p>
  );
}

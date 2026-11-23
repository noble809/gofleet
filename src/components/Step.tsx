import { Check } from 'lucide-react';
import { Link } from 'react-router';

export type StepState = 'done' | 'current' | 'upcoming';

interface StepProps {
  state: StepState;
  number: number;
  label: string;
  /** Done steps link back so the customer can change them. */
  to?: string;
  /** Screen-reader text for the state, e.g. "completed". */
  stateLabel?: string;
}

/** Step indicator — Done (gold dot + check), Current (ink dot), Upcoming (outlined). */
export function Step({ state, number, label, to, stateLabel }: StepProps) {
  const dot = {
    done: 'bg-accent text-on-accent border-accent',
    current: 'bg-action text-on-action border-action',
    upcoming: 'bg-transparent text-fg-secondary border-divider',
  }[state];

  const content = (
    <>
      <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-pill border-[1.5px] text-body-s-medium ${dot}`}>
        {state === 'done' ? <Check className="size-4" strokeWidth={2.25} /> : number}
      </span>
      <span className={`text-body-s-medium ${state === 'upcoming' ? 'text-fg-secondary' : 'text-fg'}`}>
        {label}
        {stateLabel && <span className="sr-only"> ({stateLabel})</span>}
      </span>
    </>
  );

  if (to && state === 'done') {
    return (
      <Link to={to} className="flex items-center gap-2.5 rounded-control hover:underline">
        {content}
      </Link>
    );
  }
  return (
    <span className="flex items-center gap-2.5" aria-current={state === 'current' ? 'step' : undefined}>
      {content}
    </span>
  );
}

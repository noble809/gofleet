import type { ReactNode } from 'react';

interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
}

/** Dashboard figure: icon, big number (Price/L), label. */
export function StatTile({ label, value, hint, icon }: StatTileProps) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-divider bg-surface p-5">
      <span aria-hidden className="flex size-10 items-center justify-center rounded-md bg-accent-soft text-fg-accent [&>svg]:size-5">
        {icon}
      </span>
      <p className="text-price-l text-fg">{value}</p>
      <div>
        <p className="text-body-s-medium text-fg">{label}</p>
        {hint && <p className="text-caption text-fg-secondary">{hint}</p>}
      </div>
    </div>
  );
}

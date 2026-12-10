import type { RowAccess } from '@/api/types';

/** True for a row a «بياناته فقط» employee may only look at: its task now belongs to someone else (D2). */
export const isReadOnlyRow = (row?: { access?: RowAccess } | null): boolean => row?.access === 'read_only';

/** «نُقلت إلى {name}»: shown on a read-only row, in place of its action buttons (TP7.7). */
const MovedToLabel = ({ name, className = '' }: { name?: string | null; className?: string }) => (
  <span
    className={`inline-flex shrink-0 items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-bold text-text-secondary whitespace-nowrap ${className}`}
    data-testid="moved-to-label"
  >
    {`نُقلت إلى ${name || '—'}`}
  </span>
);

export default MovedToLabel;

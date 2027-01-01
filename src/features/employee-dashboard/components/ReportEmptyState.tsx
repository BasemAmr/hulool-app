import React from 'react';
import { Inbox } from 'lucide-react';
import type { ReportPeriod } from '../api/employeeDashboardQueries';

/**
 * Shown inside a report card when the chosen period has no data (for example on the first
 * days of a new month). Before this the card drew a grey disc with no text, which looked
 * like a chart that had failed to load.
 */
export const ReportEmptyState: React.FC<{ message: string; period: ReportPeriod; onShowAll: () => void }> = ({
  message,
  period,
  onShowAll,
}) => (
  <div
    style={{ color: 'var(--token-report-card-subtext)' }}
    className="flex flex-col items-center justify-center gap-1.5 py-5 text-center"
  >
    <Inbox size={28} className="opacity-60" />
    <p className="text-xs font-bold">{message}</p>
    {period === 'current_month' && (
      <button
        type="button"
        onClick={onShowAll}
        className="text-[11px] font-bold text-primary underline underline-offset-2 cursor-pointer"
      >
        عرض جميع البيانات
      </button>
    )}
  </div>
);

export default ReportEmptyState;

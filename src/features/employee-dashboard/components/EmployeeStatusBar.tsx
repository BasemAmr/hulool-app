import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import TaskStatusCards from '@/features/dashboard/components/TaskStatusCards';
import type { StatusCardKey } from '@/features/dashboard/components/TaskStatusCards';
import { useEmployeeDashboard } from '../api/employeeDashboardQueries';

// F6: the cards open the employee's own tasks page, never an admin page. The two money cards have no
// employee page to open, so they are plain cards (null = not a link).
const EMPLOYEE_CARD_STATUS: Partial<Record<StatusCardKey, string>> = {
  new: 'New',
  deferred: 'Deferred',
  pending_review: 'Pending Review',
  completed: 'Completed',
  late: 'Late',
};

const employeeCardLink = (key: StatusCardKey): string | null => {
  const status = EMPLOYEE_CARD_STATUS[key];
  return status ? `/employee/tasks?status=${encodeURIComponent(status)}` : null;
};

/**
 * Bottom bar of the employee layout, shown when the `status_bar` switch is on. Counts and amounts come
 * from /employees/me/dashboard `task_stats`. Same query key as the dashboard page, so on that page the
 * two share one request.
 */
const EmployeeStatusBar = () => {
  const { data, isLoading } = useEmployeeDashboard();
  const stats = data?.task_stats;
  // Starts collapsed on a phone, where the open bar takes about a quarter of the screen, and open on desktop.
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  );
  // No stats after loading means the request failed: say so rather than show zeros as if they were counts.

  return (
    <div
      className="flex-shrink-0 border-t border-border-default bg-bg-surface"
      dir="rtl"
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-text-secondary hover:text-text-primary cursor-pointer"
      >
        {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        <span>{collapsed ? 'عرض إحصائيات المهام' : 'إخفاء إحصائيات المهام'}</span>
      </button>
      {collapsed ? null : (
      <div className="px-4 pt-1 pb-1 [&>div]:mb-2 max-h-[45vh] overflow-y-auto">
      {!isLoading && !stats ? (
        <p className="text-xs text-text-secondary m-0 pb-2">تعذر تحميل إحصائيات المهام</p>
      ) : (
        <TaskStatusCards
          isLoading={isLoading}
          stats={{
            new_tasks: stats?.new_tasks ?? 0,
            deferred_tasks: stats?.deferred_tasks ?? 0,
            pending_review_tasks: stats?.pending_review ?? 0,
            completed_tasks: stats?.completed_tasks ?? 0,
            late_tasks: stats?.late_tasks ?? 0,
            total_unpaid_amount: stats?.outstanding_amount ?? 0,
          }}
          totalPaidAmount={stats?.paid_amount ?? 0}
          buildLink={employeeCardLink}
        />
      )}
      </div>
      )}
    </div>
  );
};

export default EmployeeStatusBar;

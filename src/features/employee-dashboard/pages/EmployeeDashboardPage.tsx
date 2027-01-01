import { useEffect, useState } from 'react';
import { applyPageBackground } from '@/shared/utils/backgroundUtils';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useEmployeeDashboard } from '@/features/employee-dashboard/api/employeeDashboardQueries';
import RecentTasksPanel from '../components/RecentTasksPanel';
import RecentClientsReceivablesPanel from '../components/RecentClientsReceivablesPanel';
import EmployeeReportsPanel from '../components/EmployeeReportsPanel';
import { Spinner } from '@/shared/ui/shadcn/spinner';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/shadcn/alert';

/**
 * EmployeeDashboardPage - Redesigned 3-column dashboard for employee users
 * 
 * Layout:
 * - Column 1: Employee Reporting Panel (Treasury Accounts & Tasks Reports with Pie Charts & Filters)
 * - Column 2: Recent Tasks Column (1.25x typography scaling, without TreasuryAccountSelectorWidget)
 * - Column 3: Client Receivables Column (1.25x typography scaling)
 */
const EmployeeDashboardPage = () => {
  const user = useAuthStore((state) => state.user);
  const [selectedMonth, setSelectedMonth] = useState<number | undefined>(undefined);
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);
  const { data: ledgerData, isLoading, error } = useEmployeeDashboard(selectedMonth, selectedYear);

  useEffect(() => {
    applyPageBackground('employee-dashboard');
  }, []);

  if (isLoading) {
    return (
      <div className="w-full p-2">
        <div className="flex justify-center items-center" style={{ minHeight: '50vh' }}>
          <Spinner>
            <span className="sr-only">جاري التحميل...</span>
          </Spinner>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full p-2">
        <Alert variant="destructive">
          <AlertTitle>خطأ في تحميل البيانات</AlertTitle>
          <AlertDescription>{error.message || 'حدث خطأ أثناء تحميل بيانات لوحة التحكم'}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    // The fixed one-screen height only makes sense for the three side-by-side columns (md and up).
    // On a phone the panels stack, and the same fixed height split between them cropped every
    // panel to about a third of a screen: report cards showed only their headers and the
    // receivables table was squeezed. Below md each panel now takes the height it needs.
    <div className="w-full px-2 pb-2 md:h-screen md:overflow-visible">
      {/* Main Dashboard Panels - 3 Columns */}
      <div className="relative grid grid-cols-1 md:grid-cols-[0.8fr_0.9fr_1.3fr] gap-3 md:h-[calc(100vh-80px)] md:overflow-visible">
        {/* Column 1: Reporting Features Panel (Treasury & Tasks Reports) */}
        <div className="mb-2 md:h-full md:overflow-hidden">
          <EmployeeReportsPanel />
        </div>

        {/* Column 2: Recent Tasks Column */}
        <div className="relative z-10 mb-2 flex flex-col gap-2 md:h-full">
          {ledgerData && (
            <RecentTasksPanel tasks={ledgerData.recent_tasks || []} />
          )}
        </div>

        {/* Column 3: Recent Receivables Column */}
        <div className="mb-2 md:h-full md:overflow-hidden">
          <RecentClientsReceivablesPanel />
        </div>
      </div>
    </div>
  );
};

export default EmployeeDashboardPage;

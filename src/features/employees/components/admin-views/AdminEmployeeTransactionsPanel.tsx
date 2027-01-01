// Admin view of employee transactions panel - Monthly ledger with infinite scroll
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MoreHorizontal, Download, ChevronDown } from 'lucide-react';
import apiClient from '@/api/client';
import { formatDate } from '@/shared/utils/dateUtils';
import { serialLabel } from '@/shared/serial/serialNumber';
import { exportService } from '@/services/export/ExportService';
import type { EmployeeStatementReportData } from '@/services/export/exportTypes';
import {
  ShadcnSelect as Select,
  ShadcnSelectContent as SelectContent,
  ShadcnSelectItem as SelectItem,
  ShadcnSelectTrigger as SelectTrigger,
  ShadcnSelectValue as SelectValue,
} from '@/shared/ui/shadcn/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/shadcn/dropdown-menu';

interface AdminEmployeeTransactionsPanelProps {
  employeeId: number;
  employeeName?: string;
}

interface MonthlyTransaction {
  id: number;
  date: string;
  description: string;
  from_account: string;
  to_account: string;
  debit: number;
  credit: number;
  amount: number;
  running_balance: number;
  direction: 'income' | 'expense' | null;
  transaction_type: string;
  reference_type: string | null;
  reference_id: string | null;
  /** Number of the receipt/payment voucher; null for rows that are not vouchers. */
  voucher_serial?: number | null;
  client_name: string | null;
  client_phone: string | null;
}

interface OpeningBalance {
  total_debit: number;
  total_credit: number;
  balance: number;
  description: string;
}

interface MonthlySummary {
  period_income: number;
  period_expenses: number;
  net_change: number;
  closing_balance: number;
  total_to_date_income: number;
  total_to_date_expenses: number;
  total_to_date_debit?: number;
  total_to_date_credit?: number;
  balance_due: number;
}

interface MonthlyLedgerData {
  period: {
    month: number;
    year: number;
    month_name: string;
  };
  opening_balance: OpeningBalance;
  transactions: MonthlyTransaction[];
  summary: MonthlySummary;
}

const AdminEmployeeTransactionsPanel: React.FC<AdminEmployeeTransactionsPanelProps> = ({ employeeId, employeeName }) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [visibleTransactions, setVisibleTransactions] = useState(20);
  const [isAutoLoading, setIsAutoLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [maxClientWidth, setMaxClientWidth] = useState(100);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const clientCellsRef = useRef<Map<number, HTMLTableCellElement>>(new Map());

  const arabicMonths = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const yearOptions = Array.from({ length: 11 }, (_, i) => 2020 + i);

  // Fetch monthly ledger using admin endpoint
  const { data: ledgerData, isLoading } = useQuery({
    queryKey: ['admin', 'employee', employeeId, 'dashboard', selectedMonth, selectedYear],
    queryFn: async (): Promise<MonthlyLedgerData> => {
      const response = await apiClient.get(`/employees/${employeeId}/dashboard`, {
        params: { month: selectedMonth, year: selectedYear }
      });
      return response.data;
    },
    staleTime: 1 * 60 * 1000,
    refetchInterval: 30000,
  });

  // Reset visible count when month/year changes
  useEffect(() => {
    setVisibleTransactions(20);
  }, [selectedMonth, selectedYear]);

  // Calculate max client column width dynamically
  useEffect(() => {
    const maxWidth = Array.from(clientCellsRef.current.values()).reduce((max, cell) => {
      return Math.max(max, cell.offsetWidth);
    }, 100);
    setMaxClientWidth(Math.min(maxWidth + 100, 350)); // Cap at 350px (max + 45px)
  }, [visibleTransactions]);

  // Auto-load more when scrolled to bottom or table doesn't fill container
  useEffect(() => {
    const checkAndLoadMore = () => {
      if (!scrollContainerRef.current || !tableRef.current || isAutoLoading) return;

      const container = scrollContainerRef.current;
      const table = tableRef.current;
      const transactions = ledgerData?.transactions || [];
      const hasMore = transactions.length > visibleTransactions;

      if (!hasMore) return;

      // Check if scrolled near bottom (within 200px)
      const isNearBottom =
        container.scrollHeight - (container.scrollTop + container.clientHeight) < 200;

      // Check if table height < container height (room for more)
      const tableHeight = table.offsetHeight;
      const containerHeight = container.clientHeight;
      const hasSpace = tableHeight < containerHeight - 100;

      if ((isNearBottom || hasSpace) && !isAutoLoading) {
        setIsAutoLoading(true);
        setTimeout(() => {
          setVisibleTransactions((prev) => prev + 20);
          setIsAutoLoading(false);
        }, 300);
      }
    };

    const scrollListener = () => checkAndLoadMore();
    const resizeListener = () => checkAndLoadMore();

    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', scrollListener);
      window.addEventListener('resize', resizeListener);
      // Initial check
      checkAndLoadMore();
    }

    return () => {
      if (container) {
        container.removeEventListener('scroll', scrollListener);
        window.removeEventListener('resize', resizeListener);
      }
    };
  }, [ledgerData, visibleTransactions, isAutoLoading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(Math.abs(amount));
  };

  const getTransactionTypeLabel = (transactionType: string | null | undefined, direction: 'income' | 'expense' | null): string => {
    if (!transactionType) return direction === 'income' ? 'سند قبض' : 'سند صرف';

    // All types map to either سند صرف (payout) or سند قبض (repayment) based on direction
    // Income direction = سند قبض (company paying employee)
    // Expense direction = سند صرف (employee paying company)
    return direction === 'income' ? 'سند قبض' : 'سند صرف';
  };

  const handleMonthChange = (value: string) => {
    setSelectedMonth(parseInt(value, 10));
  };

  const handleYearChange = (value: string) => {
    setSelectedYear(parseInt(value, 10));
  };

  const handleExport = async () => {
    if (!ledgerData || isExporting) return;

    setIsExporting(true);
    try {
      const exportData: EmployeeStatementReportData = {
        employeeId,
        employeeName: employeeName || 'الموظف',
        period: ledgerData.period,
        openingBalance: {
          total_debit: ledgerData.opening_balance.total_debit,
          total_credit: ledgerData.opening_balance.total_credit,
          balance: ledgerData.opening_balance.balance,
        },
        transactions: ledgerData.transactions.map(t => ({
          id: t.id,
          date: t.date,
          description: t.description,
          amount: t.amount,
          running_balance: t.running_balance,
          direction: t.direction,
          transaction_type: t.transaction_type,
          client_name: t.client_name,
          serial: serialLabel({ voucher_serial: t.voucher_serial, related_object_type: t.reference_type, related_object_id: t.reference_id }),
        })),
        summary: {
          period_income: ledgerData.summary.period_income,
          period_expenses: ledgerData.summary.period_expenses,
          closing_balance: ledgerData.summary.closing_balance,
          total_to_date_income: ledgerData.summary.total_to_date_income,
          total_to_date_expenses: ledgerData.summary.total_to_date_expenses,
        },
      };

      await exportService.exportEmployeeStatement(exportData);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAll = async () => {
    if (isExporting) return;

    setIsExporting(true);
    try {
      // First request to get total_pages and summary
      const firstResponse = await apiClient.get(`/employees/${employeeId}/payouts`, {
        params: { page: 1, per_page: 100 }
      });
      const firstData = firstResponse.data;
      const totalPages = firstData?.pagination?.total_pages || 1;
      const summaryData = firstData?.data?.summary || {};

      // Collect all transactions from all pages
      let allTransactions = [...(firstData?.data?.transactions || [])];

      // Fetch remaining pages if any
      for (let page = 2; page <= totalPages; page++) {
        const response = await apiClient.get(`/employees/${employeeId}/payouts`, {
          params: { page, per_page: 100 }
        });
        const pageTransactions = response.data?.data?.transactions || [];
        allTransactions = [...allTransactions, ...pageTransactions];
      }

      if (allTransactions.length === 0) {
        throw new Error('No transaction data available');
      }

      // Map transactions - API returns debit/credit, not amount/direction
      // Transactions are already sorted DESC, reverse for running balance calculation
      const sortedTransactions = [...allTransactions].reverse();
      let runningBalance = 0;

      const transactionsWithBalance = sortedTransactions.map((t: any) => {
        const debit = parseFloat(t.debit || 0);
        const credit = parseFloat(t.credit || 0);
        const amount = debit > 0 ? debit : credit;
        const direction = debit > 0 ? 'income' : 'expense';

        // Update running balance (debit = income for employee, credit = expense)
        runningBalance += debit - credit;

        return {
          id: t.id,
          date: t.transaction_date || t.date || t.created_at,
          description: t.task_name || t.description || '',
          amount: amount,
          running_balance: runningBalance,
          direction: direction as 'income' | 'expense',
          transaction_type: t.transaction_type || '',
          client_name: t.client_name || null,
          serial: serialLabel(t),
        };
      });

      // Keep chronological order (oldest first) for export
      const finalTransactions = transactionsWithBalance;

      const exportData: EmployeeStatementReportData = {
        employeeId,
        employeeName: employeeName || 'الموظف',
        period: { month: 0, year: 0, month_name: 'جميع الفترات' },
        openingBalance: {
          total_debit: 0,
          total_credit: 0,
          balance: 0,
        },
        transactions: finalTransactions,
        summary: {
          period_income: summaryData?.total_earned || 0,
          period_expenses: summaryData?.total_expenses || 0,
          closing_balance: summaryData?.balance_due || 0,
          total_to_date_income: summaryData?.total_earned || 0,
          total_to_date_expenses: summaryData?.total_expenses || 0,
        },
      };

      await exportService.exportEmployeeStatement(exportData);
    } catch (error) {
      console.error('Export all failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center border border-border bg-card shadow-sm">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
      </div>
    );
  }

  const transactions = ledgerData?.transactions || [];
  const summary = ledgerData?.summary || {
    balance_due: 0,
    total_to_date_income: 0,
    total_to_date_expenses: 0,
    total_to_date_debit: 0,
    total_to_date_credit: 0
  };
  const opening_balance = ledgerData?.opening_balance || {
    total_debit: 0,
    total_credit: 0,
    balance: 0,
    description: 'رصيد افتتاحي'
  };

  const displayedTransactions = transactions.slice(0, visibleTransactions);
  const hasMoreTransactions = transactions.length > visibleTransactions;

  return (
    <div className="border border-border bg-card shadow-sm h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-2 border-b border-border-default border-l-4 border-l-[color:var(--token-status-success-text)] bg-bg-surface flex-shrink-0">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <h6 className="m-0 font-bold text-text-primary text-base">مستحقات الموظف</h6>
            <Select value={selectedMonth.toString()} onValueChange={handleMonthChange}>
              <SelectTrigger className="w-[100px] h-7 text-text-primary text-sm">
                <SelectValue placeholder="الشهر" />
              </SelectTrigger>
              <SelectContent>
                {arabicMonths.map((month, index) => (
                  <SelectItem key={index + 1} value={(index + 1).toString()}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedYear.toString()} onValueChange={handleYearChange}>
              <SelectTrigger className="w-[80px] h-7 text-text-primary text-sm">
                <SelectValue placeholder="السنة" />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  disabled={isExporting}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-bg-surface-muted text-text-secondary rounded-md text-sm font-medium border border-border-default hover:bg-bg-surface-hover hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="تصدير إلى Excel"
                >
                  <Download size={14} className={isExporting ? 'animate-pulse' : ''} />
                  <span>{isExporting ? 'جاري...' : 'تصدير'}</span>
                  <ChevronDown size={12} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-right">
                <DropdownMenuItem
                  onClick={handleExport}
                  disabled={!ledgerData}
                  className="cursor-pointer"
                >
                  <Download size={14} className="ml-2" />
                  الشهر الحالي ({arabicMonths[selectedMonth - 1]} {selectedYear})
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleExportAll}
                  className="cursor-pointer"
                >
                  <Download size={14} className="ml-2" />
                  جميع المعاملات
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="text-sm text-text-secondary font-semibold">
              رصيد: {formatCurrency(summary.balance_due)} ر.س
            </span>
          </div>
        </div>
      </div>

      {/* Body - Transactions Table with auto-scroll */}
      <div className="flex-1 overflow-hidden p-0">
        {transactions.length === 0 && opening_balance.balance === 0 ? (
          <div className="flex justify-center items-center h-full">
            <div className="text-center">
              <p className="text-text-primary mb-0 text-sm">لا توجد معاملات مالية</p>
            </div>
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            className="w-full h-full overflow-auto"
          >
            <table ref={tableRef} className="w-full text-sm border-collapse">
              <thead className="sticky top-0 bg-bg-surface-muted z-10">
                <tr>
                  <th className="px-1.5 py-1.5 border border-border-default text-center font-bold" style={{ fontSize: '1rem', width: '80px', minWidth: '80px' }}>
                    الرقم
                  </th>
                  <th className="px-1.5 py-1.5 border border-border-default text-start font-bold text-base" style={{ width: `${maxClientWidth}px`, minWidth: `${maxClientWidth}px` }}>
                    اسم العميل
                  </th>
                  <th className="px-1.5 py-1.5 border border-border-default text-start font-bold text-base" style={{ width: '280px', minWidth: '280px' }}>
                    البيان
                  </th>
                  <th className="text-base px-1.5 py-1.5 border border-border-default text-center font-bold" style={{ width: '70px', minWidth: '70px' }}>
                    المدين
                  </th>
                  <th className="text-base px-1.5 py-1.5 border border-border-default text-center font-bold" style={{ width: '70px', minWidth: '70px' }}>
                    الدائن
                  </th>
                  <th className="text-base px-1.5 py-1.5 border border-border-default text-center font-bold" style={{ width: '80px', minWidth: '80px' }}>
                    الرصيد
                  </th>
                  <th className="px-1.5 py-1.5 border border-border-default text-center font-bold" style={{ fontSize: '1rem', width: '60px', minWidth: '60px' }}>
                    التاريخ
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Opening Balance Row */}
                <tr className="bg-transparent font-bold">
                  <td className="text-base px-1.5 py-1.5 border border-border-default text-center" style={{ width: '80px', minWidth: '80px' }}>-</td>
                  <td className="px-1.5 py-1.5 border border-border-default text-start" style={{ width: `${maxClientWidth}px`, minWidth: `${maxClientWidth}px` }}>-</td>
                  <td className="px-1.5 py-1.5 border border-border-default text-start" style={{ width: '280px', minWidth: '280px' }}>
                    <span
                      className="block font-['Cairo'] font-bold truncate text-xs"
                      style={{ color: 'var(--token-report-card-text, var(--token-text-primary))' }}
                    >
                      {opening_balance.description}
                    </span>
                  </td>
                  <td className={`text-base px-1.5 py-1 border border-border-default text-center font-bold ${opening_balance.total_debit > 0 ? 'employee-debit-cell' : ''
                    }`}>
                    {opening_balance.total_debit > 0 ? formatCurrency(opening_balance.total_debit) : '-'}
                  </td>
                  <td className={`text-base px-1.5 py-1 border border-border-default text-center font-bold ${opening_balance.total_credit > 0 ? 'employee-credit-cell' : ''
                    }`}>
                    {opening_balance.total_credit > 0 ? formatCurrency(opening_balance.total_credit) : '-'}
                  </td>
                  <td className="text-base px-1.5 py-1.5 border border-border-default text-center font-bold">
                    <span className={opening_balance.balance >= 0 ? 'text-status-success-text' : 'text-status-danger-text'}>
                      {formatCurrency(opening_balance.balance)}
                    </span>
                  </td>
                  <td className="text-base px-1.5 py-1.5 border border-border-default text-center" style={{ width: '60px', minWidth: '60px' }}>-</td>
                </tr>

                {/* Transaction Rows */}
                {displayedTransactions.map((transaction, index) => {
                  const bgColor = index % 2 === 0 ? 'bg-transparent' : 'bg-bg-surface-hover';

                  // Determine what to show in client name column (first column)
                  let clientDisplay = transaction.client_name || getTransactionTypeLabel(transaction.transaction_type, transaction.direction);

                  return (
                    <tr key={transaction.id} className={`${bgColor} hover:bg-bg-surface-hover transition-colors`}>
                      <td className="px-1.5 py-1 border border-border-default text-center font-bold" style={{ width: '80px', minWidth: '80px' }}>
                        <span className="text-xs tabular-nums">
                          {serialLabel({ voucher_serial: transaction.voucher_serial, related_object_type: transaction.reference_type, related_object_id: transaction.reference_id })}
                        </span>
                      </td>
                      <td
                        ref={(el) => {
                          if (el) clientCellsRef.current.set(transaction.id, el);
                        }}
                        className="px-1.5 py-1 border border-border-default text-start"
                        style={{ width: `${maxClientWidth}px`, minWidth: `${maxClientWidth}px` }}
                      >
                        <span
                          className="block font-['Cairo'] font-bold truncate text-xs"
                          style={{ color: 'var(--token-report-card-text, var(--token-text-primary))' }}
                        >
                          {clientDisplay}
                        </span>
                      </td>
                      <td className="px-1.5 py-1 border border-border-default text-start" style={{ width: '280px', minWidth: '280px' }}>
                        <span
                          className="block font-['Cairo'] font-bold truncate text-xs"
                          style={{ color: 'var(--token-report-card-text, var(--token-text-primary))' }}
                        >
                          {transaction.description}
                        </span>
                      </td>
                      <td className={`text-base px-1.5 py-1 border border-border-default text-center font-bold employee-debit-cell`}>
                        {transaction.debit > 0 ? formatCurrency(transaction.debit) : '-'}
                      </td>
                      <td className={`text-base px-1.5 py-1 border border-border-default text-center font-bold employee-credit-cell`}>
                        {transaction.credit > 0 ? formatCurrency(transaction.credit) : '-'}
                      </td>
                      <td className="text-base px-1.5 py-1 border border-border-default text-center font-semibold">
                        <span className={transaction.running_balance >= 0 ? 'text-status-success-text' : 'text-status-danger-text'}>
                          {formatCurrency(transaction.running_balance)}
                        </span>
                      </td>
                      <td className="text-base px-1.5 py-1 border border-border-default text-center font-bold" style={{ width: '60px', minWidth: '60px' }}>
                        <span className="text-[10px]">
                          {formatDate(transaction.date)}
                        </span>
                      </td>
                    </tr>
                  );
                })}

                {/* Auto-load indicator */}
                {isAutoLoading && (
                  <tr className="bg-status-info-bg">
                    <td colSpan={7} className="text-base px-1.5 py-2 text-center border border-border-default">
                      <div className="flex items-center justify-center gap-2">
                        <div className="animate-spin h-3 w-3 border-b-2 border-blue-600 rounded-full"></div>
                        <span className="text-text-secondary">جاري التحميل...</span>
                      </div>
                    </td>
                  </tr>
                )}

                {/* Totals Footer Row */}
                <tr className="bg-bg-surface-muted border-t-2 border-gray-400 font-bold">
                  <td className="text-base px-1.5 py-1.5 border border-border-default" style={{ width: '80px', minWidth: '80px' }}>-</td>
                  <td className="px-1.5 py-1.5 border border-border-default" style={{ width: `${maxClientWidth}px`, minWidth: `${maxClientWidth}px` }}>-</td>
                  <td className="px-1.5 py-1.5 border border-border-default text-center font-bold text-base" style={{ width: '280px', minWidth: '280px' }}>
                    الإجماليات
                  </td>
                  <td className={`text-base px-1.5 py-1.5 border border-border-default text-center font-bold employee-debit-cell`}>
                    {formatCurrency(summary.total_to_date_debit ?? 0)}
                  </td>
                  <td className={`text-base px-1.5 py-1.5 border border-border-default text-center font-bold employee-credit-cell`}>
                    {formatCurrency(summary.total_to_date_credit ?? 0)}
                  </td>
                  <td className="text-base px-1.5 py-1.5 border border-border-default text-center font-bold">
                    <span className={summary.balance_due >= 0 ? 'text-status-success-text' : 'text-status-danger-text'}>
                      {formatCurrency(summary.balance_due)}
                    </span>
                  </td>
                  <td className="text-base px-1.5 py-1.5 border border-border-default" style={{ width: '60px', minWidth: '60px' }}>-</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer - Show more button (fallback if auto-load disabled) */}
      {hasMoreTransactions && (
        <div className="px-4 py-2 bg-bg-surface-muted border-t border-border text-center flex-shrink-0">
          <button
            onClick={() => setVisibleTransactions(prev => prev + 20)}
            disabled={isAutoLoading}
            className="text-primary p-0 flex items-center justify-center gap-1 w-full hover:text-primary/80 disabled:opacity-50 transition-colors text-sm"
          >
            <MoreHorizontal size={16} />
            <span>عرض المزيد ({transactions.length - visibleTransactions} متبقي)</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminEmployeeTransactionsPanel;

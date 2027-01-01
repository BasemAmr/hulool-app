import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useGetMyTreasuryAccounts, useGetTreasuryAccount } from '../api/treasuryQueries';
import { useDeleteTransaction } from '../api/accountQueries';
import { useCommissionLedger } from '../api/commissionLedgerQueries';
import type { CommissionLedgerRow } from '../api/commissionLedgerQueries';
import { buildCommissionLedgerLines, commissionMonthLabel, COMMISSION_LEDGER_HEADERS } from '../utils/commissionLedgerLines';
import type { CommissionLedgerLine, CommissionLedgerReport } from '../utils/commissionLedgerLines';
import { CommissionEmployeeFilter } from '../components/CommissionEmployeeFilter';
import { useGetEmployeesForSelection } from '@/features/employees/api/employeeQueries';
import HuloolDataGrid from '@/shared/grid/HuloolDataGrid';
import type { HuloolGridColumn } from '@/shared/grid/HuloolDataGrid';
import Button from '@/shared/ui/primitives/Button';
import {
  Award,
  FileSpreadsheet,
  ArrowRight,
  Search,
  X,
  RotateCcw,
  Printer,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Settings,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/shared/ui/shadcn/dropdown-menu';
import {
  buildSettlementQabdPreset,
  buildSettlementSarfPreset,
} from '@/features/financials/utils/settlementPresets';
import type { CashBoxVoucher } from '@/api/types';
import { formatCurrency } from '@/shared/utils/formatUtils';
import { LedgerStatCell } from '@/shared/ledger/LedgerStatCell';
import { useModalStore } from '@/shared/stores/modalStore';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useToast } from '@/shared/hooks/useToast';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { arSA } from 'date-fns/locale';
import {
  ShadcnSelect as Select,
  ShadcnSelectContent as SelectContent,
  ShadcnSelectItem as SelectItem,
  ShadcnSelectTrigger as SelectTrigger,
  ShadcnSelectValue as SelectValue,
} from '@/shared/ui/shadcn/select';
import { useDocumentTitle } from '@/app/router/useDocumentTitle';

function toCashBoxVoucher(txn: CommissionLedgerRow): CashBoxVoucher {
  return {
    id: txn.id,
    account_id: txn.account_id,
    account_type: 'cashbox',
    transaction_type: 'CASHBOX_PAYMENT',
    type: 'CASHBOX_PAYMENT',
    date: txn.transaction_date.replace(' ', 'T'),
    category: 'EMPLOYEE_COMMISSION',
    description: txn.description,
    debit: txn.debit,
    credit: txn.credit,
    balance: txn.balance,
    related_transaction_id: txn.related_transaction_id,
    target_type: (txn.target_type ?? null) as CashBoxVoucher['target_type'],
    target_id: txn.target_id || null,
    related_object_type: txn.related_object_type ?? '',
    related_object_id: txn.related_object_id,
    created_by: txn.created_by,
    creator_name: txn.creator_name ?? undefined,
    debit_account_name: txn.debit_account_name ?? undefined,
    credit_account_name: txn.credit_account_name ?? undefined,
  };
}

const ActionsCell = React.memo(({ rowData }: { rowData: CommissionLedgerRow }) => {
  const openModal = useModalStore((state) => state.openModal);
  const toast = useToast();
  const deleteMutation = useDeleteTransaction();
  const { isAdmin } = useAuthStore();

  const handleView = () => openModal('voucherDetails', { voucher: toCashBoxVoucher(rowData) });
  const handleEdit = () => openModal('voucherEdit', { boxId: rowData.account_id, voucher: toCashBoxVoucher(rowData), isTreasury: true });
  const handleDelete = () => {
    openModal('confirmDelete', {
      title: 'حذف حركة العمولة',
      message: 'هل أنت متأكد من حذف هذه الحركة؟ سيتم حذف قيد العمولة بالكامل وتحديث أرصدة الحسابات.',
      onConfirm: () => {
        deleteMutation.mutate(
          { id: rowData.id, reason: 'تم الحذف عبر كشف عمولات الموظفين' },
          {
            onSuccess: () => toast.success('تم حذف حركة العمولة بنجاح'),
            onError: (err: any) => toast.error('خطأ في الحذف', err.response?.data?.message || '')
          }
        );
      }
    });
  };

  const handlePrint = () => openModal('voucherPreview', { transactionId: rowData.id });

  return (
    <div className="flex gap-1.5 items-center justify-center h-full w-full">
      <Button variant="outline-primary" size="sm" onClick={handlePrint} className="px-2 h-7" title="طباعة السند">
        <Printer size={15} />
      </Button>
      <Button variant="outline-primary" size="sm" onClick={handleView} className="px-2.5 h-7 text-xs">
        عرض
      </Button>
      {isAdmin() && (
        <>
          <Button variant="outline-primary" size="sm" onClick={handleEdit} className="px-2.5 h-7 text-xs">
            تعديل
          </Button>
          <Button variant="outline-danger" size="sm" onClick={handleDelete} isLoading={deleteMutation.isPending} className="px-2.5 h-7 text-xs">
            حذف
          </Button>
        </>
      )}
    </div>
  );
});
ActionsCell.displayName = 'ActionsCell';

const amountCell = (index: number, color: string) => {
  const Cell = React.memo(({ rowData }: { rowData: CommissionLedgerLine }) => {
    const value = rowData.amounts[index];
    return (
      <span className="hulool-cell-content" style={{ justifyContent: 'center', fontWeight: 700 }}>
        {/* The grid forces the outer span to inherit its colour, so the colour sits on an inner one. */}
        {value !== null && (
          <span style={{ color: value < 0 ? 'var(--token-status-danger-text)' : color }}>{formatCurrency(value)}</span>
        )}
      </span>
    );
  });
  Cell.displayName = `AmountCell(${index})`;
  return Cell;
};
const AMOUNT_CELLS = [
  amountCell(0, 'var(--token-text-primary)'),
  amountCell(1, 'var(--token-status-danger-text)'),
  amountCell(2, 'var(--token-net-profit-text)'),
  // The lighter green of the two.
  amountCell(3, 'var(--token-commission-text)'),
];

const LineActionsCell = React.memo(({ rowData }: { rowData: CommissionLedgerLine }) =>
  rowData.row ? <ActionsCell rowData={rowData.row} /> : <div className="h-full w-full" />
);
LineActionsCell.displayName = 'LineActionsCell';

const COLUMNS: HuloolGridColumn<CommissionLedgerLine>[] = [
  { id: 'date', title: COMMISSION_LEDGER_HEADERS[0], key: 'date', type: 'text', width: 95, grow: 0, cellClassName: () => 'text-center' },
  { id: 'number', title: COMMISSION_LEDGER_HEADERS[1], key: 'number', type: 'text', width: 95, grow: 0, cellClassName: () => 'text-center tabular-nums' },
  { id: 'employee_name', title: COMMISSION_LEDGER_HEADERS[2], key: 'employee_name', type: 'text', width: 115, grow: 0, cellClassName: () => 'text-center font-bold text-text-primary' },
  { id: 'description', title: COMMISSION_LEDGER_HEADERS[3], key: 'description', type: 'text', minWidth: 250, grow: 2, cellClassName: () => 'ledger-description font-bold text-text-primary text-sm' },
  ...AMOUNT_CELLS.map((component, index): HuloolGridColumn<CommissionLedgerLine> => ({
    id: `amount-${index}`, title: COMMISSION_LEDGER_HEADERS[index + 4], key: 'amounts', type: 'custom', width: 100, grow: 0, component,
  })),
  { id: 'actions', title: 'إجراءات', key: 'key', type: 'custom', width: 200, grow: 0, component: LineActionsCell },
];

type PeriodMode = 'month' | 'all' | 'custom';

const pad = (value: number) => String(value).padStart(2, '0');
const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
};
const shiftMonth = (month: string, by: number) => {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(year, number - 1 + by, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};
const lastDay = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  return `${month}-${pad(new Date(year, number, 0).getDate())}`;
};

function parseDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function formatDate(date: Date | null): string {
  if (!date) return '';
  return date.toLocaleDateString('en-CA');
}

const monthButtonClass =
  'flex h-9 w-7 items-center justify-center rounded-lg border border-border-default bg-background text-text-secondary hover:text-text-primary cursor-pointer';

const filterDateStyles = `
  .header-inline-filters .react-datepicker__input-container input {
    height: 2.25rem;
    padding-inline: 0.6rem;
    font-size: 0.85rem;
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    background-color: var(--color-background);
    color: var(--color-foreground);
    outline: none;
    width: 105px;
    box-sizing: border-box;
    font-family: inherit;
    direction: rtl;
    text-align: right;
  }
  .header-inline-filters .react-datepicker-wrapper {
    width: auto;
  }
  .header-inline-filters .react-datepicker-popper {
    z-index: 60 !important;
  }
`;

export const EmployeeCommissionsAccountPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const accountId = Number(id);
  const navigate = useNavigate();
  const isAdmin = useAuthStore((state) => state.isAdmin());
  const user = useAuthStore((state) => state.user);
  const openModal = useModalStore((state) => state.openModal);
  const [isExporting, setIsExporting] = useState(false);
  const toast = useToast();

  const [searchParams] = useSearchParams();
  const linkedSearch = searchParams.get('search') ?? '';
  const linkedEmployeeId = searchParams.get('employee_id') ?? '';

  // A link that searches for one commission must find it whatever its month.
  const [mode, setMode] = useState<PeriodMode>(linkedSearch ? 'all' : 'month');
  const [month, setMonth] = useState(currentMonth);
  const [range, setRange] = useState({ start_date: '', end_date: '' });
  const [employeeIds, setEmployeeIds] = useState<number[]>(Number(linkedEmployeeId) ? [Number(linkedEmployeeId)] : []);
  const [localSearch, setLocalSearch] = useState(linkedSearch);
  const [search, setSearch] = useState(linkedSearch);

  useEffect(() => {
    const handler = setTimeout(() => setSearch(localSearch.trim()), 350);
    return () => clearTimeout(handler);
  }, [localSearch]);

  const filters = useMemo(() => ({
    start_date: mode === 'month' ? `${month}-01` : mode === 'custom' ? range.start_date : '',
    end_date: mode === 'month' ? lastDay(month) : mode === 'custom' ? range.end_date : '',
    employee_ids: employeeIds,
    search,
  }), [mode, month, range, employeeIds, search]);

  const { data: account, isLoading: isLoadingAccount, error: accountError } = useGetTreasuryAccount(accountId);
  useDocumentTitle(account?.name ? `عمولات: ${account.name}` : 'كشف عمولات الموظفين');

  // Same rule the server applies: an employee posts on this account only with «معاملات» on it.
  const { data: myAccounts = [] } = useGetMyTreasuryAccounts();
  const canTransact = isAdmin || myAccounts.some((mine) => Number(mine.id) === accountId && mine.can_transact);

  const { data: employees = [] } = useGetEmployeesForSelection();

  const selectedEmployees = useMemo(
    () => employees.filter((employee) => employeeIds.includes(Number(employee.id))),
    [employees, employeeIds]
  );
  // The voucher buttons can prefill one employee only.
  const singleEmployeeId = employeeIds.length === 1 ? String(employeeIds[0]) : undefined;
  const singleEmployeeName = singleEmployeeId ? selectedEmployees[0]?.display_name : undefined;

  const { data: ledger, isLoading: isLoadingLedger, isFetching, error: ledgerError } = useCommissionLedger(accountId, filters);
  const lines = useMemo(() => (ledger ? buildCommissionLedgerLines(ledger, employeeIds) : []), [ledger, employeeIds]);
  const totals = ledger?.totals;
  // On a pooled account an employee reads everyone's commissions, as the admin does; elsewhere only his own.
  const showsEveryone = isAdmin || ledger?.own_only === false;
  // On an account split in equal shares: the picked employee's share, else the reader's own, else anybody's.
  const shares = ledger?.equal_split?.shares ?? [];
  const pickedShare = shares.find((share) => employeeIds.includes(share.employee_id));
  const shownShare = pickedShare ?? (employeeIds.length ? undefined : shares.find((share) => share.mine) ?? shares[0]);
  const shareLabel = pickedShare && employeeIds.length === 1 ? `نصيب ${pickedShare.name}` : shownShare?.mine ? 'نصيبك' : 'نصيب كل موظف';

  if (isLoadingAccount) {
    return <div className="p-6 text-center text-text-secondary">جاري التحميل...</div>;
  }

  if (accountError || !account) {
    return <div className="p-6 text-center text-status-danger-text">حساب العمولات غير موجود أو لا تملك صلاحية الوصول إليه.</div>;
  }

  if (ledgerError) {
    return <div className="p-6 text-center text-status-danger-text">حدث خطأ أثناء تحميل كشف عمولات الموظفين.</div>;
  }

  const periodLabel = mode === 'month'
    ? commissionMonthLabel(month)
    : mode === 'custom' && (range.start_date || range.end_date)
      ? [range.start_date && `من ${range.start_date}`, range.end_date && `إلى ${range.end_date}`].filter(Boolean).join(' ')
      : 'كل الشهور';
  const closedMonthsNote = ledger?.spans_closed_months
    ? `الأشهر قبل ${commissionMonthLabel(ledger.carry_from.slice(0, 7))} مقفلة خارج هذا الحساب، فلا يرحل رصيدها إلى الأشهر التالية.`
    : '';

  const handleExport = async (format: 'excel' | 'pdf') => {
    const report: CommissionLedgerReport = {
      accountName: account.name,
      filterLines: [
        `الفترة: ${periodLabel}`,
        `الموظفون: ${!showsEveryone ? user?.display_name ?? '' : employeeIds.length ? selectedEmployees.map((employee) => employee.display_name).join('، ') : 'كل الموظفين'}`,
        ...(search ? [`البحث: ${search}`] : []),
        ...(closedMonthsNote ? [closedMonthsNote] : []),
      ],
      lines,
    };
    try {
      setIsExporting(true);
      // Loaded on demand: both libraries are large and most visits never export.
      if (format === 'excel') await (await import('@/services/export/CommissionLedgerExcelGenerator')).exportCommissionLedgerExcel(report);
      else await (await import('@/services/export/commissionLedgerPdf')).exportCommissionLedgerPdf(report);
      toast.success('تم التصدير بنجاح');
    } catch (err: any) {
      toast.error('فشل التصدير', err.message || '');
    } finally {
      setIsExporting(false);
    }
  };

  const hasActiveFilters = mode !== 'month' || month !== currentMonth() || employeeIds.length > 0 || Boolean(localSearch);
  const resetFilters = () => {
    setMode('month');
    setMonth(currentMonth());
    setRange({ start_date: '', end_date: '' });
    setEmployeeIds([]);
    setLocalSearch('');
    setSearch('');
  };

  const handleBack = () => {
    navigate(isAdmin ? '/financial-center/treasury-accounts' : '/employee/accounts');
  };

  return (
    <>
      <style>{filterDateStyles}</style>
      <div className="p-6 space-y-4 text-right" dir="rtl">
        {/* Header and Filter Card */}
        <div className="lg:sticky lg:top-0 lg:z-40 bg-bg-surface border border-border-default rounded-xl shadow-sm overflow-hidden">
          <div className="relative flex flex-col min-[1500px]:flex-row min-[1500px]:items-stretch">
            {/* RTL start (right): Filter Fields */}
            <div className="header-inline-filters flex flex-wrap items-center gap-2 p-3 min-[1500px]:justify-end min-w-0 min-[1500px]:shrink-0">
              {/* Search */}
              <div className="relative w-full min-[1500px]:w-44">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  dir="rtl"
                  className="base-input h-9 w-full rounded-lg border-border-default bg-background/50 px-2 pl-8 text-right text-xs shadow-sm transition-all placeholder:text-text-muted/70 focus:bg-background focus:ring-1 focus:ring-primary/30"
                  placeholder="بحث في البيان أو المهمة..."
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                />
                {localSearch && (
                  <button
                    type="button"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:bg-muted hover:text-text-primary"
                    onClick={() => setLocalSearch('')}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>

              {/* Period */}
              <div className="flex-1 min-w-[7rem] min-[1500px]:flex-none min-[1500px]:w-28">
                <Select value={mode} onValueChange={(value) => setMode(value as PeriodMode)}>
                  <SelectTrigger aria-label="الفترة" className="h-9 w-full rounded-lg border-border-default bg-background/50 text-xs font-medium shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[9999]">
                    <SelectItem value="month">شهر</SelectItem>
                    <SelectItem value="all">كل الشهور</SelectItem>
                    <SelectItem value="custom">فترة مخصصة</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {mode === 'month' && (
                <div className="flex flex-1 items-center justify-between gap-1 min-[1500px]:flex-none min-[1500px]:justify-start">
                  <button type="button" title="الشهر السابق" className={monthButtonClass} onClick={() => setMonth(shiftMonth(month, -1))}>
                    <ChevronRight size={14} />
                  </button>
                  <DatePicker
                    selected={parseDate(`${month}-01T00:00:00`)}
                    onChange={(date: Date | null) => date && setMonth(formatDate(date).slice(0, 7))}
                    showMonthYearPicker
                    dateFormat="MMMM yyyy"
                    locale={arSA}
                    portalId="inline-filters-datepicker-portal"
                  />
                  <button type="button" title="الشهر التالي" className={monthButtonClass} onClick={() => setMonth(shiftMonth(month, 1))}>
                    <ChevronLeft size={14} />
                  </button>
                </div>
              )}

              {mode === 'custom' && ([['start_date', 'من تاريخ'], ['end_date', 'إلى تاريخ']] as const).map(([field, placeholder]) => (
                <DatePicker
                  key={field}
                  selected={parseDate(range[field])}
                  onChange={(date: Date | null) => setRange((previous) => ({ ...previous, [field]: formatDate(date) }))}
                  dateFormat="yyyy-MM-dd"
                  placeholderText={placeholder}
                  locale={arSA}
                  portalId="inline-filters-datepicker-portal"
                  showYearDropdown
                  scrollableYearDropdown
                  dropdownMode="select"
                  calendarStartDay={6}
                />
              ))}

              {showsEveryone && <CommissionEmployeeFilter employees={employees} selected={employeeIds} onChange={setEmployeeIds} />}

              {/* Reset */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-dashed border-border-default bg-background hover:bg-primary/5 hover:text-text-primary transition-all active:scale-95 text-text-secondary cursor-pointer"
                  title="إعادة ضبط الفلاتر"
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>

            {/* Center: Back button + Title + Transaction & Settlement Buttons */}
            <div className="order-first flex flex-wrap min-[1500px]:flex-nowrap items-center justify-center gap-2.5 py-2 min-[1500px]:py-3 min-[1500px]:shrink-0 min-[1500px]:order-none min-[1500px]:flex-1">
              <div className="hidden min-[1500px]:flex-1" aria-hidden="true" />
              <button
                onClick={handleBack}
                className="shrink-0 p-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-bg-surface-muted transition-colors cursor-pointer"
                title="الرجوع إلى دليل الحسابات"
              >
                <ArrowRight size={18} />
              </button>
              <div className="shrink-0 text-primary">
                <Award size={22} />
              </div>
              <div className="flex items-center min-w-0 max-w-full">
                <span className="text-sm font-bold text-text-primary truncate min-w-0">
                  {account?.name || 'عمولات ايرادات الموظفين'}
                </span>
              </div>

              {/* Transactions Buttons targeting this account: Qabd, Sarf, and Settlement */}
              <div className="flex items-center justify-center gap-1.5 min-[1500px]:ms-2 shrink-0 w-full min-[1500px]:w-auto">
                {canTransact && (
                  <>
                    <Button
                      variant="outline-success"
                      size="sm"
                      className="h-8 font-bold flex items-center gap-1 text-xs cursor-pointer"
                      onClick={() =>
                        openModal('unifiedTransaction', {
                          title: 'سند قبض',
                          defaultFromCardType: 'employee',
                          defaultFromAccountId: singleEmployeeId,
                          defaultFromAccountName: singleEmployeeName,
                          defaultToCardType: 'treasury',
                          defaultToAccountId: String(accountId),
                          defaultToAccountName: account?.name,
                          lockDirection: false,
                        })
                      }
                      title="تسجيل سند قبض في هذا الحساب"
                    >
                      <TrendingUp size={13} />
                      <span>سند قبض</span>
                    </Button>

                    <Button
                      variant="outline-danger"
                      size="sm"
                      className="h-8 font-bold flex items-center gap-1 text-xs cursor-pointer"
                      onClick={() =>
                        openModal('unifiedTransaction', {
                          title: 'سند صرف',
                          defaultFromCardType: 'treasury',
                          defaultFromAccountId: String(accountId),
                          defaultFromAccountName: account?.name,
                          defaultToCardType: 'employee',
                          defaultToAccountId: singleEmployeeId,
                          defaultToAccountName: singleEmployeeName,
                          lockDirection: false,
                        })
                      }
                      title="تسجيل سند صرف من هذا الحساب"
                    >
                      <TrendingDown size={13} />
                      <span>سند صرف</span>
                    </Button>
                  </>
                )}

                {isAdmin && (
                  <DropdownMenu dir="rtl">
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        className="h-8 font-bold flex items-center gap-1 text-xs cursor-pointer"
                      >
                        <span>تسوية</span>
                        <ChevronDown size={12} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="z-[9999] min-w-[140px] bg-card border border-border shadow-xl">
                      <DropdownMenuItem
                        className="flex items-center gap-2 text-xs font-semibold text-status-success-text cursor-pointer hover:bg-status-success-bg/20 py-2"
                        onClick={() =>
                          openModal(
                            'unifiedTransaction',
                            buildSettlementQabdPreset({
                              kind: 'treasury',
                              id: String(accountId),
                              name: account?.name,
                            })
                          )
                        }
                      >
                        <TrendingUp size={13} />
                        <span>تسوية قبض</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="flex items-center gap-2 text-xs font-semibold text-status-danger-text cursor-pointer hover:bg-status-danger-bg/20 py-2"
                        onClick={() =>
                          openModal(
                            'unifiedTransaction',
                            buildSettlementSarfPreset({
                              kind: 'treasury',
                              id: String(accountId),
                              name: account?.name,
                            })
                          )
                        }
                      >
                        <TrendingDown size={13} />
                        <span>تسوية صرف</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="flex items-center gap-2 text-xs font-semibold text-text-primary cursor-pointer py-2"
                        onClick={() => openModal('commissionClosing')}
                      >
                        <Award size={13} />
                        <span>إقفال عمولات الشهر</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              <div className="hidden min-[1500px]:flex-1" aria-hidden="true" />
            </div>

            {/* RTL end (left): Totals Cells */}
            {/* Phone and tablet: the totals sit in a grid (two or four to a row) instead of one long row that had to be swiped sideways. */}
            <div className="grid grid-cols-2 sm:grid-cols-4 min-[1500px]:flex min-[1500px]:items-stretch min-[1500px]:shrink-0 border-t min-[1500px]:border-t-0 min-[1500px]:border-s border-border-default [&>div]:border-b [&>div]:border-b-border-default min-[1500px]:[&>div]:border-b-0">
              <LedgerStatCell label="الرصيد الافتتاحي" value={totals?.opening ?? 0} tone="balance" divider />
              <LedgerStatCell label="إجمالي العمولات" value={totals?.commission ?? 0} tone="credit" divider />
              <LedgerStatCell label="إجمالي المسدد" value={totals?.settled ?? 0} tone="debit" divider />
              {!pickedShare && <LedgerStatCell label="الرصيد النهائي" value={totals?.closing ?? 0} tone="balance" divider />}
              {shownShare && <LedgerStatCell label={shareLabel} value={shownShare.share} tone="credit" divider />}
              <div className="col-span-full flex items-center justify-end gap-2 px-3 py-2 min-[1500px]:py-0 [&]:border-b-0">
                <DropdownMenu dir="rtl">
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      disabled={isExporting || isFetching || lines.length === 0}
                      isLoading={isExporting}
                      className="h-9 font-semibold text-xs shrink-0"
                    >
                      <span>تصدير</span>
                      <ChevronDown size={12} className="ms-1" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="z-[9999] min-w-[140px] bg-card border border-border shadow-xl">
                    <DropdownMenuItem className="flex items-center gap-2 text-xs font-semibold cursor-pointer py-2" onClick={() => handleExport('excel')}>
                      <FileSpreadsheet size={14} />
                      <span>Excel</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="flex items-center gap-2 text-xs font-semibold cursor-pointer py-2" onClick={() => handleExport('pdf')}>
                      <FileText size={14} />
                      <span>PDF</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {isAdmin && (
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => openModal('commissionExpenseManager')}
                    className="h-9 w-9 p-0 flex items-center justify-center shrink-0 cursor-pointer text-text-secondary hover:text-primary"
                    title="إدارة وتخصيص حسابات العمولات بالموظفين"
                  >
                    <Settings size={16} />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Grid Table */}
        <div className="treasury-ledger-wrap mx-auto w-[96%] max-w-[1600px] bg-bg-surface rounded-xl border border-border-default shadow-xs overflow-hidden">
          <HuloolDataGrid
            data={lines}
            columns={COLUMNS}
            idField="key"
            showId={false}
            isLoading={isLoadingLedger}
            emptyMessage={`لا توجد عمولات في الفترة المحددة (${periodLabel})`}
            rowClassName={(line) => (line.kind === 'row' ? '' : line.kind === 'opening' ? 'ledger-summary-row ledger-opening-row' : 'ledger-summary-row')}
          />
          {ledger && lines.length > 0 && (
            <div className="py-2 border-t border-border-default bg-bg-surface-muted/30 text-center text-xs text-text-secondary">
              {ledger.totals.count} حركة عمولة
              {closedMonthsNote && ` - ${closedMonthsNote}`}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default EmployeeCommissionsAccountPage;

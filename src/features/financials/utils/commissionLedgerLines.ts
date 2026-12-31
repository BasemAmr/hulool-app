import { serialLabel } from '@/shared/serial/serialNumber';
import type { CommissionFigures, CommissionLedger, CommissionLedgerRow } from '../api/commissionLedgerQueries';

/**
 * The commission ledger as printed lines. The table, the Excel file and the PDF all render this one
 * list, so grouping, order and totals cannot differ between them.
 */
export interface CommissionLedgerLine extends CommissionFigures {
  kind: 'opening' | 'row' | 'subtotal' | 'total';
  key: string;
  date: string;
  /** «مهمة 1389» for a commission row, «سند 1001» for a voucher: tells two similar rows apart. */
  number: string;
  employee_name: string;
  description: string;
  balance: number;
  row?: CommissionLedgerRow;
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** '2026-12' -> 'ديسمبر 2026' */
export const commissionMonthLabel = (month: string): string => {
  const [year, number] = month.split('-');
  return `${MONTHS[Number(number) - 1]} ${year}`;
};

const NO_FIGURES: CommissionFigures = { task_amount: 0, expense_amount: 0, net_amount: 0, commission: 0, settled: 0 };

const figures = (from: CommissionFigures): CommissionFigures => ({
  task_amount: from.task_amount,
  expense_amount: from.expense_amount,
  net_amount: from.net_amount,
  commission: from.commission,
  settled: from.settled,
});

export function buildCommissionLedgerLines(ledger: CommissionLedger): CommissionLedgerLine[] {
  const { transactions, months, totals } = ledger;
  if (!totals.count && !totals.opening) return [];

  const grouped = months.length > 1;
  const lines: CommissionLedgerLine[] = [];
  const summary = (kind: CommissionLedgerLine['kind'], key: string, description: string, balance: number, from = NO_FIGURES) =>
    lines.push({ kind, key, date: '', number: '', employee_name: '', description, balance, ...figures(from) });

  if (!grouped) summary('opening', 'opening', 'الرصيد الافتتاحي', totals.opening);

  for (const month of months) {
    const label = commissionMonthLabel(month.month);
    if (grouped) summary('opening', `opening-${month.month}`, `${label} - الرصيد الافتتاحي`, month.opening);
    for (const row of transactions) {
      if (row.month !== month.month) continue;
      lines.push({
        kind: 'row',
        key: `row-${row.id}`,
        date: row.transaction_date.slice(0, 10),
        number: serialLabel(row),
        employee_name: row.employee_name || '—',
        description: row.description,
        balance: row.balance,
        row,
        ...figures(row),
      });
    }
    if (grouped) summary('subtotal', `subtotal-${month.month}`, `إجمالي ${label}`, month.closing, month);
  }

  summary('total', 'total', 'الإجمالي النهائي', totals.closing, totals);
  return lines;
}

/** What the exports print under the title. */
export interface CommissionLedgerReport {
  accountName: string;
  /** Filter description, one entry per printed line. */
  filterLines: string[];
  lines: CommissionLedgerLine[];
}

export const COMMISSION_LEDGER_HEADERS = [
  'التاريخ', 'الرقم', 'الموظف', 'البيان', 'مبلغ المهمة', 'المصروفات', 'الصافي', 'العمولة', 'المسدد', 'الرصيد',
];

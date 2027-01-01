import { serialLabel } from '@/shared/serial/serialNumber';
import type { CommissionFigures, CommissionLedger, CommissionLedgerRow } from '../api/commissionLedgerQueries';

/**
 * The commission ledger as printed lines. The table, the Excel file and the PDF all render this one
 * list, so grouping, order and totals cannot differ between them.
 *
 * - month: heading of a month group
 * - row: one ledger entry
 * - subtotal / total: the four amounts summed
 * - opening: the balance carried into the period, always the first line
 * - figure / balance: one figure under the total (settled, final balance)
 * - share: what one employee is due on an account split in equal shares
 */
export interface CommissionLedgerLine {
  kind: 'opening' | 'month' | 'row' | 'subtotal' | 'total' | 'figure' | 'balance' | 'share';
  key: string;
  date: string;
  /** «مهمة 1389» for a commission row, «سند 1001» for a voucher: tells two similar rows apart. */
  number: string;
  employee_name: string;
  description: string;
  /** Task amount, task cost, net profit, commission. Null prints as an empty cell. */
  amounts: (number | null)[];
  row?: CommissionLedgerRow;
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** '2026-12' -> 'ديسمبر 2026' */
export const commissionMonthLabel = (month: string): string => {
  const [year, number] = month.split('-');
  return `${MONTHS[Number(number) - 1]} ${year}`;
};

const EMPTY = [null, null, null, null];
const amountsOf = (from: CommissionFigures) => [from.task_amount, from.expense_amount, from.net_amount, from.commission];
const money = (value: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

/** The settlements carry no employee, so what is unpaid is known for the account only. */
const splitStatus = ({ settled, remaining }: NonNullable<CommissionLedger['equal_split']>): string => {
  if (remaining < 0.01) return 'مسدد بالكامل';
  return settled > 0 ? `المتبقي في الحساب للجميع ${money(remaining)}` : 'لم يُسدد بعد';
};

/** @param employeeIds the employee filter; empty means everyone */
export function buildCommissionLedgerLines(ledger: CommissionLedger, employeeIds: number[] = []): CommissionLedgerLine[] {
  const { transactions, months, totals, equal_split: split } = ledger;
  if (!totals.count && !totals.opening) return [];

  const grouped = months.length > 1;
  const lines: CommissionLedgerLine[] = [];
  const summary = (kind: CommissionLedgerLine['kind'], key: string, description: string, amounts: (number | null)[]) =>
    lines.push({ kind, key, date: '', number: '', employee_name: '', description, amounts });

  summary('opening', 'opening', 'الرصيد الافتتاحي', [null, null, null, totals.opening]);
  for (const month of months) {
    const label = commissionMonthLabel(month.month);
    if (grouped) summary('month', `month-${month.month}`, label, EMPTY);
    for (const row of transactions) {
      if (row.month !== month.month) continue;
      lines.push({
        kind: 'row',
        key: `row-${row.id}`,
        date: row.transaction_date.slice(0, 10),
        number: serialLabel(row),
        employee_name: row.employee_name || '—',
        // A settlement is not a commission, so its amount stays out of the summed columns. It comes first: a long text can be cut.
        description: row.is_commission ? row.description : `المسدد ${money(row.settled)} - ${row.description}`,
        amounts: row.is_commission ? amountsOf(row) : EMPTY,
        row,
      });
    }
    if (grouped) summary('subtotal', `subtotal-${month.month}`, `إجمالي ${label}`, amountsOf(month));
  }

  summary('total', 'total', 'الإجمالي النهائي', amountsOf(totals));
  if (totals.settled) summary('figure', 'settled', 'المسدد', [null, null, null, -totals.settled]);
  if (!split || !employeeIds.length) {
    summary('balance', 'balance', 'الرصيد النهائي', [null, null, null, totals.closing]);
  } else {
    // His own tasks are not what he is due here, so they must not read as his balance.
    summary('figure', 'balance', 'عمولات المهام مع الرصيد الافتتاحي (وليست النصيب المستحق)', [null, null, null, totals.closing]);
  }
  for (const share of split?.shares ?? []) {
    if (employeeIds.length && !employeeIds.includes(share.employee_id)) continue;
    lines.push({
      kind: 'share', key: `share-${share.employee_id}`, date: '', number: '', employee_name: share.name,
      description: `نصيبه بالتساوي من إجمالي ${money(split!.total)} - ${splitStatus(split!)}`,
      amounts: [null, null, null, share.share],
    });
  }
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
  'التاريخ', 'الرقم', 'الموظف', 'البيان', 'مبلغ المهمة', 'تكلفة المهمة', 'الربح الصافي', 'عمولة الموظف',
];

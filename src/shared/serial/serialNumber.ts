/**
 * The numbers that tell similar rows apart.
 *
 * - A receipt or payment voucher has its own serial (`voucher_serial`, same on both ledger rows of the voucher).
 *   It replaces the ledger id (#10252) wherever a voucher is shown: that id is shared with invoices and
 *   commissions, and every voucher has two of them.
 * - A task's number is its id. A ledger row that belongs to a task (commission rows, for example) carries it
 *   as related_object_id.
 */
export interface SerialSource {
  voucher_serial?: number | string | null;
  related_object_type?: string | null;
  related_object_id?: number | string | null;
  /** Commission ledger rows carry the task number directly. */
  task_id?: number | string | null;
}

const positive = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const voucherNumberOf = (row: SerialSource): number | null => positive(row.voucher_serial);

export const taskNumberOf = (row: SerialSource): number | null =>
  positive(row.task_id) ?? (row.related_object_type === 'task' ? positive(row.related_object_id) : null);

/** Rows of the employee's own list: the task is `related_task_id`, and an old row may have no type at all. */
export const serialSourceOfEmployeeRow = (row: {
  voucher_serial?: number | string | null;
  related_object_type?: string | null;
  related_task_id?: number | string | null;
}): SerialSource => ({
  voucher_serial: row.voucher_serial,
  related_object_type: row.related_task_id ? (row.related_object_type ?? 'task') : null,
  related_object_id: row.related_task_id,
});

/** «سند 1001», «مهمة 1389», or an empty string for a row that has neither (an invoice row, a salary accrual). */
export const serialLabel = (row: SerialSource): string => {
  const voucher = voucherNumberOf(row);
  if (voucher !== null) return `سند ${voucher}`;
  const task = taskNumberOf(row);
  return task !== null ? `مهمة ${task}` : '';
};

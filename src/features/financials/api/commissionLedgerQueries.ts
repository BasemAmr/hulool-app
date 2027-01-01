import { useQuery } from '@tanstack/react-query';
import apiClient from '@/api/client';

export interface CommissionLedgerFilters {
  /** yyyy-MM-dd, or '' for no limit. */
  start_date: string;
  end_date: string;
  /** tm_employees.id values. Empty means every employee. */
  employee_ids: number[];
  search: string;
}

/** The figures shared by a row, a month subtotal and the final total. */
export interface CommissionFigures {
  task_amount: number;
  expense_amount: number;
  net_amount: number;
  commission: number;
  settled: number;
}

export interface CommissionLedgerRow extends CommissionFigures {
  id: number;
  account_id: number;
  transaction_date: string;
  month: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  related_transaction_id: number;
  related_object_type: string | null;
  related_object_id: number;
  /** The task's number (its id) when the row belongs to a task. */
  task_id: number | null;
  /** Number of the receipt/payment voucher when the row is one. */
  voucher_serial: number | null;
  target_type: string | null;
  target_id: number;
  created_by: number;
  creator_name: string | null;
  debit_account_name: string | null;
  credit_account_name: string | null;
  employee_id: number;
  employee_name: string;
  is_commission: boolean;
}

export interface CommissionPeriodTotals extends CommissionFigures {
  count: number;
  opening: number;
  closing: number;
}

export interface CommissionLedger {
  transactions: CommissionLedgerRow[];
  months: (CommissionPeriodTotals & { month: string })[];
  totals: CommissionPeriodTotals;
  carry_from: string;
  spans_closed_months: boolean;
  /** Sent to employees: true when the server left out the commissions of others. */
  own_only?: boolean;
  /**
   * On an account split in equal shares: what each employee is due of the whole period, whatever the rows are
   * filtered by. Null on other accounts, missing on an older plugin.
   */
  equal_split?: {
    /** What is divided: the opening balance plus the commissions of the period. */
    total: number;
    settled: number;
    /** Still in the account at the end of the period. */
    remaining: number;
    shares: { employee_id: number; name: string; share: number; mine: boolean }[];
  } | null;
}

export const useCommissionLedger = (accountId: number, filters: CommissionLedgerFilters) =>
  useQuery({
    // Starts with 'account' so every ledger mutation that invalidates that key refreshes this page.
    queryKey: ['account', 'treasury', accountId, 'commission-ledger', filters],
    queryFn: async (): Promise<CommissionLedger> => {
      const params: Record<string, unknown> = {};
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (filters.employee_ids.length) params.employee_ids = filters.employee_ids.join(',');
      if (filters.search) params.search = filters.search;
      const { data } = await apiClient.get(`/accounts/treasury/${accountId}/commission-ledger`, { params });
      return data.data;
    },
    enabled: !!accountId,
    staleTime: 10 * 1000,
  });

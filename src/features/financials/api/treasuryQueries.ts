import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/api/client';
import type { ApiResponse, TreasuryCategory, TreasuryAccountPermission, TreasuryAccount, TreasuryCategoryMetadata, TreasuryAccountWithPermission } from '@/api/types';

export type { TreasuryAccount } from '@/api/types';

export interface CreateTreasuryAccountPayload {
  name: string;
  sub_type: string;
  normal_balance?: 'debit' | 'credit';
  metadata?: any;
  coa_section?: string;
}

const invalidateTreasury = (queryClient: any) => {
  queryClient.invalidateQueries({ queryKey: ['treasury-accounts'] });
  queryClient.invalidateQueries({ queryKey: ['treasury-accounts', 'categories'] });
  queryClient.invalidateQueries({ queryKey: ['accounts'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  queryClient.invalidateQueries({ queryKey: ['coa-tree'] });
};

/**
 * Fetch all active treasury accounts
 */
export const useGetTreasuryAccounts = () => {
  return useQuery<TreasuryAccount[]>({
    queryKey: ['treasury-accounts'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryAccount[]>>('/treasury-accounts');
      return response.data.data;
    },
    staleTime: 30 * 1000,
  });
};


/**
 * Fetch a single treasury account by ID
 */
export const useGetTreasuryAccount = (id: number) => {
  return useQuery<TreasuryAccount>({
    queryKey: ['treasury-accounts', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryAccount>>(`/treasury-accounts/${id}`);
      return response.data.data;
    },
    staleTime: 30 * 1000,
    enabled: !!id,
  });
};

/**
 * Fetch category summaries (count + total balance per sub_type)
 */
export const useGetTreasuryCategories = () => {
  return useQuery<TreasuryCategory[]>({
    queryKey: ['treasury-accounts', 'categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryCategory[]>>('/treasury-accounts/categories');
      return response.data.data;
    },
    staleTime: 30 * 1000,
  });
};

/**
 * Create a new treasury account
 */
export const useCreateTreasuryAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateTreasuryAccountPayload) => {
      const response = await apiClient.post<ApiResponse<TreasuryAccount>>('/treasury-accounts', payload);
      return response.data.data;
    },
    onSuccess: () => {
      invalidateTreasury(queryClient);
    },
  });
};

/**
 * Update an existing treasury account
 */
export const useUpdateTreasuryAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { name?: string; sub_type?: string; normal_balance?: string } }) => {
      const response = await apiClient.put<ApiResponse<TreasuryAccount>>(`/treasury-accounts/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      invalidateTreasury(queryClient);
    },
  });
};

/**
 * Deactivate a treasury account
 */
export const useDeactivateTreasuryAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiClient.delete<ApiResponse<{ id: number }>>(`/treasury-accounts/${id}`);
      return response.data.data;
    },
    onSuccess: () => {
      invalidateTreasury(queryClient);
    },
  });
};

// ========================================
// TREASURY PERMISSION QUERIES
// ========================================

/**
 * Get permissions for a treasury account
 */
export const useGetTreasuryAccountPermissions = (accountId: number) => {
  return useQuery<TreasuryAccountPermission[]>({
    queryKey: ['treasury-accounts', accountId, 'permissions'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryAccountPermission[]>>(
        `/treasury-accounts/${accountId}/permissions`
      );
      return response.data.data;
    },
    enabled: !!accountId,
    staleTime: 30 * 1000,
  });
};

/**
 * Set (upsert) a permission for a treasury account
 */
export const useSetTreasuryAccountPermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      accountId,
      data,
    }: {
      accountId: number;
      data: { employee_user_id: number; can_transact?: boolean; can_view?: boolean };
    }) => {
      const response = await apiClient.post<ApiResponse<TreasuryAccountPermission>>(
        `/treasury-accounts/${accountId}/permissions`,
        data
      );
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts', variables.accountId, 'permissions'] });
    },
  });
};

/**
 * Remove a permission from a treasury account
 */
export const useRemoveTreasuryAccountPermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (permissionId: number) => {
      const response = await apiClient.delete<ApiResponse<{ id: number }>>(
        `/treasury-accounts/permissions/${permissionId}`
      );
      return response.data.data;
    },
    onSuccess: () => {
      // Broad invalidation to refresh permission-dependent data
      invalidateTreasury(queryClient);
    },
  });
};

// ========================================
// TREASURY CATEGORY METADATA QUERIES
// ========================================

/**
 * Get all category metadata (for labels, sort order, active status)
 */
export const useGetCategoryMetadata = () => {
  return useQuery<TreasuryCategoryMetadata[]>({
    queryKey: ['treasury-categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryCategoryMetadata[]>>('/treasury-categories');
      return response.data.data;
    },
    staleTime: 60 * 1000, // categories change rarely
  });
};

/**
 * Create a new category
 */
export const useCreateTreasuryCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { slug: string; label: string; sort_order?: number; coa_section?: string }) => {
      const response = await apiClient.post<ApiResponse<any>>('/treasury-categories', payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treasury-categories'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts', 'categories'] });
    },
  });
};

/**
 * Update an existing category
 */
export const useUpdateTreasuryCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slug, data }: { slug: string; data: { label?: string; sort_order?: number; is_active?: boolean } }) => {
      const response = await apiClient.put<ApiResponse<any>>(`/treasury-categories/${slug}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treasury-categories'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts', 'categories'] });
    },
  });
};

/**
 * Delete (soft) a category
 */
export const useDeleteTreasuryCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slug: string) => {
      const response = await apiClient.delete<ApiResponse<any>>(`/treasury-categories/${slug}`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treasury-categories'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts', 'categories'] });
    },
  });
};

// ========================================
// EMPLOYEE TREASURY ACCOUNTS (MY PERMISSIONS)
// ========================================

/**
 * Get treasury accounts assigned to the current employee with permission info
 */
export const useGetMyTreasuryAccounts = () => {
  return useQuery<TreasuryAccountWithPermission[]>({
    queryKey: ['treasury-accounts', 'my-permissions'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TreasuryAccountWithPermission[]>>('/treasury-accounts/my-permissions');
      return response.data.data;
    },
    staleTime: 30 * 1000,
  });
};


/**
 * Whether the current employee may post a سند تسوية.
 *
 * Settlement vouchers always target the settlement account, so every surface that offers
 * one must ask this. Two ways to lose access, both of which mean "no":
 *   - the permission row was DELETED -> the account is absent from /my-permissions
 *     entirely, because that response is built FROM the permission table
 *   - the row exists with can_transact = 0
 *
 * Returns false while the query is still in flight rather than flashing the action, and
 * false for admins only once we can actually see the account.
 *
 * This is UX only. The server enforces the same rule and answers 403 - see
 * UnifiedTransactionController::checkTreasuryTransactionAccess().
 */
export const useCanUseSettlement = () => {
  const { data, isLoading } = useGetMyTreasuryAccounts();
  const permissionResolved = !isLoading;
  const canUse = useMemo(() => {
    if (isLoading) return false;
    const accounts = data ?? [];
    const settlement = accounts.find((a) => {
      if (!a.metadata) return false;
      try {
        const meta = typeof a.metadata === 'string' ? JSON.parse(a.metadata) : a.metadata;
        return meta?.is_settlement === true || meta?.type === 'settlement';
      } catch {
        return false;
      }
    });
    return settlement ? settlement.can_transact === true : false;
  }, [data, isLoading]);
  return { canUseSettlement: canUse, permissionResolved };
};

// ========================================
// COMMISSION EXPENSE ACCOUNT CONFIG & MIGRATION
// ========================================

export interface CommissionExpenseStats {
  target_account_id: number;
  current_count: number;
  current_amount: number;
  unmigrated_count: number;
  unmigrated_amount: number;
}

export interface EmployeeCommissionAssignment {
  id: number;
  user_id: number;
  name: string;
  commission_rate: number;
  custom_account_id: number | null;
  custom_account_name: string | null;
}

export interface CommissionExpenseConfigResponse {
  assigned_account: TreasuryAccount | null;
  expense_accounts: TreasuryAccount[];
  stats: CommissionExpenseStats | null;
  employees: EmployeeCommissionAssignment[];
  /** Accounts split in equal shares and read in full by their employees. Admins only; missing on an older plugin. */
  equal_split_account_ids?: number[];
}

export type CommissionSplit = 'equal' | 'own';

export const useCommissionExpenseConfig = () => {
  return useQuery<CommissionExpenseConfigResponse>({
    queryKey: ['commission-expense-config'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<CommissionExpenseConfigResponse>>(
        '/treasury-accounts/commission-expense-config'
      );
      return response.data.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useSetCommissionExpenseAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (accountId: number) => {
      const response = await apiClient.post<ApiResponse<any>>(
        '/treasury-accounts/set-commission-expense-account',
        { account_id: accountId }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-expense-config'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['coa-tree'] });
    },
  });
};

export const useSetCommissionSplit = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { account_id: number; split: CommissionSplit }) => {
      await apiClient.post('/treasury-accounts/set-commission-split', payload);
    },
    // Returned, so that the choice stays pending until the new state is shown.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-closing'] });
      return queryClient.invalidateQueries({ queryKey: ['commission-expense-config'] });
    },
  });
};

export const useSetEmployeeCommissionAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ employeeId, accountId }: { employeeId: number; accountId: number | null }) => {
      const response = await apiClient.post<ApiResponse<any>>(
        '/treasury-accounts/set-employee-commission-account',
        { employee_id: employeeId, account_id: accountId }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-expense-config'] });
    },
  });
};

export const useResetAllEmployeesCommissionAccounts = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<ApiResponse<any>>(
        '/treasury-accounts/reset-all-employees-commission-accounts'
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-expense-config'] });
    },
  });
};

export const useMigrateCommissions = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (targetAccountId: number) => {
      const response = await apiClient.post<ApiResponse<{
        migrated_count: number;
        migrated_amount: number;
        affected_source_accounts: number;
        message: string;
      }>>('/treasury-accounts/migrate-commissions', {
        target_account_id: targetAccountId,
      });
      return response.data.data;
    },
    onSuccess: (_, targetAccountId) => {
      queryClient.invalidateQueries({ queryKey: ['commission-expense-config'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['treasury-account', String(targetAccountId)] });
      queryClient.invalidateQueries({ queryKey: ['coa-tree'] });
      queryClient.invalidateQueries({ queryKey: ['account-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['fc-ledger'] });
    },
  });
};

// ========================================
// MONTHLY COMMISSION CLOSING
// ========================================

export interface CommissionClosingEmployee {
  employee_id: number;
  name: string;
  /** Everything still held for him up to the end of the month. */
  total: number;
  /** The part of `total` that belongs to earlier months. */
  earlier: number;
  /** What the window starts with, by the way each account is split. Missing on an older plugin. */
  share?: number;
  /** Salary, a share entered by hand, ...: shown so the same money is not given twice. */
  other_credits?: { date: string; description: string; amount: number }[];
}

/** Commissions of a month sitting on the employee's own account. */
export interface CreditedCommissions {
  employee_id: number;
  name: string;
  count: number;
  amount: number;
}

export interface CommissionClosingRecord {
  closing_id: string;
  month: string;
  created_at: string;
  total: number;
  employees: { employee_id: number; name: string; total: number; share: number }[];
}

export interface CommissionClosingPreview {
  month: string;
  start_month: string;
  employees: CommissionClosingEmployee[];
  total: number;
  accounts?: { account_id: number; name: string; amount: number; balance: number; already_cleared: number; split?: CommissionSplit }[];
  credited?: CreditedCommissions[];
  already_credited: { count: number; amount: number };
  closings: CommissionClosingRecord[];
  moves?: { move_id: string; month: string; employees: CreditedCommissions[] }[];
}

const COMMISSION_CLOSING_URL = '/treasury-accounts/commission-closing';
const COMMISSION_MOVE_URL = '/treasury-accounts/commission-move';

export const useCommissionClosingPreview = (month: string, enabled: boolean) =>
  useQuery<CommissionClosingPreview>({
    queryKey: ['commission-closing', month],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CommissionClosingPreview>>(COMMISSION_CLOSING_URL, { params: { month } });
      return data.data;
    },
    enabled: enabled && Boolean(month),
    staleTime: 0,
    retry: false,
  });

// A closing moves the commission, holding, settlement and employee accounts, so every cached balance is stale.
const useCommissionClosingMutation = <T>(mutationFn: (payload: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries() });
};

export const useCloseCommissions = () =>
  useCommissionClosingMutation(
    (payload: { month: string; employees: { employee_id: number; total: number; share: number }[] }) =>
      apiClient.post(COMMISSION_CLOSING_URL, payload)
  );

export const useUndoCommissionClosing = () =>
  useCommissionClosingMutation((closing_id: string) =>
    apiClient.delete(COMMISSION_CLOSING_URL, { params: { closing_id } })
  );

export const useMoveCommissions = () =>
  useCommissionClosingMutation((payload: { month: string; employees: { employee_id: number; count: number; amount: number }[] }) =>
    apiClient.post(COMMISSION_MOVE_URL, payload)
  );

export const useUndoCommissionMove = () =>
  useCommissionClosingMutation((move_id: string) => apiClient.delete(COMMISSION_MOVE_URL, { params: { move_id } }));

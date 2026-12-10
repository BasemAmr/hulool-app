import { useAuthStore } from '@/features/auth/store/authStore';
import type { DataScope } from '@/api/types';

// Mirrors EmployeeSettings::UI_FLAGS in the plugin (the server registry, GET /settings/ui-flags, is
// the source of truth). The server always sends every flag already merged with its default, so this
// only answers for a user persisted in localStorage before the flags existed, until the next
// /auth/user sync replaces it. Adding a flag = one entry here and one in the registry.
export const UI_FLAG_DEFAULTS = {
  status_bar: false,
  transactions_log: true,
} as const;

export type UiFlagKey = keyof typeof UI_FLAG_DEFAULTS;

/** One screen switch of the logged-in user («تعديلات الواجهة»). */
export const useUiFlag = (key: UiFlagKey): boolean =>
  useAuthStore((state) => state.user?.ui_flags?.[key] ?? UI_FLAG_DEFAULTS[key]);

/** «نطاق الرؤية» of the logged-in user. Admin types always get 'all' from the server (F7). */
export const useDataScope = (): DataScope =>
  useAuthStore((state) => state.user?.data_scope ?? 'all');

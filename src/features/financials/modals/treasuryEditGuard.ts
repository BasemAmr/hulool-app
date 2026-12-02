import type { TreasuryAccount } from '@/api/types';

const TREASURY_FAMILY = ['treasury', 'cashbox', 'company', 'bank'];
export const isTreasuryFamily = (type: unknown) => TREASURY_FAMILY.includes(String(type ?? ''));

/**
 * Non-admin edit guard. Treasury balance is debit - credit; editing this leg by (dDebit, dCredit)
 * moves the paired leg by the opposite amount. Returns the treasury balance the edit would take
 * below zero, or null when no treasury account goes negative (or the change does not decrease it).
 */
export function findNegativeTreasuryEdit(
  treasuryData: TreasuryAccount[] | undefined,
  legType: unknown, legId: unknown,
  otherType: unknown, otherId: unknown,
  dDebit: number, dCredit: number,
): { current: number; projected: number } | null {
  const delta = isTreasuryFamily(legType) ? dDebit - dCredit
    : isTreasuryFamily(otherType) ? -(dDebit - dCredit) : 0;
  if (delta >= 0) return null;
  const id = isTreasuryFamily(legType) ? legId : otherId;
  const acc = treasuryData?.find((t) => String(t.id) === String(id));
  if (!acc) return null;
  const current = Number(acc.balance) || 0;
  const projected = current + delta;
  return projected < 0 ? { current, projected } : null;
}

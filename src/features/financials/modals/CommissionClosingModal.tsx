import React, { useEffect, useState } from 'react';
import { AlertCircle, Undo2 } from 'lucide-react';
import { useModalStore } from '@/shared/stores/modalStore';
import { useToast } from '@/shared/hooks/useToast';
import BaseModal from '@/shared/ui/layout/BaseModal';
import Button from '@/shared/ui/primitives/Button';
import { Spinner } from '@/shared/ui/shadcn/spinner';
import {
  useCloseCommissions,
  useCommissionClosingPreview,
  useUndoCommissionClosing,
} from '../api/treasuryQueries';

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round = (n: number) => Math.round(n * 100) / 100;
const errorText = (err: any) => err?.response?.data?.errors?.[0] || err?.response?.data?.message || err?.message || 'حدث خطأ غير متوقع';

const currentMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

export const CommissionClosingModal: React.FC = () => {
  const { isOpen, modalType, closeModal } = useModalStore();
  const isModalOpen = isOpen && modalType === 'commissionClosing';
  const toast = useToast();

  const [month, setMonth] = useState(currentMonth);
  const [shares, setShares] = useState<Record<number, string>>({});
  const { data, isFetching, error } = useCommissionClosingPreview(month, isModalOpen);
  const closeMutation = useCloseCommissions();
  const undoMutation = useUndoCommissionClosing();

  // Each employee starts with his own commissions; the admin edits after deducting shared expenses.
  useEffect(() => {
    if (data) setShares(Object.fromEntries(data.employees.map((e) => [e.employee_id, String(Math.max(0, e.total))])));
  }, [data]);

  if (!isModalOpen) return null;

  const employees = data?.employees ?? [];
  const shareOf = (id: number) => Number(shares[id] || 0);
  const sharesTotal = round(employees.reduce((sum, e) => sum + shareOf(e.employee_id), 0));
  const remaining = round((data?.total ?? 0) - sharesTotal);
  const invalid = employees.some((e) => !(shareOf(e.employee_id) >= 0)) || (sharesTotal > 0 && remaining < 0);

  const handleClose = () => {
    if (!data || !window.confirm(`إقفال عمولات شهر ${month}؟ سيُضاف ${money(sharesTotal)} ر.س إلى حسابات الموظفين.`)) return;
    closeMutation.mutate(
      {
        month,
        employees: employees.map((e) => ({ employee_id: e.employee_id, total: e.total, share: round(shareOf(e.employee_id)) })),
      },
      {
        onSuccess: () => toast.success('تم الإقفال', `تم إقفال عمولات شهر ${month}`),
        onError: (err) => toast.error('لم يتم الإقفال', errorText(err)),
      }
    );
  };

  const handleUndo = (closingId: string, closingMonth: string) => {
    if (!window.confirm(`التراجع عن إقفال شهر ${closingMonth}؟ ستُحذف جميع قيوده وتعود العمولات مفتوحة.`)) return;
    undoMutation.mutate(closingId, {
      onSuccess: () => toast.success('تم التراجع', `عمولات شهر ${closingMonth} مفتوحة من جديد`),
      onError: (err) => toast.error('لم يتم التراجع', errorText(err)),
    });
  };

  return (
    <BaseModal isOpen onClose={closeModal} title="إقفال عمولات الشهر" className="max-w-3xl">
      <div className="space-y-4 text-right" dir="rtl">
        <label className="flex items-center gap-3 text-sm font-bold text-text-primary">
          <span>الشهر</span>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="base-input h-9 w-44 rounded-lg border-border-default bg-background px-2 text-sm"
          />
          {isFetching && <Spinner size="sm" />}
        </label>

        {error && <p className="text-sm font-semibold text-status-danger-text">{errorText(error)}</p>}

        {data && data.already_credited.count > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-status-warning-border bg-status-warning-bg/30 p-3 text-xs text-text-primary">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>
              يوجد {data.already_credited.count} عمولة في هذا الشهر بمبلغ {money(data.already_credited.amount)} ر.س سُجلت
              مباشرة في حسابات الموظفين بالطريقة القديمة، ولا يشملها هذا الإقفال.
            </span>
          </div>
        )}

        {data && employees.length === 0 && (
          <p className="py-6 text-center text-sm text-text-secondary">لا توجد عمولات مفتوحة حتى نهاية هذا الشهر.</p>
        )}

        {employees.length > 0 && (
          <>
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="border-b border-border-default text-text-secondary">
                  <th className="p-2">الموظف</th>
                  <th className="p-2">إجمالي العمولات</th>
                  <th className="p-2">منها أشهر سابقة</th>
                  <th className="p-2">نصيب الموظف</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => (
                  <tr key={e.employee_id} className="border-b border-border-default">
                    <td className="p-2 font-bold text-text-primary">{e.name}</td>
                    <td className="p-2"><bdi>{money(e.total)}</bdi></td>
                    <td className="p-2"><bdi>{money(e.earlier)}</bdi></td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        aria-label={`نصيب ${e.name}`}
                        value={shares[e.employee_id] ?? ''}
                        onChange={(ev) => setShares((prev) => ({ ...prev, [e.employee_id]: ev.target.value }))}
                        className="base-input h-9 w-32 rounded-lg border-border-default bg-background px-2 text-sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-black text-text-primary">
                  <td className="p-2">الإجمالي</td>
                  <td className="p-2"><bdi>{money(data?.total ?? 0)}</bdi></td>
                  <td className="p-2" />
                  <td className="p-2"><bdi>{money(sharesTotal)}</bdi></td>
                </tr>
              </tfoot>
            </table>
            <div className="flex items-center justify-between gap-3">
              <p className={`text-xs font-semibold ${invalid ? 'text-status-danger-text' : 'text-text-secondary'}`}>
                {invalid ? 'مجموع الأنصبة أكبر من إجمالي العمولات أو يوجد نصيب غير صالح.' : <>المتبقي للشركة: <bdi>{money(remaining)}</bdi> ر.س</>}
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={handleClose}
                disabled={invalid || isFetching || closeMutation.isPending}
                isLoading={closeMutation.isPending}
              >
                إقفال الشهر
              </Button>
            </div>
          </>
        )}

        {data && data.closings.length > 0 && (
          <div className="border-t border-border-default pt-3">
            <h6 className="mb-2 text-sm font-bold text-text-primary">الإقفالات السابقة</h6>
            {data.closings.map((c) => (
              <div key={c.closing_id} className="flex items-center justify-between gap-3 border-b border-border-default py-2 text-xs">
                <span className="font-bold text-text-primary">
                  {c.month} · <bdi>{money(c.total)}</bdi> ر.س
                </span>
                <span className="flex-1 text-text-secondary">
                  {c.employees.map((e) => `${e.name}: ${money(e.share)}`).join('، ')}
                </span>
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => handleUndo(c.closing_id, c.month)}
                  disabled={undoMutation.isPending}
                >
                  <Undo2 size={13} className="me-1" />
                  تراجع
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </BaseModal>
  );
};

export default CommissionClosingModal;

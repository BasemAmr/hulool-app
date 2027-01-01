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
  useMoveCommissions,
  useUndoCommissionClosing,
  useUndoCommissionMove,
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
  const [picked, setPicked] = useState<number[]>([]);
  const moveMutation = useMoveCommissions();
  const undoMoveMutation = useUndoCommissionMove();

  // Each employee starts with an equal share or his own commissions, as set for the account; the admin edits
  // after deducting shared expenses.
  useEffect(() => {
    if (!data) return;
    setShares(Object.fromEntries(data.employees.map((e) => [e.employee_id, String(e.share ?? Math.max(0, e.total))])));
    setPicked([]);
  }, [data]);

  if (!isModalOpen) return null;

  const employees = data?.employees ?? [];
  const credited = data?.credited ?? [];
  const moves = data?.moves ?? [];
  const cleared = (data?.accounts ?? []).filter((a) => a.already_cleared > 0);
  const shareOf = (id: number) => Number(shares[id] || 0);
  const sharesTotal = round(employees.reduce((sum, e) => sum + shareOf(e.employee_id), 0));
  // What already left the accounts by hand was given before, so it is not there to share out.
  const payable = round((data?.total ?? 0) - cleared.reduce((sum, a) => sum + a.already_cleared, 0));
  const remaining = round(payable - sharesTotal);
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

  const handleMove = () => {
    const chosen = credited.filter((e) => picked.includes(e.employee_id));
    const total = round(chosen.reduce((sum, e) => sum + e.amount, 0));
    if (!window.confirm(`نقل عمولات شهر ${month} (${money(total)} ر.س) من حسابات: ${chosen.map((e) => e.name).join('، ')}؟ سينخفض رصيد كل موظف بقيمة عمولاته إلى أن تُقفل الشهر وتعطيه نصيبه.`)) return;
    moveMutation.mutate(
      { month, employees: chosen.map(({ employee_id, count, amount }) => ({ employee_id, count, amount })) },
      {
        onSuccess: () => toast.success('تم النقل', 'راجع الأنصبة ثم أقفل الشهر'),
        onError: (err) => toast.error('لم يتم النقل', errorText(err)),
      }
    );
  };

  const handleUndoMove = (moveId: string, moveMonth: string) => {
    if (!window.confirm(`التراجع عن نقل عمولات شهر ${moveMonth}؟ ستعود إلى حسابات الموظفين.`)) return;
    undoMoveMutation.mutate(moveId, {
      onSuccess: () => toast.success('تم التراجع', `عادت عمولات شهر ${moveMonth} إلى حسابات الموظفين`),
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

        {credited.length > 0 && (
          <div className="space-y-2 rounded-lg border border-status-warning-border bg-status-warning-bg/30 p-3 text-sm text-text-primary">
            <p className="flex items-start gap-2 text-xs">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>
                عمولات هذا الشهر مسجلة في حسابات هؤلاء الموظفين ولا يشملها الإقفال. اختر من تريد نقل عمولاته من حسابه، ثم أقفل
                الشهر ليظهر له سطر واحد بنصيبه.
              </span>
            </p>
            {credited.map((e) => (
              <label key={e.employee_id} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={picked.includes(e.employee_id)}
                  onChange={() =>
                    setPicked((prev) => (prev.includes(e.employee_id) ? prev.filter((id) => id !== e.employee_id) : [...prev, e.employee_id]))
                  }
                />
                <span className="font-bold">{e.name}</span>
                <span className="text-xs text-text-secondary">
                  {e.count} قيد · <bdi>{money(e.amount)}</bdi> ر.س
                </span>
              </label>
            ))}
            <Button
              variant="primary"
              size="sm"
              onClick={handleMove}
              disabled={picked.length === 0 || isFetching || moveMutation.isPending}
              isLoading={moveMutation.isPending}
            >
              نقل العمولات من حسابات الموظفين
            </Button>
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
                    <td className="p-2 text-text-primary">
                      <span className="font-bold">{e.name}</span>
                      {(e.other_credits ?? []).map((c, i) => (
                        <span key={i} className="block text-xs text-text-secondary">
                          <bdi>{c.date}</bdi> · {c.description}: <bdi>{money(c.amount)}</bdi>
                        </span>
                      ))}
                    </td>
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
            {(data?.accounts ?? []).filter((a) => a.split).map((a) => (
              <p key={a.account_id} className="text-xs text-text-secondary">
                «{a.name}»: {a.split === 'equal' ? 'أنصبة متساوية بين موظفي الحساب' : 'لكل موظف عمولاته فقط'}. يمكنك تعديل الأنصبة قبل الإقفال.
              </p>
            ))}
            {cleared.map((a) => (
              <p key={a.account_id} className="text-xs text-text-secondary">
                سبق إخراج <bdi>{money(a.already_cleared)}</bdi> ر.س من «{a.name}»، فسيُسجل هذا الجزء على حساب التسوية ولن يصبح رصيد
                الحساب سالبًا.
              </p>
            ))}
            <div className="flex items-center justify-between gap-3">
              <p className={`text-xs font-semibold ${invalid ? 'text-status-danger-text' : 'text-text-secondary'}`}>
                {invalid ? 'مجموع الأنصبة أكبر من المتاح للتوزيع أو يوجد نصيب غير صالح.' : <>المتبقي للشركة: <bdi>{money(remaining)}</bdi> ر.س</>}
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

        {moves.length > 0 && (
          <div className="border-t border-border-default pt-3">
            <h6 className="mb-2 text-sm font-bold text-text-primary">عمولات نُقلت من حسابات الموظفين</h6>
            {moves.map((m) => (
              <div key={m.move_id} className="flex items-center justify-between gap-3 border-b border-border-default py-2 text-xs">
                <span className="font-bold text-text-primary">{m.month}</span>
                <span className="flex-1 text-text-secondary">
                  {m.employees.map((e) => `${e.name}: ${money(e.amount)}`).join('، ')}
                </span>
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => handleUndoMove(m.move_id, m.month)}
                  disabled={undoMoveMutation.isPending}
                >
                  <Undo2 size={13} className="me-1" />
                  تراجع عن النقل
                </Button>
              </div>
            ))}
          </div>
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

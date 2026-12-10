// «ماذا سيحدث»: the window every admin entry point shows before it restores, cancels or reassigns a task.
// It asks the server what the action would do (POST /tasks/{id}/impact, a dry run of the same code), lists the
// answer, and runs the action only when the admin confirms. Nothing is written before that.
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import BaseModal from '@/shared/ui/layout/BaseModal';
import Button from '@/shared/ui/primitives/Button';
import { useToast } from '@/shared/hooks/useToast';
import { useModalStore } from '@/shared/stores/modalStore';
import { useTaskImpactStore, type TaskImpactAction, type TaskImpactRequest } from '@/shared/stores/taskImpactStore';
import { TOAST_MESSAGES } from '@/shared/constants/toastMessages';
import {
  useCancelTask,
  useReassignTask,
  useRestoreTask,
  useTaskImpact,
} from '@/features/tasks/api/taskQueries';
import type { TaskCancellationConflictData } from '@/api/types';

const ACTION_TEXT: Record<TaskImpactAction, { heading: string; confirm: string; danger: boolean }> = {
  restore: { heading: 'استعادة المهمة إلى «جديدة»', confirm: 'تأكيد الاستعادة', danger: false },
  cancel: { heading: 'إلغاء المهمة', confirm: 'تأكيد الإلغاء', danger: true },
  reassign: { heading: 'نقل المهمة إلى موظف آخر', confirm: 'تأكيد النقل', danger: false },
  unassign: { heading: 'إلغاء تكليف المهمة', confirm: 'تأكيد', danger: false },
};

// A refusal from the server carries its reason in the body; axios' own message only says "status code 400".
const errorText = (err: any, fallback: string): string =>
  err?.response?.data?.message || err?.message || fallback;

const TaskImpactModal = ({ request, onClose }: { request: TaskImpactRequest; onClose: () => void }) => {
  const { taskId, taskName, action, to, toName, useAssignRoute, onDone } = request;
  const text = ACTION_TEXT[action];

  const { success } = useToast();
  const openModal = useModalStore((state) => state.openModal);
  const restoreTask = useRestoreTask();
  const cancelTask = useCancelTask();
  const reassignTask = useReassignTask();

  // 'unassign' has no server list: it is only offered for New/Deferred tasks, which cannot hold a commission.
  const impact = useTaskImpact(action === 'unassign' ? null : { taskId, action, to });

  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const isLoading = action !== 'unassign' && impact.isLoading;
  const loadFailed = action !== 'unassign' && impact.isError;
  const lines = impact.data ?? [];
  // If the impact call failed the admin may only go back: never act on a consequence list we could not read.
  const canConfirm = !isLoading && !loadFailed && !running;

  const handleConfirm = async () => {
    setRunning(true);
    setRunError(null);
    try {
      let result: any;
      if (action === 'restore') {
        result = await restoreTask.mutateAsync({ id: taskId });
        success(TOAST_MESSAGES.TASK_RESTORED);
      } else if (action === 'cancel') {
        result = await cancelTask.mutateAsync({ id: taskId, decisions: { task_action: 'cancel' } });
        if ('success' in result && result.success === false && result.code === 'task_cancellation_conflict') {
          // The server wants decisions about received payments before it cancels: hand over to the existing form.
          const conflict = result.data as TaskCancellationConflictData;
          onClose();
          openModal('taskCancellation', {
            taskId,
            analysisData: {
              task_id: conflict.task_id,
              prepaid_receivable: conflict.prepaid_receivable,
              main_receivable: conflict.main_receivable,
              total_funds_involved: conflict.total_funds_involved,
            },
            onResolved: () => {
              success(TOAST_MESSAGES.TASK_CANCELLED);
              onDone?.(result);
            },
          });
          return;
        }
        success(TOAST_MESSAGES.TASK_CANCELLED);
      } else {
        result = await reassignTask.mutateAsync({
          id: taskId,
          to: action === 'unassign' ? null : (to ?? null),
          useAssignRoute,
        });
        success(action === 'unassign' ? 'تم إلغاء تكليف المهمة' : TOAST_MESSAGES.TASK_ASSIGNED);
      }
      onDone?.(result);
      onClose();
    } catch (err: any) {
      // Stay open: the admin sees why it failed, and nothing is retried silently.
      setRunError(errorText(err, TOAST_MESSAGES.OPERATION_FAILED));
      setRunning(false);
    }
  };

  const handleClose = () => {
    if (!running) onClose();
  };

  return (
    <BaseModal isOpen={true} onClose={handleClose} title="ماذا سيحدث" className="!max-w-xl">
      <div dir="rtl" className="space-y-4 text-right" data-testid="task-impact-modal">
        <div className="rounded-lg border border-border bg-background p-3">
          <div className="text-xs text-text-secondary">{text.heading}</div>
          <div className="mt-1 font-semibold text-text-primary">
            {taskName || `مهمة #${taskId}`}
            {action === 'reassign' && toName ? <span className="font-normal text-text-secondary"> ← {toName}</span> : null}
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center gap-2 py-4 text-sm text-text-secondary" data-testid="task-impact-loading">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>جاري حساب ما سيحدث...</span>
          </div>
        )}

        {loadFailed && (
          <div
            className="rounded-lg border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-text"
            data-testid="task-impact-error"
          >
            <div className="font-semibold">تعذر حساب ما سيحدث، ولم يتم تنفيذ أي إجراء.</div>
            <div className="mt-1">{errorText(impact.error, 'حدث خطأ غير متوقع')}</div>
          </div>
        )}

        {!isLoading && !loadFailed && action !== 'unassign' && lines.length === 0 && (
          <p className="py-2 text-sm text-text-primary" data-testid="task-impact-empty">
            لا توجد آثار مالية لهذا الإجراء. هل تريد المتابعة؟
          </p>
        )}

        {action === 'unassign' && (
          <p className="py-2 text-sm text-text-primary" data-testid="task-impact-plain">
            ستصبح المهمة غير مكلّفة بأي موظف. هل تريد المتابعة؟
          </p>
        )}

        {!isLoading && !loadFailed && lines.length > 0 && (
          <ul className="space-y-2" data-testid="task-impact-lines">
            {lines.map((line, index) => {
              const warn = line.kind === 'commission_paid_out';
              const Icon = warn ? AlertTriangle : CheckCircle2;
              return (
                <li
                  key={`${line.kind}-${index}`}
                  data-kind={line.kind}
                  className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                    warn
                      ? 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
                      : 'border-border bg-card text-text-primary'
                  }`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  {/* text_ar already carries the amount; line.amount is for machines (checks, exports) */}
                  <span className="flex-1">{line.text_ar}</span>
                </li>
              );
            })}
          </ul>
        )}

        {runError && (
          <div
            className="rounded-lg border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-text"
            data-testid="task-impact-run-error"
          >
            {runError}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={running} data-testid="task-impact-back">
            تراجع
          </Button>
          {loadFailed && (
            <Button type="button" variant="outline-primary" onClick={() => impact.refetch()} disabled={impact.isFetching}>
              إعادة المحاولة
            </Button>
          )}
          <Button
            type="button"
            variant={text.danger ? 'danger' : 'primary'}
            onClick={handleConfirm}
            disabled={!canConfirm}
            isLoading={running}
            data-testid="task-impact-confirm"
          >
            {text.confirm}
          </Button>
        </div>
      </div>
    </BaseModal>
  );
};

// Mounted once (ModalManager). Renders the window for whatever request an entry point put in the store.
export const TaskImpactHost = () => {
  const request = useTaskImpactStore((state) => state.request);
  const close = useTaskImpactStore((state) => state.close);
  if (!request) return null;
  // key: a new request (other task or action) starts from a fresh query and fresh state
  return (
    <TaskImpactModal
      key={`${request.action}-${request.taskId}-${request.to ?? ''}`}
      request={request}
      onClose={close}
    />
  );
};

export default TaskImpactModal;

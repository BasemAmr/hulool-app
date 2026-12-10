import  { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { Task } from '@/api/types';
import { useGetEmployeesForSelection } from '@/features/employees/api/employeeQueries';
import { useModalStore } from '@/shared/stores/modalStore';
import { openTaskImpact } from '@/shared/stores/taskImpactStore';

import BaseModal from '@/shared/ui/layout/BaseModal';
import Button from '@/shared/ui/primitives/Button';
import {
  ShadcnSelect as Select,
  ShadcnSelectContent as SelectContent,
  ShadcnSelectItem as SelectItem,
  ShadcnSelectTrigger as SelectTrigger,
  ShadcnSelectValue as SelectValue,
} from '@/shared/ui/shadcn/select';
import { UserPlus, X } from 'lucide-react';

const SELECT_NONE_ASSIGNEE = '__assignee_none__';

interface AssignTaskModalProps {
  task: Task;
}

interface AssignTaskForm {
  assigned_to_id: number | null;
}

const AssignTaskModal = () => {
  const { t } = useTranslation();
  const closeModal = useModalStore((state) => state.closeModal);
  const props = useModalStore((state) => state.props as AssignTaskModalProps);
  const { task } = props;

  const { data: employees = [], isLoading: isLoadingEmployees } = useGetEmployeesForSelection();

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
    reset
  } = useForm<AssignTaskForm>({
    defaultValues: {
      assigned_to_id: task?.assigned_to_id || null,
    },
  });

  // Update form when task changes
  useEffect(() => {
    if (task) {
      reset({
        assigned_to_id: task.assigned_to_id || null,
      });
    }
  }, [task, reset]);

  // Get current employee name
  const getCurrentAssignedEmployeeName = () => {
    if (!task?.assigned_to_id) return 'غير مكلف';
    const employee = employees.find(emp => emp.user_id === task.assigned_to_id);
    return employee ? employee.display_name : 'Unknown Employee';
  };

  // Saving never writes by itself: it opens «ماذا سيحدث», which makes the call when the admin confirms.
  const onSubmit = (data: AssignTaskForm) => {
    if (!task) return;

    const newAssignee = data.assigned_to_id ?? null;
    const currentAssignee = task.assigned_to_id ?? null;
    if (newAssignee === currentAssignee) {
      closeModal(); // nothing changes
      return;
    }

    if (newAssignee === null) {
      openTaskImpact({
        taskId: task.id,
        taskName: task.task_name,
        action: 'unassign',
        onDone: () => closeModal(),
      });
      return;
    }

    const newName = employees.find(emp => emp.user_id === newAssignee)?.display_name;
    openTaskImpact({
      taskId: task.id,
      taskName: task.task_name,
      action: 'reassign',
      to: newAssignee,
      toName: newName,
      // This modal is only offered for New/Deferred tasks (no commission possible). They keep the assign
      // route, which also sends the employee the "task assigned" notification that /reassign does not.
      useAssignRoute: task.status === 'New' || task.status === 'Deferred',
      onDone: () => closeModal(),
    });
  };

  if (!task) {
    return null;
  }

  return (
    <BaseModal
      isOpen={true}
      onClose={closeModal}
      title="تكليف المهمة"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Task Information */}
        <div className="p-4 rounded-lg bg-background border border-border space-y-3">
          <h6 className="font-semibold text-text-primary">معلومات المهمة</h6>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-text-secondary text-xs block">العميل:</span>
              <div className="font-medium text-text-primary">{task.client?.name || 'لا يوجد عميل'}</div>
            </div>
            <div className="space-y-2">
              <span className="text-text-secondary text-xs block">نوع المهمة:</span>
              <div className="font-medium text-text-primary">{t(`type.${task.type}`)}</div>
            </div>
            <div className="space-y-2">
              <span className="text-text-secondary text-xs block">الخدمة المقدمة:</span>
              <div className="font-medium text-text-primary">{task.task_name || t(`type.${task.type}`)}</div>
            </div>
            <div className="space-y-2">
              <span className="text-text-secondary text-xs block">المكلف الحالي:</span>
              <div className="font-medium text-primary">{getCurrentAssignedEmployeeName()}</div>
            </div>
          </div>
        </div>

        {/* Assignment Selection */}
        <div className="space-y-2">
          <label className="font-semibold text-text-primary text-sm flex items-center gap-2">
            <UserPlus size={16} />
            تكليف الموظف
          </label>
          <Controller
            name="assigned_to_id"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value == null ? SELECT_NONE_ASSIGNEE : String(field.value)}
                onValueChange={(v) =>
                  field.onChange(v === SELECT_NONE_ASSIGNEE ? null : Number(v))
                }
                disabled={isLoadingEmployees || isSubmitting}
              >
                <SelectTrigger className="h-10 w-full border-border bg-background px-3 text-text-primary focus:ring-2 focus:ring-ring disabled:opacity-50">
                  <SelectValue placeholder="غير مكلف" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[400] max-h-64">
                  <SelectItem value={SELECT_NONE_ASSIGNEE} className="text-text-primary">
                    غير مكلف
                  </SelectItem>
                  {employees.map((employee) => (
                    <SelectItem
                      key={employee.user_id}
                      value={String(employee.user_id)}
                      className="text-text-primary"
                    >
                      {employee.display_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {isLoadingEmployees && (
            <small className="text-text-secondary text-xs">جاري تحميل قائمة الموظفين...</small>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pt-4 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={closeModal}
            disabled={isSubmitting}
          >
            <X size={16} className="mr-1" />
            إلغاء
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || isLoadingEmployees}
            isLoading={isSubmitting}
          >
            <UserPlus size={16} className="mr-1" />
            {isSubmitting ? 'جاري الحفظ...' : 'حفظ التكليف'}
          </Button>
        </div>
      </form>
    </BaseModal>
  );
};

export default AssignTaskModal;

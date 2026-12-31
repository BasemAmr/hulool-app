/**
 * PendingReviewTasksTable - Specialized table for tasks pending review
 */

import React, { useMemo } from 'react';
import type { TaskWithInvoiceData } from '@/api/types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import HuloolDataGrid from '@/shared/grid/HuloolDataGrid';
import type { HuloolGridColumn } from '@/shared/grid/HuloolDataGrid';
import {
    GridActionBar,
    createEditAction,
    createGoogleDriveAction,
} from '@/shared/grid';
import type { GridAction } from '@/shared/grid';
import { useRejectTask } from '@/features/tasks/api/taskQueries';
import { useToast } from '@/shared/hooks/useToast';
import { useModalStore } from '@/shared/stores/modalStore';
import { useDrawerStore } from '@/shared/stores/drawerStore';
import type { CellProps } from 'react-datasheet-grid';
import { ClipboardCheck, X } from 'lucide-react';

import { taskNumberColumn } from './taskNumberColumn';
interface PendingReviewTasksTableProps {
    tasks: TaskWithInvoiceData[];
    isLoading: boolean;
    onEdit: (task: TaskWithInvoiceData) => void;
    onDelete: (task: TaskWithInvoiceData) => void;
}

// ================================
// CUSTOM CELL COMPONENTS
// ================================

const EmployeeNameCell = React.memo(({ rowData }: CellProps<TaskWithInvoiceData>) => (
    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--token-text-primary)' }}>
        {rowData.assigned_employee_name || '—'}
    </div>
));
EmployeeNameCell.displayName = 'EmployeeNameCell';

const ClientLinkCell = React.memo(({ rowData }: CellProps<TaskWithInvoiceData>) => {
    if (!rowData.client) {
        return <span className="hulool-cell-content" style={{ color: 'var(--token-text-muted)' }}>لا يوجد عميل</span>;
    }
    return (
        <span className="hulool-cell-content" style={{ fontWeight: 600 }}>
            <Link
                to={`/clients/${rowData.client.id}?mode=receivables`}
                className="no-underline font-semibold hover:text-primary transition-colors"
                style={{ color: 'var(--token-text-primary)' }}
                onClick={(e) => e.stopPropagation()}
            >
                {rowData.client.name}
            </Link>
        </span>
    );
});
ClientLinkCell.displayName = 'ClientLinkCell';

const ServiceWithNotesCell = React.memo(({ rowData, columnData }: CellProps<TaskWithInvoiceData, { t: (key: string) => string }>) => {
    const t = columnData?.t || ((key: string) => key);
    const displayName = rowData.task_name || t(`type.${rowData.type}`);
    const notes = rowData.notes;

    return (
        <div style={{ color: 'var(--token-text-primary)', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontWeight: 600 }}>{displayName}</span>
            {notes && (
                <span style={{ color: 'var(--token-text-secondary)', fontSize: '0.875rem', fontStyle: 'italic' }}>
                    ({notes})
                </span>
            )}
        </div>
    );
});
ServiceWithNotesCell.displayName = 'ServiceWithNotesCell';

const AmountCell = React.memo(({ rowData }: CellProps<TaskWithInvoiceData>) => (
    <div style={{ textAlign: 'right', fontWeight: 600, color: 'var(--token-text-primary)' }}>
        {rowData.amount.toFixed(2)}
    </div>
));
AmountCell.displayName = 'AmountCell';

// Paid amount — green only when > 0 (a positive signal worth highlighting)
const PaidAmountCell = React.memo(({ rowData }: CellProps<TaskWithInvoiceData>) => {
    const paidAmount = rowData.invoice_totals.paid_amount;
    return (
        <div style={{
            textAlign: 'right',
            fontWeight: 600,
            color: paidAmount > 0
                ? 'var(--token-status-success-text)'
                : 'var(--token-text-muted)',
        }}>
            {paidAmount.toFixed(2)}
        </div>
    );
});
PaidAmountCell.displayName = 'PaidAmountCell';

// Remaining amount — red only when > 0 (outstanding balance due)
const RemainingAmountCell = React.memo(({ rowData }: CellProps<TaskWithInvoiceData>) => {
    const remainingAmount = rowData.invoice_totals.remaining_amount;
    return (
        <div style={{
            textAlign: 'right',
            fontWeight: 600,
            color: remainingAmount > 0
                ? 'var(--token-status-danger-text)'
                : 'var(--token-text-muted)',
        }}>
            {remainingAmount.toFixed(2)}
        </div>
    );
});
RemainingAmountCell.displayName = 'RemainingAmountCell';

// Actions Cell
interface TaskActionsCellData {
    onEdit: (task: TaskWithInvoiceData) => void;
    onDelete: (task: TaskWithInvoiceData) => void;
    handleApproveTask: (task: TaskWithInvoiceData) => void;
    handleRejectTask: (task: TaskWithInvoiceData) => void;
    openDrawer: (drawer: string, data: any) => void;
    openModal: (modal: string, data: any) => void;
}

const ActionsCell = React.memo(({ rowData, rowIndex, columnData }: CellProps<TaskWithInvoiceData, TaskActionsCellData>) => {
    const task = rowData;
    const { onEdit, handleApproveTask, handleRejectTask, openDrawer } = columnData || {};

    if (!columnData) return null;

    const actions: GridAction<TaskWithInvoiceData>[] = [];

    // Google Drive
    if (task.client?.google_drive_link) {
        actions.push(createGoogleDriveAction<TaskWithInvoiceData>((t) => t.client?.google_drive_link));
    }

    // Follow-up Messages
    actions.push({
        type: 'message',
        onClick: () => openDrawer?.('taskFollowUp', {
            taskId: task.id,
            taskName: task.task_name || undefined,
            clientName: task.client?.name || 'عميل غير محدد',
        }),
        title: 'المراسلات',
    });

    // Review/Approve — neutral ghost, semantic green icon signals positive action
    actions.push({
        type: 'review',
        onClick: () => handleApproveTask?.(task),
        title: 'قبول المهمة',
        icon: <ClipboardCheck size={14} style={{ color: 'var(--token-status-success-text)' }} />,
    });

    // Reject — destructive (muted red ghost, reveals on hover)
    actions.push({
        type: 'reject',
        onClick: () => handleRejectTask?.(task),
        title: 'إعادة المهمة إلى الموظف',
        style: 'destructive',
        icon: <X size={14} />,
    });

    // Edit
    actions.push(createEditAction<TaskWithInvoiceData>(onEdit));

    return (
        <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', height: '100%' }}>
            <GridActionBar item={task} index={rowIndex} actions={actions} compact />
        </div>
    );
});
ActionsCell.displayName = 'ActionsCell';

// ================================
// MAIN COMPONENT
// ================================

const PendingReviewTasksTable: React.FC<PendingReviewTasksTableProps> = ({
    tasks,
    isLoading,
    onEdit,
    onDelete
}) => {
    const { t } = useTranslation();
    const rejectTaskMutation = useRejectTask();
    const { success, error } = useToast();
    const { openDrawer } = useDrawerStore();
    const { openModal } = useModalStore();

    const handleApproveTask = (task: TaskWithInvoiceData) => {
        openModal('approval', { task });
    };

    const handleRejectTask = (task: TaskWithInvoiceData) => {
        rejectTaskMutation.mutate({ id: task.id }, {
            onSuccess: () => {
                success('تم رفض المهمة', 'تم إعادة المهمة إلى الحالة "جديدة"');
            },
            onError: (err: any) => {
                error(t('common.error'), err.message || 'فشل رفض المهمة');
            }
        });
    };

    const sortedTasks = useMemo(() => {
        return [...tasks].sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
    }, [tasks]);

    const columns = useMemo((): HuloolGridColumn<TaskWithInvoiceData>[] => [
      taskNumberColumn<TaskWithInvoiceData>(),
        {
            id: 'employee',
            key: 'assigned_employee_name',
            title: 'جهة التصدير',
            type: 'custom',
            component: EmployeeNameCell,
            width: 120,
            grow: 0,
        },
        {
            id: 'client',
            key: 'client.name',
            title: 'اسم العميل',
            type: 'custom',
            component: ClientLinkCell,
            grow: 1,
        },
        {
            id: 'service',
            key: 'task_name',
            title: 'الخدمة المقدمة',
            type: 'custom',
            component: ServiceWithNotesCell,
            grow: 2,
        },
        {
            id: 'amount',
            key: 'amount',
            title: 'مبلغ المهمة',
            type: 'custom',
            component: AmountCell,
            width: 100,
            grow: 0,
        },
        {
            id: 'paid',
            key: 'invoice_totals.paid_amount',
            title: 'مبلغ مدفوع',
            type: 'custom',
            component: PaidAmountCell,
            width: 100,
            grow: 0,
        },
        {
            id: 'remaining',
            key: 'invoice_totals.remaining_amount',
            title: 'مبلغ متبقي',
            type: 'custom',
            component: RemainingAmountCell,
            width: 100,
            grow: 0,
        },
        {
            id: 'actions',
            key: 'id',
            title: t('tasks.tableHeaderActions'),
            type: 'custom',
            component: ActionsCell as React.ComponentType<CellProps<TaskWithInvoiceData>>,
            width: 200,
            grow: 0,
        },
    ], [t]);

    const columnsWithData = useMemo(() => {
        return columns.map(col => {
            if (col.id === 'service') return { ...col, columnData: { t } };
            if (col.id === 'actions') {
                return {
                    ...col,
                    columnData: {
                        onEdit,
                        onDelete,
                        handleApproveTask,
                        handleRejectTask,
                        openDrawer,
                        openModal,
                    },
                };
            }
            return col;
        });
    }, [columns, t, onEdit, onDelete, openModal, openDrawer]);

    return (
        <HuloolDataGrid
            data={sortedTasks}
            columns={columnsWithData as HuloolGridColumn<TaskWithInvoiceData>[]}
            isLoading={isLoading}
            emptyMessage="لا توجد مهام قيد المراجعة"
            typeField="type"
            showId={false}
            height="auto"
            minHeight={400}
        />
    );
};

export default PendingReviewTasksTable;

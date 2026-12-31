import React from 'react';
import type { CellProps } from 'react-datasheet-grid';
import type { HuloolGridColumn } from '@/shared/grid/HuloolDataGrid';

/**
 * A task's number is its id: unique, never given out again, and the same number the commission and
 * statement rows show for it. Every task table uses this one column, so the number reads the same everywhere.
 */
const TaskNumberCell = React.memo(({ rowData }: CellProps<{ id: number }>) => (
  <div style={{ textAlign: 'center', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--token-text-primary)' }}>
    {rowData.id}
  </div>
));
TaskNumberCell.displayName = 'TaskNumberCell';

export function taskNumberColumn<T extends { id: number }>(): HuloolGridColumn<T> {
  return {
    id: 'task_number',
    key: 'id',
    title: 'رقم المهمة',
    type: 'custom',
    component: TaskNumberCell as unknown as React.ComponentType<CellProps<T>>,
    width: 90,
    grow: 0,
  };
}

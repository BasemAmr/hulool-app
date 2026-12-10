import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { applyPageBackground } from '@/shared/utils/backgroundUtils';
import EmployeeOwnTasksTable from '@/features/tasks/components/tables/EmployeeOwnTasksTable';
import { useGetEmployeeOwnTasks } from '@/features/tasks/api/employeeTasksQueries';
import { Search, Filter, Layers, Plus } from 'lucide-react';
import { useModalStore } from '@/shared/stores/modalStore';
import Button from '@/shared/ui/primitives/Button';
import { useUiFlag, useDataScope } from '@/features/auth/hooks/useEmployeeSettings';

// What `?status=` may carry: the status names /tasks/employee/me filters on, plus 'Late' (a rule, not a
// stored status: New/Deferred and past due), which the status bar's late card opens. Anything else is ignored.
const TASK_STATUS_VALUES = ['New', 'In Progress', 'Pending Review', 'Completed', 'Deferred', 'Cancelled', 'Late'];

/**
 * EmployeeTasksPage - Page for employees to view and manage their own tasks
 * 
 * Features:
 * - HuloolDataGrid table representation with full cell background styles
 * - Offset Pagination (page, per_page, total count)
 * - Server-side search & filtering by status and task type
 * - Quick actions for task management
 */
const EmployeeTasksPage = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  const [searchParams, setSearchParams] = useSearchParams();
  const { openModal } = useModalStore();
  const statusBarOn = useUiFlag('status_bar');
  const isRestricted = useDataScope() === 'own';

  // The address holds the status filter, so a status bar card clicked while this page is already open
  // changes the list as well (the page does not remount when only the query string changes).
  const statusParam = searchParams.get('status') ?? '';
  const statusFilter = TASK_STATUS_VALUES.includes(statusParam) ? statusParam : '';

  // A new status starts from page 1. Done during render (not in an effect) so no request goes out for a
  // page number that belongs to the previous filter.
  const [pageStatus, setPageStatus] = useState(statusFilter);
  if (pageStatus !== statusFilter) {
    setPageStatus(statusFilter);
    setPage(1);
  }

  useEffect(() => {
    applyPageBackground('employee-tasks');
  }, []);

  // Server-side query for employee tasks with offset pagination & filters
  const { data, isLoading } = useGetEmployeeOwnTasks({
    page,
    per_page: perPage,
    search: searchTerm,
    status: statusFilter,
    type: typeFilter,
    // A «بياناته فقط» employee: with a status filter (a status bar card, or the dropdown) the list is only the
    // tasks he holds now, so it matches the card's count; without one the tasks he held before appear, read-only.
    include_previous: isRestricted && statusFilter ? false : undefined,
  });

  const tasks = data?.tasks || [];
  const pagination = data?.pagination;

  // Filter change handlers (resets page to 1)
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = new URLSearchParams(searchParams);
    if (e.target.value) next.set('status', e.target.value);
    else next.delete('status');
    setSearchParams(next);
  };

  const handleTypeFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setTypeFilter(e.target.value);
    setPage(1);
  };

  return (
    <div className="w-full p-4 space-y-4">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary m-0">مهامي</h1>
          <p className="text-xs text-text-secondary m-0">إدارة ومتابعة المهام المسندة</p>
        </div>

        <Button
          variant="primary"
          size="sm"
          className="gap-1.5 font-bold"
          onClick={() => openModal('taskForm', {})}
        >
          <Plus size={16} />
          <span>إضافة مهمة جديدة</span>
        </Button>
      </div>

      {/* Server-Side Filtering Bar (Search, Status Filter, Type Filter) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-card border border-border rounded-xl shadow-xs">
        {/* Search Input */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden bg-background">
          <span className="px-3 py-2 border-l border-border text-text-secondary">
            <Search size={16} />
          </span>
          <input
            type="text"
            className="flex-1 px-3 py-2 text-sm text-text-primary bg-transparent focus:outline-none placeholder:text-text-muted font-medium"
            placeholder="البحث في المهمة، العميل، رقم الجوال..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden bg-background">
          <span className="px-3 py-2 border-l border-border text-text-secondary">
            <Filter size={16} />
          </span>
          <select
            className="flex-1 px-3 py-2 text-sm text-text-primary bg-transparent focus:outline-none cursor-pointer font-bold"
            value={statusFilter}
            onChange={handleStatusFilterChange}
          >
            <option value="">جميع الحالات</option>
            <option value="New">جديد</option>
            <option value="In Progress">قيد العمل</option>
            <option value="Pending Review">في المراجعة</option>
            <option value="Completed">مكتمل</option>
            <option value="Deferred">مؤجل</option>
            <option value="Cancelled">ملغي</option>
            {/* Only with the status bar (or when arriving from its late card): older employees' list is unchanged */}
            {(statusBarOn || statusFilter === 'Late') && <option value="Late">متأخرة</option>}
          </select>
        </div>

        {/* Type Filter */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden bg-background">
          <span className="px-3 py-2 border-l border-border text-text-secondary">
            <Layers size={16} />
          </span>
          <select
            className="flex-1 px-3 py-2 text-sm text-text-primary bg-transparent focus:outline-none cursor-pointer font-bold"
            value={typeFilter}
            onChange={handleTypeFilterChange}
          >
            <option value="">جميع الأنواع</option>
            <option value="Government">حكومية</option>
            <option value="RealEstate">عقارية</option>
            <option value="Accounting">محاسبية</option>
            <option value="General">عامة</option>
          </select>
        </div>
      </div>

      {/* Tasks Table with Offset Pagination */}
      <EmployeeOwnTasksTable
        tasks={tasks}
        isLoading={isLoading}
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
};

export default EmployeeTasksPage;

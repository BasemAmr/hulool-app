import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import apiClient from '@/api/client';
import { useToast } from "@/shared/hooks/useToast";
import type {
  ApiResponse,
  Task,
  TaskPayload,
  TaskPaginatedData,
  UpdateTaskPayload,
  UpdateRequirementsPayload,
  CompleteTaskPayload,
  CompleteTaskResponse,
  ConflictResponse,
  PrepaidConflictData,
  TaskAmountConflictData,
  TaskCancellationConflictData,
  PrepaidResolutionDecisions,
  MainReceivableDecisions,
  TaskCancellationDecisions,
  ResolutionSummary,
  ConcurrentModificationData,
  TaskValidationResult,
  PendingReviewTasksData
} from '@/api/types';

export interface TaskFilters {
  page?: number;
  status?: string;
  type?: string;
  search?: string;
  client_id?: number;
}

// --- API Functions (Private to this file) ---
const TASKS_PER_PAGE = 20; // Define a constant for page size

const fetchTasks = async (filters: TaskFilters): Promise<TaskPaginatedData> => {
  const { data } = await apiClient.get<ApiResponse<TaskPaginatedData>>('/tasks', {
    params: { ...filters, page: 1, per_page: 1000 },
  });
  return data.data;
};

// New paginated fetch function for infinite queries
export const fetchPaginatedTasks = async ({ pageParam = 1, queryKey }: { pageParam?: number; queryKey: any }): Promise<TaskPaginatedData> => {
  const [_key, filters] = queryKey;
  const { data } = await apiClient.get<ApiResponse<TaskPaginatedData>>('/tasks', {
    params: { ...filters, page: pageParam, per_page: TASKS_PER_PAGE },
  });
  return data.data;
};

const fetchTaskById = async (taskId: number): Promise<Task> => {
  const { data } = await apiClient.get<ApiResponse<Task>>(`/tasks/${taskId}`);
  if (!data.success) {
    throw new Error(data.message || 'Failed to fetch task.');
  }
  return data.data;
};

const createTask = async (taskData: TaskPayload): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>('/tasks', taskData);
  if (!data.success) {
    throw new Error(data.message || 'Failed to create task.');
  }
  return data.data;
};

const updateTask = async ({ id, taskData }: { id: number; taskData: UpdateTaskPayload }): Promise<Task> => {
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}`, taskData);
  if (!data.success) {
    throw new Error(data.message || 'Failed to update task.');
  }
  return data.data;
};

const updateTaskAmount = async ({ taskId, amount, expenseAmount, reason }: { taskId: number; amount: number; expenseAmount?: number; reason?: string }): Promise<any> => {
  const { data } = await apiClient.put(`/tasks/${taskId}/amount`, { amount, expense_amount: expenseAmount, reason: reason || '' });
  if (!data.success) {
    throw new Error(data.message || 'Failed to update task amount.');
  }
  return data.data;
};

const updateTaskPrepaid = async ({ taskId, prepaidAmount, reason }: { taskId: number; prepaidAmount: number; reason?: string }): Promise<any> => {
  const { data } = await apiClient.put(`/tasks/${taskId}/prepaid`, { prepaid_amount: prepaidAmount, reason: reason || '' });
  if (!data.success) {
    throw new Error(data.message || 'Failed to update task prepaid.');
  }
  return data.data;
};

const deleteTask = async (id: number): Promise<void> => {
  const { data } = await apiClient.delete<ApiResponse<null>>(`/tasks/${id}`);
  if (!data.success) {
    throw new Error(data.message || 'Failed to delete task.');
  }
};

const updateRequirements = async (payload: UpdateRequirementsPayload): Promise<Task> => {
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${payload.task_id}/requirements`, { requirements: payload.requirements });
  if (!data.success) {
    throw new Error(data.message || 'Failed to update requirements.');
  }
  return data.data;
};

const createRequirements = async (payload: UpdateRequirementsPayload): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>(`/tasks/${payload.task_id}/requirements`, { requirements: payload.requirements });
  if (!data.success) {
    throw new Error(data.message || 'Failed to create requirements.');
  }
  return data.data;
};

// --- Update Task Completed Workflow API Functions ---
// Moved these declarations up so they are defined before being used in useMutation hooks

// API function to complete a task
const completeTask = async ({ id, payload }: { id: number; payload: CompleteTaskPayload }): Promise<CompleteTaskResponse> => {
  const { data } = await apiClient.post<ApiResponse<CompleteTaskResponse>>(`/tasks/${id}/complete`, payload);
  if (!data.success) throw new Error(data.message || 'Failed to complete task');
  return data.data;
};

// API function to defer a task
const deferTask = async ({ id }: { id: number }): Promise<Task> => {
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}/status`, { status: 'Deferred' });
  if (!data.success) throw new Error(data.message || 'Failed to defer task');
  return data.data;
};

// API function to resume a task
const resumeTask = async ({ id }: { id: number }): Promise<Task> => {
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}/status`, { status: 'New' });
  if (!data.success) throw new Error(data.message || 'Failed to resume task');
  return data.data;
};

// API function to restore a completed task to new status
const restoreTask = async ({ id }: { id: number }): Promise<Task> => {
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}/status`, { status: 'New' });
  if (!data.success) throw new Error(data.message || 'Failed to restore task');
  return data.data;
};

// Admin: move a task to another employee, or take it off its holder. Only the «ماذا سيحدث» window calls this.
// - to + !useAssignRoute: POST /tasks/{id}/reassign (any status; a task with a live commission loses it and goes back to review)
// - to + useAssignRoute:  PUT /tasks/{id}/assign (New/Deferred only; also sends the "task assigned" notification)
// - to = null:            PUT /tasks/{id}/assign {assigned_to_id: null}
const reassignTask = async ({ id, to, useAssignRoute }: { id: number; to: number | null; useAssignRoute?: boolean }): Promise<any> => {
  if (to !== null && !useAssignRoute) {
    const { data } = await apiClient.post(`/tasks/${id}/reassign`, { to });
    if (!data.success) throw new Error(data.message || 'Failed to reassign task');
    return data.data?.task ?? data.data;
  }
  const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}/assign`, { assigned_to_id: to });
  if (!data.success) throw new Error(data.message || 'Failed to assign task');
  return data.data;
};

// Comment 2: API function to unassign task (employee removes themselves)
const unassignTask = async (id: number): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>(`/tasks/${id}/unassign`);
  if (!data.success) throw new Error(data.message || 'Failed to unassign task');
  return data.data;
};

// API function to resolve prepaid change conflicts
const resolvePrepaidChange = async ({ id, new_prepaid_amount, decisions }: {
  id: number;
  new_prepaid_amount: number;
  decisions: PrepaidResolutionDecisions
}): Promise<ResolutionSummary> => {
  const { data } = await apiClient.post<ApiResponse<ResolutionSummary>>(`/tasks/${id}/resolve-prepaid-change`, {
    new_prepaid_amount,
    decisions
  });
  if (!data.success) throw new Error(data.message || 'Failed to resolve prepaid change');
  return data.data;
};

// NEW API FUNCTIONS FOR CONFLICT RESOLUTION

// API function to resolve task amount change conflicts
const resolveTaskAmountChange = async ({
  id,
  new_task_amount,
  main_receivable_decisions
}: {
  id: number;
  new_task_amount: number;
  main_receivable_decisions: MainReceivableDecisions
}): Promise<ResolutionSummary> => {
  const { data } = await apiClient.post<ApiResponse<ResolutionSummary>>(`/tasks/${id}/resolve-amount-change`, {
    new_task_amount,
    main_receivable_decisions
  });
  if (!data.success) throw new Error(data.message || 'Failed to resolve amount change');
  return data.data;
};

// API function to cancel task with conflict resolution
const cancelTask = async ({
  id,
  decisions
}: {
  id: number;
  decisions?: TaskCancellationDecisions
}): Promise<ResolutionSummary | ConflictResponse<TaskCancellationConflictData>> => {
  try {
    const payload = decisions || {};
    const { data } = await apiClient.post<ApiResponse<ResolutionSummary>>(`/tasks/${id}/cancel`, payload);
    if (!data.success) throw new Error(data.message || 'Failed to cancel task');
    return data.data;
  } catch (error: any) {
    // Handle 409 Conflict responses for task cancellation conflicts
    if (error.response?.status === 409 && error.response?.data?.code === 'task_cancellation_conflict') {
      return error.response.data as ConflictResponse<TaskCancellationConflictData>;
    }
    throw error;
  }
};

// NEW API FUNCTIONS FOR APPROVAL WORKFLOW

// API function to submit task for review
const submitTaskForReview = async ({ id }: { id: number }): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>(`/tasks/${id}/submit-for-review`);
  if (!data.success) throw new Error(data.message || 'Failed to submit task for review');
  return data.data;
};

// API function to approve task with financial data
const approveTask = async ({ id, expense_amount, notes, approved_at }: {
  id: number;
  expense_amount: number;
  notes?: string;
  approved_at?: string;
}): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>(`/tasks/${id}/approve`, {
    expense_amount,
    notes,
    approved_at
  });
  if (!data.success) throw new Error(data.message || 'Failed to approve task');
  return data.data;
};

// API function to reject task
const rejectTask = async ({ id, rejection_reason }: {
  id: number;
  rejection_reason?: string
}): Promise<Task> => {
  const { data } = await apiClient.post<ApiResponse<Task>>(`/tasks/${id}/reject`, {
    rejection_reason
  });
  if (!data.success) throw new Error(data.message || 'Failed to reject task');
  return data.data;
};

// Enhanced updateTask function that handles conflicts
const updateTaskWithConflictHandling = async ({
  id,
  taskData
}: {
  id: number;
  taskData: UpdateTaskPayload
}): Promise<Task | ConflictResponse<PrepaidConflictData | TaskAmountConflictData | ConcurrentModificationData>> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Task>>(`/tasks/${id}`, taskData);
    if (!data.success) {
      throw new Error(data.message || 'Failed to update task.');
    }
    return data.data;
  } catch (error: any) {
    // Handle 409 Conflict responses
    if (error.response?.status === 409) {
      return error.response.data as ConflictResponse<PrepaidConflictData | TaskAmountConflictData | ConcurrentModificationData>;
    }
    throw error;
  }
};


// API function to fetch pending review tasks with invoice totals
const fetchPendingReviewTasksWithInvoices = async (): Promise<PendingReviewTasksData> => {
  const { data } = await apiClient.get<ApiResponse<PendingReviewTasksData>>('/tasks/pending-review-with-invoices');
  if (!data.success) throw new Error(data.message || 'Failed to fetch pending review tasks');
  return data.data;
};


// --- React Query Hooks ---
export const useGetTasks = (filters: TaskFilters, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['tasks', filters],
    queryFn: () => fetchTasks(filters),
    enabled: options?.enabled ?? true,
    placeholderData: (previousData) => previousData, // Keep previous data while fetching new
    staleTime: 30 * 1000, // Keep data fresh for 30 seconds
    refetchInterval: 20 * 1000, // Refetch every 20 seconds
  });
};

// New infinite query hook for paginated tasks
export const useGetTasksInfinite = (filters: Omit<TaskFilters, 'page'>) => {
  return useInfiniteQuery({
    queryKey: ['tasks', filters],
    queryFn: fetchPaginatedTasks,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      // If the current page is less than the total pages, return the next page number
      if (lastPage.pagination.current_page < lastPage.pagination.total_pages) {
        return lastPage.pagination.current_page + 1;
      }
      // Otherwise, return undefined to signify there are no more pages
      return undefined;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000, // Keep data fresh for 30 seconds
    refetchInterval: 20 * 1000, // Refetch every 20 seconds
  });
};

export const useGetTask = (taskId: number) => {
  return useQuery({
    queryKey: ['task', taskId],
    queryFn: () => fetchTaskById(taskId),
    enabled: !!taskId, // Only fetch if taskId is provided
    staleTime: 30 * 1000, // Keep data fresh for 30 seconds
  });
};

// Query hook for pending review tasks with invoice data
export const useGetPendingReviewTasksWithInvoices = () => {
  return useQuery({
    queryKey: ['tasks', 'pending-review-with-invoices'],
    queryFn: fetchPendingReviewTasksWithInvoices,
    staleTime: 30 * 1000, // Keep data fresh for 30 seconds
    refetchInterval: 20 * 1000, // Refetch every 20 seconds
  });
};

export const useCreateTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createTask,
    onSuccess: (createdTask: Task) => { // Type 'createdTask'
      queryClient.invalidateQueries({ queryKey: ['tasks'] }); // Invalidate all tasks
      queryClient.invalidateQueries({ queryKey: ['clients'] }); // Invalidate clients to update task counts
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }); // Invalidate dashboard stats
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] }); // Invalidate tags columns view
      // Specific client tasks in case task was added from client profile
      queryClient.invalidateQueries({ queryKey: ['client', createdTask.client.id] }); // Correct client_id access
      queryClient.invalidateQueries({ queryKey: ['receivables', 'client', createdTask.client.id] }); // Invalidate receivables of the client

      // Invalidate new Invoice/Ledger system queries (prepaid tasks create invoices)
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices', 'client', createdTask.client.id] });
      queryClient.invalidateQueries({ queryKey: ['account', 'client', createdTask.client.id] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] }); // Invalidate all employee queries
      queryClient.invalidateQueries({ queryKey: ['employees'] }); // Invalidate employees list
    },
  });
};

export const useUpdateTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTask,
    onSuccess: (updatedTask: Task) => { // Type 'updatedTask'
      queryClient.invalidateQueries({ queryKey: ['tasks'] }); // Invalidate all tasks
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] }); // Invalidate specific task
      queryClient.invalidateQueries({ queryKey: ['clients'] }); // Invalidate clients to update task counts
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }); // Invalidate dashboard stats
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] }); // Invalidate tags columns view
      // Invalidate receivables for the client if task is updated
      queryClient.invalidateQueries({ queryKey: ['receivables', 'client', updatedTask.client.id] });

      // Invalidate new Invoice/Ledger system queries
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices', 'client', updatedTask.client.id] });
      queryClient.invalidateQueries({ queryKey: ['account'] }); // ← General invalidation for AccountLedgerTable
      queryClient.invalidateQueries({ queryKey: ['account', 'client', updatedTask.client.id] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] }); // Invalidate all employee queries
      queryClient.invalidateQueries({ queryKey: ['employees'] }); // Invalidate employees list
    },
  });
};

export const useUpdateTaskAmount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTaskAmount,
    onSuccess: (_, { taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

export const useUpdateTaskPrepaid = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTaskPrepaid,
    onSuccess: (_, { taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

export const useDeleteTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTask,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async (id) => {
      // 1. Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // 2. Snapshot the previous state of both queries
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // 3. Optimistically remove the task from the list
      if (previousTasksData) {
        // Handle infinite query data structure
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.filter((task: Task) => task.id !== id),
                pagination: {
                  ...page.pagination,
                  total: page.pagination.total - 1
                }
              })),
            };
          });
        } else {
          // Handle regular query data structure
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.filter((task: Task) => task.id !== id),
              pagination: {
                ...oldData.pagination,
                total: oldData.pagination.total - 1
              }
            };
          });
        }
      }

      // Update the dashboard view by removing the task
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };

          // Iterate over each task type group
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              // Remove the task from any client group
              newData[type] = newData[type].map((clientGroup: any) => {
                return {
                  ...clientGroup,
                  tasks: clientGroup.tasks.filter((t: Task) => t.id !== id)
                };
              }).filter((clientGroup: any) => clientGroup.tasks.length > 0); // Remove empty client groups
            }
          }
          return newData;
        });
      }

      // 4. Return a context object with the snapshotted values
      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    // If the mutation fails, use the context returned from onMutate to roll back
    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
      // Note: We'll handle toast notifications in the UI components
    },
    // Always refetch after error or success to ensure data consistency
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });

      // Invalidate new Invoice/Ledger system queries
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account'] });
    },
    onSuccess: () => {
      // The UI has already updated optimistically
      // Just ensure we invalidate related data
    }
  });
};

export const useUpdateRequirements = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateRequirements,
    onSuccess: (updatedTask: Task) => { // Type 'updatedTask'
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] }); // Invalidate specific task
      queryClient.invalidateQueries({ queryKey: ['tasks'] }); // Invalidate all tasks to reflect changes
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }); // Could affect dashboard if requirements are used there
    },
  });
};

export const useCreateRequirements = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createRequirements,
    onSuccess: (updatedTask: Task) => { // Type 'updatedTask'
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] }); // Invalidate specific task
      queryClient.invalidateQueries({ queryKey: ['tasks'] }); // Invalidate all tasks to reflect changes
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }); // Could affect dashboard
    },
  });
};

export const useReassignTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reassignTask,
    onSuccess: (_result, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['employee'] }); // employee-facing task lists
      queryClient.invalidateQueries({ queryKey: ['employees'] }); // employee ledgers and balances (reversal lines)
      queryClient.invalidateQueries({ queryKey: ['admin'] }); // admin employee profile tables
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account'] });
    },
  });
};

export const useResumeTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: resumeTask,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async ({ id }) => {
      // 1. Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // 2. Snapshot the previous state of both queries
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // 3. Optimistically update to the new value
      // Update the main tasks list (both regular and infinite queries)
      if (previousTasksData) {
        // Handle infinite query data structure
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.map((task: Task) =>
                  task.id === id ? { ...task, status: 'New' } : task
                ),
              })),
            };
          });
        } else {
          // Handle regular query data structure
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.map((task: Task) =>
                task.id === id ? { ...task, status: 'New' } : task
              ),
            };
          });
        }
      }

      // Update the dashboard view
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };

          // Iterate over each task type group
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              // Find the client containing the task
              newData[type] = newData[type].map((clientGroup: any) => {
                // Check if this client has the task
                const taskIndex = clientGroup.tasks.findIndex((t: Task) => t.id === id);
                if (taskIndex > -1) {
                  // Create a new array of tasks with the updated status
                  const updatedTasks = clientGroup.tasks.map((t: Task, index: number) =>
                    index === taskIndex ? { ...t, status: 'New' } : t
                  );
                  // Return the modified client group
                  return { ...clientGroup, tasks: updatedTasks };
                }
                return clientGroup;
              });
            }
          }
          return newData;
        });
      }

      // 4. Return a context object with the snapshotted values
      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    // If the mutation fails, use the context returned from onMutate to roll back
    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
      // Note: We'll handle toast notifications in the UI components
    },
    // Always refetch after error or success to ensure data consistency
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] });
    },
    onSuccess: (response: { id: number; status: string; receivable_id?: number }) => {
      // The UI has already updated optimistically
      queryClient.invalidateQueries({ queryKey: ['task', response.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    }
  });
};

export const useResolvePrepaidChange = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolvePrepaidChange,
    onSuccess: (result: ResolutionSummary) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      if (result.task?.id) {
        queryClient.invalidateQueries({ queryKey: ['task', result.task.id] });
        queryClient.invalidateQueries({ queryKey: ['receivables', 'client', result.task.client_id] });

        // Invalidate new Invoice/Ledger system queries for the client
        queryClient.invalidateQueries({ queryKey: ['invoices', 'client', result.task.client_id] });
        queryClient.invalidateQueries({ queryKey: ['account', 'client', result.task.client_id] });
      }
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      queryClient.invalidateQueries({ queryKey: ['client-credits'] });

      // Invalidate new Invoice/Ledger system queries
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
};

// NEW REACT QUERY HOOKS FOR CONFLICT RESOLUTION

export const useUpdateTaskWithConflicts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTaskWithConflictHandling,
    onSuccess: (result) => {
      // Only invalidate if it's a successful update (not a conflict response)
      if ('id' in result) {
        const updatedTask = result as Task;
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
        queryClient.invalidateQueries({ queryKey: ['clients'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['receivables', 'client', updatedTask.client_id] });
      }
      // If it's a conflict response, we don't invalidate queries yet
    },
  });
};

export const useResolveTaskAmountChange = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolveTaskAmountChange,
    onSuccess: (result: ResolutionSummary) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      if (result.task?.id) {
        queryClient.invalidateQueries({ queryKey: ['task', result.task.id] });
        queryClient.invalidateQueries({ queryKey: ['receivables', 'client', result.task.client_id] });

        // Invalidate new Invoice/Ledger system queries for the client
        queryClient.invalidateQueries({ queryKey: ['invoices', 'client', result.task.client_id] });
        queryClient.invalidateQueries({ queryKey: ['account', 'client', result.task.client_id] });
      }
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      queryClient.invalidateQueries({ queryKey: ['client-credits'] });

      // Invalidate new Invoice/Ledger system queries
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
};

export const useCancelTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelTask,
    onSuccess: (result: ResolutionSummary | ConflictResponse<TaskCancellationConflictData>) => {
      // Only invalidate if it's a successful resolution (not a conflict response)
      if ('resolution_summary' in result) {
        const resolutionResult = result as ResolutionSummary;
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        if (resolutionResult.task?.id) {
          queryClient.invalidateQueries({ queryKey: ['task', resolutionResult.task.id] });
          queryClient.invalidateQueries({ queryKey: ['receivables', 'client', resolutionResult.task.client_id] });

          // Invalidate new Invoice/Ledger system queries for the client
          queryClient.invalidateQueries({ queryKey: ['invoices', 'client', resolutionResult.task.client_id] });
          queryClient.invalidateQueries({ queryKey: ['account', 'client', resolutionResult.task.client_id] });
        }
        queryClient.invalidateQueries({ queryKey: ['clients'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['receivables'] });
        queryClient.invalidateQueries({ queryKey: ['client-credits'] });

        // Invalidate new Invoice/Ledger system queries
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

        // Employee-related invalidations
        queryClient.invalidateQueries({ queryKey: ['employee'] });
        queryClient.invalidateQueries({ queryKey: ['employees'] });
        queryClient.invalidateQueries({ queryKey: ['admin'] }); // admin employee profile tables
        queryClient.invalidateQueries({ queryKey: ['account'] });
      }
      // If it's a conflict response, we don't invalidate queries yet
    },
  });
};

export const useDeferTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deferTask,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async ({ id }) => {
      // 1. Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // 2. Snapshot the previous state of both queries
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // 3. Optimistically update to the new value
      // Update the main tasks list (both regular and infinite queries)
      if (previousTasksData) {
        // Handle infinite query data structure
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.map((task: Task) =>
                  task.id === id ? { ...task, status: 'Deferred' } : task
                ),
              })),
            };
          });
        } else {
          // Handle regular query data structure
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.map((task: Task) =>
                task.id === id ? { ...task, status: 'Deferred' } : task
              ),
            };
          });
        }
      }

      // Update the dashboard view
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };

          // Iterate over each task type group
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              // Find the client containing the task
              newData[type] = newData[type].map((clientGroup: any) => {
                // Check if this client has the task
                const taskIndex = clientGroup.tasks.findIndex((t: Task) => t.id === id);
                if (taskIndex > -1) {
                  // Create a new array of tasks with the updated status
                  const updatedTasks = clientGroup.tasks.map((t: Task, index: number) =>
                    index === taskIndex ? { ...t, status: 'Deferred' } : t
                  );
                  // Return the modified client group
                  return { ...clientGroup, tasks: updatedTasks };
                }
                return clientGroup;
              });
            }
          }
          return newData;
        });
      }

      // 4. Return a context object with the snapshotted values
      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    // If the mutation fails, use the context returned from onMutate to roll back
    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
      // Note: We'll handle toast notifications in the UI components
    },
    // Always refetch after error or success to ensure data consistency
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
    },
    onSuccess: (response: { id: number; status: string; receivable_id?: number }) => {
      // The UI has already updated optimistically
      queryClient.invalidateQueries({ queryKey: ['task', response.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      // Don't try to access client.id since it's not in the response
    }
  });
};


export const useCompleteTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeTask,
    onSuccess: (result: CompleteTaskResponse) => { // Type 'result'
      // Invalidate everything that could be affected by task completion
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', result.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] }); // General receivables summaries/lists
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }); // Dashboard stats
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] }); // Invalidate tags columns view

      // Invalidate specific client statement and payable lists if relevant
      // This now correctly checks if result.task exists before accessing client_id
      if (result.task?.client_id) {
        queryClient.invalidateQueries({ queryKey: ['receivables', 'client', result.task.client_id] });
        queryClient.invalidateQueries({ queryKey: ['receivables', 'payable', result.task.client_id] });

        // Invalidate new Invoice/Ledger system queries for the client
        queryClient.invalidateQueries({ queryKey: ['invoices', 'client', result.task.client_id] });
        queryClient.invalidateQueries({ queryKey: ['account', 'client', result.task.client_id] });
      }

      // Invalidate new Invoice/Ledger system queries (task completion creates invoices)
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Invalidate filtered receivables if task completion affects them (e.g., if a new receivable is created that is overdue/paid)
      queryClient.invalidateQueries({ queryKey: ['receivables', 'filtered', 'paid'] });
      queryClient.invalidateQueries({ queryKey: ['receivables', 'filtered', 'overdue'] });

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
};

// NEW REACT QUERY HOOKS FOR APPROVAL WORKFLOW

export const useSubmitTaskForReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: submitTaskForReview,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // Snapshot the previous state
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // Optimistically update to Pending Review status
      if (previousTasksData) {
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.map((task: Task) =>
                  task.id === id ? { ...task, status: 'Pending Review' } : task
                ),
              })),
            };
          });
        } else {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.map((task: Task) =>
                task.id === id ? { ...task, status: 'Pending Review' } : task
              ),
            };
          });
        }
      }

      // Update dashboard view
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              newData[type] = newData[type].map((clientGroup: any) => {
                const taskIndex = clientGroup.tasks.findIndex((t: Task) => t.id === id);
                if (taskIndex > -1) {
                  const updatedTasks = clientGroup.tasks.map((t: Task, index: number) =>
                    index === taskIndex ? { ...t, status: 'Pending Review' } : t
                  );
                  return { ...clientGroup, tasks: updatedTasks };
                }
                return clientGroup;
              });
            }
          }
          return newData;
        });
      }

      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
    },
    onSuccess: (updatedTask: Task) => {
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    }
  });
};

export const useApproveTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: approveTask,
    onSuccess: (updatedTask: Task) => {
      // Invalidate all relevant queries since task completion affects many areas
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });

      // Invalidate new Invoice/Ledger system queries (task approval creates invoices)
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['account', 'clients'] });

      // Invalidate client-specific data
      if (updatedTask.client?.id) {
        queryClient.invalidateQueries({ queryKey: ['receivables', 'client', updatedTask.client.id] });
        queryClient.invalidateQueries({ queryKey: ['client', updatedTask.client.id] });

        // Invalidate new Invoice/Ledger system queries for the client
        queryClient.invalidateQueries({ queryKey: ['invoices', 'client', updatedTask.client.id] });
        queryClient.invalidateQueries({ queryKey: ['account', 'client', updatedTask.client.id] });
      }

      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    }
  });
};

export const useRejectTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: rejectTask,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // Snapshot the previous state
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // Optimistically update to New status
      if (previousTasksData) {
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.map((task: Task) =>
                  task.id === id ? { ...task, status: 'New' } : task
                ),
              })),
            };
          });
        } else {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.map((task: Task) =>
                task.id === id ? { ...task, status: 'New' } : task
              ),
            };
          });
        }
      }

      // Update dashboard view
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              newData[type] = newData[type].map((clientGroup: any) => {
                const taskIndex = clientGroup.tasks.findIndex((t: Task) => t.id === id);
                if (taskIndex > -1) {
                  const updatedTasks = clientGroup.tasks.map((t: Task, index: number) =>
                    index === taskIndex ? { ...t, status: 'New' } : t
                  );
                  return { ...clientGroup, tasks: updatedTasks };
                }
                return clientGroup;
              });
            }
          }
          return newData;
        });
      }

      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
    },
    onSuccess: (updatedTask: Task) => {
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    }
  });
};

export const useRestoreTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: restoreTask,
    // --- START: OPTIMISTIC UPDATE LOGIC ---
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });

      // Snapshot the previous state
      const previousTasksData: any = queryClient.getQueryData(['tasks']);
      const previousDashboardData: any = queryClient.getQueryData(['dashboard', 'clientsWithActiveTasks']);

      // Optimistically update to New status
      if (previousTasksData) {
        if (previousTasksData.pages) {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                tasks: page.tasks.map((task: Task) =>
                  task.id === id ? { ...task, status: 'New' } : task
                ),
              })),
            };
          });
        } else {
          queryClient.setQueryData(['tasks'], (oldData: any) => {
            return {
              ...oldData,
              tasks: oldData.tasks.map((task: Task) =>
                task.id === id ? { ...task, status: 'New' } : task
              ),
            };
          });
        }
      }

      // Update dashboard view - restore completed task to active tasks
      if (previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], (oldData: any) => {
          const newData = { ...oldData };
          for (const type in newData) {
            if (newData.hasOwnProperty(type)) {
              newData[type] = newData[type].map((clientGroup: any) => {
                const taskIndex = clientGroup.tasks.findIndex((t: Task) => t.id === id);
                if (taskIndex > -1) {
                  const updatedTasks = clientGroup.tasks.map((t: Task, index: number) =>
                    index === taskIndex ? { ...t, status: 'New' } : t
                  );
                  return { ...clientGroup, tasks: updatedTasks };
                }
                return clientGroup;
              });
            }
          }
          return newData;
        });
      }

      return { previousTasksData, previousDashboardData };
    },
    // --- END: OPTIMISTIC UPDATE LOGIC ---

    onError: (_err, _variables, context) => {
      if (context?.previousTasksData) {
        queryClient.setQueryData(['tasks'], context.previousTasksData);
      }
      if (context?.previousDashboardData) {
        queryClient.setQueryData(['dashboard', 'clientsWithActiveTasks'], context.previousDashboardData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'clientsWithActiveTasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-by-tags'] });
    },
    onSuccess: (updatedTask: Task) => {
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      // Employee-related invalidations
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      // A restore reverses the commission (a reversal line in the employee's ledger) and reopens the invoice side
      queryClient.invalidateQueries({ queryKey: ['admin'] }); // admin employee profile tables
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['account'] });
    }
  });
};

// --- Validation Endpoints ---

/**
 * Validate task edit before applying changes
 * Shows consequences, warnings, and errors for proposed changes
 */
const validateTaskEdit = async ({ taskId, proposed }: { taskId: number; proposed: Partial<UpdateTaskPayload> }): Promise<TaskValidationResult> => {
  const { data } = await apiClient.post<ApiResponse<TaskValidationResult>>(`/validate/task/${taskId}`, proposed);
  if (!data.success) {
    throw new Error(data.message || 'Validation failed');
  }
  return data.data;
};

/**
 * React Query hook for task edit validation
 * Use this before calling updateTask mutation to show consequences to user
 */
export const useValidateTaskEdit = () => {
  return useMutation({
    mutationFn: validateTaskEdit,
  });
};

// Comment 2: Updated to use correct /tasks/{id}/unassign endpoint with toast and comprehensive invalidation
export const useUnassignTask = () => {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: unassignTask,
    onSuccess: (updatedTask: Task) => {
      toast.success('تم إلغاء التعيين', 'تم سحب المهمة منك بنجاح');

      // Invalidate task queries
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });

      // Invalidate employee tasks (employee-specific views)
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['employeeTasks'] });
    },
    onError: (error: any) => {
      toast.error('خطأ في إلغاء التعيين', error?.message || 'فشل سحب المهمة');
    },
  });
};

export const useMarkTaskUrgent = () => {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  return useMutation({
    mutationFn: async (taskId: number) => {
      const { data } = await apiClient.post(`/tasks/${taskId}/mark-urgent`);
      return data;
    },
    onSuccess: (data) => {
      if (data.success) {
        success("تم تمييز المهمة كعاجلة", "تم تحديث حالة المهمة بنجاح");
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['task'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      } else {
        error("فشل التحديث", data.message || "حدث خطأ أثناء تحديث المهمة");
      }
    },
    onError: (err: any) => {
      error("خطأ", err.response?.data?.message || "فشل الاتصال بالخادم");
    }
  });
};

export const useRemoveTaskUrgent = () => {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  return useMutation({
    mutationFn: async (taskId: number) => {
      const { data } = await apiClient.put(`/tasks/${taskId}/remove-urgent`);
      return data;
    },
    onSuccess: (data) => {
      if (data.success) {
        success("تم إزالة حالة الاستعجال", "تم تحديث حالة المهمة بنجاح");
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['task'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      } else {
        error("فشل التحديث", data.message || "حدث خطأ أثناء تحديث المهمة");
      }
    },
    onError: (err: any) => {
      error("خطأ", err.response?.data?.message || "فشل الاتصال بالخادم");
    }
  });
};

// --- «ماذا سيحدث»: what restore, cancel or reassign would do (POST /tasks/{id}/impact, a dry run) ---

export interface TaskImpactLine {
  kind: string;
  text_ar: string;
  amount?: number;
}

export type TaskImpactQuery = { taskId: number; action: 'restore' | 'cancel' | 'reassign'; to?: number | null };

const fetchTaskImpact = async ({ taskId, action, to }: TaskImpactQuery): Promise<TaskImpactLine[]> => {
  const { data } = await apiClient.post<ApiResponse<TaskImpactLine[]>>(
    `/tasks/${taskId}/impact`,
    action === 'reassign' ? { action, to } : { action }
  );
  if (!data.success) throw new Error(data.message || 'Failed to compute the impact');
  return Array.isArray(data.data) ? data.data : [];
};

// Never cached: the list must describe the task as it is right now, and the same window can be reopened.
export const useTaskImpact = (query: TaskImpactQuery | null) => {
  return useQuery({
    queryKey: ['task-impact', query?.taskId, query?.action, query?.to ?? null],
    queryFn: () => fetchTaskImpact(query!),
    enabled: !!query,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
};

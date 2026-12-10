import { create } from 'zustand';

// 'unassign' has no server impact list (POST /tasks/{id}/impact knows restore, cancel and reassign only);
// it is only offered for New/Deferred tasks, which cannot hold a commission.
export type TaskImpactAction = 'restore' | 'cancel' | 'reassign' | 'unassign';

export interface TaskImpactRequest {
  taskId: number;
  taskName?: string | null;
  action: TaskImpactAction;
  /** reassign: WP user id of the new holder */
  to?: number | null;
  toName?: string | null;
  /**
   * reassign only. true = PUT /tasks/{id}/assign (New/Deferred; fires the "task assigned" notification, which
   * POST /tasks/{id}/reassign does not). false/undefined = POST /tasks/{id}/reassign (any status).
   */
  useAssignRoute?: boolean;
  /** Called once the action succeeded, with the server's task payload when it sent one. */
  onDone?: (result: any) => void;
}

interface TaskImpactState {
  request: TaskImpactRequest | null;
  open: (request: TaskImpactRequest) => void;
  close: () => void;
}

// A store of its own, not modalStore: modalStore holds one modal at a time, and the edit form
// (TaskModal) has to stay mounted underneath the window so its fields are not lost.
export const useTaskImpactStore = create<TaskImpactState>((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}));

/** The only way an admin entry point starts restore, cancel or reassign: show «ماذا سيحدث» first. */
export const openTaskImpact = (request: TaskImpactRequest) => useTaskImpactStore.getState().open(request);

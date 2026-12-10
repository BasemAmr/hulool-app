import { useEffect, useRef } from 'react';
import apiClient from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { useAuthStore } from '@/features/auth/store/authStore';
import type { ApiResponse, User } from '@/api/types';

// F1: re-read the profile at most this often, however many times the tab regains focus.
const MIN_SYNC_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Re-reads the logged-in user's profile (type, permissions, settings, active) on app open and
 * when the tab becomes visible again, so admin changes appear without a logout.
 * Mounted once, in App.tsx. A dead session is handled by the 401 interceptor in api/client.ts.
 */
export const useSessionSync = () => {
  const status = useAuthStore((state) => state.status);
  const lastSyncRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const sync = async () => {
      if (inFlightRef.current || Date.now() - lastSyncRef.current < MIN_SYNC_INTERVAL_MS) return;
      inFlightRef.current = true;
      // Stamped before the request: if it fails, the next focus must not hammer the server.
      lastSyncRef.current = Date.now();
      try {
        const { data } = await apiClient.get<ApiResponse<User>>('/auth/user');
        if (!data.success) throw new Error(data.message || 'Failed to fetch user data.');
        useAuthStore.getState().setUser(data.data);
        queryClient.invalidateQueries({ queryKey: ['current-user-capabilities'] });
      } catch (err) {
        console.warn('Session sync failed:', err);
      } finally {
        inFlightRef.current = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') sync();
    };

    sync();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [status]);
};

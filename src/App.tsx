import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { useEffect } from 'react';
import { router } from '@/app/router';
import { queryClient } from '@/api/queryClient';
import { setForbiddenNotifier, setSessionNavigator } from '@/api/client';
import { ToastProvider, useToast } from '@/shared/hooks/useToast';
import { useNonceRefresh } from '@/shared/hooks/useNonceRefresh';
import { useSessionSync } from '@/features/auth/hooks/useSessionSync';
import { initializeBackgrounds } from '@/shared/utils/backgroundUtils';
import { initializeSounds } from '@/shared/utils/soundUtils';

// api/client.ts cannot reach the router, so it navigates through this.
setSessionNavigator((path) => {
  void router.navigate(path, { replace: true });
});

// Lets the axios interceptor show a toast for a 403. It must sit inside ToastProvider.
const ForbiddenNotifier = () => {
  const { error } = useToast();
  useEffect(() => {
    setForbiddenNotifier(() => error('ليس لديك صلاحية'));
    return () => setForbiddenNotifier(null);
  }, [error]);
  return null;
};

function App() {
  useNonceRefresh();
  useSessionSync();

  useEffect(() => {
    initializeBackgrounds();
    initializeSounds();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ForbiddenNotifier />
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;

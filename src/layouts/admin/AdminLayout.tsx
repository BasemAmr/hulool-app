import { Outlet, useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import Navbar from './AdminNavbar';
import ModalManager from '@/shared/modals/ModalManager';
import TaskFollowUpPanel from '@/features/tasks/components/followup/TaskFollowUpPanel';
import PageTitle from '@/app/router/PageTitle';

const PageWrapper = () => {
  const location = useLocation();
  
  // Determine page type from current route
  const pageType = useMemo(() => {
    const path = location.pathname;
    if (path === '/dashboard') return 'dashboard';
    if (path === '/tasks') return 'tasks';
    if (path === '/clients') return 'clients';
    if (path === '/receivables') return 'receivables';
    if (path === '/settings') return 'settings';
    if (path.startsWith('/clients/')) return 'clientProfile';
    return 'default';
  }, [location.pathname]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-bg-surface rtl" data-page={pageType}>
      <PageTitle />
      <Navbar />
       <main 
        className="flex-1 overflow-y-auto bg-bg-surface ltr"
        style={{ 
          scrollbarWidth: 'thin',
          scrollbarColor: 'var(--token-border-strong) var(--token-bg-surface)'
        }}
      >
        <div className="[direction:rtl] p-3 md:p-6 min-h-full w-full">

          <Outlet /> {/* Child routes will be rendered here */}
         </div>
      </main> 
      <ModalManager />
      <TaskFollowUpPanel />
    </div>
  );
};

export default PageWrapper;
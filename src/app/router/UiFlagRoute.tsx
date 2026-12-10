import { Navigate } from 'react-router-dom';
import { useUiFlag } from '@/features/auth/hooks/useEmployeeSettings';
import type { UiFlagKey } from '@/features/auth/hooks/useEmployeeSettings';

/**
 * Shows its page only while the employee's screen switch is on; otherwise redirects. A guard at the
 * route (not inside the page) so the page's own requests are never sent for an employee who cannot see it.
 */
const UiFlagRoute = ({ flag, redirectTo, children }: { flag: UiFlagKey; redirectTo: string; children: React.ReactNode }) =>
  useUiFlag(flag) ? <>{children}</> : <Navigate to={redirectTo} replace />;

export default UiFlagRoute;

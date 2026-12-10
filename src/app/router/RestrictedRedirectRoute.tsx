import { Navigate } from 'react-router-dom';
import { useDataScope } from '@/features/auth/hooks/useEmployeeSettings';

/**
 * For pages a «بياناته فقط» employee does not get (the commission account pages list other employees'
 * commissions, which are outside his data). Redirects him at the route, so the page's own requests are never sent;
 * everyone else gets the page as before.
 */
const RestrictedRedirectRoute = ({ redirectTo, children }: { redirectTo: string; children: React.ReactNode }) =>
  useDataScope() === 'own' ? <Navigate to={redirectTo} replace /> : <>{children}</>;

export default RestrictedRedirectRoute;

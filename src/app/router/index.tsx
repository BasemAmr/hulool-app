import { createBrowserRouter, Navigate } from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import LoginPage from '@/features/auth/pages/LoginPage';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import EmployeeRoute from './EmployeeRoute';
import UiFlagRoute from './UiFlagRoute';
import RestrictedRedirectRoute from './RestrictedRedirectRoute';
import RoleBasedRedirect from './RoleBasedRedirect';
import AdminLayout from '@/layouts/admin/AdminLayout';
import EmployeeLayout from '@/layouts/employee/EmployeeLayout';
import AllClientsPage from '@/features/clients/pages/AllClientsPage';
import AllTasksPage from '@/features/tasks/pages/AllTasksPage';
import ReceivablesPage from '@/features/receivables/pages/ReceivablesPage';
import PaidReceivablesPage from '@/features/receivables/pages/PaidReceivablesPage';
import OverdueReceivablesPage from '@/features/receivables/pages/OverdueReceivablesPage';
import ClientProfilePage from '@/features/clients/pages/ClientProfilePage';
import DashboardPage from '@/features/dashboard/pages/DashboardPage';
import SettingsPage from '@/features/settings/pages/SettingsPage';
import TagsPage from '@/features/tags/pages/TagsPage';
import EmployeeManagementPage from '@/features/employees/pages/admin/EmployeeManagementPage';
import AllEmployeesPage from '@/features/employees/pages/admin/AllEmployeesPage';
import EmployeeProfilePage from '@/features/employees/pages/admin/EmployeeProfilePage';
import FinancialCenterPage from '@/features/financials/pages/FinancialCenterPage';
import InvoicesHubPage from '@/features/invoices/pages/InvoicesHubPage';
import CompanyProfilePage from '@/features/financials/pages/CompanyProfilePage';
import PendingCommissionsPage from '@/features/financials/pages/PendingCommissionsPage';
import EmployeeDashboardPage from '@/features/employee-dashboard/pages/EmployeeDashboardPage';
import EmployeeTasksPage from '@/features/tasks/pages/EmployeeTasksPage';
import EmployeeClientsPage from '@/features/employees/pages/employee/EmployeeClientsPage';
import EmployeeFinancialsPage from '@/features/employees/pages/employee/EmployeeFinancialsPage';
import EmployeeClientProfilePage from '@/features/employees/pages/employee/EmployeeClientProfilePage';
import EmployeeNotificationsPage from '@/features/employees/pages/employee/EmployeeNotificationsPage';
import EmployeeClientReceivablesPage from '@/features/employees/pages/employee/EmployeeClientReceivablesPage';
import EmployeeReceivablesPage from '@/features/employees/pages/employee/EmployeeReceivablesPage';
import EmployeeSettingsPage from '@/features/employees/pages/employee/EmployeeSettingsPage';
import EmployeeOnboardingPage from '@/features/employees/pages/employee/EmployeeOnboardingPage';
import EmployeeAccountsPage from '@/features/employees/pages/employee/EmployeeAccountsPage';
import { TreasuryAccountsPage } from '@/features/financials/pages/TreasuryAccountsPage';
import { TreasuryCategoryListPage } from '@/features/financials/pages/TreasuryCategoryListPage';
import { TreasuryAccountDetailsPage } from '@/features/financials/pages/TreasuryAccountDetailsPage';
import { EmployeeCommissionsAccountPage } from '@/features/financials/pages/EmployeeCommissionsAccountPage';


const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <ProtectedRoute />,
    children: [
      { index: true, element: <RoleBasedRedirect /> },
      {
        path: 'dashboard', element: <AdminRoute />,
        children: [{ element: <AdminLayout />, children: [{ index: true, element: <DashboardPage /> }] }],
      },
      {
        path: 'clients', element: <AdminRoute />,
        children: [{
          element: <AdminLayout />, children: [
            { index: true, element: <AllClientsPage /> },
            { path: ':id', element: <ClientProfilePage /> },
          ]
        }],
      },
      {
        path: 'tasks', element: <AdminRoute />,
        children: [{ element: <AdminLayout />, children: [{ index: true, element: <AllTasksPage /> }] }],
      },
      {
        path: 'tags', element: <AdminRoute />,
        children: [{ element: <AdminLayout />, children: [{ index: true, element: <TagsPage /> }] }],
      },
      {
        path: 'employees', element: <AdminRoute />,
        children: [{
          element: <AdminLayout />, children: [
            { index: true, element: <EmployeeManagementPage /> },
            { path: 'all', element: <AllEmployeesPage /> },
            { path: ':id/:mode?', element: <EmployeeProfilePage /> },
          ]
        }],
      },
      {
        path: 'company', element: <AdminRoute />,
        children: [{ element: <AdminLayout />, children: [{ path: ':id', element: <CompanyProfilePage /> }] }],
      },
      {
        path: 'settings', element: <AdminRoute />,
        children: [{ element: <AdminLayout />, children: [{ index: true, element: <SettingsPage /> }] }],
      },
      {
        path: 'receivables', element: <AdminRoute />,
        children: [{
          element: <AdminLayout />, children: [
            { index: true, element: <ReceivablesPage /> },
            { path: 'paid', element: <PaidReceivablesPage /> },
            { path: 'overdue', element: <OverdueReceivablesPage /> },
          ]
        }],
      },
      {
        path: 'financial-center', element: <AdminRoute />,
        children: [{
          element: <AdminLayout />, children: [
            { index: true, element: <Navigate to="treasury-accounts" replace /> },
            { path: 'treasury-accounts', element: <FinancialCenterPage /> },
            { path: 'pending', element: <PendingCommissionsPage /> },
            { path: 'invoices', element: <InvoicesHubPage /> },
            { path: "treasury/:subType", element: <TreasuryCategoryListPage /> },
            { path: "treasury-accounts/:id", element: <TreasuryAccountDetailsPage /> },
            { path: "commission-accounts/:id", element: <EmployeeCommissionsAccountPage /> },
            { path: "employee-commissions/:id", element: <EmployeeCommissionsAccountPage /> },

          ]
        }],
      },
      {
        path: 'employee', element: <EmployeeRoute />,
        children: [
          { path: 'onboarding', element: <EmployeeOnboardingPage /> },
          {
            element: <EmployeeLayout />, children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              { path: 'dashboard', element: <EmployeeDashboardPage /> },
              { path: 'tasks', element: <EmployeeTasksPage /> },
              { path: 'clients', element: <EmployeeClientsPage /> },
              { path: 'clients/:id', element: <EmployeeClientProfilePage /> },
              { path: 'receivables', element: <EmployeeReceivablesPage /> },
              { path: 'financials', element: <UiFlagRoute flag="transactions_log" redirectTo="/employee/dashboard"><EmployeeFinancialsPage /></UiFlagRoute> },
              { path: 'accounts', element: <EmployeeAccountsPage /> },
              { path: 'treasury-accounts/:id', element: <TreasuryAccountDetailsPage /> },
              { path: 'commission-accounts/:id', element: <RestrictedRedirectRoute redirectTo="/employee/dashboard"><EmployeeCommissionsAccountPage /></RestrictedRedirectRoute> },
              { path: 'employee-commissions/:id', element: <RestrictedRedirectRoute redirectTo="/employee/dashboard"><EmployeeCommissionsAccountPage /></RestrictedRedirectRoute> },
              { path: 'settings', element: <EmployeeSettingsPage /> },
              { path: 'notifications', element: <EmployeeNotificationsPage /> },
            ]
          }],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);

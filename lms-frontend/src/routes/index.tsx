import { createBrowserRouter } from 'react-router-dom';

import LoginPage from '@/features/login/pages/login';
import ForgotPasswordPage from '@/features/login/pages/forgot-password';
import RegisterPage from '@/features/login/pages/register';
import ResetPasswordPage from '@/features/login/pages/reset-password';
import AppLayout from '@/layouts/app-layout';
import AdminApprovalsPage from '@/pages/admin-approvals';
import AdminDashboardPage from '@/pages/admin-dashboard';
import AdminEmployeeDetailsPage from '@/pages/admin-employee-details';
import AdminSettingsPage from '@/pages/admin-settings';
import AdminUsersPage from '@/pages/admin-users';
import ApplyLeavePage from '@/pages/apply-leave';
import BalancePage from '@/pages/balance';
import DashboardPage from '@/pages/dashboard';
import FeatureComingSoonPage from '@/pages/feature-coming-soon';
import MyLeavePage from '@/pages/my-leave';
import ProfilePage from '@/features/profile/pages/profile';

import AdminRoute from './admin-route';
import PrivateRoute from './private-route';
import PublicRoute from './public-route';

export const router = createBrowserRouter([
  {
    element: <PublicRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <PrivateRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/profile', element: <ProfilePage /> },
          {
            element: <AdminRoute />,
            children: [
              { path: '/admin', element: <AdminDashboardPage /> },
              {
                path: '/admin/users',
                element: <AdminUsersPage />,
              },
              {
                path: '/admin/users/:id',
                element: <AdminEmployeeDetailsPage />,
              },
              {
                path: '/admin/approvals',
                element: <AdminApprovalsPage />,
              },
              {
                path: '/admin/settings',
                element: <AdminSettingsPage />,
              },
            ],
          },
          {
            path: '/leave-requests',
            element: <MyLeavePage />,
          },
          {
            path: '/leave-requests/new',
            element: <ApplyLeavePage />,
          },
          {
            path: '/balances',
            element: <BalancePage />,
          },
          {
            path: '/holidays',
            element: <FeatureComingSoonPage feature="Holiday calendar" />,
          },
        ],
      },
    ],
  },
  { path: '*', element: <FeatureComingSoonPage feature="Page" /> },
]);

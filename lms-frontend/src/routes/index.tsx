import { createBrowserRouter } from 'react-router-dom';

import LoginPage from '@/features/login/pages/login';
import RegisterPage from '@/features/login/pages/register';
import AppLayout from '@/layouts/app-layout';
import AdminDashboardPage from '@/pages/admin-dashboard';
import DashboardPage from '@/pages/dashboard';
import FeatureComingSoonPage from '@/pages/feature-coming-soon';

import AdminRoute from './admin-route';
import PrivateRoute from './private-route';
import PublicRoute from './public-route';

export const router = createBrowserRouter([
  {
    element: <PublicRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <PrivateRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          {
            element: <AdminRoute />,
            children: [
              { path: '/admin', element: <AdminDashboardPage /> },
              {
                path: '/admin/users',
                element: <FeatureComingSoonPage feature="Manage employees" />,
              },
              {
                path: '/admin/approvals',
                element: <FeatureComingSoonPage feature="Leave approvals" />,
              },
            ],
          },
          {
            path: '/leave-requests',
            element: <FeatureComingSoonPage feature="Leave requests" />,
          },
          {
            path: '/leave-requests/new',
            element: <FeatureComingSoonPage feature="Apply for leave" />,
          },
          {
            path: '/balances',
            element: <FeatureComingSoonPage feature="Leave balances" />,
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

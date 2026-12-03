import { ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router-dom';

import { router } from '@/routes';

import { AppProvider } from './provider';

export default function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#0f766e',
          borderRadius: 10,
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        },
      }}
    >
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    </ConfigProvider>
  );
}
